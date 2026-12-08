import { asc, eq } from "drizzle-orm";
import { Suspense } from "react";
import { FlashcardsHubView } from "@/components/flashcards/flashcards-hub-view";
import { requireProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { subjects } from "@/lib/db/schema";
import { getFlashcardsHubData } from "@/lib/flashcards/queries";
import { getMaterialsForProfile } from "@/lib/library/queries";

async function FlashcardsContent() {
  const profile = await requireProfile();
  const db = getDb();

  const [hub, subjectRows, materialRows] = await Promise.all([
    getFlashcardsHubData(profile.id),
    db
      .select()
      .from(subjects)
      .where(eq(subjects.profileId, profile.id))
      .orderBy(asc(subjects.name)),
    getMaterialsForProfile(profile.id),
  ]);

  return (
    <FlashcardsHubView
      initialDecks={hub.decks}
      stats={hub.stats}
      subjects={subjectRows}
      materials={materialRows}
      profileCourse={profile.course}
    />
  );
}

export default function FlashcardsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-5">
          <div className="h-40 animate-pulse rounded-3xl border border-border bg-surface" />
          <div className="grid grid-cols-3 gap-3.5">
            <div className="h-24 animate-pulse rounded-3xl border border-border bg-surface" />
            <div className="h-24 animate-pulse rounded-3xl border border-border bg-surface" />
            <div className="h-24 animate-pulse rounded-3xl border border-border bg-surface" />
          </div>
        </div>
      }
    >
      <FlashcardsContent />
    </Suspense>
  );
}
