import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { mockExams } from "@/lib/db/schema";
import { getExamRunnerData } from "@/lib/exams/queries";
import { isValidUuid } from "@/lib/validation";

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

  const data = await getExamRunnerData(profile.id, id);
  if (!data) {
    return NextResponse.json({ ok: false, error: "Simulado não encontrado." }, { status: 404 });
  }

  return NextResponse.json({ ok: true, ...data });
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
    .delete(mockExams)
    .where(and(eq(mockExams.id, id), eq(mockExams.profileId, profile.id)))
    .returning({ id: mockExams.id });

  if (!deleted) {
    return NextResponse.json({ ok: false, error: "Simulado não encontrado." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
