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
import { profiles } from "./auth";

export const semesterTypeEnum = pgEnum("semester_type", [
  "academic",
  "independent",
]);

export const assessmentTypeEnum = pgEnum("assessment_type", [
  "exam",
  "assignment",
  "seminar",
  "project",
  "other",
]);

export const assessmentStatusEnum = pgEnum("assessment_status", [
  "upcoming",
  "studying",
  "completed",
]);

/**
 * Períodos acadêmicos (ex.: 2026.2) ou trilhas independentes de estudo,
 * garantindo que o histórico de períodos anteriores fique separado.
 */
export const semesters = pgTable(
  "semesters",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    academicYear: integer("academic_year").notNull(),
    name: text("name").notNull(),
    type: semesterTypeEnum("type").default("academic").notNull(),
    isCurrent: boolean("is_current").default(false).notNull(),
    startDate: timestamp("start_date", { withTimezone: true }),
    endDate: timestamp("end_date", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("semesters_profile_idx").on(table.profileId)]
);

/**
 * Disciplinas ou tópicos de estudo dentro de um semestre/trilha.
 */
export const subjects = pgTable(
  "subjects",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    semesterId: uuid("semester_id")
      .notNull()
      .references(() => semesters.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    code: text("code"),
    professor: text("professor"),
    color: text("color").default("#3B82F6").notNull(),
    description: text("description"),
    progressPercent: integer("progress_percent").default(0).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("subjects_profile_idx").on(table.profileId),
    index("subjects_semester_idx").on(table.semesterId),
  ]
);

/**
 * Avaliações (provas, trabalhos, seminários e entregas) de cada disciplina.
 */
export const assessments = pgTable(
  "assessments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    assessmentType: assessmentTypeEnum("assessment_type")
      .default("exam")
      .notNull(),
    dueDate: timestamp("due_date", { withTimezone: true }),
    topics: jsonb("topics").$type<string[]>().default([]).notNull(),
    weight: text("weight"),
    grade: text("grade"),
    status: assessmentStatusEnum("status").default("upcoming").notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("assessments_profile_idx").on(table.profileId),
    index("assessments_subject_idx").on(table.subjectId),
    index("assessments_due_date_idx").on(table.dueDate),
  ]
);
