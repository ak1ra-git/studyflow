"use client";

import {
  BookOpen,
  Calendar,
  CheckCircle2,
  FolderKanban,
  GraduationCap,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  User,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { PageTip } from "@/components/help/page-tip";
import {
  CountUp,
  EmptyState,
  fireConfetti,
  GlowCard,
  SpringProgressBar,
  StaggerGrid,
  StaggerItem,
} from "@/components/ui/motion-primitives";
import type {
  AcademicOverviewData,
  AssessmentRecord,
  SemesterRecord,
  SubjectRecord,
} from "@/lib/academic/queries";

const SUBJECT_COLORS = [
  "#3B82F6", // Electric Blue
  "#8B5CF6", // Violet
  "#10B981", // Emerald
  "#06B6D4", // Cyan
  "#F59E0B", // Amber
  "#EC4899", // Pink
];

const ASSESSMENT_TYPE_LABEL: Record<AssessmentRecord["assessmentType"], string> = {
  exam: "Prova",
  assignment: "Trabalho",
  seminar: "Seminário",
  project: "Projeto",
  other: "Atividade",
};

const ASSESSMENT_STATUS_META: Record<
  AssessmentRecord["status"],
  { label: string; badgeClass: string }
> = {
  upcoming: {
    label: "Agendada",
    badgeClass: "bg-surface-elevated text-ink-muted border-border",
  },
  studying: {
    label: "Estudando",
    badgeClass: "border border-border bg-surface-elevated text-ink border-primary/30",
  },
  completed: {
    label: "Concluída",
    badgeClass: "bg-success-soft text-success border-success/30",
  },
};

function formatDaysUntil(dueDate: Date | string | null): string | null {
  if (!dueDate) return null;
  const target = new Date(dueDate);
  if (Number.isNaN(target.getTime())) return null;

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTarget = new Date(
    target.getFullYear(),
    target.getMonth(),
    target.getDate()
  );
  const diffDays = Math.round(
    (startOfTarget.getTime() - startOfToday.getTime()) / (1000 * 60 * 60 * 24)
  );

  if (diffDays === 0) return "Hoje";
  if (diffDays === 1) return "Amanhã";
  if (diffDays > 1) return `Em ${diffDays} dias`;
  return `Há ${Math.abs(diffDays)} d`;
}

export function AcademicView({
  initialData,
  profileCourse,
}: {
  initialData: AcademicOverviewData;
  profileCourse: string;
}) {
  const router = useRouter();
  const [semesters, setSemesters] = useState<SemesterRecord[]>(
    initialData.semesters
  );
  const [activeSemester, setActiveSemester] = useState<SemesterRecord | null>(
    initialData.activeSemester
  );
  const [subjects, setSubjects] = useState<SubjectRecord[]>(
    initialData.subjects
  );
  const [assessments, setAssessments] = useState(initialData.assessments);

  const [modal, setModal] = useState<
    "semester" | "subject" | "assessment" | null
  >(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Semester form state
  const [semYear, setSemYear] = useState(String(new Date().getFullYear()));
  const [semName, setSemName] = useState("");
  const [semType, setSemType] = useState<"academic" | "independent">("academic");
  const [semCurrent, setSemCurrent] = useState(true);

  // Subject form state
  const [subName, setSubName] = useState("");
  const [subCode, setSubCode] = useState("");
  const [subProf, setSubProf] = useState("");
  const [subColor, setSubColor] = useState(SUBJECT_COLORS[0]);
  const [subDesc, setSubDesc] = useState("");

  // Assessment form state
  const [assSubjectId, setAssSubjectId] = useState(
    initialData.subjects[0]?.id ?? ""
  );
  const [assTitle, setAssTitle] = useState("");
  const [assType, setAssType] =
    useState<AssessmentRecord["assessmentType"]>("exam");
  const [assDueDate, setAssDueDate] = useState("");
  const [assTopicsText, setAssTopicsText] = useState("");
  const [assWeight, setAssWeight] = useState("");

  const avgProgress =
    subjects.length > 0
      ? Math.round(
          subjects.reduce((acc, s) => acc + s.progressPercent, 0) /
            subjects.length
        )
      : 0;

  const pendingAssessments = assessments.filter(
    (a) => a.status !== "completed"
  ).length;

  async function handleCreateSemester(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/academic/semesters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          academicYear: Number(semYear) || new Date().getFullYear(),
          name: semName.trim(),
          type: semType,
          isCurrent: semCurrent,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        semester?: SemesterRecord;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.semester) {
        setError(data.error ?? "Erro ao criar semestre.");
        setSubmitting(false);
        return;
      }

      setSemesters((prev) => [
        data.semester!,
        ...prev.map((s) =>
          data.semester!.isCurrent ? { ...s, isCurrent: false } : s
        ),
      ]);
      setActiveSemester(data.semester);
      setSubjects([]);
      setAssessments([]);
      setSemName("");
      setModal(null);
      router.push(`/academico?semesterId=${data.semester.id}`);
      router.refresh();
    } catch {
      setError("Erro de rede ao salvar semestre.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSetCurrentSemester(semesterId: string) {
    const res = await fetch(`/api/academic/semesters/${semesterId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isCurrent: true }),
    });
    if (res.ok) {
      setSemesters((prev) =>
        prev.map((s) => ({ ...s, isCurrent: s.id === semesterId }))
      );
      if (activeSemester?.id === semesterId) {
        setActiveSemester({ ...activeSemester, isCurrent: true });
      }
      router.refresh();
    }
  }

  async function handleCreateSubject(e: FormEvent) {
    e.preventDefault();
    if (!activeSemester) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/academic/subjects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          semesterId: activeSemester.id,
          name: subName.trim(),
          code: subCode.trim() || null,
          professor: subProf.trim() || null,
          color: subColor,
          description: subDesc.trim() || null,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        subject?: SubjectRecord;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.subject) {
        setError(data.error ?? "Erro ao criar disciplina.");
        setSubmitting(false);
        return;
      }

      setSubjects((prev) =>
        [...prev, data.subject!].sort((a, b) => a.name.localeCompare(b.name))
      );
      if (!assSubjectId) setAssSubjectId(data.subject.id);
      setSubName("");
      setSubCode("");
      setSubProf("");
      setSubDesc("");
      setModal(null);
      router.refresh();
    } catch {
      setError("Erro de rede ao salvar disciplina.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteSubject(subjectId: string) {
    const res = await fetch(`/api/academic/subjects/${subjectId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setSubjects((prev) => prev.filter((s) => s.id !== subjectId));
      setAssessments((prev) => prev.filter((a) => a.subjectId !== subjectId));
      router.refresh();
    }
  }

  async function handleCreateAssessment(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const topics = assTopicsText
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    try {
      const res = await fetch("/api/academic/assessments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectId: assSubjectId,
          title: assTitle.trim(),
          assessmentType: assType,
          dueDate: assDueDate || null,
          topics,
          weight: assWeight.trim() || null,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        assessment?: AssessmentRecord;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.assessment) {
        setError(data.error ?? "Erro ao criar avaliação.");
        setSubmitting(false);
        return;
      }

      const subject = subjects.find((s) => s.id === data.assessment!.subjectId);
      setAssessments((prev) => [
        ...prev,
        {
          ...data.assessment!,
          subjectName: subject?.name ?? "Disciplina",
          subjectColor: subject?.color ?? "#3B82F6",
        },
      ]);
      setAssTitle("");
      setAssDueDate("");
      setAssTopicsText("");
      setAssWeight("");
      setModal(null);
      router.refresh();
    } catch {
      setError("Erro de rede ao criar avaliação.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCycleAssessmentStatus(item: AssessmentRecord) {
    const nextMap: Record<
      AssessmentRecord["status"],
      AssessmentRecord["status"]
    > = {
      upcoming: "studying",
      studying: "completed",
      completed: "upcoming",
    };
    const nextStatus = nextMap[item.status];

    const res = await fetch(`/api/academic/assessments/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });

    if (res.ok) {
      setAssessments((prev) =>
        prev.map((a) => (a.id === item.id ? { ...a, status: nextStatus } : a))
      );
      if (nextStatus === "completed") {
        fireConfetti();
      }
    }
  }

  async function handleDeleteAssessment(assessmentId: string) {
    const res = await fetch(`/api/academic/assessments/${assessmentId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setAssessments((prev) => prev.filter((a) => a.id !== assessmentId));
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Cabeçalho & Seletor de Semestre */}
      <section className="rounded-2xl border border-border bg-surface p-6 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-elevated px-3 py-1 font-mono text-[11px] font-semibold text-ink-muted">
              <GraduationCap className="h-3.5 w-3.5" />
              <span>{profileCourse}</span>
            </div>
            <h1 className="mt-3 font-display text-2xl font-bold text-ink md:text-3xl">
              Organização Acadêmica
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              Mantenha cada semestre ou trilha independente separado com suas disciplinas e avaliações.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setError(null);
                setModal("semester");
              }}
              className="sf-btn inline-flex items-center gap-1.5 rounded-2xl border border-border bg-surface-elevated px-4 py-2.5 text-xs font-bold text-ink hover:border-primary/50"
            >
              <Plus className="h-4 w-4 text-ink" />
              <span>Novo período</span>
            </button>

            {activeSemester && (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setModal("subject");
                }}
                className="sf-btn inline-flex items-center gap-1.5 rounded-2xl bg-primary px-4 py-2.5 text-xs font-bold text-on-primary shadow-sm hover:opacity-95"
              >
                <Plus className="h-4 w-4" />
                <span>Nova disciplina</span>
              </button>
            )}
          </div>
        </div>

        {/* Chips de Semestres */}
        {semesters.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-border pt-4">
            {semesters.map((sem) => {
              const isSelected = sem.id === activeSemester?.id;
              return (
                <button
                  key={sem.id}
                  type="button"
                  onClick={() =>
                    router.push(`/academico?semesterId=${sem.id}`)
                  }
                  className={`sf-btn inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
                    isSelected
                      ? "border-primary border border-border bg-surface-elevated text-ink"
                      : "border-border bg-surface-elevated text-ink-muted hover:text-ink"
                  }`}
                >
                  <span className="font-mono text-[11px] opacity-80">
                    {sem.academicYear}
                  </span>
                  <span>{sem.name}</span>
                  {sem.isCurrent && (
                    <span className="rounded-full bg-success-soft px-2 py-0.5 text-[10px] font-bold text-success">
                      Atual
                    </span>
                  )}
                </button>
              );
            })}

            {activeSemester && !activeSemester.isCurrent && (
              <button
                type="button"
                onClick={() => handleSetCurrentSemester(activeSemester.id)}
                className="sf-link-draw ml-auto text-xs font-semibold text-ink"
              >
                Definir como semestre atual
              </button>
            )}
          </div>
        )}
      </section>

      <PageTip
        storageKey="academico"
        title="Como usar"
        description="1) Escolha ou crie o período atual no topo. 2) Adicione suas disciplinas. 3) Cadastre provas e trabalhos — eles aparecem automaticamente na Central de Notas para lançar suas notas."
      />

      {!activeSemester ? (
        <EmptyState
          icon={<FolderKanban className="h-7 w-7" />}
          title="Crie seu primeiro semestre ou trilha"
          description="Organize sua graduação por períodos (ex.: 2026.2) ou crie uma trilha para estudos independentes de tecnologia e cursos."
          action={
            <button
              type="button"
              onClick={() => setModal("semester")}
              className="sf-btn inline-flex items-center gap-2 rounded-2xl bg-primary px-5 py-3 text-sm font-bold text-on-primary shadow-sm"
            >
              <Plus className="h-4 w-4" />
              <span>Criar primeiro período</span>
            </button>
          }
        />
      ) : (
        <>
          {/* Métricas rápidas com Count-Up */}
          <StaggerGrid className="grid grid-cols-3 gap-3 md:gap-4">
            <StaggerItem>
              <GlowCard className="p-4 md:p-5">
                <p className="font-mono text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
                  Disciplinas
                </p>
                <p className="mt-2 text-2xl font-bold text-ink md:text-3xl">
                  <CountUp value={subjects.length} />
                </p>
              </GlowCard>
            </StaggerItem>
            <StaggerItem>
              <GlowCard className="p-4 md:p-5" accentColor="#8B5CF6">
                <p className="font-mono text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
                  Avaliações ativas
                </p>
                <p className="mt-2 text-2xl font-bold text-ink md:text-3xl">
                  <CountUp value={pendingAssessments} />
                </p>
              </GlowCard>
            </StaggerItem>
            <StaggerItem>
              <GlowCard className="p-4 md:p-5" accentColor="#10B981">
                <p className="font-mono text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
                  Progresso médio
                </p>
                <p className="mt-2 text-2xl font-bold text-ink md:text-3xl">
                  <CountUp value={avgProgress} suffix="%" />
                </p>
              </GlowCard>
            </StaggerItem>
          </StaggerGrid>

          {/* Disciplinas */}
          <section className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-ink">
                Disciplinas · {activeSemester.name}
              </h2>
              {subjects.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setAssSubjectId(subjects[0].id);
                    setError(null);
                    setModal("assessment");
                  }}
                  className="sf-btn inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-bold text-ink hover:border-accent/50"
                >
                  <Calendar className="h-3.5 w-3.5 text-ink-muted" />
                  <span>Nova avaliação</span>
                </button>
              )}
            </div>

            {subjects.length === 0 ? (
              <EmptyState
                icon={<BookOpen className="h-7 w-7" />}
                title="Nenhuma disciplina neste período"
                description="Adicione as matérias do semestre ou tópicos da sua trilha para vincular materiais, provas e simulados."
                action={
                  <button
                    type="button"
                    onClick={() => setModal("subject")}
                    className="sf-btn inline-flex items-center gap-2 rounded-2xl bg-primary px-5 py-2.5 text-sm font-bold text-on-primary"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Adicionar disciplina</span>
                  </button>
                }
              />
            ) : (
              <StaggerGrid className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {subjects.map((subject) => {
                  const subjectAssessmentsCount = assessments.filter(
                    (a) => a.subjectId === subject.id && a.status !== "completed"
                  ).length;

                  return (
                    <StaggerItem key={subject.id}>
                      <GlowCard
                        accentColor={subject.color}
                        className="flex h-full flex-col justify-between p-5"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span
                                className="h-3 w-3 rounded-full"
                                style={{ backgroundColor: subject.color }}
                              />
                              {subject.code ? (
                                <span className="rounded-full border border-border bg-surface-elevated px-2.5 py-0.5 font-mono text-[11px] font-semibold text-ink-muted">
                                  {subject.code}
                                </span>
                              ) : (
                                <span className="font-mono text-[11px] text-ink-muted">
                                  Disciplina
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteSubject(subject.id)}
                              aria-label={`Excluir ${subject.name}`}
                              className="sf-btn rounded-lg p-1.5 text-ink-muted hover:bg-danger-soft hover:text-danger"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <Link
                            href={`/academico/${subject.id}`}
                            className="sf-link-draw mt-3 inline-block font-display text-lg font-bold text-ink"
                          >
                            {subject.name}
                          </Link>

                          {subject.professor && (
                            <p className="mt-1.5 flex items-center gap-1.5 text-xs text-ink-muted">
                              <User className="h-3.5 w-3.5" />
                              <span className="truncate">{subject.professor}</span>
                            </p>
                          )}

                          {subject.description && (
                            <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-ink-muted">
                              {subject.description}
                            </p>
                          )}
                        </div>

                        <div className="mt-5 space-y-2.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-ink-muted">
                              {subjectAssessmentsCount}{" "}
                              {subjectAssessmentsCount === 1
                                ? "avaliação ativa"
                                : "avaliações ativas"}
                            </span>
                            <span className="font-mono font-bold text-ink">
                              {subject.progressPercent}%
                            </span>
                          </div>
                          <SpringProgressBar
                            percent={subject.progressPercent}
                            color={subject.color}
                          />
                          <div className="pt-1">
                            <Link
                              href={`/academico/${subject.id}`}
                              className="sf-link-draw inline-flex items-center gap-1 text-xs font-bold text-ink"
                            >
                              <span>Abrir disciplina</span>
                            </Link>
                          </div>
                        </div>
                      </GlowCard>
                    </StaggerItem>
                  );
                })}
              </StaggerGrid>
            )}
          </section>

          {/* Avaliações com Sibling-Dimming */}
          <section className="rounded-2xl border border-border bg-surface p-6 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-ink">
                  Avaliações &amp; Entregas
                </h2>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Clique no status para avançar a preparação (Agendada → Estudando → Concluída).
                </p>
              </div>
              {subjects.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setAssSubjectId(subjects[0].id);
                    setError(null);
                    setModal("assessment");
                  }}
                  className="sf-btn inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-on-primary"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Cadastrar avaliação</span>
                </button>
              )}
            </div>

            {assessments.length === 0 ? (
              <p className="mt-6 text-center text-sm text-ink-muted">
                Nenhuma avaliação cadastrada para este período ainda.
              </p>
            ) : (
              <div className="sf-rows mt-5 divide-y divide-border">
                {assessments.map((item) => {
                  const statusMeta = ASSESSMENT_STATUS_META[item.status];
                  const daysBadge = formatDaysUntil(item.dueDate);

                  return (
                    <div
                      key={item.id}
                      className="sf-row flex flex-col gap-3 py-4 first:pt-1 last:pb-1 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: item.subjectColor }}
                          />
                          <span className="text-xs font-semibold text-ink-muted">
                            {item.subjectName}
                          </span>
                          <span className="rounded-full border border-border bg-surface-elevated px-2 py-0.5 font-mono text-[10px] font-semibold text-ink-muted">
                            {ASSESSMENT_TYPE_LABEL[item.assessmentType]}
                          </span>
                          {daysBadge && (
                            <span className="rounded-full bg-primary-soft px-2 py-0.5 font-mono text-[10px] font-bold text-ink">
                              {daysBadge}
                            </span>
                          )}
                          {item.weight && (
                            <span className="font-mono text-[11px] text-ink-muted">
                              Peso: {item.weight}
                            </span>
                          )}
                        </div>

                        <p className="font-display text-base font-bold text-ink">
                          {item.title}
                        </p>

                        {item.topics.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {item.topics.map((topic) => (
                              <span
                                key={topic}
                                className="rounded-full border border-border bg-surface-elevated px-2.5 py-0.5 text-[11px] text-ink-muted"
                              >
                                {topic}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleCycleAssessmentStatus(item)}
                          className={`sf-btn inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold ${statusMeta.badgeClass}`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{statusMeta.label}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteAssessment(item.id)}
                          aria-label={`Remover ${item.title}`}
                          className="sf-btn rounded-xl p-2 text-ink-muted hover:bg-danger-soft hover:text-danger"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}

      {/* Modais */}
      {modal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-3 backdrop-blur-xs sm:items-center"
        >
          <div className="animate-sf-pop w-full max-w-lg rounded-2xl border border-border bg-surface p-6 shadow-card">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-ink" />
                <h3 className="font-display text-lg font-bold text-ink">
                  {modal === "semester" && "Novo período / trilha"}
                  {modal === "subject" && "Nova disciplina"}
                  {modal === "assessment" && "Nova avaliação"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-xl p-1.5 text-ink-muted hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {error && (
              <p className="mt-3 rounded-xl border border-danger/30 bg-danger-soft px-3 py-2 text-xs font-semibold text-danger">
                {error}
              </p>
            )}

            {modal === "semester" && (
              <form onSubmit={handleCreateSemester} className="mt-4 space-y-4">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-semibold text-ink-muted">
                      Ano letivo
                    </label>
                    <input
                      type="number"
                      value={semYear}
                      onChange={(e) => setSemYear(e.target.value)}
                      required
                      className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3 py-2.5 font-mono text-sm text-ink focus:border-primary focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-ink-muted">
                      Nome do período / trilha
                    </label>
                    <input
                      type="text"
                      value={semName}
                      onChange={(e) => setSemName(e.target.value)}
                      placeholder="Ex.: 2026.2 — 6º Semestre"
                      required
                      className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3 py-2.5 text-sm text-ink focus:border-primary focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setSemType("academic")}
                    className={`sf-btn flex-1 rounded-xl border px-3 py-2 text-xs font-bold ${
                      semType === "academic"
                        ? "border-primary border border-border bg-surface-elevated text-ink"
                        : "border-border bg-surface-elevated text-ink-muted"
                    }`}
                  >
                    Faculdade / Semestre
                  </button>
                  <button
                    type="button"
                    onClick={() => setSemType("independent")}
                    className={`sf-btn flex-1 rounded-xl border px-3 py-2 text-xs font-bold ${
                      semType === "independent"
                        ? "border-accent border border-border bg-surface-elevated text-ink-muted"
                        : "border-border bg-surface-elevated text-ink-muted"
                    }`}
                  >
                    Estudo Independente
                  </button>
                </div>

                <label className="flex items-center gap-2 text-xs font-medium text-ink">
                  <input
                    type="checkbox"
                    checked={semCurrent}
                    onChange={(e) => setSemCurrent(e.target.checked)}
                    className="h-4 w-4 rounded accent-primary"
                  />
                  <span>Definir como período atual</span>
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="sf-btn flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-sm font-bold text-on-primary disabled:opacity-50"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Salvar período</span>
                </button>
              </form>
            )}

            {modal === "subject" && (
              <form onSubmit={handleCreateSubject} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-ink-muted">
                    Nome da disciplina
                  </label>
                  <input
                    type="text"
                    value={subName}
                    onChange={(e) => setSubName(e.target.value)}
                    placeholder="Ex.: Arquitetura de Software / Imunologia"
                    required
                    className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm text-ink focus:border-primary focus:outline-none"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-ink-muted">
                      Código (opcional)
                    </label>
                    <input
                      type="text"
                      value={subCode}
                      onChange={(e) => setSubCode(e.target.value)}
                      placeholder="Ex.: ESW-402"
                      className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 font-mono text-sm text-ink focus:border-primary focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink-muted">
                      Professor(a) (opcional)
                    </label>
                    <input
                      type="text"
                      value={subProf}
                      onChange={(e) => setSubProf(e.target.value)}
                      placeholder="Ex.: Prof. Carlos"
                      className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm text-ink focus:border-primary focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink-muted">
                    Cor de destaque
                  </label>
                  <div className="mt-2 flex gap-2.5">
                    {SUBJECT_COLORS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setSubColor(hex)}
                        aria-label={`Cor ${hex}`}
                        style={{ backgroundColor: hex }}
                        className={`h-8 w-8 rounded-full transition-transform ${
                          subColor === hex
                            ? "scale-110 ring-2 ring-white ring-offset-2 ring-offset-surface"
                            : "opacity-70 hover:opacity-100"
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink-muted">
                    Ementa / Observações (opcional)
                  </label>
                  <textarea
                    rows={2}
                    value={subDesc}
                    onChange={(e) => setSubDesc(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2 text-sm text-ink focus:border-primary focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="sf-btn flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-sm font-bold text-on-primary disabled:opacity-50"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Salvar disciplina</span>
                </button>
              </form>
            )}

            {modal === "assessment" && (
              <form onSubmit={handleCreateAssessment} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-ink-muted">
                    Disciplina
                  </label>
                  <select
                    value={assSubjectId}
                    onChange={(e) => setAssSubjectId(e.target.value)}
                    required
                    className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm text-ink focus:border-primary focus:outline-none"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink-muted">
                    Nome da avaliação
                  </label>
                  <input
                    type="text"
                    value={assTitle}
                    onChange={(e) => setAssTitle(e.target.value)}
                    placeholder="Ex.: P1 — Padrões de Projeto"
                    required
                    className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm text-ink focus:border-primary focus:outline-none"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-semibold text-ink-muted">
                      Tipo
                    </label>
                    <select
                      value={assType}
                      onChange={(e) =>
                        setAssType(
                          e.target.value as AssessmentRecord["assessmentType"]
                        )
                      }
                      className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3 py-2.5 text-sm text-ink focus:border-primary focus:outline-none"
                    >
                      <option value="exam">Prova</option>
                      <option value="assignment">Trabalho</option>
                      <option value="seminar">Seminário</option>
                      <option value="project">Projeto</option>
                      <option value="other">Outro</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink-muted">
                      Data
                    </label>
                    <input
                      type="date"
                      value={assDueDate}
                      onChange={(e) => setAssDueDate(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3 py-2.5 text-sm text-ink focus:border-primary focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink-muted">
                      Peso (opcional)
                    </label>
                    <input
                      type="text"
                      value={assWeight}
                      onChange={(e) => setAssWeight(e.target.value)}
                      placeholder="Ex.: 40%"
                      className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3 py-2.5 text-sm text-ink focus:border-primary focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink-muted">
                    Conteúdos cobrados (separados por vírgula)
                  </label>
                  <input
                    type="text"
                    value={assTopicsText}
                    onChange={(e) => setAssTopicsText(e.target.value)}
                    placeholder="Ex.: SOLID, Factory, Strategy, Observer"
                    className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm text-ink focus:border-primary focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="sf-btn flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-sm font-bold text-on-primary disabled:opacity-50"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Cadastrar avaliação</span>
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
