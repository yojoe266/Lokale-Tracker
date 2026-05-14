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

interface OutingsContextValue extends OutingsState {
  isLoaded: boolean;
  setActiveParticipant: (id: string | null) => void;
  createOuting: (outing: Outing, host: Participant, invitees: Participant[]) => void;
  submitPreferences: (prefs: Preferences) => void;
  withdrawParticipant: (id: string) => void;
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

export function OutingsProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<OutingsState>(SEED_DATA);
  const [isLoaded, setIsLoaded] = useState(false);
  const hydrated = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((data) => {
      if (data) {
        const parsed = JSON.parse(data) as Partial<OutingsState>;
        setState({ ...SEED_DATA, ...parsed, venuesByOuting: parsed.venuesByOuting ?? {} });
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

  const createOuting = (outing: Outing, host: Participant, invitees: Participant[]) => {
    mutate((prev) => ({
      ...prev,
      outings: [...prev.outings, outing],
      participants: [...prev.participants, host, ...invitees],
      activeParticipantId: host.id,
    }));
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
        submitPreferences,
        withdrawParticipant,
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
