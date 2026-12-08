import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SubjectDetailView } from "@/components/academic/subject-detail-view";
import { getSubjectDetail } from "@/lib/academic/queries";
import { requireProfile } from "@/lib/auth/current-profile";
import { isValidUuid } from "@/lib/validation";

async function SubjectDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const profile = await requireProfile();
  const { id } = await params;

  if (!isValidUuid(id)) {
    notFound();
  }

  const detail = await getSubjectDetail(profile.id, id);
  if (!detail) {
    notFound();
  }

  return (
    <SubjectDetailView
      initialSubject={detail.subject}
      semesterName={detail.semesterName}
      semesterYear={detail.semesterYear}
      initialAssessments={detail.assessments}
    />
  );
}

export default function SubjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="h-72 animate-pulse rounded-3xl border border-border bg-surface" />
      }
    >
      <SubjectDetailContent params={params} />
    </Suspense>
  );
}
