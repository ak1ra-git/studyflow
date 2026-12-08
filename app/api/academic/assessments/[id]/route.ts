import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { assessments } from "@/lib/db/schema";
import { isValidUuid } from "@/lib/validation";

const updateAssessmentSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  assessmentType: z
    .enum(["exam", "assignment", "seminar", "project", "other"])
    .optional(),
  dueDate: z.string().optional().nullable(),
  topics: z.array(z.string().trim().min(1).max(120)).max(30).optional(),
  weight: z.string().trim().max(24).optional().nullable(),
  grade: z.string().trim().max(24).optional().nullable(),
  status: z.enum(["upcoming", "studying", "completed"]).optional(),
  notes: z.string().trim().max(1000).optional().nullable(),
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

  const parsed = updateAssessmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Dados inválidos." }, { status: 400 });
  }

  let parsedDueDate: Date | null | undefined = undefined;
  if (parsed.data.dueDate !== undefined) {
    if (!parsed.data.dueDate) {
      parsedDueDate = null;
    } else {
      const candidate = new Date(parsed.data.dueDate);
      parsedDueDate = Number.isNaN(candidate.getTime()) ? null : candidate;
    }
  }

  const db = getDb();
  const [updated] = await db
    .update(assessments)
    .set({
      ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
      ...(parsed.data.assessmentType !== undefined
        ? { assessmentType: parsed.data.assessmentType }
        : {}),
      ...(parsedDueDate !== undefined ? { dueDate: parsedDueDate } : {}),
      ...(parsed.data.topics !== undefined ? { topics: parsed.data.topics } : {}),
      ...(parsed.data.weight !== undefined
        ? { weight: parsed.data.weight || null }
        : {}),
      ...(parsed.data.grade !== undefined
        ? { grade: parsed.data.grade || null }
        : {}),
      ...(parsed.data.status !== undefined ? { status: parsed.data.status } : {}),
      ...(parsed.data.notes !== undefined
        ? { notes: parsed.data.notes || null }
        : {}),
      updatedAt: new Date(),
    })
    .where(and(eq(assessments.id, id), eq(assessments.profileId, profile.id)))
    .returning();

  if (!updated) {
    return NextResponse.json({ ok: false, error: "Avaliação não encontrada." }, { status: 404 });
  }

  return NextResponse.json({ ok: true, assessment: updated });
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
    .delete(assessments)
    .where(and(eq(assessments.id, id), eq(assessments.profileId, profile.id)))
    .returning({ id: assessments.id });

  if (!deleted) {
    return NextResponse.json({ ok: false, error: "Avaliação não encontrada." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
