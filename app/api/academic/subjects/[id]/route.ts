import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { subjects } from "@/lib/db/schema";
import { isValidUuid } from "@/lib/validation";

const updateSubjectSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  code: z.string().trim().max(24).optional().nullable(),
  professor: z.string().trim().max(80).optional().nullable(),
  color: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  description: z.string().trim().max(500).optional().nullable(),
  progressPercent: z.number().int().min(0).max(100).optional(),
});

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

  const parsed = updateSubjectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Dados inválidos." }, { status: 400 });
  }

  const db = getDb();
  const [updated] = await db
    .update(subjects)
    .set({
      ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
      ...(parsed.data.code !== undefined ? { code: parsed.data.code || null } : {}),
      ...(parsed.data.professor !== undefined
        ? { professor: parsed.data.professor || null }
        : {}),
      ...(parsed.data.color !== undefined ? { color: parsed.data.color } : {}),
      ...(parsed.data.description !== undefined
        ? { description: parsed.data.description || null }
        : {}),
      ...(parsed.data.progressPercent !== undefined
        ? { progressPercent: parsed.data.progressPercent }
        : {}),
      updatedAt: new Date(),
    })
    .where(and(eq(subjects.id, id), eq(subjects.profileId, profile.id)))
    .returning();

  if (!updated) {
    return NextResponse.json({ ok: false, error: "Disciplina não encontrada." }, { status: 404 });
  }

  return NextResponse.json({ ok: true, subject: updated });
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
    .delete(subjects)
    .where(and(eq(subjects.id, id), eq(subjects.profileId, profile.id)))
    .returning({ id: subjects.id });

  if (!deleted) {
    return NextResponse.json({ ok: false, error: "Disciplina não encontrada." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
