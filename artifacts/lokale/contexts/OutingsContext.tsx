import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { keepPreviousData, useQueries, useQueryClient } from "@tanstack/react-query";
import {
  createOuting as apiCreateOuting,
  castVote as apiCastVote,
  createPlanRound as apiCreatePlanRound,
  deleteOuting as apiDeleteOuting,
  getOuting,
  getOutingByCode,
  getOutingVenues,
  getGetOutingQueryKey,
  getGetOutingVenuesQueryKey,
  joinOuting as apiJoinOuting,
  removeParticipant as apiRemoveParticipant,
  revealOuting as apiRevealOuting,
  submitSurvey as apiSubmitSurvey,
  upsertPreferences as apiUpsertPreferences,
  upsertReaction as apiUpsertReaction,
  type CreateOutingRequest,
  type OutingState,
  type OutingVenues,
} from "@workspace/api-client-react";

// The generated client throws on non-2xx responses with an `ApiError`-shaped
// object that carries a `status` field. We don't import the class itself
// because it isn't re-exported from the package barrel; a structural check is
// enough to distinguish HTTP errors from network errors.
function getHttpStatus(err: unknown): number | undefined {
  if (err && typeof err === "object" && "status" in err) {
    const s = (err as { status?: unknown }).status;
    if (typeof s === "number") return s;
  }
  return undefined;
}

import {
  Outing,
  Participant,
  Preferences,
  Plan,
  Vote,
  Reaction,
  SurveyResponse,
  Venue,
} from "../types";

// Per-device identity. We do NOT persist the outing list as full server state —
// only enough to know which outings this device is a member of and the
// participant id we have in each. Everything else comes from the server.
interface DeviceLink {
  outingId: string;
  participantId: string;
}

interface DeviceState {
  links: DeviceLink[];
  activeParticipantId: string | null;
}

const DEVICE_KEY = "@lokale_device_v1";

const EMPTY_DEVICE: DeviceState = { links: [], activeParticipantId: null };

interface CreateOutingInput {
  title: string;
  description: string;
  locationLabel: string;
  coord?: { lat: number; lng: number } | null;
  timeSegment: Outing["timeSegment"];
  deadline: string;
  hostDisplayName: string;
}

export type JoinResult =
  | { ok: true; outingId: string; participantId: string }
  | { ok: false; reason: "not_found" | "removed" };

interface OutingsContextValue {
  outings: Outing[];
  participants: Participant[];
  preferences: Preferences[];
  plans: Plan[];
  votes: Vote[];
  reactions: Reaction[];
  surveys: SurveyResponse[];
  venuesByOuting: Record<string, Venue[]>;
  linkedOutingIds: string[];
  myParticipantIdByOuting: Record<string, string>;
  activeParticipantId: string | null;
  isLoaded: boolean;
  isSyncing: boolean;
  syncError: string | null;
  setActiveParticipant: (id: string | null) => void;
  createOuting: (input: CreateOutingInput) => Promise<{ outingId: string; participantId: string }>;
  joinOutingByCode: (code: string, displayName: string) => Promise<JoinResult>;
  submitPreferences: (prefs: Preferences & { outingId: string }) => Promise<void>;
  removeParticipant: (outingId: string, participantId: string) => Promise<void>;
  deleteOuting: (outingId: string) => Promise<void>;
  generatePlans: (outingId: string) => Promise<void>;
  submitVote: (outingId: string, vote: Vote) => Promise<void>;
  submitReaction: (outingId: string, reaction: Reaction) => Promise<void>;
  submitSurvey: (survey: SurveyResponse) => Promise<void>;
  revealResults: (outingId: string) => Promise<void>;
  refreshOuting: (outingId: string) => Promise<void>;
}

const OutingsContext = createContext<OutingsContextValue | null>(null);

