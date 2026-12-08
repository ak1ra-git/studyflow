import {
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { assessments, semesters, subjects } from "./academic";
import { profiles } from "./auth";

export const materialCategoryEnum = pgEnum("material_category", [
  "pdf",
  "slides",
  "document",
  "exercise_list",
  "past_exam",
  "notes",
  "other",
]);

export const extractionStatusEnum = pgEnum("extraction_status", [
  "pending",
  "completed",
  "unsupported",
  "failed",
]);

/**
 * Biblioteca centralizada de materiais acadêmicos (PDFs, slides, Word, provas, anotações)
 * com texto extraído armazenado no PostgreSQL para consulta e uso pela IA.
 */
export const materials = pgTable(
  "materials",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    profileId: uuid("profile_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    semesterId: uuid("semester_id").references(() => semesters.id, {
      onDelete: "set null",
    }),
    subjectId: uuid("subject_id").references(() => subjects.id, {
      onDelete: "set null",
    }),
    assessmentId: uuid("assessment_id").references(() => assessments.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    category: materialCategoryEnum("category").default("pdf").notNull(),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    fileSize: integer("file_size").default(0).notNull(),
    storageKey: text("storage_key"),
    extractedText: text("extracted_text"),
    extractionStatus: extractionStatusEnum("extraction_status")
      .default("pending")
      .notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("materials_profile_idx").on(table.profileId),
    index("materials_subject_idx").on(table.subjectId),
    index("materials_assessment_idx").on(table.assessmentId),
  ]
);

/**
 * Armazenamento persistente de binários em PostgreSQL para ambientes serverless (ex.: Vercel + Neon),
 * onde o sistema de arquivos local não é persistente.
 */
export const materialFiles = pgTable("material_files", {
  key: text("key").primaryKey(),
  mimeType: text("mime_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  dataBase64: text("data_base64").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});
