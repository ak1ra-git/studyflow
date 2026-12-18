import { Suspense } from "react";
import { NotesHubView } from "@/components/notes/notes-hub-view";
import { requireProfile } from "@/lib/auth/current-profile";
import { getNotesHubData } from "@/lib/notes/queries";

async function NotasContent() {
  const profile = await requireProfile();
  const data = await getNotesHubData(profile.id);

  return <NotesHubView initialData={data} profileCourse={profile.course} />;
}

export default function NotasPage() {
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
      <NotasContent />
    </Suspense>
  );
}
