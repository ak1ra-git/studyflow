import {
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { assessments, subjects } from "./academic";
import { profiles } from "./auth";
import { materials } from "./library";

export const flashcardRatingEnum = pgEnum("flashcard_rating", [
  "dont_know",
  "doubt",
  "know",
]);

export const flashcardSourceEnum = pgEnum("flashcard_source", ["manual", "ai"]);

export const flashcardDecks = pgTable(
  "flashcard_decks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    subjectId: uuid("subject_id").references(() => subjects.id, {
      onDelete: "set null",
    }),
    assessmentId: uuid("assessment_id").references(() => assessments.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    description: text("description"),
    color: text("color").default("#8B5CF6").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("flashcard_decks_profile_idx").on(table.profileId)]
);

export const flashcards = pgTable(
  "flashcards",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    deckId: uuid("deck_id")
      .notNull()
      .references(() => flashcardDecks.id, { onDelete: "cascade" }),
    materialId: uuid("material_id").references(() => materials.id, {
      onDelete: "set null",
    }),
    topic: text("topic").notNull(),
    front: text("front").notNull(),
    back: text("back").notNull(),
    complementaryNote: text("complementary_note"),
    source: flashcardSourceEnum("source").default("manual").notNull(),
    intervalDays: integer("interval_days").default(0).notNull(),
    easeFactor: integer("ease_factor").default(250).notNull(),
    repetitions: integer("repetitions").default(0).notNull(),
    lastRating: flashcardRatingEnum("last_rating"),
    nextReviewAt: timestamp("next_review_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    lastReviewedAt: timestamp("last_reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("flashcards_profile_idx").on(table.profileId),
    index("flashcards_deck_idx").on(table.deckId),
    index("flashcards_next_review_idx").on(table.nextReviewAt),
  ]
);

export const flashcardReviews = pgTable(
  "flashcard_reviews",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    flashcardId: uuid("flashcard_id")
      .notNull()
      .references(() => flashcards.id, { onDelete: "cascade" }),
    rating: flashcardRatingEnum("rating").notNull(),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("flashcard_reviews_profile_idx").on(table.profileId)]
);
