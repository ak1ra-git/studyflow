import { asc, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDb } from "@/lib/db/client";
import { appSettings, profiles } from "@/lib/db/schema";
import {
  SESSION_COOKIE_NAME,
  SESSION_VERSION_SETTING_KEY,
  verifySessionToken,
} from "./session-token";

export interface CurrentProfile {
  id: string;
  slug: string;
  name: string;
  course: string;
  accent: "blue" | "violet";
  dailyGoalMinutes: number;
}

export async function getCurrentSessionVersion(): Promise<number> {
  const db = getDb();
  const [row] = await db
    .select({ value: appSettings.value })
    .from(appSettings)
    .where(eq(appSettings.key, SESSION_VERSION_SETTING_KEY))
    .limit(1);

  if (!row) return 1;
  const parsed = Number(row.value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
}

export const getCurrentProfile = cache(
  async (): Promise<CurrentProfile | null> => {
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    const session = await verifySessionToken(rawToken);

    if (!session) {
      return null;
    }

    const db = getDb();
    const [[profile], currentVersion] = await Promise.all([
      db
        .select({
          id: profiles.id,
          slug: profiles.slug,
          name: profiles.name,
          course: profiles.course,
          accent: profiles.accent,
          dailyGoalMinutes: profiles.dailyGoalMinutes,
        })
        .from(profiles)
        .where(eq(profiles.id, session.profileId))
        .limit(1),
      getCurrentSessionVersion(),
    ]);

    if (!profile || session.sv !== currentVersion) {
      return null;
    }

    return profile;
  }
);

export async function requireProfile(): Promise<CurrentProfile> {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/entrar");
  }
  return profile;
}

export async function getAllProfiles(): Promise<CurrentProfile[]> {
  const db = getDb();
  return db
    .select({
      id: profiles.id,
      slug: profiles.slug,
      name: profiles.name,
      course: profiles.course,
      accent: profiles.accent,
      dailyGoalMinutes: profiles.dailyGoalMinutes,
    })
    .from(profiles)
    .orderBy(asc(profiles.createdAt));
}
