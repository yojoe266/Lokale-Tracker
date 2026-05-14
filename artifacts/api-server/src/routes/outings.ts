import { Router, type IRouter, type Request, type Response } from "express";
import { and, eq } from "drizzle-orm";

import {
  db,
  outingsTable,
  participantsTable,
  preferencesTable,
  plansTable,
  votesTable,
  reactionsTable,
  surveysTable,
} from "@workspace/db";
import {
  CreateOutingBody,
  CreatePlanRoundBody,
  JoinOutingBody,
  CastVoteBody,
  UpsertReactionBody,
  UpsertPreferencesBody,
  SubmitSurveyBody,
} from "@workspace/api-zod";

import {
  findOutingByCode,
  generateUniqueCode,
  getOutingState,
  newId,
} from "../lib/outing-store";

const router: IRouter = Router();

async function sendState(res: Response, outingId: string): Promise<void> {
  const state = await getOutingState(outingId);
  if (!state) {
    res.status(404).json({ error: "outing not found" });
    return;
  }
  res.json(state);
}

// Returns the participant row iff it belongs to this outing AND has not been
// removed by the host. Used as a write-time integrity check on every
// participant-authored mutation so a forged or stale participant id from one
// outing can't pollute another's state, and removed participants can't keep
// scribbling on the outing they were kicked from.
async function loadActiveParticipant(
  outingId: string,
  participantId: string,
): Promise<{ id: string; outingId: string; isHost: boolean; removed: boolean } | null> {
  const [row] = await db
    .select({
      id: participantsTable.id,
      outingId: participantsTable.outingId,
      isHost: participantsTable.isHost,
      removed: participantsTable.removed,
    })
    .from(participantsTable)
    .where(
      and(
        eq(participantsTable.outingId, outingId),
        eq(participantsTable.id, participantId),
      ),
    )
    .limit(1);
  if (!row || row.removed) return null;
  return row;
}

// Resolves the `actor` query param (set on host-only endpoints), confirms
// they're a current participant of this outing, and — when `requireHost` is
// set — that they're the host. Sends the appropriate error response and
// returns null if the check fails so the caller can early-return.
async function requireActor(
  req: Request,
  res: Response,
  outingId: string,
  opts: { requireHost?: boolean } = {},
): Promise<{ id: string; isHost: boolean } | null> {
  const actor = typeof req.query["actor"] === "string" ? req.query["actor"] : "";
  if (!actor) {
    res.status(400).json({ error: "actor query param required" });
    return null;
  }
  const participant = await loadActiveParticipant(outingId, actor);
  if (!participant) {
    res.status(403).json({ error: "actor is not an active participant of this outing" });
    return null;
  }
  if (opts.requireHost && !participant.isHost) {
    res.status(403).json({ error: "host only" });
    return null;
  }
  return { id: participant.id, isHost: participant.isHost };
}

router.post("/outings", async (req: Request, res: Response, next) => {
  try {
    const parsed = CreateOutingBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "invalid body", details: parsed.error.flatten() });
      return;
    }
    const body = parsed.data;
    const outingId = newId("o");
    const hostId = newId("p");
    const code = await generateUniqueCode();

    await db.transaction(async (tx) => {
      await tx.insert(outingsTable).values({
        id: outingId,
        code,
        title: body.title,
        description: body.description,
        locationLabel: body.locationLabel,
        lat: body.coord?.lat ?? null,
        lng: body.coord?.lng ?? null,
        timeSegment: body.timeSegment,
        deadline: body.deadline,
        hostId,
        status: "open",
        regenerationsUsed: 0,
      });
      await tx.insert(participantsTable).values({
        id: hostId,
        outingId,
        displayName: body.hostDisplayName,
        isHost: true,
      });
    });

    await sendState(res, outingId);
  } catch (err) {
    req.log.error({ err }, "createOuting failed");
    next(err);
  }
});

router.get("/outings/by-code/:code", async (req, res, next) => {
  try {
    const code = String(req.params.code ?? "").toUpperCase();
    const row = await findOutingByCode(code);
    if (!row) {
      res.status(404).json({ error: "no outing for code" });
      return;
    }
    res.json({ id: row.id, code: row.code, title: row.title });
  } catch (err) {
    req.log.error({ err }, "getOutingByCode failed");
    next(err);
  }
});

