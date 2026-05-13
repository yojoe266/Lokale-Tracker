import React, { createContext, useContext, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Outing, Participant, Preferences, Plan, Vote, Reaction, SurveyResponse } from "../types";

interface OutingsState {
  outings: Outing[];
  participants: Participant[];
  preferences: Preferences[];
  plans: Plan[];
  votes: Vote[];
  reactions: Reaction[];
  surveys: SurveyResponse[];
  activeParticipantId: string | null;
}

interface OutingsContextValue extends OutingsState {
  isLoaded: boolean;
  setActiveParticipant: (id: string | null) => void;
  createOuting: (outing: Outing, host: Participant, invitees: Participant[]) => void;
  updateOutingStatus: (id: string, status: Outing["status"]) => void;
  incrementRegenerations: (id: string) => void;
  submitPreferences: (prefs: Preferences) => void;
  withdrawParticipant: (id: string) => void;
  setPlans: (plans: Plan[]) => void;
  submitVote: (vote: Vote) => void;
  submitReaction: (reaction: Reaction) => void;
  submitSurvey: (survey: SurveyResponse) => void;
}

const OutingsContext = createContext<OutingsContextValue | null>(null);

const STORAGE_KEY = "@lokale_state_v1";

const SEED_DATA: OutingsState = {
  outings: [
    {
      id: "o1",
      title: "Weekend in SF",
      description: "Let's explore the city!",
      locationLabel: "San Francisco",
      timeSegment: "Afternoon 12p-5p",
      deadline: new Date(Date.now() + 86400000).toISOString(),
      hostId: "p1",
      inviteeIds: ["p2", "p3", "p4"],
      regenerationsUsed: 0,
      status: "open",
      createdAt: new Date().toISOString(),
    },
  ],
  participants: [
    { id: "p1", displayName: "Alice (Host)", token: "t1", isHost: true, withdrew: false, outingId: "o1" },
    { id: "p2", displayName: "Bob", token: "t2", isHost: false, withdrew: false, outingId: "o1" },
    { id: "p3", displayName: "Charlie", token: "t3", isHost: false, withdrew: false, outingId: "o1" },
    { id: "p4", displayName: "Diana", token: "t4", isHost: false, withdrew: false, outingId: "o1" },
  ],
  preferences: [
    {
      participantId: "p2",
      budget: 2,
      vibes: ["casual", "trendy"],
      dietary: ["vegetarian"],
      accessibility: [],
      maxTravelMin: 30,
      vetoIds: [],
      mustDoIds: [],
      editedAt: new Date().toISOString(),
    },
    {
      participantId: "p3",
      budget: 3,
      vibes: ["upscale", "scenic"],
      dietary: [],
      accessibility: ["wheelchair"],
      maxTravelMin: 45,
      vetoIds: ["v4"],
      mustDoIds: ["v2"],
      editedAt: new Date().toISOString(),
    },
  ],
  plans: [],
  votes: [],
  reactions: [],
  surveys: [],
  activeParticipantId: "p1", // Default to host
};

export function OutingsProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<OutingsState>(SEED_DATA);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((data) => {
      if (data) {
        setState(JSON.parse(data));
      } else {
        AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_DATA));
        setState(SEED_DATA);
      }
      setIsLoaded(true);
    });
  }, []);

  const saveState = async (newState: OutingsState) => {
    setState(newState);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(newState));
  };

  const setActiveParticipant = (id: string | null) => saveState({ ...state, activeParticipantId: id });
  
  const createOuting = (outing: Outing, host: Participant, invitees: Participant[]) => {
    saveState({
      ...state,
      outings: [...state.outings, outing],
      participants: [...state.participants, host, ...invitees],
      activeParticipantId: host.id,
    });
  };

  const updateOutingStatus = (id: string, status: Outing["status"]) => {
    saveState({
      ...state,
      outings: state.outings.map((o) => (o.id === id ? { ...o, status } : o)),
    });
  };

  const incrementRegenerations = (id: string) => {
    saveState({
      ...state,
      outings: state.outings.map((o) => (o.id === id ? { ...o, regenerationsUsed: o.regenerationsUsed + 1 } : o)),
    });
  };

  const submitPreferences = (prefs: Preferences) => {
    saveState({
      ...state,
      preferences: [...state.preferences.filter((p) => p.participantId !== prefs.participantId), prefs],
    });
  };

  const withdrawParticipant = (id: string) => {
    saveState({
      ...state,
      participants: state.participants.map((p) => (p.id === id ? { ...p, withdrew: true } : p)),
    });
  };

  const setPlans = (plans: Plan[]) => {
    saveState({ ...state, plans: [...state.plans, ...plans] });
  };

  const submitVote = (vote: Vote) => {
    saveState({
      ...state,
      votes: [...state.votes.filter((v) => v.participantId !== vote.participantId), vote],
    });
  };

  const submitReaction = (reaction: Reaction) => {
    saveState({
      ...state,
      reactions: [
        ...state.reactions.filter((r) => r.participantId !== reaction.participantId || r.venueId !== reaction.venueId),
        reaction,
      ],
    });
  };

  const submitSurvey = (survey: SurveyResponse) => {
    saveState({
      ...state,
      surveys: [
        ...state.surveys.filter((s) => s.participantId !== survey.participantId || s.outingId !== survey.outingId),
        survey,
      ],
    });
  };

  return (
    <OutingsContext.Provider
      value={{
        ...state,
        isLoaded,
        setActiveParticipant,
        createOuting,
        updateOutingStatus,
        incrementRegenerations,
        submitPreferences,
        withdrawParticipant,
        setPlans,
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