function fromOutingState(state: OutingState, outingId: string) {
  const outing: Outing = {
    id: state.outing.id,
    title: state.outing.title,
    description: state.outing.description,
    locationLabel: state.outing.locationLabel,
    coord: state.outing.coord ?? undefined,
    timeSegment: state.outing.timeSegment as Outing["timeSegment"],
    deadline: state.outing.deadline,
    hostId: state.outing.hostId,
    code: state.outing.code,
    regenerationsUsed: state.outing.regenerationsUsed,
    status: state.outing.status,
    createdAt: state.outing.createdAt,
  };
  return {
    outing,
    participants: state.participants.map((p) => ({
      id: p.id,
      displayName: p.displayName,
      isHost: p.isHost,
      withdrew: p.withdrew,
      removed: p.removed,
      outingId: p.outingId,
    })) as Participant[],
    preferences: state.preferences.map((p) => ({
      participantId: p.participantId,
      budget: p.budget as 1 | 2 | 3,
      vibes: p.vibes,
      dietary: p.dietary,
      accessibility: p.accessibility,
      maxTravelMin: p.maxTravelMin,
      vetoIds: p.vetoIds,
      mustDoIds: p.mustDoIds,
      editedAt: p.editedAt,
    })) as Preferences[],
    plans: state.plans as Plan[],
    votes: state.votes as Vote[],
    reactions: state.reactions as Reaction[],
    surveys: state.surveys as SurveyResponse[],
    outingId,
  };
}

