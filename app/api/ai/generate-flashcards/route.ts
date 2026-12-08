import { and, eq, inArray } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  buildGenerateFlashcardsPrompt,
  generatedFlashcardsSchema,
} from "@/lib/ai/prompts";
import { AiConfigurationError, AiGenerationError } from "@/lib/ai/provider";
import { getAiProvider } from "@/lib/ai/registry";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import {
  aiGenerations,
  flashcardDecks,
  flashcards,
  materials,
  subjects,
} from "@/lib/db/schema";

export const maxDuration = 60;

const generateFlashcardsBodySchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  deckId: z.string().uuid().optional().nullable(),
  materialIds: z.array(z.string().uuid()).min(1).max(10),
  count: z.number().int().min(2).max(30).default(10),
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

  const parsed = generateFlashcardsBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Parâmetros inválidos para gerar flashcards." },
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

  const usable = materialRows
    .map((m) => ({
      id: m.id,
      title: m.title,
      subjectId: m.subjectId,
      text: (m.extractedText?.trim() || m.notes?.trim() || "").trim(),
    }))
    .filter((m) => m.text.length >= 20);

  if (usable.length === 0) {
    return NextResponse.json(
      {
        ok: false,
        error: "Nenhum material selecionado possui texto extraído suficiente.",
      },
      { status: 400 }
    );
  }

  const resolvedSubjectId = usable[0].subjectId ?? null;
  let subjectName: string | null = null;
  let subjectColor = "#8B5CF6";
  if (resolvedSubjectId) {
    const [sub] = await db
      .select({ name: subjects.name, color: subjects.color })
      .from(subjects)
      .where(
        and(eq(subjects.id, resolvedSubjectId), eq(subjects.profileId, profile.id))
      )
      .limit(1);
    if (sub) {
      subjectName = sub.name;
      subjectColor = sub.color;
    }
  }

  const combinedText = usable
    .map((m) => `### Material: ${m.title}\n${m.text}`)
    .join("\n\n");

  try {
    const provider = getAiProvider();
    const prompt = buildGenerateFlashcardsPrompt({
      course: profile.course,
      subjectName,
      materialTitles: usable.map((m) => m.title),
      combinedText,
      count: parsed.data.count,
    });

    const aiResult = await provider.generateJson(
      prompt,
      generatedFlashcardsSchema
    );

    const created = await db.transaction(async (tx) => {
      await tx.insert(aiGenerations).values({
        profileId: profile.id,
        subjectId: resolvedSubjectId,
        materialId: usable[0].id,
        provider: aiResult.meta.provider,
        model: aiResult.meta.model,
        taskType: "generate_flashcards",
        outputJson: aiResult.data as unknown as Record<string, unknown>,
        durationMs: aiResult.meta.durationMs,
      });

      let targetDeckId = parsed.data.deckId ?? null;
      if (targetDeckId) {
        const [existingDeck] = await tx
          .select({ id: flashcardDecks.id })
          .from(flashcardDecks)
          .where(
            and(
              eq(flashcardDecks.id, targetDeckId),
              eq(flashcardDecks.profileId, profile.id)
            )
          )
          .limit(1);
        if (!existingDeck) targetDeckId = null;
      }

      if (!targetDeckId) {
        const [newDeck] = await tx
          .insert(flashcardDecks)
          .values({
            profileId: profile.id,
            subjectId: resolvedSubjectId,
            title:
              parsed.data.title ||
              `Flashcards IA · ${subjectName ?? usable[0].title}`,
            description: `Gerado a partir de ${usable.map((u) => u.title).join(", ")}`,
            color: subjectColor,
          })
          .returning();
        targetDeckId = newDeck.id;
      }

      const insertedCards = await tx
        .insert(flashcards)
        .values(
          aiResult.data.flashcards.map((fc) => ({
            profileId: profile.id,
            deckId: targetDeckId!,
            materialId: usable[0].id,
            topic: fc.topic,
            front: fc.front,
            back: fc.back,
            complementaryNote: fc.complementaryNote ?? null,
            source: "ai" as const,
          }))
        )
        .returning();

      return { deckId: targetDeckId, count: insertedCards.length };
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
      error instanceof Error ? error.message : "Erro ao gerar flashcards.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
