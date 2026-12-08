import {
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const profileAccentEnum = pgEnum("profile_accent", ["blue", "violet"]);

/**
 * Perfis de estudo isolados por pessoa/curso (ex.: Engenharia de Software e Biomedicina).
 */
export const profiles = pgTable("profiles", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  course: text("course").notNull(),
  accent: profileAccentEnum("accent").default("blue").notNull(),
  dailyGoalMinutes: integer("daily_goal_minutes").default(60).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

/**
 * Configurações globais da aplicação (ex.: `session_version`).
 */
export const appSettings = pgTable("app_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});
