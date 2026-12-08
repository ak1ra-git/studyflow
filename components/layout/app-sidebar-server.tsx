import { AppSidebar } from "@/components/layout/app-sidebar";
import { getCurrentProfile } from "@/lib/auth/current-profile";

export async function AppSidebarServer() {
  let profile = null;
  try {
    profile = await getCurrentProfile();
  } catch {
    profile = null;
  }

  return <AppSidebar currentProfile={profile} />;
}
