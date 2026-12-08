import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FlashcardStudyView } from "@/components/flashcards/flashcard-study-view";
import { requireProfile } from "@/lib/auth/current-profile";
import { getDeckDetail } from "@/lib/flashcards/queries";
import { isValidUuid } from "@/lib/validation";

async function DeckStudyContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const profile = await requireProfile();
  const { id } = await params;

  if (!isValidUuid(id)) {
    notFound();
  }

  const detail = await getDeckDetail(profile.id, id);
  if (!detail) {
    notFound();
  }

  return (
    <FlashcardStudyView
      deck={detail.deck}
      subjectName={detail.subjectName}
      initialCards={detail.cards}
    />
  );
}

export default function DeckStudyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto h-96 max-w-2xl animate-pulse rounded-3xl border border-border bg-surface" />
      }
    >
      <DeckStudyContent params={params} />
    </Suspense>
  );
}
