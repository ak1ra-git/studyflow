import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ExamRunnerView } from "@/components/exams/exam-runner-view";
import { requireProfile } from "@/lib/auth/current-profile";
import { getExamRunnerData } from "@/lib/exams/queries";
import { isValidUuid } from "@/lib/validation";

async function ExamRunnerContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const profile = await requireProfile();
  const { id } = await params;

  if (!isValidUuid(id)) {
    notFound();
  }

  const data = await getExamRunnerData(profile.id, id);
  if (!data) {
    notFound();
  }

  return (
    <ExamRunnerView
      exam={data.exam}
      subjectName={data.subjectName}
      questions={data.questions}
      initialAttempt={data.activeAttempt}
      initialAnswers={data.answers}
    />
  );
}

export default function ExamRunnerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto h-96 max-w-3xl animate-pulse rounded-3xl border border-border bg-surface" />
      }
    >
      <ExamRunnerContent params={params} />
    </Suspense>
  );
}
