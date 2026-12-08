"use client";

import { ArrowLeftRight, Sparkles } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  isNavItemActive,
  NAV_ITEMS,
  renderNavIcon,
} from "@/components/layout/nav-items";
import type { CurrentProfile } from "@/lib/auth/current-profile";
import { APP_NAME, APP_TAGLINE, APP_VERSION } from "@/lib/constants";

interface AppSidebarProps {
  currentProfile: CurrentProfile | null;
}

export function AppSidebar({ currentProfile }: AppSidebarProps) {
  const pathname = usePathname();
  const [hovered, setHovered] = useState(false);

  if (pathname === "/entrar") {
    return null;
  }

  const isViolet = currentProfile?.accent === "violet";

  return (
    <aside
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={`hidden md:sticky md:top-0 md:flex md:h-dvh md:shrink-0 md:flex-col md:border-r md:border-border md:bg-surface md:py-6 md:transition-[width] md:duration-250 md:ease-[cubic-bezier(0.215,0.61,0.355,1)] ${
        hovered ? "md:w-[252px] md:px-4" : "md:w-[82px] md:px-3"
      }`}
    >
      <Link
        href="/"
        className="flex items-center gap-3 overflow-hidden rounded-2xl px-1.5 py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-accent text-white shadow-lg shadow-primary/25">
          <Sparkles className="h-5 w-5" />
        </div>
        <div
          className={`min-w-0 transition-opacity duration-200 ${
            hovered ? "opacity-100" : "opacity-0 pointer-events-none"
          }`}
        >
          <span className="block truncate font-display text-lg font-bold tracking-tight text-ink">
            {APP_NAME}
          </span>
          <span className="block truncate text-[11px] font-medium text-ink-muted">
            {APP_TAGLINE}
          </span>
        </div>
      </Link>

      <nav
        aria-label="Menu principal"
        className="mt-7 flex flex-1 flex-col gap-1.5 overflow-y-auto overflow-x-hidden"
      >
        {NAV_ITEMS.map((item) => {
          const active = isNavItemActive(pathname, item.href);
          return (
            <Link
              key={item.key}
              href={item.href}
              title={!hovered ? item.label : undefined}
              aria-current={active ? "page" : undefined}
              className={`sf-btn flex min-h-11 items-center gap-3.5 overflow-hidden rounded-2xl px-3.5 py-2.5 text-[13px] font-semibold transition-colors ${
                active
                  ? "bg-primary-soft text-primary"
                  : "text-ink-muted hover:bg-surface-elevated hover:text-ink"
              }`}
            >
              <span className="shrink-0">{renderNavIcon(item.key, active)}</span>
              <span
                className={`truncate transition-opacity duration-200 ${
                  hovered ? "opacity-100" : "opacity-0"
                }`}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>

      {currentProfile && (
        <div className="mt-4 overflow-hidden rounded-2xl border border-border bg-surface-elevated p-2.5">
          <div className="flex items-center gap-3">
            <span
              className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white ${
                isViolet
                  ? "bg-gradient-to-br from-accent to-primary"
                  : "bg-gradient-to-br from-primary to-accent"
              }`}
            >
              {currentProfile.name.slice(0, 1).toUpperCase()}
            </span>
            <div
              className={`min-w-0 flex-1 transition-opacity duration-200 ${
                hovered ? "opacity-100" : "opacity-0"
              }`}
            >
              <p className="truncate text-sm font-bold text-ink">
                {currentProfile.name}
              </p>
              <p className="truncate text-[11px] font-medium text-ink-muted">
                {currentProfile.course}
              </p>
            </div>
          </div>

          {hovered && (
            <Link
              href="/configuracoes"
              className="sf-btn mt-3 flex items-center justify-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink-muted hover:border-primary/40 hover:text-ink"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span className="truncate">Trocar ou editar</span>
            </Link>
          )}
        </div>
      )}

      {hovered && (
        <p className="mt-3 truncate text-center text-[11px] font-medium text-ink-muted">
          {APP_NAME} · v{APP_VERSION}
        </p>
      )}
    </aside>
  );
}
