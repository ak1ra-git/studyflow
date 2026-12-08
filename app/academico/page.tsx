import { Suspense } from "react";
import { AcademicView } from "@/components/academic/academic-view";
import { getAcademicOverview } from "@/lib/academic/queries";
import { requireProfile } from "@/lib/auth/current-profile";

interface AcademicoPageProps {
  searchParams: Promise<{ semesterId?: string }>;
}

async function AcademicoContent({
  searchParams,
}: {
  searchParams: Promise<{ semesterId?: string }>;
}) {
  const profile = await requireProfile();
  const params = await searchParams;
  const data = await getAcademicOverview(profile.id, params.semesterId);

  return <AcademicView initialData={data} profileCourse={profile.course} />;
}

export default function AcademicoPage({ searchParams }: AcademicoPageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-5">
          <div className="h-44 animate-pulse rounded-3xl border border-border bg-surface" />
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="h-28 animate-pulse rounded-3xl border border-border bg-surface" />
            <div className="h-28 animate-pulse rounded-3xl border border-border bg-surface" />
            <div className="h-28 animate-pulse rounded-3xl border border-border bg-surface" />
          </div>
        </div>
      }
    >
      <AcademicoContent searchParams={searchParams} />
    </Suspense>
  );
}
