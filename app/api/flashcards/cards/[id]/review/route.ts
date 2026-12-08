import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { flashcardReviews, flashcards } from "@/lib/db/schema";
import { computeNextReview } from "@/lib/flashcards/spaced-repetition";
import { isValidUuid } from "@/lib/validation";

const reviewSchema = z.object({
  rating: z.enum(["dont_know", "doubt", "know"]),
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "JSON inválido." }, { status: 400 });
  }

  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Avaliação inválida." }, { status: 400 });
  }

  const db = getDb();
  const [card] = await db
    .select()
    .from(flashcards)
    .where(and(eq(flashcards.id, id), eq(flashcards.profileId, profile.id)))
    .limit(1);

  if (!card) {
    return NextResponse.json({ ok: false, error: "Cartão não encontrado." }, { status: 404 });
  }

  const now = new Date();
  const schedule = computeNextReview(
    {
      intervalDays: card.intervalDays,
      easeFactor: card.easeFactor,
      repetitions: card.repetitions,
    },
    parsed.data.rating,
    now
  );

  const updated = await db.transaction(async (tx) => {
    const [nextCard] = await tx
      .update(flashcards)
      .set({
        intervalDays: schedule.intervalDays,
        easeFactor: schedule.easeFactor,
        repetitions: schedule.repetitions,
        lastRating: parsed.data.rating,
        nextReviewAt: schedule.nextReviewAt,
        lastReviewedAt: now,
      })
      .where(eq(flashcards.id, card.id))
      .returning();

    await tx.insert(flashcardReviews).values({
      profileId: profile.id,
      flashcardId: card.id,
      rating: parsed.data.rating,
      reviewedAt: now,
    });

    return nextCard;
  });

  return NextResponse.json({ ok: true, card: updated });
}
