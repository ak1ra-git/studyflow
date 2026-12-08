import { and, desc, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { questions, subjects } from "@/lib/db/schema";
import { isValidUuid } from "@/lib/validation";

const createQuestionSchema = z.object({
  subjectId: z.string().uuid().optional().nullable(),
  type: z.enum(["multiple_choice", "essay"]).default("multiple_choice"),
  difficulty: z.enum(["easy", "medium", "hard"]).default("medium"),
  topic: z.string().trim().min(2).max(120),
  prompt: z.string().trim().min(5).max(3000),
  options: z.array(z.string().trim().min(1)).max(5).default([]),
  correctOptionIndex: z.number().int().min(0).max(4).nullable().default(0),
  expectedAnswer: z.string().trim().min(1).max(3000),
  explanation: z.string().trim().min(3).max(3000),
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
    .from(questions)
    .where(
      subjectId && isValidUuid(subjectId)
        ? and(eq(questions.profileId, profile.id), eq(questions.subjectId, subjectId))
        : eq(questions.profileId, profile.id)
    )
    .orderBy(desc(questions.createdAt));

  return NextResponse.json({ ok: true, questions: rows });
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

  const parsed = createQuestionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Dados da questão inválidos." },
      { status: 400 }
    );
  }

  if (
    parsed.data.type === "multiple_choice" &&
    (parsed.data.options.length < 2 ||
      parsed.data.correctOptionIndex === null ||
      parsed.data.correctOptionIndex >= parsed.data.options.length)
  ) {
    return NextResponse.json(
      { ok: false, error: "Questões objetivas exigem ao menos 2 alternativas e índice correto válido." },
      { status: 400 }
    );
  }

  const db = getDb();
  if (parsed.data.subjectId) {
    const [sub] = await db
      .select({ id: subjects.id })
      .from(subjects)
      .where(
        and(
          eq(subjects.id, parsed.data.subjectId),
          eq(subjects.profileId, profile.id)
        )
      )
      .limit(1);
    if (!sub) {
      return NextResponse.json({ ok: false, error: "Disciplina não encontrada." }, { status: 404 });
    }
  }

  const [created] = await db
    .insert(questions)
    .values({
      profileId: profile.id,
      subjectId: parsed.data.subjectId ?? null,
      type: parsed.data.type,
      difficulty: parsed.data.difficulty,
      source: "manual",
      topic: parsed.data.topic,
      prompt: parsed.data.prompt,
      options: parsed.data.type === "multiple_choice" ? parsed.data.options : [],
      correctOptionIndex:
        parsed.data.type === "multiple_choice"
          ? parsed.data.correctOptionIndex
          : null,
      expectedAnswer: parsed.data.expectedAnswer,
      explanation: parsed.data.explanation,
    })
    .returning();

  return NextResponse.json({ ok: true, question: created }, { status: 201 });
}
