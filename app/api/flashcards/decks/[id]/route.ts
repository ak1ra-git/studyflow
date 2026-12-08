import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { flashcardDecks } from "@/lib/db/schema";
import { getDeckDetail } from "@/lib/flashcards/queries";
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

  const detail = await getDeckDetail(profile.id, id);
  if (!detail) {
    return NextResponse.json({ ok: false, error: "Deck não encontrado." }, { status: 404 });
  }

  return NextResponse.json({ ok: true, ...detail });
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
    .delete(flashcardDecks)
    .where(and(eq(flashcardDecks.id, id), eq(flashcardDecks.profileId, profile.id)))
    .returning({ id: flashcardDecks.id });

  if (!deleted) {
    return NextResponse.json({ ok: false, error: "Deck não encontrado." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
