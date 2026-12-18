"use client";

import { Pause, Play, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { fireConfetti } from "@/components/ui/motion-primitives";

const DEFAULT_SECONDS = 25 * 60;
const RADIUS = 13;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function PomodoroWidget() {
  const [secondsLeft, setSecondsLeft] = useState(DEFAULT_SECONDS);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          fireConfetti();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  const progress = secondsLeft / DEFAULT_SECONDS;
  const strokeDashoffset = CIRCUMFERENCE * (1 - progress);
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");

  return (
    <div
      title="Timer Pomodoro (25 min de foco)"
      className="flex items-center gap-2 rounded-xl border border-border bg-surface px-2.5 py-1"
    >
      <div className="relative flex h-7 w-7 items-center justify-center">
        <svg className="h-7 w-7 -rotate-90" viewBox="0 0 32 32">
          <circle
            cx="16"
            cy="16"
            r={RADIUS}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            className="text-border"
          />
          <circle
            cx="16"
            cy="16"
            r={RADIUS}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={strokeDashoffset}
            className="text-ink transition-[stroke-dashoffset] duration-700 ease-linear"
          />
        </svg>
      </div>

      <span className="font-mono text-xs font-bold tabular-nums text-ink">
        {mins}:{secs}
      </span>

      <button
        type="button"
        onClick={() => {
          if (secondsLeft === 0) setSecondsLeft(DEFAULT_SECONDS);
          setRunning((prev) => !prev);
        }}
        aria-label={running ? "Pausar Pomodoro" : "Iniciar Pomodoro"}
        className="sf-btn inline-flex h-6.5 w-6.5 items-center justify-center rounded-lg bg-surface-elevated text-ink hover:bg-primary hover:text-on-primary"
      >
        {running ? (
          <Pause className="h-3 w-3" />
        ) : (
          <Play className="h-3 w-3" />
        )}
      </button>

      <button
        type="button"
        onClick={() => {
          setRunning(false);
          setSecondsLeft(DEFAULT_SECONDS);
        }}
        aria-label="Reiniciar Pomodoro"
        className="sf-btn inline-flex h-6.5 w-6.5 items-center justify-center rounded-lg text-ink-muted hover:text-ink"
      >
        <RotateCcw className="h-3 w-3" />
      </button>
    </div>
  );
}
