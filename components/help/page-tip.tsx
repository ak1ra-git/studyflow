"use client";

import { Info, X } from "lucide-react";
import { useState, useSyncExternalStore } from "react";

const emptySubscribe = () => () => {};

export function PageTip({
  storageKey,
  title,
  description,
}: {
  storageKey: string;
  title: string;
  description: string;
}) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [dismissed, setDismissed] = useState(false);

  const fullKey = `studyflow_tip_${storageKey}`;
  const isHidden =
    dismissed || (mounted && window.localStorage.getItem(fullKey) === "1");

  if (isHidden) {
    return null;
  }

  return (
    <div className="flex items-start justify-between gap-3 rounded-2xl border border-border bg-surface-elevated px-4 py-3 text-xs">
      <div className="flex items-start gap-2.5">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-ink" />
        <p className="leading-relaxed text-ink-muted">
          <strong className="text-ink">{title}:</strong> {description}
        </p>
      </div>
      <button
        type="button"
        onClick={() => {
          window.localStorage.setItem(fullKey, "1");
          setDismissed(true);
        }}
        aria-label="Fechar dica"
        className="shrink-0 rounded-md p-1 text-ink-muted hover:text-ink"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
