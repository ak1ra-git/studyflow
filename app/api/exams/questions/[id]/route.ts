import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { questions } from "@/lib/db/schema";
import { isValidUuid } from "@/lib/validation";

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
    .delete(questions)
    .where(and(eq(questions.id, id), eq(questions.profileId, profile.id)))
    .returning({ id: questions.id });

  if (!deleted) {
    return NextResponse.json({ ok: false, error: "Questão não encontrada." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
