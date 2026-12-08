import { asc, eq } from "drizzle-orm";
import { Suspense } from "react";
import { ExamsHubView } from "@/components/exams/exams-hub-view";
import { requireProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { subjects } from "@/lib/db/schema";
import { getExamsHubData } from "@/lib/exams/queries";
import { getMaterialsForProfile } from "@/lib/library/queries";

async function SimuladosContent() {
  const profile = await requireProfile();
  const db = getDb();

  const [hub, subjectRows, materialRows] = await Promise.all([
    getExamsHubData(profile.id),
    db
      .select()
      .from(subjects)
      .where(eq(subjects.profileId, profile.id))
      .orderBy(asc(subjects.name)),
    getMaterialsForProfile(profile.id),
  ]);

  return (
    <ExamsHubView
      initialExams={hub.exams}
      initialQuestions={hub.questions}
      stats={hub.stats}
      subjects={subjectRows}
      materials={materialRows}
      profileCourse={profile.course}
    />
  );
}

export default function SimuladosPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-5">
          <div className="h-40 animate-pulse rounded-3xl border border-border bg-surface" />
          <div className="grid grid-cols-2 gap-3.5 md:grid-cols-4">
            <div className="h-24 animate-pulse rounded-3xl border border-border bg-surface" />
            <div className="h-24 animate-pulse rounded-3xl border border-border bg-surface" />
            <div className="h-24 animate-pulse rounded-3xl border border-border bg-surface" />
            <div className="h-24 animate-pulse rounded-3xl border border-border bg-surface" />
          </div>
        </div>
      }
    >
      <SimuladosContent />
    </Suspense>
  );
}
