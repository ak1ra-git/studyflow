"use client";

import { ArrowLeft, Calendar, CheckCircle2, User } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import {
  fireConfetti,
  GlowCard,
  SpringProgressBar,
} from "@/components/ui/motion-primitives";
import type { AssessmentRecord, SubjectRecord } from "@/lib/academic/queries";

export function SubjectDetailView({
  initialSubject,
  semesterName,
  semesterYear,
  initialAssessments,
}: {
  initialSubject: SubjectRecord;
  semesterName: string;
  semesterYear: number;
  initialAssessments: AssessmentRecord[];
}) {
  const [subject, setSubject] = useState(initialSubject);
  const [assessments, setAssessments] = useState(initialAssessments);
  const [savingProgress, setSavingProgress] = useState(false);

  async function handleProgressChange(nextPercent: number) {
    setSubject((prev) => ({ ...prev, progressPercent: nextPercent }));
    setSavingProgress(true);
    try {
      await fetch(`/api/academic/subjects/${subject.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ progressPercent: nextPercent }),
      });
      if (nextPercent === 100) {
        fireConfetti();
      }
    } finally {
      setSavingProgress(false);
    }
  }

  const completedCount = assessments.filter(
    (a) => a.status === "completed"
  ).length;
  const pathProgress =
    assessments.length > 0 ? completedCount / assessments.length : 0;

  return (
    <div className="flex flex-col gap-6">
      <Link
        href="/academico"
        className="sf-link-draw inline-flex w-fit items-center gap-1.5 text-xs font-bold text-ink-muted hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Voltar para Acadêmico</span>
      </Link>

      <GlowCard accentColor={subject.color} className="p-6 md:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-border bg-surface-elevated px-3 py-1 font-mono text-xs font-semibold text-ink-muted">
            {semesterYear} · {semesterName}
          </span>
          {subject.code && (
            <span className="rounded-full bg-primary-soft px-3 py-1 font-mono text-xs font-bold text-primary">
              {subject.code}
            </span>
          )}
        </div>

        <h1 className="mt-3 font-display text-2xl font-bold text-ink md:text-3xl">
          {subject.name}
        </h1>

        {subject.professor && (
          <p className="mt-1.5 flex items-center gap-1.5 text-sm text-ink-muted">
            <User className="h-4 w-4" />
            <span>{subject.professor}</span>
          </p>
        )}

        {subject.description && (
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-muted">
            {subject.description}
          </p>
        )}

        <div className="mt-6 max-w-xl space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-ink-muted">
              Progresso da disciplina {savingProgress ? "(salvando...)" : ""}
            </span>
            <span className="font-mono text-sm font-bold text-ink">
              {subject.progressPercent}%
            </span>
          </div>
          <SpringProgressBar
            percent={subject.progressPercent}
            color={subject.color}
            heightClass="h-2.5"
          />
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={subject.progressPercent}
            onChange={(e) => handleProgressChange(Number(e.target.value))}
            className="w-full cursor-pointer accent-primary"
          />
        </div>
      </GlowCard>

      {/* Trilha visual de avaliações com pathLength SVG */}
      <section className="rounded-3xl border border-border bg-surface p-6 shadow-card">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-ink">
              Trilha de Avaliações
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              {completedCount} de {assessments.length} avaliações concluídas.
            </p>
          </div>
          <Link
            href="/biblioteca"
            className="sf-btn rounded-xl border border-border bg-surface-elevated px-3.5 py-2 text-xs font-bold text-ink hover:border-primary/40"
          >
            Materiais da matéria
          </Link>
        </div>

        {assessments.length === 0 ? (
          <p className="mt-6 text-sm text-ink-muted">
            Nenhuma avaliação cadastrada nesta disciplina ainda.
          </p>
        ) : (
          <div className="relative mt-6 pl-8">
            <svg
              aria-hidden="true"
              className="absolute top-2 bottom-2 left-3 w-1 overflow-visible"
              viewBox="0 0 4 100"
              preserveAspectRatio="none"
            >
              <line
                x1="2"
                y1="0"
                x2="2"
                y2="100"
                stroke="currentColor"
                strokeWidth="2"
                className="text-border"
              />
              <motion.line
                x1="2"
                y1="0"
                x2="2"
                y2="100"
                stroke={subject.color}
                strokeWidth="2.5"
                strokeLinecap="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: pathProgress }}
                transition={{ duration: 0.7, ease: [0.215, 0.61, 0.355, 1] }}
              />
            </svg>

            <div className="space-y-4">
              {assessments.map((item) => {
                const done = item.status === "completed";
                return (
                  <div
                    key={item.id}
                    className="relative rounded-2xl border border-border bg-surface-elevated p-4"
                  >
                    <span
                      style={{
                        borderColor: done ? subject.color : "var(--border)",
                        backgroundColor: done ? subject.color : "var(--surface)",
                      }}
                      className="absolute top-5 -left-[26px] flex h-4 w-4 items-center justify-center rounded-full border-2"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display text-base font-bold text-ink">
                          {item.title}
                        </h3>
                        {item.dueDate && (
                          <p className="mt-0.5 flex items-center gap-1 font-mono text-xs text-ink-muted">
                            <Calendar className="h-3.5 w-3.5" />
                            <span>
                              {new Date(item.dueDate).toLocaleDateString("pt-BR")}
                            </span>
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={async () => {
                          const nextStatus = done ? "studying" : "completed";
                          const res = await fetch(
                            `/api/academic/assessments/${item.id}`,
                            {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ status: nextStatus }),
                            }
                          );
                          if (res.ok) {
                            setAssessments((prev) =>
                              prev.map((a) =>
                                a.id === item.id
                                  ? { ...a, status: nextStatus }
                                  : a
                              )
                            );
                            if (nextStatus === "completed") fireConfetti();
                          }
                        }}
                        className={`sf-btn inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
                          done
                            ? "border-success/30 bg-success-soft text-success"
                            : "border-border bg-surface text-ink-muted hover:text-ink"
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{done ? "Concluída" : "Marcar concluída"}</span>
                      </button>
                    </div>

                    {item.topics.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {item.topics.map((topic) => (
                          <span
                            key={topic}
                            className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] text-ink-muted"
                          >
                            {topic}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
