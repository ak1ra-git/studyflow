import {
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { subjects } from "./academic";
import { profiles } from "./auth";
import { materials } from "./library";

export const aiTaskTypeEnum = pgEnum("ai_task_type", [
  "analyze_material",
  "generate_questions",
  "generate_flashcards",
  "grade_essay",
]);

/**
 * Histórico e auditoria de gerações de IA por perfil, provedor e material.
 */
export const aiGenerations = pgTable(
  "ai_generations",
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
    provider: text("provider").notNull(),
    model: text("model").notNull(),
    taskType: aiTaskTypeEnum("task_type").notNull(),
    outputJson: jsonb("output_json").$type<Record<string, unknown>>().notNull(),
    durationMs: integer("duration_ms").default(0).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("ai_generations_profile_idx").on(table.profileId),
    index("ai_generations_material_idx").on(table.materialId),
  ]
);
