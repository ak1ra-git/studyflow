import { Suspense } from "react";
import { DashboardOverview } from "@/components/dashboard/dashboard-overview";
import { getAcademicOverview } from "@/lib/academic/queries";
import { requireProfile } from "@/lib/auth/current-profile";
import { getExamsHubData } from "@/lib/exams/queries";
import { getFlashcardsHubData } from "@/lib/flashcards/queries";
import { getMaterialsForProfile } from "@/lib/library/queries";
import { getNotesHubData } from "@/lib/notes/queries";

async function DashboardContent() {
  const profile = await requireProfile();

  const [academic, notesData, materials, examsHub, flashcardsHub] =
    await Promise.all([
      getAcademicOverview(profile.id),
      getNotesHubData(profile.id),
      getMaterialsForProfile(profile.id),
      getExamsHubData(profile.id),
      getFlashcardsHubData(profile.id),
    ]);

  const dueDecks = flashcardsHub.decks.filter((d) => d.dueCards > 0);

  return (
    <DashboardOverview
      profile={profile}
      academic={academic}
      notesData={notesData}
      materialsCount={materials.length}
      recentMaterials={materials.slice(0, 4)}
      examStats={examsHub.stats}
      recentExams={examsHub.exams.slice(0, 4)}
      flashcardsStats={flashcardsHub.stats}
      dueDecks={dueDecks}
    />
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-5">
          <div className="h-40 animate-pulse rounded-2xl border border-border bg-surface" />
          <div className="grid grid-cols-2 gap-3.5 md:grid-cols-4">
            <div className="h-24 animate-pulse rounded-2xl border border-border bg-surface" />
            <div className="h-24 animate-pulse rounded-2xl border border-border bg-surface" />
            <div className="h-24 animate-pulse rounded-2xl border border-border bg-surface" />
            <div className="h-24 animate-pulse rounded-2xl border border-border bg-surface" />
          </div>
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
