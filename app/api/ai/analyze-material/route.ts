import { and, desc, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  buildAnalyzeMaterialPrompt,
  materialAnalysisSchema,
} from "@/lib/ai/prompts";
import { AiConfigurationError, AiGenerationError } from "@/lib/ai/provider";
import { getAiProvider } from "@/lib/ai/registry";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { aiGenerations, materials, subjects } from "@/lib/db/schema";
import { isValidUuid } from "@/lib/validation";

export const maxDuration = 60;

const analyzeSchema = z.object({
  materialId: z.string().uuid(),
});

export async function GET(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ ok: false, error: "Não autenticado." }, { status: 401 });
  }

  const materialId = request.nextUrl.searchParams.get("materialId");
  if (!materialId || !isValidUuid(materialId)) {
    return NextResponse.json({ ok: false, error: "materialId inválido." }, { status: 400 });
  }

  const db = getDb();
  const [latest] = await db
    .select()
    .from(aiGenerations)
    .where(
      and(
        eq(aiGenerations.profileId, profile.id),
        eq(aiGenerations.materialId, materialId),
        eq(aiGenerations.taskType, "analyze_material")
      )
    )
    .orderBy(desc(aiGenerations.createdAt))
    .limit(1);

  return NextResponse.json({ ok: true, analysis: latest ?? null });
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

  const parsed = analyzeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "materialId inválido." }, { status: 400 });
  }

  const db = getDb();
  const [row] = await db
    .select({
      material: materials,
      subjectName: subjects.name,
    })
    .from(materials)
    .leftJoin(subjects, eq(materials.subjectId, subjects.id))
    .where(
      and(
        eq(materials.id, parsed.data.materialId),
        eq(materials.profileId, profile.id)
      )
    )
    .limit(1);

  if (!row) {
    return NextResponse.json({ ok: false, error: "Material não encontrado." }, { status: 404 });
  }

  const text = row.material.extractedText?.trim() || row.material.notes?.trim();
  if (!text || text.length < 30) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Este material não possui texto suficiente extraído para análise. Envie um PDF/DOCX/TXT legível ou adicione anotações.",
      },
      { status: 400 }
    );
  }

  try {
    const provider = getAiProvider();
    const prompt = buildAnalyzeMaterialPrompt({
      course: profile.course,
      subjectName: row.subjectName,
      materialTitle: row.material.title,
      materialText: text,
    });

    const result = await provider.generateJson(prompt, materialAnalysisSchema);

    const [saved] = await db
      .insert(aiGenerations)
      .values({
        profileId: profile.id,
        subjectId: row.material.subjectId,
        materialId: row.material.id,
        provider: result.meta.provider,
        model: result.meta.model,
        taskType: "analyze_material",
        outputJson: result.data as unknown as Record<string, unknown>,
        durationMs: result.meta.durationMs,
      })
      .returning();

    return NextResponse.json({ ok: true, analysis: saved });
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
      error instanceof Error ? error.message : "Erro ao analisar material.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
