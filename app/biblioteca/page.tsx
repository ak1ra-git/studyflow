import { asc, desc, eq } from "drizzle-orm";
import { Suspense } from "react";
import { LibraryView } from "@/components/library/library-view";
import { requireProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { assessments, semesters, subjects } from "@/lib/db/schema";
import { getMaterialsForProfile } from "@/lib/library/queries";

async function BibliotecaContent() {
  const profile = await requireProfile();
  const db = getDb();

  const [materialItems, semesterRows, subjectRows, assessmentRows] =
    await Promise.all([
      getMaterialsForProfile(profile.id),
      db
        .select()
        .from(semesters)
        .where(eq(semesters.profileId, profile.id))
        .orderBy(desc(semesters.isCurrent), desc(semesters.academicYear)),
      db
        .select()
        .from(subjects)
        .where(eq(subjects.profileId, profile.id))
        .orderBy(asc(subjects.name)),
      db
        .select()
        .from(assessments)
        .where(eq(assessments.profileId, profile.id))
        .orderBy(asc(assessments.dueDate)),
    ]);

  return (
    <LibraryView
      initialMaterials={materialItems}
      semesters={semesterRows}
      subjects={subjectRows}
      assessments={assessmentRows}
      profileCourse={profile.course}
    />
  );
}

export default function BibliotecaPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-5">
          <div className="h-44 animate-pulse rounded-3xl border border-border bg-surface" />
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="h-36 animate-pulse rounded-3xl border border-border bg-surface" />
            <div className="h-36 animate-pulse rounded-3xl border border-border bg-surface" />
            <div className="h-36 animate-pulse rounded-3xl border border-border bg-surface" />
          </div>
        </div>
      }
    >
      <BibliotecaContent />
    </Suspense>
  );
}
