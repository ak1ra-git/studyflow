import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { semesters } from "@/lib/db/schema";
import { isValidUuid } from "@/lib/validation";

const updateSemesterSchema = z.object({
  academicYear: z.number().int().min(2000).max(2100).optional(),
  name: z.string().trim().min(2).max(80).optional(),
  type: z.enum(["academic", "independent"]).optional(),
  isCurrent: z.boolean().optional(),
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

  const parsed = updateSemesterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Dados inválidos." }, { status: 400 });
  }

  const db = getDb();

  const updated = await db.transaction(async (tx) => {
    if (parsed.data.isCurrent) {
      await tx
        .update(semesters)
        .set({ isCurrent: false, updatedAt: new Date() })
        .where(eq(semesters.profileId, profile.id));
    }

    const [row] = await tx
      .update(semesters)
      .set({
        ...(parsed.data.academicYear !== undefined
          ? { academicYear: parsed.data.academicYear }
          : {}),
        ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
        ...(parsed.data.type !== undefined ? { type: parsed.data.type } : {}),
        ...(parsed.data.isCurrent !== undefined
          ? { isCurrent: parsed.data.isCurrent }
          : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(semesters.id, id), eq(semesters.profileId, profile.id)))
      .returning();

    return row;
  });

  if (!updated) {
    return NextResponse.json({ ok: false, error: "Semestre não encontrado." }, { status: 404 });
  }

  return NextResponse.json({ ok: true, semester: updated });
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
    .delete(semesters)
    .where(and(eq(semesters.id, id), eq(semesters.profileId, profile.id)))
    .returning({ id: semesters.id });

  if (!deleted) {
    return NextResponse.json({ ok: false, error: "Semestre não encontrado." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
