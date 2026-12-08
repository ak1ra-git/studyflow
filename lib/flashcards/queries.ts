import { and, asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { flashcardDecks, flashcards, subjects } from "@/lib/db/schema";

export type FlashcardDeckRecord = typeof flashcardDecks.$inferSelect;
export type FlashcardRecord = typeof flashcards.$inferSelect;

export interface DeckHubItem {
  deck: FlashcardDeckRecord;
  subjectName: string | null;
  subjectColor: string | null;
  totalCards: number;
  dueCards: number;
}

export async function getFlashcardsHubData(profileId: string) {
  const db = getDb();
  const now = new Date();

  const [deckRows, cardRows] = await Promise.all([
    db
      .select({
        deck: flashcardDecks,
        subjectName: subjects.name,
        subjectColor: subjects.color,
      })
      .from(flashcardDecks)
      .leftJoin(subjects, eq(flashcardDecks.subjectId, subjects.id))
      .where(eq(flashcardDecks.profileId, profileId))
      .orderBy(desc(flashcardDecks.updatedAt)),
    db
      .select()
      .from(flashcards)
      .where(eq(flashcards.profileId, profileId)),
  ]);

  const cardsByDeck = new Map<string, FlashcardRecord[]>();
  let totalDue = 0;

  for (const card of cardRows) {
    const list = cardsByDeck.get(card.deckId) ?? [];
    list.push(card);
    cardsByDeck.set(card.deckId, list);
    if (card.nextReviewAt <= now) {
      totalDue += 1;
    }
  }

  const decks: DeckHubItem[] = deckRows.map((row) => {
    const list = cardsByDeck.get(row.deck.id) ?? [];
    const dueCards = list.filter((c) => c.nextReviewAt <= now).length;
    return {
      deck: row.deck,
      subjectName: row.subjectName,
      subjectColor: row.subjectColor,
      totalCards: list.length,
      dueCards,
    };
  });

  return {
    decks,
    stats: {
      totalDecks: decks.length,
      totalCards: cardRows.length,
      totalDue,
    },
  };
}

export async function getDeckDetail(profileId: string, deckId: string) {
  const db = getDb();

  const [deckRow] = await db
    .select({
      deck: flashcardDecks,
      subjectName: subjects.name,
    })
    .from(flashcardDecks)
    .leftJoin(subjects, eq(flashcardDecks.subjectId, subjects.id))
    .where(
      and(
        eq(flashcardDecks.id, deckId),
        eq(flashcardDecks.profileId, profileId)
      )
    )
    .limit(1);

  if (!deckRow) return null;

  const cards = await db
    .select()
    .from(flashcards)
    .where(
      and(eq(flashcards.deckId, deckId), eq(flashcards.profileId, profileId))
    )
    .orderBy(asc(flashcards.nextReviewAt), asc(flashcards.createdAt));

  return {
    deck: deckRow.deck,
    subjectName: deckRow.subjectName,
    cards,
  };
}
