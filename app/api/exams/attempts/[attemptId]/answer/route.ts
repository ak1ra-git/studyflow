import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { buildGradeEssayPrompt, essayGradingSchema } from "@/lib/ai/prompts";
import { getAiProvider } from "@/lib/ai/registry";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { mockExamAnswers, mockExamAttempts, questions } from "@/lib/db/schema";
import { isValidUuid } from "@/lib/validation";

const answerSchema = z.object({
  questionId: z.string().uuid(),
  selectedOptionIndex: z.number().int().min(0).max(4).optional().nullable(),
  essayText: z.string().trim().max(5000).optional().nullable(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ attemptId: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ ok: false, error: "Não autenticado." }, { status: 401 });
  }

  const { attemptId } = await context.params;
  if (!isValidUuid(attemptId)) {
    return NextResponse.json({ ok: false, error: "ID inválido." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "JSON inválido." }, { status: 400 });
  }

  const parsed = answerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Resposta inválida." }, { status: 400 });
  }

  const db = getDb();
  const [attempt] = await db
    .select()
    .from(mockExamAttempts)
    .where(
      and(
        eq(mockExamAttempts.id, attemptId),
        eq(mockExamAttempts.profileId, profile.id)
      )
    )
    .limit(1);

  if (!attempt || attempt.status === "completed") {
    return NextResponse.json(
      { ok: false, error: "Tentativa não encontrada ou já finalizada." },
      { status: 400 }
    );
  }

  const [question] = await db
    .select()
    .from(questions)
    .where(
      and(
        eq(questions.id, parsed.data.questionId),
        eq(questions.profileId, profile.id)
      )
    )
    .limit(1);

  if (!question) {
    return NextResponse.json({ ok: false, error: "Questão não encontrada." }, { status: 404 });
  }

  let isCorrect: boolean | null = null;
  let scorePercent: number | null = null;
  let aiFeedback: string | null = null;

  if (question.type === "multiple_choice") {
    if (
      parsed.data.selectedOptionIndex !== undefined &&
      parsed.data.selectedOptionIndex !== null
    ) {
      isCorrect =
        parsed.data.selectedOptionIndex === question.correctOptionIndex;
      scorePercent = isCorrect ? 100 : 0;
    }
  } else if (
    attempt.mode === "study" &&
    parsed.data.essayText &&
    parsed.data.essayText.length > 0
  ) {
    try {
      const provider = getAiProvider();
      if (provider.isConfigured()) {
        const graded = await provider.generateJson(
          buildGradeEssayPrompt({
            course: profile.course,
            questionPrompt: question.prompt,
            expectedAnswer: question.expectedAnswer,
            studentAnswer: parsed.data.essayText,
          }),
          essayGradingSchema
        );
        isCorrect = graded.data.isCorrect;
        scorePercent = Math.round(graded.data.scorePercent);
        aiFeedback = graded.data.feedback;
      }
    } catch {
      // fallback: mantém resposta registrada sem bloquear o usuário
    }
  }

  const [existing] = await db
    .select({ id: mockExamAnswers.id })
    .from(mockExamAnswers)
    .where(
      and(
        eq(mockExamAnswers.attemptId, attempt.id),
        eq(mockExamAnswers.questionId, question.id)
      )
    )
    .limit(1);

  const [savedAnswer] = existing
    ? await db
        .update(mockExamAnswers)
        .set({
          selectedOptionIndex: parsed.data.selectedOptionIndex ?? null,
          essayText: parsed.data.essayText ?? null,
          isCorrect,
          scorePercent,
          aiFeedback,
          answeredAt: new Date(),
        })
        .where(eq(mockExamAnswers.id, existing.id))
        .returning()
    : await db
        .insert(mockExamAnswers)
        .values({
          attemptId: attempt.id,
          questionId: question.id,
          selectedOptionIndex: parsed.data.selectedOptionIndex ?? null,
          essayText: parsed.data.essayText ?? null,
          isCorrect,
          scorePercent,
          aiFeedback,
        })
        .returning();

  return NextResponse.json({
    ok: true,
    answer: savedAnswer,
    ...(attempt.mode === "study"
      ? {
          feedback: {
            isCorrect,
            scorePercent,
            aiFeedback,
            correctOptionIndex: question.correctOptionIndex,
            expectedAnswer: question.expectedAnswer,
            explanation: question.explanation,
            complementaryNote: question.complementaryNote,
          },
        }
      : {}),
  });
}
