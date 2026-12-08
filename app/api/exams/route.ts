import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import {
  mockExamAttempts,
  mockExamQuestions,
  mockExams,
  questions,
} from "@/lib/db/schema";
import { getExamsHubData } from "@/lib/exams/queries";

const createExamSchema = z.object({
  title: z.string().trim().min(2).max(140),
  subjectId: z.string().uuid().optional().nullable(),
  mode: z.enum(["study", "exam"]).default("study"),
  difficulty: z.enum(["easy", "medium", "hard", "mixed"]).default("mixed"),
  questionCount: z.number().int().min(1).max(50).default(10),
  shuffleQuestions: z.boolean().default(true),
  timeLimitMinutes: z.number().int().min(1).max(240).optional().nullable(),
});

function shuffleArray<T>(list: T[]): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export async function GET() {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ ok: false, error: "Não autenticado." }, { status: 401 });
  }

  const data = await getExamsHubData(profile.id);
  return NextResponse.json({ ok: true, ...data });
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

  const parsed = createExamSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Configuração do simulado inválida." },
      { status: 400 }
    );
  }

  const db = getDb();
  const conditions = [eq(questions.profileId, profile.id)];
  if (parsed.data.subjectId) {
    conditions.push(eq(questions.subjectId, parsed.data.subjectId));
  }
  if (parsed.data.difficulty !== "mixed") {
    conditions.push(eq(questions.difficulty, parsed.data.difficulty));
  }

  const available = await db
    .select()
    .from(questions)
    .where(and(...conditions));

  if (available.length === 0) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Nenhuma questão encontrada com esses filtros. Adicione questões manualmente ou gere com IA.",
      },
      { status: 400 }
    );
  }

  const pool = parsed.data.shuffleQuestions
    ? shuffleArray(available)
    : available;
  const selected = pool.slice(0, parsed.data.questionCount);

  const created = await db.transaction(async (tx) => {
    const [exam] = await tx
      .insert(mockExams)
      .values({
        profileId: profile.id,
        subjectId: parsed.data.subjectId ?? null,
        title: parsed.data.title,
        mode: parsed.data.mode,
        difficultyFilter: parsed.data.difficulty,
        shuffleQuestions: parsed.data.shuffleQuestions,
        timeLimitMinutes: parsed.data.timeLimitMinutes ?? null,
        questionCount: selected.length,
      })
      .returning();

    await tx.insert(mockExamQuestions).values(
      selected.map((q, idx) => ({
        mockExamId: exam.id,
        questionId: q.id,
        orderIndex: idx,
      }))
    );

    const [attempt] = await tx
      .insert(mockExamAttempts)
      .values({
        profileId: profile.id,
        mockExamId: exam.id,
        mode: parsed.data.mode,
        status: "in_progress",
        totalCount: selected.length,
      })
      .returning();

    return { exam, attempt };
  });

  return NextResponse.json({ ok: true, ...created }, { status: 201 });
}