router.get("/outings/:id", async (req, res, next) => {
  try {
    await sendState(res, String(req.params.id));
  } catch (err) {
    req.log.error({ err }, "getOuting failed");
    next(err);
  }
});

router.post("/outings/:id/join", async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const parsed = JoinOutingBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "invalid body" });
      return;
    }
    const { displayName, existingParticipantId } = parsed.data;
    const trimmed = displayName.trim();
    if (!trimmed) {
      res.status(400).json({ error: "displayName required" });
      return;
    }

    const [outingRow] = await db
      .select()
      .from(outingsTable)
      .where(eq(outingsTable.id, id))
      .limit(1);
    if (!outingRow) {
      res.status(404).json({ reason: "not_found" });
      return;
    }

    // If the device claims a previous participant id, honor it (so reloads on
    // the same device don't duplicate the person). Server enforces the
    // removed-by-host block here too.
    let participantId: string | null = null;
    if (existingParticipantId) {
      const [existing] = await db
        .select()
        .from(participantsTable)
        .where(eq(participantsTable.id, existingParticipantId))
        .limit(1);
      if (existing && existing.outingId === id) {
        if (existing.removed) {
          res.status(403).json({ reason: "removed" });
          return;
        }
        if (existing.displayName !== trimmed) {
          await db
            .update(participantsTable)
            .set({ displayName: trimmed })
            .where(eq(participantsTable.id, existing.id));
        }
        participantId = existing.id;
      }
    }

    if (!participantId) {
      const newParticipantId = newId("p");
      await db.insert(participantsTable).values({
        id: newParticipantId,
        outingId: id,
        displayName: trimmed,
        isHost: false,
      });
      participantId = newParticipantId;
    }

    const state = await getOutingState(id);
    if (!state) {
      res.status(404).json({ reason: "not_found" });
      return;
    }
    res.json({ state, participantId });
  } catch (err) {
    req.log.error({ err }, "joinOuting failed");
    next(err);
  }
});

router.delete("/outings/:id/participants/:participantId", async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const participantId = String(req.params.participantId);
    const actor = await requireActor(req, res, id, { requireHost: true });
    if (!actor) return;
    // Scope the update by both outing and participant so a forged or
    // mismatched participant id can never mutate a row in a different
    // outing. `.returning()` lets us 404 when nothing matched.
    const updated = await db
      .update(participantsTable)
      .set({ removed: true })
      .where(
        and(
          eq(participantsTable.outingId, id),
          eq(participantsTable.id, participantId),
        ),
      )
      .returning({ id: participantsTable.id });
    if (updated.length === 0) {
      res.status(404).json({ error: "participant not found in this outing" });
      return;
    }
    await sendState(res, id);
  } catch (err) {
    req.log.error({ err }, "removeParticipant failed");
    next(err);
  }
});

router.put("/outings/:id/preferences", async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const parsed = UpsertPreferencesBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "invalid body" });
      return;
    }
    const p = parsed.data;
    const actor = await loadActiveParticipant(id, p.participantId);
    if (!actor) {
      res.status(403).json({ error: "participant is not active in this outing" });
      return;
    }
    await db
      .insert(preferencesTable)
      .values({
        participantId: p.participantId,
        outingId: id,
        budget: p.budget,
        vibes: p.vibes,
        dietary: p.dietary,
        accessibility: p.accessibility,
        maxTravelMin: p.maxTravelMin,
        vetoIds: p.vetoIds,
        mustDoIds: p.mustDoIds,
        editedAt: p.editedAt,
      })
      .onConflictDoUpdate({
        target: preferencesTable.participantId,
        set: {
          budget: p.budget,
          vibes: p.vibes,
          dietary: p.dietary,
          accessibility: p.accessibility,
          maxTravelMin: p.maxTravelMin,
          vetoIds: p.vetoIds,
          mustDoIds: p.mustDoIds,
          editedAt: p.editedAt,
        },
      });
    await sendState(res, id);
  } catch (err) {
    req.log.error({ err }, "upsertPreferences failed");
    next(err);
  }
});

