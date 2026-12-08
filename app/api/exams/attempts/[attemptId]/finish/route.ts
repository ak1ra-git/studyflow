import { and, asc, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { buildGradeEssayPrompt, essayGradingSchema } from "@/lib/ai/prompts";
import { getAiProvider } from "@/lib/ai/registry";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import {
  mockExamAnswers,
  mockExamAttempts,
  mockExamQuestions,
  questions,
} from "@/lib/db/schema";
import { isValidUuid } from "@/lib/validation";

export const maxDuration = 60;

const finishSchema = z.object({
  durationSeconds: z.number().int().min(0).max(86400).default(0),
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

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const parsed = finishSchema.safeParse(body);
  const durationSeconds = parsed.success ? parsed.data.durationSeconds : 0;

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

  if (!attempt) {
    return NextResponse.json({ ok: false, error: "Tentativa não encontrada." }, { status: 404 });
  }

  const [examQuestionsRows, existingAnswers] = await Promise.all([
    db
      .select({ question: questions })
      .from(mockExamQuestions)
      .innerJoin(questions, eq(mockExamQuestions.questionId, questions.id))
      .where(eq(mockExamQuestions.mockExamId, attempt.mockExamId))
      .orderBy(asc(mockExamQuestions.orderIndex)),
    db
      .select()
      .from(mockExamAnswers)
      .where(eq(mockExamAnswers.attemptId, attempt.id)),
  ]);

  const answerMap = new Map(existingAnswers.map((a) => [a.questionId, a]));

  let aiProvider = null;
  try {
    const candidate = getAiProvider();
    if (candidate.isConfigured()) aiProvider = candidate;
  } catch {
    aiProvider = null;
  }

  let totalScoreSum = 0;
  let correctCount = 0;

  for (const { question } of examQuestionsRows) {
    const ans = answerMap.get(question.id);
    if (!ans) continue;

    if (question.type === "multiple_choice") {
      const isCorrect =
        ans.selectedOptionIndex !== null &&
        ans.selectedOptionIndex === question.correctOptionIndex;
      const score = isCorrect ? 100 : 0;

      if (ans.isCorrect !== isCorrect || ans.scorePercent !== score) {
        await db
          .update(mockExamAnswers)
          .set({ isCorrect, scorePercent: score })
          .where(eq(mockExamAnswers.id, ans.id));
      }

      if (isCorrect) correctCount += 1;
      totalScoreSum += score;
    } else if (ans.essayText?.trim()) {
      if (ans.scorePercent !== null) {
        if (ans.isCorrect) correctCount += 1;
        totalScoreSum += ans.scorePercent;
      } else if (aiProvider) {
        try {
          const graded = await aiProvider.generateJson(
            buildGradeEssayPrompt({
              course: profile.course,
              questionPrompt: question.prompt,
              expectedAnswer: question.expectedAnswer,
              studentAnswer: ans.essayText,
            }),
            essayGradingSchema
          );
          const score = Math.round(graded.data.scorePercent);
          await db
            .update(mockExamAnswers)
            .set({
              isCorrect: graded.data.isCorrect,
              scorePercent: score,
              aiFeedback: graded.data.feedback,
            })
            .where(eq(mockExamAnswers.id, ans.id));
          if (graded.data.isCorrect) correctCount += 1;
          totalScoreSum += score;
        } catch {
          // Sem bloqueio se Gemini falhar na correção
        }
      }
    }
  }

  const totalCount = examQuestionsRows.length;
  const finalScorePercent =
    totalCount > 0 ? Math.round(totalScoreSum / totalCount) : 0;

  const [completedAttempt] = await db
    .update(mockExamAttempts)
    .set({
      status: "completed",
      completedAt: new Date(),
      durationSeconds,
      scorePercent: finalScorePercent,
      correctCount,
      totalCount,
    })
    .where(eq(mockExamAttempts.id, attempt.id))
    .returning();

  return NextResponse.json({ ok: true, attempt: completedAttempt });
}
