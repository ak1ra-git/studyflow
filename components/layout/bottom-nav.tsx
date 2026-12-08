"use client";

import { MoreHorizontal, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  isNavItemActive,
  NAV_ITEMS,
  renderNavIcon,
} from "@/components/layout/nav-items";

const MOBILE_PRIMARY_KEYS = new Set(["dashboard", "academic", "library", "exams"]);
const MOBILE_PRIMARY_ITEMS = NAV_ITEMS.filter((item) =>
  MOBILE_PRIMARY_KEYS.has(item.key)
);
const MOBILE_MORE_ITEMS = NAV_ITEMS.filter(
  (item) => !MOBILE_PRIMARY_KEYS.has(item.key)
);

export function BottomNav() {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);

  if (pathname === "/entrar") {
    return null;
  }

  const isMoreActive = MOBILE_MORE_ITEMS.some((item) =>
    isNavItemActive(pathname, item.href)
  );

  return (
    <>
      {moreOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs md:hidden"
          onClick={() => setMoreOpen(false)}
          aria-hidden="true"
        />
      )}

      {moreOpen && (
        <div
          role="dialog"
          aria-label="Mais seções"
          className="animate-sf-pop fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-50 rounded-3xl border border-border bg-surface p-3 shadow-card md:hidden"
        >
          <div className="grid grid-cols-2 gap-2">
            {MOBILE_MORE_ITEMS.map((item) => {
              const active = isNavItemActive(pathname, item.href);
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  onClick={() => setMoreOpen(false)}
                  className={`flex min-h-12 items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-xs font-bold transition-colors ${
                    active
                      ? "bg-primary-soft text-primary"
                      : "bg-surface-elevated text-ink hover:bg-primary-soft/60"
                  }`}
                >
                  {renderNavIcon(item.key, active)}
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      <nav
        aria-label="Navegação mobile"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 px-2 pt-1.5 pb-[calc(0.5rem+env(safe-area-inset-bottom))] backdrop-blur-md shadow-nav md:hidden"
      >
        <ul className="grid grid-cols-5 gap-1">
          {MOBILE_PRIMARY_ITEMS.map((item) => {
            const active = isNavItemActive(pathname, item.href);
            return (
              <li key={item.key}>
                <Link
                  href={item.href}
                  onClick={() => setMoreOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1 text-[11px] font-semibold transition-colors ${
                    active
                      ? "bg-primary-soft text-primary"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {renderNavIcon(item.key, active)}
                  <span className="truncate">
                    {item.mobileLabel ?? item.label}
                  </span>
                </Link>
              </li>
            );
          })}

          <li>
            <button
              type="button"
              onClick={() => setMoreOpen((prev) => !prev)}
              aria-expanded={moreOpen}
              className={`flex min-h-12 w-full flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1 text-[11px] font-semibold transition-colors ${
                moreOpen || isMoreActive
                  ? "bg-primary-soft text-primary"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              {moreOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <MoreHorizontal className="h-5 w-5" />
              )}
              <span>Mais</span>
            </button>
          </li>
        </ul>
      </nav>
    </>
  );
}
