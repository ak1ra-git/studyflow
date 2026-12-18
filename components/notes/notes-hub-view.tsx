"use client";

import {
  Award,
  Check,
  Edit3,
  Loader2,
  NotebookPen,
  NotebookTabs,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { PageTip } from "@/components/help/page-tip";
import {
  AnimatedTabs,
  CircularRing,
  CountUp,
  EmptyState,
  fireConfetti,
  GlowCard,
  SpringProgressBar,
  StaggerGrid,
  StaggerItem,
} from "@/components/ui/motion-primitives";
import {
  parseNumericValue,
  type NotesHubData,
  type QuickNoteItem,
  type SubjectGradeSummary,
} from "@/lib/notes/types";

export function NotesHubView({
  initialData,
  profileCourse,
}: {
  initialData: NotesHubData;
  profileCourse: string;
}) {
  const [tab, setTab] = useState<"grades" | "notebook">("grades");
  const [subjectsSummary, setSubjectsSummary] = useState<SubjectGradeSummary[]>(
    initialData.subjectsSummary
  );
  const [quickNotes, setQuickNotes] = useState<QuickNoteItem[]>(
    initialData.quickNotes
  );

  // Grade editor modal
  const [editingAssessment, setEditingAssessment] = useState<{
    subjectId: string;
    assessmentId: string;
    title: string;
    grade: string;
    weight: string;
  } | null>(null);
  const [savingGrade, setSavingGrade] = useState(false);

  // Quick note modal
  const [noteModal, setNoteModal] = useState<{
    id?: string;
    title: string;
    subjectId: string;
    content: string;
  } | null>(null);
  const [savingNote, setSavingNote] = useState(false);
  const [noteSearch, setNoteSearch] = useState("");

  // Recalculate KPIs live when grades change
  const liveKpis = useMemo(() => {
    let graded = 0;
    let total = 0;
    let sumAvg = 0;
    let countAvg = 0;
    let passing = 0;

    for (const sub of subjectsSummary) {
      total += sub.assessments.length;
      graded += sub.gradedCount;
      if (sub.averageGrade !== null) {
        sumAvg += sub.averageGrade;
        countAvg += 1;
        if (sub.averageGrade >= 6) passing += 1;
      }
    }

    return {
      overallAverage:
        countAvg > 0 ? Math.round((sumAvg / countAvg) * 10) / 10 : null,
      totalGraded: graded,
      totalAssessments: total,
      passingRatePercent:
        countAvg > 0 ? Math.round((passing / countAvg) * 100) : 0,
    };
  }, [subjectsSummary]);

  const filteredNotes = useMemo(() => {
    const q = noteSearch.trim().toLowerCase();
    if (!q) return quickNotes;
    return quickNotes.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        (n.subjectName?.toLowerCase().includes(q) ?? false)
    );
  }, [quickNotes, noteSearch]);

  async function handleSaveGrade(e: FormEvent) {
    e.preventDefault();
    if (!editingAssessment) return;
    setSavingGrade(true);

    try {
      const nextGrade = editingAssessment.grade.trim() || null;
      const nextWeight = editingAssessment.weight.trim() || null;

      const res = await fetch(
        `/api/academic/assessments/${editingAssessment.assessmentId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            grade: nextGrade,
            weight: nextWeight,
            ...(nextGrade ? { status: "completed" } : {}),
          }),
        }
      );

      if (res.ok) {
        setSubjectsSummary((prev) =>
          prev.map((sub) => {
            if (sub.subjectId !== editingAssessment.subjectId) return sub;

            const updatedAssessments = sub.assessments.map((a) =>
              a.id === editingAssessment.assessmentId
                ? {
                    ...a,
                    grade: nextGrade,
                    weight: nextWeight,
                    status: nextGrade ? "completed" : a.status,
                  }
                : a
            );

            let weightedSum = 0;
            let weightsSum = 0;
            let gradedCount = 0;

            for (const a of updatedAssessments) {
              const g = parseNumericValue(a.grade);
              if (g !== null) {
                gradedCount += 1;
                const w = parseNumericValue(a.weight);
                const weight = w !== null && w > 0 ? w : 1;
                weightedSum += g * weight;
                weightsSum += weight;
              }
            }

            const averageGrade =
              gradedCount > 0 && weightsSum > 0
                ? Math.round((weightedSum / weightsSum) * 10) / 10
                : null;

            return {
              ...sub,
              averageGrade,
              gradedCount,
              pendingCount: updatedAssessments.length - gradedCount,
              assessments: updatedAssessments,
            };
          })
        );

        const numeric = parseNumericValue(nextGrade);
        if (numeric !== null && numeric >= 7) {
          fireConfetti();
        }
        setEditingAssessment(null);
      }
    } finally {
      setSavingGrade(false);
    }
  }

  async function handleSaveNote(e: FormEvent) {
    e.preventDefault();
    if (!noteModal) return;
    setSavingNote(true);

    try {
      if (noteModal.id) {
        const res = await fetch(`/api/materials/${noteModal.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: noteModal.title.trim(),
            subjectId: noteModal.subjectId || null,
            extractedText: noteModal.content.trim(),
          }),
        });
        if (res.ok) {
          const subjectName =
            initialData.allSubjects.find((s) => s.id === noteModal.subjectId)
              ?.name ?? null;
          setQuickNotes((prev) =>
            prev.map((n) =>
              n.id === noteModal.id
                ? {
                    ...n,
                    title: noteModal.title.trim(),
                    content: noteModal.content.trim(),
                    subjectId: noteModal.subjectId || null,
                    subjectName,
                    updatedAt: new Date(),
                  }
                : n
            )
          );
          setNoteModal(null);
        }
      } else {
        const res = await fetch("/api/materials", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: noteModal.title.trim(),
            category: "notes",
            semesterId: initialData.activeSemesterId,
            subjectId: noteModal.subjectId || null,
            content: noteModal.content.trim(),
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          material?: { id: string; updatedAt: string };
        };
        if (res.ok && data.ok && data.material) {
          const subjectName =
            initialData.allSubjects.find((s) => s.id === noteModal.subjectId)
              ?.name ?? null;
          setQuickNotes((prev) => [
            {
              id: data.material!.id,
              title: noteModal.title.trim(),
              content: noteModal.content.trim(),
              subjectId: noteModal.subjectId || null,
              subjectName,
              updatedAt: new Date(data.material!.updatedAt),
            },
            ...prev,
          ]);
          setNoteModal(null);
        }
      }
    } finally {
      setSavingNote(false);
    }
  }

  async function handleDeleteNote(id: string) {
    const res = await fetch(`/api/materials/${id}`, { method: "DELETE" });
    if (res.ok) {
      setQuickNotes((prev) => prev.filter((n) => n.id !== id));
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-2xl border border-border bg-surface p-6 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-elevated px-3 py-1 font-mono text-[11px] font-semibold text-ink-muted">
              <NotebookTabs className="h-3.5 w-3.5 text-ink" />
              <span>{profileCourse}</span>
            </span>
            <h1 className="mt-3 font-display text-2xl font-bold text-ink md:text-3xl">
              Central de Notas
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              Acompanhe suas médias do semestre e mantenha seu caderno de anotações organizado.
            </p>
          </div>

          <AnimatedTabs
            layoutId="notes-hub-tabs"
            value={tab}
            onChange={setTab}
            tabs={[
              {
                id: "grades",
                label: "Boletim & Médias",
                badge: liveKpis.totalGraded,
              },
              {
                id: "notebook",
                label: "Caderno",
                badge: quickNotes.length,
              },
            ]}
          />
        </div>
      </section>

      <PageTip
        storageKey="notas"
        title="Boletim & Caderno"
        description="Em 'Boletim & Médias', clique em Lançar para registrar nota e peso (ex.: 40% ou 2) e calcular sua média automaticamente. Em 'Caderno', escreva resumos rápidos que também alimentam a IA."
      />

      {/* KPIs da Central de Notas */}
      <StaggerGrid className="grid grid-cols-2 gap-3.5 md:grid-cols-4">
        <StaggerItem>
          <GlowCard className="p-4">
            <p className="font-mono text-[11px] font-semibold text-ink-muted uppercase">
              Média geral
            </p>
            <p className="mt-2 text-2xl font-bold text-ink md:text-3xl">
              {liveKpis.overallAverage !== null ? (
                <CountUp value={liveKpis.overallAverage} decimals={1} />
              ) : (
                <span className="font-mono text-ink-muted">—</span>
              )}
            </p>
            <p className="mt-1 text-[11px] text-ink-muted">
              {initialData.activeSemesterName ?? "Sem período"}
            </p>
          </GlowCard>
        </StaggerItem>

        <StaggerItem>
          <GlowCard className="flex items-center justify-between gap-3 p-4">
            <div>
              <p className="font-mono text-[11px] font-semibold text-ink-muted uppercase">
                Na meta (≥ 6)
              </p>
              <p className="mt-2 text-2xl font-bold text-ink md:text-3xl">
                <CountUp value={liveKpis.passingRatePercent} suffix="%" />
              </p>
            </div>
            <CircularRing
              percent={liveKpis.passingRatePercent}
              color="var(--success)"
              label={`${liveKpis.passingRatePercent}%`}
            />
          </GlowCard>
        </StaggerItem>

        <StaggerItem>
          <GlowCard className="p-4">
            <p className="font-mono text-[11px] font-semibold text-ink-muted uppercase">
              Notas lançadas
            </p>
            <p className="mt-2 text-2xl font-bold text-ink md:text-3xl">
              <CountUp value={liveKpis.totalGraded} />
              <span className="font-mono text-base font-normal text-ink-muted">
                /{liveKpis.totalAssessments}
              </span>
            </p>
            <p className="mt-1 text-[11px] text-ink-muted">avaliações</p>
          </GlowCard>
        </StaggerItem>

        <StaggerItem>
          <GlowCard className="p-4">
            <p className="font-mono text-[11px] font-semibold text-ink-muted uppercase">
              Anotações
            </p>
            <p className="mt-2 text-2xl font-bold text-ink md:text-3xl">
              <CountUp value={quickNotes.length} />
            </p>
            <p className="mt-1 text-[11px] text-ink-muted">prontas para IA</p>
          </GlowCard>
        </StaggerItem>
      </StaggerGrid>

      {tab === "grades" ? (
        subjectsSummary.length === 0 ? (
          <EmptyState
            icon={<Award className="h-6 w-6" />}
            title="Nenhuma disciplina cadastrada"
            description="Cadastre suas matérias e avaliações em Acadêmico para lançar notas e acompanhar a média ponderada aqui."
            action={
              <Link
                href="/academico"
                className="sf-btn inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-on-primary"
              >
                Ir para Acadêmico
              </Link>
            }
          />
        ) : (
          <div className="space-y-4">
            {subjectsSummary.map((sub) => {
              const avgPct =
                sub.averageGrade !== null
                  ? Math.min(100, Math.round((sub.averageGrade / 10) * 100))
                  : 0;
              const isPassing =
                sub.averageGrade !== null && sub.averageGrade >= 6;

              return (
                <GlowCard key={sub.subjectId} className="p-5 md:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        {sub.subjectCode && (
                          <span className="rounded-md border border-border bg-surface-elevated px-2 py-0.5 font-mono text-[11px] text-ink-muted">
                            {sub.subjectCode}
                          </span>
                        )}
                        <Link
                          href={`/academico/${sub.subjectId}`}
                          className="sf-link-draw font-display text-lg font-bold text-ink"
                        >
                          {sub.subjectName}
                        </Link>
                      </div>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {sub.gradedCount} lançadas · {sub.pendingCount}{" "}
                        pendentes
                      </p>
                    </div>

                    <div className="text-right">
                      <span className="block font-mono text-[10px] text-ink-muted uppercase">
                        Média atual
                      </span>
                      <span
                        className={`font-mono text-2xl font-bold ${
                          sub.averageGrade === null
                            ? "text-ink-muted"
                            : isPassing
                            ? "text-success"
                            : "text-danger"
                        }`}
                      >
                        {sub.averageGrade !== null
                          ? sub.averageGrade.toFixed(1).replace(".", ",")
                          : "—"}
                      </span>
                    </div>
                  </div>

                  {sub.averageGrade !== null && (
                    <div className="mt-3">
                      <SpringProgressBar
                        percent={avgPct}
                        color={isPassing ? "var(--success)" : "var(--danger)"}
                      />
                    </div>
                  )}

                  {sub.assessments.length === 0 ? (
                    <p className="mt-4 text-xs text-ink-muted">
                      Nenhuma avaliação cadastrada nesta matéria ainda.{" "}
                      <Link
                        href="/academico"
                        className="sf-link-draw font-semibold text-ink"
                      >
                        Adicionar em Acadêmico
                      </Link>
                    </p>
                  ) : (
                    <div className="sf-rows mt-4 divide-y divide-border border-t border-border">
                      {sub.assessments.map((ass) => (
                        <div
                          key={ass.id}
                          className="sf-row flex flex-wrap items-center justify-between gap-3 py-3"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-ink">
                              {ass.title}
                            </p>
                            <div className="mt-0.5 flex items-center gap-2 font-mono text-[11px] text-ink-muted">
                              {ass.dueDate && (
                                <span>
                                  {new Date(ass.dueDate).toLocaleDateString(
                                    "pt-BR"
                                  )}
                                </span>
                              )}
                              {ass.weight && <span>· Peso {ass.weight}</span>}
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5">
                            {ass.grade ? (
                              <span className="rounded-lg border border-border bg-surface-elevated px-3 py-1 font-mono text-sm font-bold text-ink">
                                {ass.grade}
                              </span>
                            ) : (
                              <span className="text-xs text-ink-muted">
                                Sem nota
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setEditingAssessment({
                                  subjectId: sub.subjectId,
                                  assessmentId: ass.id,
                                  title: ass.title,
                                  grade: ass.grade ?? "",
                                  weight: ass.weight ?? "",
                                })
                              }
                              className="sf-btn inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink hover:border-line-strong"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              <span>{ass.grade ? "Editar" : "Lançar"}</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </GlowCard>
              );
            })}
          </div>
        )
      ) : (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative min-w-[240px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                type="text"
                value={noteSearch}
                onChange={(e) => setNoteSearch(e.target.value)}
                placeholder="Buscar no caderno de anotações..."
                className="w-full rounded-xl border border-border bg-surface py-2.5 pr-3 pl-9 text-xs text-ink placeholder:text-ink-muted focus:border-primary focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() =>
                setNoteModal({
                  title: "",
                  subjectId: initialData.allSubjects[0]?.id ?? "",
                  content: "",
                })
              }
              className="sf-btn inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-on-primary"
            >
              <Plus className="h-4 w-4" />
              <span>Nova anotação</span>
            </button>
          </div>

          {filteredNotes.length === 0 ? (
            <EmptyState
              icon={<NotebookPen className="h-6 w-6" />}
              title="Caderno vazio"
              description="Crie anotações rápidas das suas aulas. Elas ficam sincronizadas com a Biblioteca para você gerar resumos, simulados e flashcards com IA."
              action={
                <button
                  type="button"
                  onClick={() =>
                    setNoteModal({
                      title: "",
                      subjectId: initialData.allSubjects[0]?.id ?? "",
                      content: "",
                    })
                  }
                  className="sf-btn inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-on-primary"
                >
                  <Plus className="h-4 w-4" />
                  <span>Escrever primeira nota</span>
                </button>
              }
            />
          ) : (
            <StaggerGrid className="grid gap-4 sm:grid-cols-2">
              {filteredNotes.map((note) => (
                <StaggerItem key={note.id}>
                  <GlowCard className="flex h-full flex-col justify-between p-5">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="rounded-md border border-border bg-surface-elevated px-2 py-0.5 text-[11px] font-semibold text-ink-muted">
                          {note.subjectName ?? "Geral"}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              setNoteModal({
                                id: note.id,
                                title: note.title,
                                subjectId: note.subjectId ?? "",
                                content: note.content,
                              })
                            }
                            aria-label={`Editar ${note.title}`}
                            className="sf-btn rounded-lg p-1.5 text-ink-muted hover:bg-surface-elevated hover:text-ink"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteNote(note.id)}
                            aria-label={`Excluir ${note.title}`}
                            className="sf-btn rounded-lg p-1.5 text-ink-muted hover:bg-danger-soft hover:text-danger"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <h3 className="mt-3 font-display text-base font-bold text-ink">
                        {note.title}
                      </h3>
                      <p className="mt-2 line-clamp-4 text-xs leading-relaxed whitespace-pre-line text-ink-muted">
                        {note.content}
                      </p>
                    </div>

                    <p className="mt-4 border-t border-border pt-2.5 font-mono text-[10px] text-ink-muted">
                      Atualizada em{" "}
                      {new Date(note.updatedAt).toLocaleDateString("pt-BR")}
                    </p>
                  </GlowCard>
                </StaggerItem>
              ))}
            </StaggerGrid>
          )}
        </section>
      )}

      {/* Modal de Lançamento de Nota */}
      {editingAssessment && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-3 backdrop-blur-xs sm:items-center"
        >
          <div className="animate-sf-pop w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-card">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-ink">
                Nota · {editingAssessment.title}
              </h3>
              <button
                type="button"
                onClick={() => setEditingAssessment(null)}
                className="rounded-lg p-1.5 text-ink-muted hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveGrade} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink-muted">
                    Nota (ex.: 8.5)
                  </label>
                  <input
                    type="text"
                    value={editingAssessment.grade}
                    onChange={(e) =>
                      setEditingAssessment({
                        ...editingAssessment,
                        grade: e.target.value,
                      })
                    }
                    placeholder="Ex.: 8.5"
                    className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 font-mono text-sm text-ink focus:border-primary focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink-muted">
                    Peso (ex.: 40% ou 2)
                  </label>
                  <input
                    type="text"
                    value={editingAssessment.weight}
                    onChange={(e) =>
                      setEditingAssessment({
                        ...editingAssessment,
                        weight: e.target.value,
                      })
                    }
                    placeholder="Opcional"
                    className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 font-mono text-sm text-ink focus:border-primary focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingGrade}
                className="sf-btn flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-bold text-on-primary disabled:opacity-50"
              >
                {savingGrade ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Check className="h-4 w-4" />
                )}
                <span>Salvar nota</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Anotação do Caderno */}
      {noteModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-3 backdrop-blur-xs sm:items-center"
        >
          <div className="animate-sf-pop max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-surface p-6 shadow-card">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-ink">
                {noteModal.id ? "Editar anotação" : "Nova anotação"}
              </h3>
              <button
                type="button"
                onClick={() => setNoteModal(null)}
                className="rounded-lg p-1.5 text-ink-muted hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveNote} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-ink-muted">
                  Título
                </label>
                <input
                  type="text"
                  value={noteModal.title}
                  onChange={(e) =>
                    setNoteModal({ ...noteModal, title: e.target.value })
                  }
                  required
                  placeholder="Ex.: Resumo de Ciclo Celular"
                  className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm text-ink focus:border-primary focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-muted">
                  Disciplina
                </label>
                <select
                  value={noteModal.subjectId}
                  onChange={(e) =>
                    setNoteModal({ ...noteModal, subjectId: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3 py-2.5 text-sm text-ink focus:border-primary focus:outline-none"
                >
                  <option value="">Geral</option>
                  {initialData.allSubjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-muted">
                  Conteúdo (mínimo 10 caracteres)
                </label>
                <textarea
                  rows={8}
                  value={noteModal.content}
                  onChange={(e) =>
                    setNoteModal({ ...noteModal, content: e.target.value })
                  }
                  required
                  minLength={10}
                  placeholder="Escreva seus pontos-chave, fórmulas ou resumos..."
                  className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm text-ink focus:border-primary focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={savingNote}
                className="sf-btn flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-bold text-on-primary disabled:opacity-50"
              >
                {savingNote && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Salvar anotação</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
