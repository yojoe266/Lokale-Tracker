import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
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

interface OutingsState {
  outings: Outing[];
  participants: Participant[];
  preferences: Preferences[];
  plans: Plan[];
  votes: Vote[];
  reactions: Reaction[];
  surveys: SurveyResponse[];
  /** Map of outingId → cached venues fetched from the api-server. */
  venuesByOuting: Record<string, Venue[]>;
  activeParticipantId: string | null;
}

interface GenerateResult {
  outingId: string;
  venues: Venue[];
  plans: Plan[];
}

export type JoinResult =
  | { ok: true; outingId: string; participantId: string }
  | { ok: false; reason: "not_found" | "removed" };

interface OutingsContextValue extends OutingsState {
  isLoaded: boolean;
  setActiveParticipant: (id: string | null) => void;
  createOuting: (outing: Outing, host: Participant) => void;
  joinOutingByCode: (code: string, displayName: string) => JoinResult;
  submitPreferences: (prefs: Preferences) => void;
  withdrawParticipant: (id: string) => void;
  removeParticipant: (id: string) => void;
  applyGenerateResult: (result: GenerateResult) => void;
  submitVote: (vote: Vote) => void;
  submitReaction: (reaction: Reaction) => void;
  submitSurvey: (survey: SurveyResponse) => void;
  revealResults: (outingId: string) => void;
}

const OutingsContext = createContext<OutingsContextValue | null>(null);

const STORAGE_KEY = "@lokale_state_v2";

const SEED_DATA: OutingsState = {
  outings: [],
  participants: [],
  preferences: [],
  plans: [],
  votes: [],
  reactions: [],
  surveys: [],
  venuesByOuting: {},
  activeParticipantId: null,
};

// Avoid visually ambiguous characters (no 0/O/1/I/L) so codes are easy to read aloud.
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 6;

