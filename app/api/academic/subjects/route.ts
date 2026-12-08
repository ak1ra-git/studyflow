import { and, asc, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { semesters, subjects } from "@/lib/db/schema";
import { isValidUuid } from "@/lib/validation";

const createSubjectSchema = z.object({
  semesterId: z.string().uuid(),
  name: z.string().trim().min(2).max(100),
  code: z.string().trim().max(24).optional().nullable(),
  professor: z.string().trim().max(80).optional().nullable(),
  color: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).default("#3B82F6"),
  description: z.string().trim().max(500).optional().nullable(),
  progressPercent: z.number().int().min(0).max(100).default(0),
});

export async function GET(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ ok: false, error: "Não autenticado." }, { status: 401 });
  }

  const semesterId = request.nextUrl.searchParams.get("semesterId");
  const db = getDb();

  const rows = await db
    .select()
    .from(subjects)
    .where(
      semesterId && isValidUuid(semesterId)
        ? and(eq(subjects.profileId, profile.id), eq(subjects.semesterId, semesterId))
        : eq(subjects.profileId, profile.id)
    )
    .orderBy(asc(subjects.name));

  return NextResponse.json({ ok: true, subjects: rows });
}

export async function POST(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ ok: false, error: "Não autenticado." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "JSON inválido." }, { status: 400 });
  }

  const parsed = createSubjectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Dados da disciplina inválidos." },
      { status: 400 }
    );
  }

  const db = getDb();
  const [semester] = await db
    .select({ id: semesters.id })
    .from(semesters)
    .where(
      and(
        eq(semesters.id, parsed.data.semesterId),
        eq(semesters.profileId, profile.id)
      )
    )
    .limit(1);

  if (!semester) {
    return NextResponse.json(
      { ok: false, error: "Semestre não encontrado para este perfil." },
      { status: 404 }
    );
  }

  const [created] = await db
    .insert(subjects)
    .values({
      profileId: profile.id,
      semesterId: parsed.data.semesterId,
      name: parsed.data.name,
      code: parsed.data.code || null,
      professor: parsed.data.professor || null,
      color: parsed.data.color,
      description: parsed.data.description || null,
      progressPercent: parsed.data.progressPercent,
    })
    .returning();

  return NextResponse.json({ ok: true, subject: created }, { status: 201 });
}
