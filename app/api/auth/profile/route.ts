import { eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { profiles } from "@/lib/db/schema";

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(60),
  course: z.string().trim().min(2).max(80),
  dailyGoalMinutes: z.number().int().min(10).max(600),
});

const createProfileSchema = z.object({
  name: z.string().trim().min(2).max(60),
  course: z.string().trim().min(2).max(80),
  accent: z.enum(["blue", "violet"]).default("blue"),
});

function buildSlug(name: string, course: string): string {
  const base = `${name}-${course}`
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || "perfil"}-${suffix}`;
}

export async function GET() {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ ok: false, error: "Não autenticado." }, { status: 401 });
  }
  return NextResponse.json(
    { ok: true, profile },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "JSON inválido." }, { status: 400 });
  }

  const parsed = createProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Preencha nome e curso corretamente." },
      { status: 400 }
    );
  }

  const db = getDb();
  const [created] = await db
    .insert(profiles)
    .values({
      slug: buildSlug(parsed.data.name, parsed.data.course),
      name: parsed.data.name,
      course: parsed.data.course,
      accent: parsed.data.accent,
      dailyGoalMinutes: 60,
    })
    .returning({
      id: profiles.id,
      slug: profiles.slug,
      name: profiles.name,
      course: profiles.course,
      accent: profiles.accent,
      dailyGoalMinutes: profiles.dailyGoalMinutes,
    });

  return NextResponse.json({ ok: true, profile: created }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const current = await getCurrentProfile();
  if (!current) {
    return NextResponse.json({ ok: false, error: "Não autenticado." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "JSON inválido." }, { status: 400 });
  }

  const parsedProfile = updateProfileSchema.safeParse(body);
  if (!parsedProfile.success) {
    return NextResponse.json(
      { ok: false, error: "Verifique nome, curso e meta diária." },
      { status: 400 }
    );
  }

  const db = getDb();
  const [updated] = await db
    .update(profiles)
    .set({
      name: parsedProfile.data.name,
      course: parsedProfile.data.course,
      dailyGoalMinutes: parsedProfile.data.dailyGoalMinutes,
      updatedAt: new Date(),
    })
    .where(eq(profiles.id, current.id))
    .returning({
      id: profiles.id,
      slug: profiles.slug,
      name: profiles.name,
      course: profiles.course,
      accent: profiles.accent,
      dailyGoalMinutes: profiles.dailyGoalMinutes,
    });

  return NextResponse.json({ ok: true, profile: updated });
}