router.post("/outings/:id/plans", async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const parsed = CreatePlanRoundBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "invalid body" });
      return;
    }
    const { plans, venues } = parsed.data;
    const actor = await requireActor(req, res, id, { requireHost: true });
    if (!actor) return;

    await db.transaction(async (tx) => {
      // Bump the round counter and flip status to closed (voting), and cache
      // the venues used by these plans so any device can render them later.
      const [outingRow] = await tx
        .select()
        .from(outingsTable)
        .where(eq(outingsTable.id, id))
        .limit(1);
      if (!outingRow) throw new Error("outing not found");
      const nextRound = outingRow.regenerationsUsed + 1;
      await tx
        .update(outingsTable)
        .set({
          regenerationsUsed: nextRound,
          status: "closed",
          venuesJson: venues,
        })
        .where(eq(outingsTable.id, id));
      if (plans.length > 0) {
        await tx.insert(plansTable).values(
          plans.map((p) => ({
            id: p.id,
            outingId: id,
            generationRound: nextRound,
            attractionId: p.attractionId,
            foodId: p.foodId,
            accessibilityFlag: p.accessibilityFlag,
          })),
        );
      }
    });

    await sendState(res, id);
  } catch (err) {
    req.log.error({ err }, "createPlanRound failed");
    next(err);
  }
});

router.put("/outings/:id/votes", async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const parsed = CastVoteBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "invalid body" });
      return;
    }
    const v = parsed.data;
    const actor = await loadActiveParticipant(id, v.participantId);
    if (!actor) {
      res.status(403).json({ error: "participant is not active in this outing" });
      return;
    }
    await db
      .insert(votesTable)
      .values({
        outingId: id,
        participantId: v.participantId,
        planId: v.planId,
        editedAt: v.editedAt,
      })
      .onConflictDoUpdate({
        target: [votesTable.outingId, votesTable.participantId],
        set: { planId: v.planId, editedAt: v.editedAt },
      });
    await sendState(res, id);
  } catch (err) {
    req.log.error({ err }, "castVote failed");
    next(err);
  }
});

router.put("/outings/:id/reactions", async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const parsed = UpsertReactionBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "invalid body" });
      return;
    }
    const r = parsed.data;
    const actor = await loadActiveParticipant(id, r.participantId);
    if (!actor) {
      res.status(403).json({ error: "participant is not active in this outing" });
      return;
    }
    await db
      .insert(reactionsTable)
      .values({
        outingId: id,
        participantId: r.participantId,
        venueId: r.venueId,
        value: r.value,
      })
      .onConflictDoUpdate({
        target: [reactionsTable.participantId, reactionsTable.venueId],
        set: { value: r.value },
      });
    await sendState(res, id);
  } catch (err) {
    req.log.error({ err }, "upsertReaction failed");
    next(err);
  }
});

router.put("/outings/:id/surveys", async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const parsed = SubmitSurveyBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "invalid body" });
      return;
    }
    const s = parsed.data;
    const actor = await loadActiveParticipant(id, s.participantId);
    if (!actor) {
      res.status(403).json({ error: "participant is not active in this outing" });
      return;
    }
    await db
      .insert(surveysTable)
      .values({
        outingId: id,
        participantId: s.participantId,
        response: s.response,
      })
      .onConflictDoUpdate({
        target: [surveysTable.outingId, surveysTable.participantId],
        set: { response: s.response },
      });
    await sendState(res, id);
  } catch (err) {
    req.log.error({ err }, "submitSurvey failed");
    next(err);
  }
});

router.post("/outings/:id/reveal", async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const actor = await requireActor(req, res, id, { requireHost: true });
    if (!actor) return;
    await db
      .update(outingsTable)
      .set({ status: "revealed" })
      .where(eq(outingsTable.id, id));
    await sendState(res, id);
  } catch (err) {
    req.log.error({ err }, "revealOuting failed");
    next(err);
  }
});

export default router;
