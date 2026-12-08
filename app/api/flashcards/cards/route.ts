import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { flashcardDecks, flashcards } from "@/lib/db/schema";

const createCardSchema = z.object({
  deckId: z.string().uuid(),
  topic: z.string().trim().min(1).max(120).default("Geral"),
  front: z.string().trim().min(2).max(2000),
  back: z.string().trim().min(2).max(4000),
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

  const parsed = createCardSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Dados do cartão inválidos." }, { status: 400 });
  }

  const db = getDb();
  const [deck] = await db
    .select({ id: flashcardDecks.id })
    .from(flashcardDecks)
    .where(
      and(
        eq(flashcardDecks.id, parsed.data.deckId),
        eq(flashcardDecks.profileId, profile.id)
      )
    )
    .limit(1);

  if (!deck) {
    return NextResponse.json({ ok: false, error: "Baralho não encontrado." }, { status: 404 });
  }

  const [card] = await db
    .insert(flashcards)
    .values({
      profileId: profile.id,
      deckId: deck.id,
      topic: parsed.data.topic,
      front: parsed.data.front,
      back: parsed.data.back,
      source: "manual",
    })
    .returning();

  await db
    .update(flashcardDecks)
    .set({ updatedAt: new Date() })
    .where(eq(flashcardDecks.id, deck.id));

  return NextResponse.json({ ok: true, card }, { status: 201 });
}
