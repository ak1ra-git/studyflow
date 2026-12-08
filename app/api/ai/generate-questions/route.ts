import { and, eq, inArray } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  buildGenerateQuestionsPrompt,
  generatedQuestionsSchema,
} from "@/lib/ai/prompts";
import { AiConfigurationError, AiGenerationError } from "@/lib/ai/provider";
import { getAiProvider } from "@/lib/ai/registry";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import {
  aiGenerations,
  materials,
  mockExamAttempts,
  mockExamQuestions,
  mockExams,
  questions,
  subjects,
} from "@/lib/db/schema";

export const maxDuration = 60;

const generateQuestionsBodySchema = z.object({
  title: z.string().trim().min(2).max(140).optional(),
  subjectId: z.string().uuid().optional().nullable(),
  assessmentId: z.string().uuid().optional().nullable(),
  materialIds: z.array(z.string().uuid()).min(1).max(10),
  count: z.number().int().min(1).max(20).default(5),
  difficulty: z.enum(["easy", "medium", "hard", "mixed"]).default("mixed"),
  questionType: z
    .enum(["multiple_choice", "essay", "mixed"])
    .default("multiple_choice"),
  mode: z.enum(["study", "exam"]).default("study"),
  shuffleQuestions: z.boolean().default(true),
  timeLimitMinutes: z.number().int().min(1).max(240).optional().nullable(),
});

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

  const parsed = generateQuestionsBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Parâmetros inválidos para gerar simulado." },
      { status: 400 }
    );
  }

  const db = getDb();

  const materialRows = await db
    .select()
    .from(materials)
    .where(
      and(
        eq(materials.profileId, profile.id),
        inArray(materials.id, parsed.data.materialIds)
      )
    );

  if (materialRows.length === 0) {
    return NextResponse.json(
      { ok: false, error: "Materiais selecionados não encontrados." },
      { status: 404 }
    );
  }

  const usableTexts = materialRows
    .map((m) => ({
      id: m.id,
      title: m.title,
      text: (m.extractedText?.trim() || m.notes?.trim() || "").trim(),
      subjectId: m.subjectId,
    }))
    .filter((m) => m.text.length >= 20);

  if (usableTexts.length === 0) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Os materiais selecionados não possuem texto extraído suficiente.",
      },
      { status: 400 }
    );
  }

  const resolvedSubjectId =
    parsed.data.subjectId ?? usableTexts[0].subjectId ?? null;
  let subjectName: string | null = null;
  if (resolvedSubjectId) {
    const [sub] = await db
      .select({ name: subjects.name })
      .from(subjects)
      .where(
        and(eq(subjects.id, resolvedSubjectId), eq(subjects.profileId, profile.id))
      )
      .limit(1);
    subjectName = sub?.name ?? null;
  }

  const combinedText = usableTexts
    .map((m) => `### Material: ${m.title}\n${m.text}`)
    .join("\n\n");

  try {
    const provider = getAiProvider();
    const prompt = buildGenerateQuestionsPrompt({
      course: profile.course,
      subjectName,
      materialTitles: usableTexts.map((m) => m.title),
      combinedText,
      count: parsed.data.count,
      difficulty: parsed.data.difficulty,
      questionType: parsed.data.questionType,
    });

    const aiResult = await provider.generateJson(
      prompt,
      generatedQuestionsSchema
    );

    const primaryMaterialId = usableTexts[0].id;
    const examTitle =
      parsed.data.title ||
      `Simulado IA · ${subjectName ?? usableTexts[0].title}`;

    const created = await db.transaction(async (tx) => {
      await tx.insert(aiGenerations).values({
        profileId: profile.id,
        subjectId: resolvedSubjectId,
        materialId: primaryMaterialId,
        provider: aiResult.meta.provider,
        model: aiResult.meta.model,
        taskType: "generate_questions",
        outputJson: aiResult.data as unknown as Record<string, unknown>,
        durationMs: aiResult.meta.durationMs,
      });

      const insertedQuestions = await tx
        .insert(questions)
        .values(
          aiResult.data.questions.map((q) => ({
            profileId: profile.id,
            subjectId: resolvedSubjectId,
            materialId: primaryMaterialId,
            assessmentId: parsed.data.assessmentId ?? null,
            type: q.type,
            difficulty: q.difficulty,
            source: "ai" as const,
            topic: q.topic,
            prompt: q.prompt,
            options: q.type === "multiple_choice" ? q.options.slice(0, 5) : [],
            correctOptionIndex:
              q.type === "multiple_choice" ? (q.correctOptionIndex ?? 0) : null,
            expectedAnswer: q.expectedAnswer,
            explanation: q.explanation,
            complementaryNote: q.complementaryNote ?? null,
          }))
        )
        .returning();

      const [exam] = await tx
        .insert(mockExams)
        .values({
          profileId: profile.id,
          subjectId: resolvedSubjectId,
          assessmentId: parsed.data.assessmentId ?? null,
          title: examTitle,
          mode: parsed.data.mode,
          difficultyFilter: parsed.data.difficulty,
          shuffleQuestions: parsed.data.shuffleQuestions,
          timeLimitMinutes: parsed.data.timeLimitMinutes ?? null,
          questionCount: insertedQuestions.length,
        })
        .returning();

      await tx.insert(mockExamQuestions).values(
        insertedQuestions.map((q, idx) => ({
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
          totalCount: insertedQuestions.length,
        })
        .returning();

      return { exam, attempt, questionCount: insertedQuestions.length };
    });

    return NextResponse.json({ ok: true, ...created }, { status: 201 });
  } catch (error) {
    if (error instanceof AiConfigurationError) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: 503 }
      );
    }
    if (error instanceof AiGenerationError) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: 502 }
      );
    }
    const message =
      error instanceof Error ? error.message : "Erro ao gerar simulado.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
