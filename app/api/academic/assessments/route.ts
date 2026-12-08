import { and, asc, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { assessments, subjects } from "@/lib/db/schema";
import { isValidUuid } from "@/lib/validation";

const createAssessmentSchema = z.object({
  subjectId: z.string().uuid(),
  title: z.string().trim().min(2).max(120),
  assessmentType: z
    .enum(["exam", "assignment", "seminar", "project", "other"])
    .default("exam"),
  dueDate: z.string().optional().nullable(),
  topics: z.array(z.string().trim().min(1).max(120)).max(30).default([]),
  weight: z.string().trim().max(24).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export async function GET(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ ok: false, error: "Não autenticado." }, { status: 401 });
  }

  const subjectId = request.nextUrl.searchParams.get("subjectId");
  const db = getDb();

  const rows = await db
    .select()
    .from(assessments)
    .where(
      subjectId && isValidUuid(subjectId)
        ? and(
            eq(assessments.profileId, profile.id),
            eq(assessments.subjectId, subjectId)
          )
        : eq(assessments.profileId, profile.id)
    )
    .orderBy(asc(assessments.dueDate));

  return NextResponse.json({ ok: true, assessments: rows });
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

  const parsed = createAssessmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Dados da avaliação inválidos." },
      { status: 400 }
    );
  }

  const db = getDb();
  const [subject] = await db
    .select({ id: subjects.id })
    .from(subjects)
    .where(
      and(
        eq(subjects.id, parsed.data.subjectId),
        eq(subjects.profileId, profile.id)
      )
    )
    .limit(1);

  if (!subject) {
    return NextResponse.json(
      { ok: false, error: "Disciplina não encontrada para este perfil." },
      { status: 404 }
    );
  }

  let parsedDueDate: Date | null = null;
  if (parsed.data.dueDate) {
    const candidate = new Date(parsed.data.dueDate);
    if (!Number.isNaN(candidate.getTime())) {
      parsedDueDate = candidate;
    }
  }

  const [created] = await db
    .insert(assessments)
    .values({
      profileId: profile.id,
      subjectId: parsed.data.subjectId,
      title: parsed.data.title,
      assessmentType: parsed.data.assessmentType,
      dueDate: parsedDueDate,
      topics: parsed.data.topics,
      weight: parsed.data.weight || null,
      notes: parsed.data.notes || null,
    })
    .returning();

  return NextResponse.json({ ok: true, assessment: created }, { status: 201 });
}
