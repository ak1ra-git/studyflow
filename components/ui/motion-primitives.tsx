"use client";

import confetti from "canvas-confetti";
import { animate, motion } from "motion/react";
import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";

const EASE_OUT = [0.215, 0.61, 0.355, 1] as const;

export function fireConfetti() {
  if (typeof window === "undefined") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  confetti({
    particleCount: 55,
    spread: 68,
    origin: { y: 0.7 },
    colors: ["#09090B", "#71717A", "#16A34A", "#E4E4E7"],
  });
}

export function GlowCard({
  children,
  className = "",
  accentColor,
}: {
  children: ReactNode;
  className?: string;
  accentColor?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  function handleMouseMove(e: MouseEvent<HTMLDivElement>) {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    el.style.setProperty("--my", `${e.clientY - rect.top}px`);
  }

  return (
    <motion.div
      ref={ref}
      onMouseMove={handleMouseMove}
      whileHover={{ y: -2 }}
      transition={{ duration: 0.18, ease: EASE_OUT }}
      style={
        accentColor
          ? ({ "--glow-color": `${accentColor}16` } as React.CSSProperties)
          : undefined
      }
      className={`sf-glow-card rounded-2xl border border-border bg-surface shadow-card ${className}`}
    >
      {children}
    </motion.div>
  );
}

export function StaggerGrid({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: 0.05,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 10 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.26, ease: EASE_OUT },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function CountUp({
  value,
  suffix = "",
  decimals = 0,
  duration = 0.75,
}: {
  value: number;
  suffix?: string;
  decimals?: number;
  duration?: number;
}) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const controls = animate(0, value, {
      duration,
      ease: EASE_OUT,
      onUpdate(latest) {
        setDisplay(latest);
      },
    });
    return () => controls.stop();
  }, [value, duration]);

  const formatted =
    decimals > 0
      ? display.toFixed(decimals).replace(".", ",")
      : String(Math.round(display));

  return (
    <span className="font-mono tabular-nums">
      {formatted}
      {suffix}
    </span>
  );
}

export function SpringProgressBar({
  percent,
  color = "var(--primary)",
  heightClass = "h-1.5",
}: {
  percent: number;
  color?: string;
  heightClass?: string;
}) {
  const clamped = Math.max(0, Math.min(100, percent));

  return (
    <div
      className={`w-full overflow-hidden rounded-full bg-surface-elevated ${heightClass}`}
    >
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${clamped}%` }}
        transition={{ type: "spring", stiffness: 120, damping: 20 }}
        style={{ backgroundColor: color }}
        className="h-full rounded-full"
      />
    </div>
  );
}

export function CircularRing({
  percent,
  size = 52,
  strokeWidth = 4.5,
  color = "var(--primary)",
  label,
}: {
  percent: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - clamped / 100);

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg className="-rotate-90" width={size} height={size}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--border)"
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.85, ease: EASE_OUT }}
        />
      </svg>
      {label !== undefined && (
        <span className="absolute font-mono text-[11px] font-bold text-ink">
          {label}
        </span>
      )}
    </div>
  );
}

export function MiniBarChart({
  values,
  labels,
  height = 48,
}: {
  values: number[];
  labels?: string[];
  height?: number;
}) {
  const max = Math.max(100, ...values);

  return (
    <div
      className="flex items-end gap-1.5"
      style={{ height }}
      aria-label="Evolução recente"
    >
      {values.map((val, idx) => {
        const pct = Math.max(8, Math.round((val / max) * 100));
        return (
          <div
            key={idx}
            title={labels?.[idx] ? `${labels[idx]}: ${val}%` : `${val}%`}
            className="flex h-full flex-1 items-end"
          >
            <motion.div
              initial={{ height: "0%" }}
              animate={{ height: `${pct}%` }}
              transition={{
                duration: 0.55,
                delay: idx * 0.05,
                ease: EASE_OUT,
              }}
              className="w-full rounded-t-md bg-ink/80 transition-colors hover:bg-ink"
            />
          </div>
        );
      })}
    </div>
  );
}

export function AnimatedTabs<T extends string>({
  tabs,
  value,
  onChange,
  layoutId = "sf-tabs",
}: {
  tabs: Array<{ id: T; label: string; badge?: string | number }>;
  value: T;
  onChange: (next: T) => void;
  layoutId?: string;
}) {
  return (
    <div className="inline-flex rounded-xl border border-border bg-surface-elevated p-1">
      {tabs.map((tab) => {
        const active = tab.id === value;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={`relative inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              active ? "text-on-primary" : "text-ink-muted hover:text-ink"
            }`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: "spring", stiffness: 380, damping: 32 }}
                className="absolute inset-0 rounded-lg bg-primary"
              />
            )}
            <span className="relative z-10">{tab.label}</span>
            {tab.badge !== undefined && (
              <span
                className={`relative z-10 rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                  active
                    ? "bg-white/20 text-on-primary"
                    : "bg-surface text-ink-muted"
                }`}
              >
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.25, ease: EASE_OUT }}
      className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface px-6 py-12 text-center shadow-card"
    >
      <motion.div
        animate={{ y: [0, -4, 0] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
        className="flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-surface-elevated text-ink"
      >
        {icon}
      </motion.div>
      <h3 className="mt-4 font-display text-lg font-bold text-ink">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-ink-muted">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </motion.div>
  );
}
