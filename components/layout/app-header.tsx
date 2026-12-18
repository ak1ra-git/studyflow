"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { TutorialTrigger } from "@/components/help/tutorial-system";
import { BrandLogo } from "@/components/layout/brand-logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { PomodoroWidget } from "@/components/ui/pomodoro-widget";

export function AppHeader() {
  const pathname = usePathname();

  if (pathname === "/entrar") {
    return (
      <header className="flex items-center justify-between px-4 pt-4 md:px-8">
        <div className="md:hidden">
          <BrandLogo size="sm" />
        </div>
        <div className="ml-auto">
          <ThemeToggle />
        </div>
      </header>
    );
  }

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-bg/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 md:px-8">
        <Link href="/" className="md:hidden">
          <BrandLogo size="sm" />
        </Link>

        <div className="hidden md:block">
          <p className="font-mono text-[11px] font-medium tracking-wider text-ink-muted uppercase">
            StudyFlow · Learn. Practice. Evolve.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden sm:block">
            <PomodoroWidget />
          </div>
          <TutorialTrigger />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
