import { Suspense } from "react";
import { SettingsView } from "@/components/settings/settings-view";
import { getAllProfiles, requireProfile } from "@/lib/auth/current-profile";

async function SettingsContent() {
  const profile = await requireProfile();
  const allProfiles = await getAllProfiles();
  const aiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
  const aiProvider = process.env.AI_PROVIDER?.trim() || "gemini";
  const aiModel = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

  return (
    <SettingsView
      profile={profile}
      allProfiles={allProfiles}
      aiConfigured={aiConfigured}
      aiProvider={aiProvider}
      aiModel={aiModel}
    />
  );
}

export default function ConfiguracoesPage() {
  return (
    <Suspense
      fallback={
        <div className="h-80 animate-pulse rounded-3xl border border-border bg-surface" />
      }
    >
      <SettingsContent />
    </Suspense>
  );
}
