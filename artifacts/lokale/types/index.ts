export type TimeSegment = "Morning 8a-12p" | "Afternoon 12p-5p" | "Evening 5p-12a";
export type OutingStatus = "open" | "closed" | "revealed";

export interface Coord {
  lat: number;
  lng: number;
}

export interface Outing {
  id: string;
  title: string;
  description: string;
  locationLabel: string;
  coord?: Coord;
  timeSegment: TimeSegment;
  deadline: string; // ISO
  hostId: string;
  inviteeIds: string[];
  regenerationsUsed: number;
  status: OutingStatus;
  createdAt: string; // ISO
}

export interface Participant {
  id: string;
  displayName: string;
  token: string;
  isHost: boolean;
  withdrew: boolean;
  outingId: string;
}

export interface Preferences {
  participantId: string;
  budget: 1 | 2 | 3;
  vibes: string[];
  dietary: string[];
  accessibility: string[];
  maxTravelMin: number;
  vetoIds: string[];
  mustDoIds: string[];
  editedAt: string; // ISO
}

export interface Plan {
  id: string;
  outingId: string;
  generationRound: number;
  attractionId: string;
  foodId: string;
  accessibilityFlag: "confirmed" | "unconfirmed";
}

export interface Vote {
  planId: string;
  participantId: string;
  editedAt: string; // ISO
}

export interface Reaction {
  venueId: string;
  participantId: string;
  value: "up" | "down";
}

export interface SurveyResponse {
  outingId: string;
  participantId: string;
  response: "we_went" | "didnt_go" | "havent_decided";
}

export interface Venue {
  id: string;
  name: string;
  type: "attraction" | "food";
  categories: string[];
  neighborhood: string;
  address: string;
  vibes: string[];
  priceLevel: 1 | 2 | 3;
  accessibility: {
    wheelchair: boolean | null;
    stepFree: boolean | null;
    quietSpace: boolean | null;
  };
  openingHours: {
    morning: boolean;
    afternoon: boolean;
    evening: boolean;
  };
  dietary?: string[];
  description: string;
}
