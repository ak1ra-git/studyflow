import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { materials } from "@/lib/db/schema";
import { getStorageProvider } from "@/lib/storage";
import { isValidUuid } from "@/lib/validation";

const updateMaterialSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  category: z
    .enum([
      "pdf",
      "slides",
      "document",
      "exercise_list",
      "past_exam",
      "notes",
      "other",
    ])
    .optional(),
  semesterId: z.string().uuid().optional().nullable(),
  subjectId: z.string().uuid().optional().nullable(),
  assessmentId: z.string().uuid().optional().nullable(),
  notes: z.string().trim().max(4000).optional().nullable(),
  extractedText: z.string().trim().max(120_000).optional().nullable(),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ ok: false, error: "Não autenticado." }, { status: 401 });
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ ok: false, error: "ID inválido." }, { status: 400 });
  }

  const db = getDb();
  const [material] = await db
    .select()
    .from(materials)
    .where(and(eq(materials.id, id), eq(materials.profileId, profile.id)))
    .limit(1);

  if (!material) {
    return NextResponse.json({ ok: false, error: "Material não encontrado." }, { status: 404 });
  }

  return NextResponse.json({ ok: true, material });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ ok: false, error: "Não autenticado." }, { status: 401 });
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ ok: false, error: "ID inválido." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "JSON inválido." }, { status: 400 });
  }

  const parsed = updateMaterialSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Dados inválidos." }, { status: 400 });
  }

  const db = getDb();
  const [updated] = await db
    .update(materials)
    .set({
      ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
      ...(parsed.data.category !== undefined
        ? { category: parsed.data.category }
        : {}),
      ...(parsed.data.semesterId !== undefined
        ? { semesterId: parsed.data.semesterId || null }
        : {}),
      ...(parsed.data.subjectId !== undefined
        ? { subjectId: parsed.data.subjectId || null }
        : {}),
      ...(parsed.data.assessmentId !== undefined
        ? { assessmentId: parsed.data.assessmentId || null }
        : {}),
      ...(parsed.data.notes !== undefined
        ? { notes: parsed.data.notes || null }
        : {}),
      ...(parsed.data.extractedText !== undefined
        ? {
            extractedText: parsed.data.extractedText || null,
            extractionStatus: parsed.data.extractedText
              ? "completed"
              : "pending",
          }
        : {}),
      updatedAt: new Date(),
    })
    .where(and(eq(materials.id, id), eq(materials.profileId, profile.id)))
    .returning();

  if (!updated) {
    return NextResponse.json({ ok: false, error: "Material não encontrado." }, { status: 404 });
  }

  return NextResponse.json({ ok: true, material: updated });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ ok: false, error: "Não autenticado." }, { status: 401 });
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ ok: false, error: "ID inválido." }, { status: 400 });
  }

  const db = getDb();
  const [deleted] = await db
    .delete(materials)
    .where(and(eq(materials.id, id), eq(materials.profileId, profile.id)))
    .returning({ id: materials.id, storageKey: materials.storageKey });

  if (!deleted) {
    return NextResponse.json({ ok: false, error: "Material não encontrado." }, { status: 404 });
  }

  if (deleted.storageKey) {
    try {
      const storage = getStorageProvider();
      await storage.remove(deleted.storageKey);
    } catch (error) {
      console.warn("[materials/delete] Falha ao remover arquivo físico:", error);
    }
  }

  return NextResponse.json({ ok: true });
}