export function generateOutingCode(existingCodes: Set<string>): string {
  for (let attempt = 0; attempt < 50; attempt++) {
    let c = "";
    for (let i = 0; i < CODE_LENGTH; i++) {
      c += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
    if (!existingCodes.has(c)) return c;
  }
  // Extremely unlikely fallback: append timestamp suffix.
  return `${CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]}${Date.now().toString(36).toUpperCase().slice(-5)}`;
}

export function OutingsProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<OutingsState>(SEED_DATA);
  const [isLoaded, setIsLoaded] = useState(false);
  const hydrated = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((data) => {
      if (data) {
        const parsed = JSON.parse(data) as Partial<OutingsState>;
        const merged: OutingsState = {
          ...SEED_DATA,
          ...parsed,
          venuesByOuting: parsed.venuesByOuting ?? {},
        };
        // Backfill room codes for any stored outings that pre-date this field.
        const existingCodes = new Set(
          merged.outings.map((o) => o.code).filter((c): c is string => Boolean(c)),
        );
        merged.outings = merged.outings.map((o) => {
          if (o.code) return o;
          const code = generateOutingCode(existingCodes);
          existingCodes.add(code);
          return { ...o, code };
        });
        setState(merged);
      }
      hydrated.current = true;
      setIsLoaded(true);
    });
  }, []);

  // Persist after every state change (post-hydration). Keeps writes in sync with
  // the latest functionally-updated state instead of a captured snapshot.
  useEffect(() => {
    if (!hydrated.current) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
  }, [state]);

  // All mutators use functional updates so back-to-back calls compose correctly
  // and never overwrite each other with a stale snapshot.
  const mutate = (updater: (prev: OutingsState) => OutingsState) => setState(updater);

  const setActiveParticipant = (id: string | null) =>
    mutate((prev) => ({ ...prev, activeParticipantId: id }));

  const createOuting = (outing: Outing, host: Participant) => {
    mutate((prev) => ({
      ...prev,
      outings: [...prev.outings, outing],
      participants: [...prev.participants, host],
      activeParticipantId: host.id,
    }));
  };

  // Returns synchronously by reading from the latest state via a setState
  // callback — required so callers can react to the result immediately.
  const joinOutingByCode = (code: string, displayName: string): JoinResult => {
    const normalized = code.trim().toUpperCase();
    const outing = state.outings.find((o) => o.code === normalized);
    if (!outing) return { ok: false, reason: "not_found" };

    // Re-use this device's existing non-host participant for the outing if one
    // exists, so repeating the code on the same device never duplicates the
    // person — regardless of how they re-type their name. Update the stored
    // display name to whatever they just entered so corrections stick.
    const existing = state.participants.find(
      (p) => p.outingId === outing.id && !p.isHost,
    );
    // A participant the host has kicked must not be able to silently rejoin
    // by re-entering the room code on this device.
    if (existing?.removed) {
      return { ok: false, reason: "removed" };
    }
    if (existing) {
      const trimmed = displayName.trim();
      mutate((prev) => ({
        ...prev,
        participants: prev.participants.map((p) =>
          p.id === existing.id && p.displayName !== trimmed
            ? { ...p, displayName: trimmed }
            : p,
        ),
        activeParticipantId: existing.id,
      }));
      return { ok: true, outingId: outing.id, participantId: existing.id };
    }

    const participant: Participant = {
      id: `p_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      displayName: displayName.trim(),
      isHost: false,
      withdrew: false,
      outingId: outing.id,
    };
    mutate((prev) => ({
      ...prev,
      participants: [...prev.participants, participant],
      activeParticipantId: participant.id,
    }));
    return { ok: true, outingId: outing.id, participantId: participant.id };
  };

  const submitPreferences = (prefs: Preferences) => {
    mutate((prev) => ({
      ...prev,
      preferences: [
        ...prev.preferences.filter((p) => p.participantId !== prefs.participantId),
        prefs,
      ],
    }));
  };

  const withdrawParticipant = (id: string) => {
    mutate((prev) => ({
      ...prev,
      participants: prev.participants.map((p) =>
        p.id === id ? { ...p, withdrew: true } : p,
      ),
    }));
  };

  // Host-initiated removal. Distinct from `withdrew` so we can tell them apart
  // in any future audit UI; both should be treated as "no longer in the group"
  // for the purposes of lists, counts, and plan generation.
  const removeParticipant = (id: string) => {
    mutate((prev) => ({
      ...prev,
      participants: prev.participants.map((p) =>
        p.id === id ? { ...p, removed: true } : p,
      ),
      activeParticipantId:
        prev.activeParticipantId === id ? null : prev.activeParticipantId,
    }));
  };

  // One atomic mutation for the generate flow: store fetched venues, append the
  // new plans, bump regenerationsUsed, and flip the outing into voting.
  const applyGenerateResult = ({ outingId, venues, plans }: GenerateResult) => {
    mutate((prev) => ({
      ...prev,
      venuesByOuting: { ...prev.venuesByOuting, [outingId]: venues },
      plans: [...prev.plans, ...plans],
      outings: prev.outings.map((o) =>
        o.id === outingId
          ? { ...o, regenerationsUsed: o.regenerationsUsed + 1, status: "closed" }
          : o,
      ),
    }));
  };

  const revealResults = (outingId: string) => {
    mutate((prev) => ({
      ...prev,
      outings: prev.outings.map((o) =>
        o.id === outingId ? { ...o, status: "revealed" } : o,
      ),
    }));
  };

  const submitVote = (vote: Vote) => {
    mutate((prev) => ({
      ...prev,
      votes: [...prev.votes.filter((v) => v.participantId !== vote.participantId), vote],
    }));
  };

  const submitReaction = (reaction: Reaction) => {
    mutate((prev) => ({
      ...prev,
      reactions: [
        ...prev.reactions.filter(
          (r) => r.participantId !== reaction.participantId || r.venueId !== reaction.venueId,
        ),
        reaction,
      ],
    }));
  };

  const submitSurvey = (survey: SurveyResponse) => {
    mutate((prev) => ({
      ...prev,
      surveys: [
        ...prev.surveys.filter(
          (s) => s.participantId !== survey.participantId || s.outingId !== survey.outingId,
        ),
        survey,
      ],
    }));
  };

  return (
    <OutingsContext.Provider
      value={{
        ...state,
        isLoaded,
        setActiveParticipant,
        createOuting,
        joinOutingByCode,
        submitPreferences,
        withdrawParticipant,
        removeParticipant,
        applyGenerateResult,
        revealResults,
        submitVote,
        submitReaction,
        submitSurvey,
      }}
    >
      {children}
    </OutingsContext.Provider>
  );
}

export const useOutings = () => {
  const context = useContext(OutingsContext);
  if (!context) throw new Error("useOutings must be used within OutingsProvider");
  return context;
};
