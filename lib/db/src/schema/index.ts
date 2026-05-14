import {
  pgTable,
  text,
  integer,
  boolean,
  timestamp,
  doublePrecision,
  jsonb,
  primaryKey,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// All Lokale outing state lives here. The 6-character `code` is the join key
// participants type on a second device; we keep it case-insensitive by always
// storing/looking up uppercase.

export const outingsTable = pgTable(
  "outings",
  {
    id: text("id").primaryKey(),
    code: text("code").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    locationLabel: text("location_label").notNull(),
    lat: doublePrecision("lat"),
    lng: doublePrecision("lng"),
    timeSegment: text("time_segment").notNull(),
    deadline: text("deadline").notNull(),
    hostId: text("host_id").notNull(),
    status: text("status").notNull().default("open"),
    regenerationsUsed: integer("regenerations_used").notNull().default(0),
    venuesJson: jsonb("venues_json"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    codeUnique: uniqueIndex("outings_code_unique").on(t.code),
  }),
);

export const participantsTable = pgTable("participants", {
  id: text("id").primaryKey(),
  outingId: text("outing_id")
    .notNull()
    .references(() => outingsTable.id, { onDelete: "cascade" }),
  displayName: text("display_name").notNull(),
  isHost: boolean("is_host").notNull().default(false),
  withdrew: boolean("withdrew").notNull().default(false),
  removed: boolean("removed").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const preferencesTable = pgTable("preferences", {
  participantId: text("participant_id")
    .primaryKey()
    .references(() => participantsTable.id, { onDelete: "cascade" }),
  outingId: text("outing_id")
    .notNull()
    .references(() => outingsTable.id, { onDelete: "cascade" }),
  budget: integer("budget").notNull(),
  vibes: jsonb("vibes").notNull().$type<string[]>(),
  dietary: jsonb("dietary").notNull().$type<string[]>(),
  accessibility: jsonb("accessibility").notNull().$type<string[]>(),
  maxTravelMin: integer("max_travel_min").notNull(),
  vetoIds: jsonb("veto_ids").notNull().$type<string[]>(),
  mustDoIds: jsonb("must_do_ids").notNull().$type<string[]>(),
  editedAt: text("edited_at").notNull(),
});

export const plansTable = pgTable("plans", {
  id: text("id").primaryKey(),
  outingId: text("outing_id")
    .notNull()
    .references(() => outingsTable.id, { onDelete: "cascade" }),
  generationRound: integer("generation_round").notNull(),
  attractionId: text("attraction_id").notNull(),
  foodId: text("food_id").notNull(),
  accessibilityFlag: text("accessibility_flag").notNull(),
});

export const votesTable = pgTable(
  "votes",
  {
    planId: text("plan_id")
      .notNull()
      .references(() => plansTable.id, { onDelete: "cascade" }),
    participantId: text("participant_id")
      .notNull()
      .references(() => participantsTable.id, { onDelete: "cascade" }),
    outingId: text("outing_id")
      .notNull()
      .references(() => outingsTable.id, { onDelete: "cascade" }),
    editedAt: text("edited_at").notNull(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.outingId, t.participantId] }),
  }),
);

export const reactionsTable = pgTable(
  "reactions",
  {
    venueId: text("venue_id").notNull(),
    participantId: text("participant_id")
      .notNull()
      .references(() => participantsTable.id, { onDelete: "cascade" }),
    outingId: text("outing_id")
      .notNull()
      .references(() => outingsTable.id, { onDelete: "cascade" }),
    value: text("value").notNull(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.participantId, t.venueId] }),
  }),
);

export const surveysTable = pgTable(
  "surveys",
  {
    outingId: text("outing_id")
      .notNull()
      .references(() => outingsTable.id, { onDelete: "cascade" }),
    participantId: text("participant_id")
      .notNull()
      .references(() => participantsTable.id, { onDelete: "cascade" }),
    response: text("response").notNull(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.outingId, t.participantId] }),
  }),
);
