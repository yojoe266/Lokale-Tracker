import { and, eq, inArray } from "drizzle-orm";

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
import type {
  Outing,
  OutingState,
  Participant,
  Plan,
  Preferences,
  Reaction,
  SurveyResponse,
  Vote,
} from "@workspace/api-zod";

// Avoid visually ambiguous characters (no 0/O/1/I/L) so codes are easy to
// read aloud.
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 6;

function randomCode(): string {
  let c = "";
  for (let i = 0; i < CODE_LENGTH; i++) {
    c += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return c;
}

export async function generateUniqueCode(): Promise<string> {
  for (let attempt = 0; attempt < 25; attempt++) {
    const code = randomCode();
    const existing = await db
      .select({ id: outingsTable.id })
      .from(outingsTable)
      .where(eq(outingsTable.code, code))
      .limit(1);
    if (existing.length === 0) return code;
  }
  // Vanishingly unlikely fallback.
  return `${randomCode()}${Date.now().toString(36).toUpperCase().slice(-2)}`;
}

export function newId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function toOuting(row: typeof outingsTable.$inferSelect): Outing {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    locationLabel: row.locationLabel,
    coord:
      row.lat != null && row.lng != null ? { lat: row.lat, lng: row.lng } : null,
    timeSegment: row.timeSegment as Outing["timeSegment"],
    deadline: row.deadline,
    hostId: row.hostId,
    code: row.code,
    regenerationsUsed: row.regenerationsUsed,
    status: row.status as Outing["status"],
    createdAt: row.createdAt.toISOString(),
  };
}

function toParticipant(row: typeof participantsTable.$inferSelect): Participant {
  return {
    id: row.id,
    displayName: row.displayName,
    isHost: row.isHost,
    withdrew: row.withdrew,
    removed: row.removed,
    outingId: row.outingId,
  };
}

function toPreferences(row: typeof preferencesTable.$inferSelect): Preferences {
  return {
    participantId: row.participantId,
    budget: row.budget as Preferences["budget"],
    vibes: row.vibes,
    dietary: row.dietary,
    accessibility: row.accessibility,
    maxTravelMin: row.maxTravelMin,
    vetoIds: row.vetoIds,
    mustDoIds: row.mustDoIds,
    editedAt: row.editedAt,
  };
}

function toPlan(row: typeof plansTable.$inferSelect): Plan {
  return {
    id: row.id,
    outingId: row.outingId,
    generationRound: row.generationRound,
    attractionId: row.attractionId,
    foodId: row.foodId,
    accessibilityFlag: row.accessibilityFlag as Plan["accessibilityFlag"],
  };
}

function toVote(row: typeof votesTable.$inferSelect): Vote {
  return {
    planId: row.planId,
    participantId: row.participantId,
    editedAt: row.editedAt,
  };
}

function toReaction(row: typeof reactionsTable.$inferSelect): Reaction {
  return {
    venueId: row.venueId,
    participantId: row.participantId,
    value: row.value as Reaction["value"],
  };
}

function toSurvey(row: typeof surveysTable.$inferSelect): SurveyResponse {
  return {
    outingId: row.outingId,
    participantId: row.participantId,
    response: row.response as SurveyResponse["response"],
  };
}

export async function getOutingState(outingId: string): Promise<OutingState | null> {
  const [outingRow] = await db
    .select()
    .from(outingsTable)
    .where(eq(outingsTable.id, outingId))
    .limit(1);
  if (!outingRow) return null;

  const [participants, prefs, plans, reactions, surveys] = await Promise.all([
    db.select().from(participantsTable).where(eq(participantsTable.outingId, outingId)),
    db.select().from(preferencesTable).where(eq(preferencesTable.outingId, outingId)),
    db.select().from(plansTable).where(eq(plansTable.outingId, outingId)),
    db.select().from(reactionsTable).where(eq(reactionsTable.outingId, outingId)),
    db.select().from(surveysTable).where(eq(surveysTable.outingId, outingId)),
  ]);
  const votes = await db
    .select()
    .from(votesTable)
    .where(eq(votesTable.outingId, outingId));

  return {
    outing: toOuting(outingRow),
    participants: participants.map(toParticipant),
    preferences: prefs.map(toPreferences),
    plans: plans.map(toPlan),
    votes: votes.map(toVote),
    reactions: reactions.map(toReaction),
    surveys: surveys.map(toSurvey),
  };
}

export async function getOutingVenues(
  outingId: string,
): Promise<{ version: number; venues: import("@workspace/api-zod").Venue[] } | null> {
  const [row] = await db
    .select({
      regenerationsUsed: outingsTable.regenerationsUsed,
      venuesJson: outingsTable.venuesJson,
    })
    .from(outingsTable)
    .where(eq(outingsTable.id, outingId))
    .limit(1);
  if (!row) return null;
  return {
    version: row.regenerationsUsed,
    venues:
      (row.venuesJson as import("@workspace/api-zod").Venue[] | null) ?? [],
  };
}

export async function findOutingByCode(code: string) {
  const [row] = await db
    .select()
    .from(outingsTable)
    .where(eq(outingsTable.code, code.toUpperCase()))
    .limit(1);
  return row ?? null;
}

export { eq, and, inArray };
