import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { assessments, subjects } from "./academic";
import { profiles } from "./auth";
import { materials } from "./library";

export const questionTypeEnum = pgEnum("question_type", [
  "multiple_choice",
  "essay",
]);

export const questionDifficultyEnum = pgEnum("question_difficulty", [
  "easy",
  "medium",
  "hard",
]);

export const questionSourceEnum = pgEnum("question_source", ["manual", "ai"]);

export const examModeEnum = pgEnum("exam_mode", ["study", "exam"]);

export const attemptStatusEnum = pgEnum("attempt_status", [
  "in_progress",
  "completed",
]);

export const questions = pgTable(
  "questions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    subjectId: uuid("subject_id").references(() => subjects.id, {
      onDelete: "set null",
    }),
    materialId: uuid("material_id").references(() => materials.id, {
      onDelete: "set null",
    }),
    assessmentId: uuid("assessment_id").references(() => assessments.id, {
      onDelete: "set null",
    }),
    type: questionTypeEnum("type").default("multiple_choice").notNull(),
    difficulty: questionDifficultyEnum("difficulty")
      .default("medium")
      .notNull(),
    source: questionSourceEnum("source").default("manual").notNull(),
    topic: text("topic").notNull(),
    prompt: text("prompt").notNull(),
    options: jsonb("options").$type<string[]>().default([]).notNull(),
    correctOptionIndex: integer("correct_option_index"),
    expectedAnswer: text("expected_answer").notNull(),
    explanation: text("explanation").notNull(),
    complementaryNote: text("complementary_note"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("questions_profile_idx").on(table.profileId),
    index("questions_subject_idx").on(table.subjectId),
  ]
);

export const mockExams = pgTable(
  "mock_exams",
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
    mode: examModeEnum("mode").default("study").notNull(),
    difficultyFilter: text("difficulty_filter").default("mixed").notNull(),
    shuffleQuestions: boolean("shuffle_questions").default(true).notNull(),
    timeLimitMinutes: integer("time_limit_minutes"),
    questionCount: integer("question_count").default(0).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("mock_exams_profile_idx").on(table.profileId)]
);

export const mockExamQuestions = pgTable(
  "mock_exam_questions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    mockExamId: uuid("mock_exam_id")
      .notNull()
      .references(() => mockExams.id, { onDelete: "cascade" }),
    questionId: uuid("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    orderIndex: integer("order_index").notNull(),
  },
  (table) => [index("mock_exam_questions_exam_idx").on(table.mockExamId)]
);

export const mockExamAttempts = pgTable(
  "mock_exam_attempts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    mockExamId: uuid("mock_exam_id")
      .notNull()
      .references(() => mockExams.id, { onDelete: "cascade" }),
    mode: examModeEnum("mode").notNull(),
    status: attemptStatusEnum("status").default("in_progress").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    durationSeconds: integer("duration_seconds").default(0).notNull(),
    scorePercent: integer("score_percent").default(0).notNull(),
    correctCount: integer("correct_count").default(0).notNull(),
    totalCount: integer("total_count").default(0).notNull(),
  },
  (table) => [
    index("mock_exam_attempts_profile_idx").on(table.profileId),
    index("mock_exam_attempts_exam_idx").on(table.mockExamId),
  ]
);

export const mockExamAnswers = pgTable(
  "mock_exam_answers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    attemptId: uuid("attempt_id")
      .notNull()
      .references(() => mockExamAttempts.id, { onDelete: "cascade" }),
    questionId: uuid("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    selectedOptionIndex: integer("selected_option_index"),
    essayText: text("essay_text"),
    isCorrect: boolean("is_correct"),
    scorePercent: integer("score_percent"),
    aiFeedback: text("ai_feedback"),
    answeredAt: timestamp("answered_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("mock_exam_answers_attempt_idx").on(table.attemptId)]
);
