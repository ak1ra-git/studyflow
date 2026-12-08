import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { mockExamAttempts, mockExams } from "@/lib/db/schema";
import { isValidUuid } from "@/lib/validation";

const startAttemptSchema = z.object({
  mode: z.enum(["study", "exam"]).optional(),
});

export async function POST(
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

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const parsed = startAttemptSchema.safeParse(body);

  const db = getDb();
  const [exam] = await db
    .select()
    .from(mockExams)
    .where(and(eq(mockExams.id, id), eq(mockExams.profileId, profile.id)))
    .limit(1);

  if (!exam) {
    return NextResponse.json({ ok: false, error: "Simulado não encontrado." }, { status: 404 });
  }

  const [attempt] = await db
    .insert(mockExamAttempts)
    .values({
      profileId: profile.id,
      mockExamId: exam.id,
      mode: parsed.success && parsed.data.mode ? parsed.data.mode : exam.mode,
      status: "in_progress",
      totalCount: exam.questionCount,
    })
    .returning();

  return NextResponse.json({ ok: true, attempt }, { status: 201 });
}