export function OutingsProvider({ children }: { children: React.ReactNode }) {
  const [device, setDevice] = useState<DeviceState>(EMPTY_DEVICE);
  const [isLoaded, setIsLoaded] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const hydrated = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(DEVICE_KEY).then((raw) => {
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as Partial<DeviceState>;
          setDevice({
            links: parsed.links ?? [],
            activeParticipantId: parsed.activeParticipantId ?? null,
          });
        } catch {
          // Fall back to empty state if storage is corrupt — better than
          // crashing on launch.
        }
      }
      hydrated.current = true;
      setIsLoaded(true);
    });
  }, []);

  useEffect(() => {
    if (!hydrated.current) return;
    AsyncStorage.setItem(DEVICE_KEY, JSON.stringify(device)).catch(() => {});
  }, [device]);

  // Fetch every outing this device is a member of, in parallel, with a short
  // polling interval so the second device sees updates without manual
  // refresh. Stale-time of 0 means refetch-on-focus is meaningful.
  const queries = useQueries({
    queries: device.links.map((link) => ({
      queryKey: getGetOutingQueryKey(link.outingId),
      queryFn: () => getOuting(link.outingId),
      refetchInterval: 5000,
      refetchOnWindowFocus: true,
      staleTime: 0,
      enabled: isLoaded,
    })),
  });

  // Pull only the per-outing data references out of the polled queries.
  // React Query uses structural sharing, so these stay reference-stable
  // across no-op poll ticks — that's what lets the downstream `useMemo`
  // skip re-aggregating when nothing visible has changed.
  const outingDatas = queries.map((q) => q.data ?? null);
  const fetchingFlags = queries.map((q) => q.isFetching);
  const errors = queries.map((q) => q.error ?? null);

  // Venue catalog is fetched separately so the 5-second poll payload stays
  // small (no full venue list on every tick). The query key includes the
  // outing's `regenerationsUsed` so React Query treats each plan round as a
  // brand-new key and only fetches once per round; old keys go cold and the
  // cached data sticks around for instant access until evicted.
  const venueQueries = useQueries({
    queries: device.links.map((link, i) => {
      const data = outingDatas[i];
      const version = data?.outing.regenerationsUsed ?? 0;
      return {
        queryKey: [...getGetOutingVenuesQueryKey(link.outingId), version],
        queryFn: () => getOutingVenues(link.outingId),
        // Venues only change when a new plan round is generated — and that
        // bumps `regenerationsUsed`, which changes the query key above.
        // Within a single round the data is immutable, so we don't need
        // to poll for it.
        staleTime: Infinity,
        refetchInterval: false as const,
        refetchOnWindowFocus: false,
        // When `regenerationsUsed` ticks up the query key changes; without
        // this the venues array would briefly drop to `undefined` and the
        // plans screen would render empty venue sections until the new
        // fetch lands. Keeping the previous round's venues smooths that
        // gap — they're still valid for the prior round's plan ids and are
        // overwritten as soon as the new payload arrives.
        placeholderData: keepPreviousData,
        enabled: isLoaded && version > 0,
      };
    }),
  });
  const venueDatas = venueQueries.map((q) => q.data ?? null);

  const isSyncing = fetchingFlags.some(Boolean);

  // Surface the most recent fetch error in a single banner field. Cleared on
  // any successful fetch.
  useEffect(() => {
    const firstError = errors.find((e) => e) as Error | undefined;
    if (firstError) {
      setSyncError(firstError.message);
    } else if (outingDatas.some((d) => d != null)) {
      setSyncError(null);
    }
    // The deps below intentionally use the per-element references rather
    // than the outer arrays — `queries` returns a new array each render
    // even when no data changed, which would cause this effect to thrash.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...errors, ...outingDatas]);

  const aggregated = useMemo(() => {
    const outings: Outing[] = [];
    const participants: Participant[] = [];
    const preferences: Preferences[] = [];
    const plans: Plan[] = [];
    const votes: Vote[] = [];
    const reactions: Reaction[] = [];
    const surveys: SurveyResponse[] = [];
    const venuesByOuting: Record<string, Venue[]> = {};
    for (let i = 0; i < device.links.length; i++) {
      const data = outingDatas[i];
      const link = device.links[i];
      if (!data || !link) continue;
      const v = fromOutingState(data, link.outingId);
      outings.push(v.outing);
      participants.push(...v.participants);
      preferences.push(...v.preferences);
      plans.push(...v.plans);
      votes.push(...v.votes);
      reactions.push(...v.reactions);
      surveys.push(...v.surveys);
      const venueData = venueDatas[i];
      venuesByOuting[link.outingId] = (venueData?.venues ?? []) as Venue[];
    }
    return {
      outings,
      participants,
      preferences,
      plans,
      votes,
      reactions,
      surveys,
      venuesByOuting,
    };
    // Same rationale as the effect above: we depend on each per-outing data
    // reference (which React Query keeps stable across no-op refetches) so
    // the aggregation only re-runs when something actually changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [device.links, ...outingDatas, ...venueDatas]);

  const setOutingCache = useCallback(
    (outingId: string, state: OutingState) => {
      queryClient.setQueryData(getGetOutingQueryKey(outingId), state);
    },
    [queryClient],
  );

  // Resolve the host's participant id for an outing from the freshest cached
  // server state. Host-only mutations (remove/reveal/createPlanRound) need
  // this so they can pass `actor` through to the server's authorization check.
  const getHostId = useCallback(
    (outingId: string): string | null => {
      const cached = queryClient.getQueryData<OutingState>(
        getGetOutingQueryKey(outingId),
      );
      return cached?.outing.hostId ?? null;
    },
    [queryClient],
  );

  const invalidateOuting = useCallback(
    (outingId: string) => {
      return queryClient.invalidateQueries({ queryKey: getGetOutingQueryKey(outingId) });
    },
    [queryClient],
  );

  const refreshOuting = useCallback(
    async (outingId: string) => {
      await invalidateOuting(outingId);
    },
    [invalidateOuting],
  );

  const setActiveParticipant = useCallback((id: string | null) => {
    setDevice((d) => ({ ...d, activeParticipantId: id }));
  }, []);

  const linkDevice = useCallback(
    (outingId: string, participantId: string) => {
      setDevice((d) => {
        const others = d.links.filter((l) => l.outingId !== outingId);
        return {
          links: [...others, { outingId, participantId }],
          activeParticipantId: participantId,
        };
      });
    },
    [],
  );

  const createOuting = useCallback(
    async (input: CreateOutingInput) => {
      const body: CreateOutingRequest = {
        title: input.title,
        description: input.description,
        locationLabel: input.locationLabel,
        coord: input.coord ?? null,
        timeSegment: input.timeSegment,
        deadline: input.deadline,
        hostDisplayName: input.hostDisplayName,
      };
      const state = await apiCreateOuting(body);
      const outingId = state.outing.id;
      const hostId = state.outing.hostId;
      setOutingCache(outingId, state);
      linkDevice(outingId, hostId);
      return { outingId, participantId: hostId };
    },
    [setOutingCache, linkDevice],
  );

  const joinOutingByCode = useCallback(
    async (code: string, displayName: string): Promise<JoinResult> => {
      const normalized = code.trim().toUpperCase();
      try {
        const summary = await getOutingByCode(normalized);
        // If we already had a participant id for this outing on this device,
        // hand it back to the server so it can either restore us or block us
        // if we were removed.
        const existingLink = device.links.find((l) => l.outingId === summary.id);
        const result = await apiJoinOuting(summary.id, {
          displayName: displayName.trim(),
          existingParticipantId: existingLink?.participantId ?? null,
        });
        setOutingCache(summary.id, result.state);
        linkDevice(summary.id, result.participantId);
        return { ok: true, outingId: summary.id, participantId: result.participantId };
      } catch (err) {
        const status = getHttpStatus(err);
        if (status === 404) return { ok: false, reason: "not_found" };
        if (status === 403) return { ok: false, reason: "removed" };
        throw err;
      }
    },
    [device.links, setOutingCache, linkDevice],
  );

  const submitPreferences = useCallback(
    async (prefs: Preferences & { outingId: string }) => {
      const state = await apiUpsertPreferences(prefs.outingId, {
        participantId: prefs.participantId,
        budget: prefs.budget,
        vibes: prefs.vibes,
        dietary: prefs.dietary,
        accessibility: prefs.accessibility,
        maxTravelMin: prefs.maxTravelMin,
        vetoIds: prefs.vetoIds,
        mustDoIds: prefs.mustDoIds,
        editedAt: prefs.editedAt,
      });
      setOutingCache(prefs.outingId, state);
    },
    [setOutingCache],
  );

  const removeParticipant = useCallback(
    async (outingId: string, participantId: string) => {
      const hostId = getHostId(outingId);
      if (!hostId) throw new Error("outing not loaded");
      const state = await apiRemoveParticipant(outingId, participantId, {
        actor: hostId,
      });
      setOutingCache(outingId, state);
      // If this device had a link to the participant who was just removed
      // (host kicked us, or we left ourselves), drop the link so we stop
      // polling, the card disappears from the home list, and any open
      // outing-scoped screen routes out via the guard.
      setDevice((d) => {
        const hadLink = d.links.some((l) => l.participantId === participantId);
        if (!hadLink) return d;
        const links = d.links.filter((l) => l.participantId !== participantId);
        const activeParticipantId =
          d.activeParticipantId === participantId
            ? null
            : d.activeParticipantId;
        return { ...d, links, activeParticipantId };
      });
    },
    [setOutingCache, getHostId],
  );

  const deleteOuting = useCallback(
    async (outingId: string) => {
      const hostId = getHostId(outingId);
      if (!hostId) throw new Error("outing not loaded");
      await apiDeleteOuting(outingId, { actor: hostId });
      // Drop the outing from the query cache so polling stops and the home
      // list updates immediately.
      queryClient.removeQueries({ queryKey: getGetOutingQueryKey(outingId) });
      // Drop any device link pointing at a participant of this outing and
      // clear the active participant if it lived there.
      setDevice((d) => {
        const remainingLinks = d.links.filter((l) => l.outingId !== outingId);
        const removedParticipantIds = d.links
          .filter((l) => l.outingId === outingId)
          .map((l) => l.participantId);
        const stillActive =
          d.activeParticipantId &&
          !removedParticipantIds.includes(d.activeParticipantId);
        return {
          links: remainingLinks,
          activeParticipantId: stillActive ? d.activeParticipantId : null,
        };
      });
    },
    [getHostId, queryClient],
  );

  // If the polling fetch returns 404 for an outing we still have a link to,
  // the host deleted it on another device. Clean up the local link so the
  // home list and any outing-scoped screens recover instead of looping on a
  // dead endpoint.
  useEffect(() => {
    const orphanedOutingIds = new Set<string>();
    for (let i = 0; i < device.links.length; i++) {
      const err = errors[i];
      const link = device.links[i];
      if (!err || !link) continue;
      if (getHttpStatus(err) === 404) {
        orphanedOutingIds.add(link.outingId);
      }
    }
    if (orphanedOutingIds.size === 0) return;
    setDevice((d) => {
      const remainingLinks = d.links.filter(
        (l) => !orphanedOutingIds.has(l.outingId),
      );
      const removedParticipantIds = d.links
        .filter((l) => orphanedOutingIds.has(l.outingId))
        .map((l) => l.participantId);
      const stillActive =
        d.activeParticipantId &&
        !removedParticipantIds.includes(d.activeParticipantId);
      return {
        links: remainingLinks,
        activeParticipantId: stillActive ? d.activeParticipantId : null,
      };
    });
    for (const outingId of orphanedOutingIds) {
      queryClient.removeQueries({ queryKey: getGetOutingQueryKey(outingId) });
      queryClient.removeQueries({
        queryKey: getGetOutingVenuesQueryKey(outingId),
      });
    }
    // Same per-element dep rationale as elsewhere in this file.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [device.links, queryClient, ...errors]);

  const generatePlans = useCallback(
    async (outingId: string) => {
      const cached = queryClient.getQueryData<OutingState>(
        getGetOutingQueryKey(outingId),
      );
      const hostId = cached?.outing.hostId;
      if (!hostId) throw new Error("outing not loaded");
      // Pass the round we expect to create as an idempotency token. If the
      // server has already advanced past it (e.g. a retry of a successful
      // call), it returns current state instead of generating again.
      const expectedRound = (cached?.outing.regenerationsUsed ?? 0) + 1;
      const state = await apiCreatePlanRound(
        outingId,
        { expectedRound },
        { actor: hostId },
      );
      setOutingCache(outingId, state);
    },
    [setOutingCache, queryClient],
  );

  const submitVote = useCallback(
    async (outingId: string, vote: Vote) => {
      const state = await apiCastVote(outingId, vote);
      setOutingCache(outingId, state);
    },
    [setOutingCache],
  );

  const submitReaction = useCallback(
    async (outingId: string, reaction: Reaction) => {
      const state = await apiUpsertReaction(outingId, reaction);
      setOutingCache(outingId, state);
    },
    [setOutingCache],
  );

  const submitSurvey = useCallback(
    async (survey: SurveyResponse) => {
      const state = await apiSubmitSurvey(survey.outingId, survey);
      setOutingCache(survey.outingId, state);
    },
    [setOutingCache],
  );

  const revealResults = useCallback(
    async (outingId: string) => {
      const hostId = getHostId(outingId);
      if (!hostId) throw new Error("outing not loaded");
      const state = await apiRevealOuting(outingId, { actor: hostId });
      setOutingCache(outingId, state);
    },
    [setOutingCache, getHostId],
  );

  // Memoize the per-device derived bits separately from the rest of the
  // value so they don't get a fresh reference every render.
  const linkedOutingIds = useMemo(
    () => device.links.map((l) => l.outingId),
    [device.links],
  );
  const myParticipantIdByOuting = useMemo(
    () =>
      Object.fromEntries(
        device.links.map((l) => [l.outingId, l.participantId]),
      ),
    [device.links],
  );

  // Stabilize the outer context object so consumers that only read static
  // callbacks or one slice of state don't re-render on every poll tick.
  // Without this, the `value` literal would be a fresh object on every
  // render of OutingsProvider — even when `aggregated` was reference-equal
  // to its previous value.
  const value = useMemo<OutingsContextValue>(
    () => ({
      ...aggregated,
      linkedOutingIds,
      myParticipantIdByOuting,
      activeParticipantId: device.activeParticipantId,
      isLoaded,
      isSyncing,
      syncError,
      setActiveParticipant,
      createOuting,
      joinOutingByCode,
      submitPreferences,
      removeParticipant,
      deleteOuting,
      generatePlans,
      submitVote,
      submitReaction,
      submitSurvey,
      revealResults,
      refreshOuting,
    }),
    [
      aggregated,
      linkedOutingIds,
      myParticipantIdByOuting,
      device.activeParticipantId,
      isLoaded,
      isSyncing,
      syncError,
      setActiveParticipant,
      createOuting,
      joinOutingByCode,
      submitPreferences,
      removeParticipant,
      deleteOuting,
      generatePlans,
      submitVote,
      submitReaction,
      submitSurvey,
      revealResults,
      refreshOuting,
    ],
  );

  return <OutingsContext.Provider value={value}>{children}</OutingsContext.Provider>;
}

export const useOutings = () => {
  const context = useContext(OutingsContext);
  if (!context) throw new Error("useOutings must be used within OutingsProvider");
  return context;
};
