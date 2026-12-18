"use client";

import {
  Award,
  BookOpenCheck,
  Calendar,
  CheckCircle2,
  Circle,
  FileText,
  Flame,
  GraduationCap,
  HelpCircle,
  Layers,
  NotebookTabs,
  Play,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import {
  CircularRing,
  CountUp,
  GlowCard,
  MiniBarChart,
  SpringProgressBar,
  StaggerGrid,
  StaggerItem,
} from "@/components/ui/motion-primitives";
import type { AcademicOverviewData } from "@/lib/academic/queries";
import type { CurrentProfile } from "@/lib/auth/current-profile";
import type { ExamHubItem } from "@/lib/exams/queries";
import type { DeckHubItem } from "@/lib/flashcards/queries";
import type { MaterialListItem } from "@/lib/library/queries";
import type { NotesHubData } from "@/lib/notes/queries";

const HIDE_GUIDE_KEY = "studyflow_hide_onboarding_v1";
const emptySubscribe = () => () => {};

export function DashboardOverview({
  profile,
  academic,
  notesData,
  materialsCount,
  recentMaterials,
  examStats,
  recentExams,
  flashcardsStats,
  dueDecks,
}: {
  profile: CurrentProfile;
  academic: AcademicOverviewData;
  notesData: NotesHubData;
  materialsCount: number;
  recentMaterials: MaterialListItem[];
  examStats: {
    totalExams: number;
    totalQuestions: number;
    completedAttempts: number;
    avgScore: number;
    recentScores: Array<{ id: string; scorePercent: number }>;
  };
  recentExams: ExamHubItem[];
  flashcardsStats: {
    totalDecks: number;
    totalCards: number;
    totalDue: number;
  };
  dueDecks: DeckHubItem[];
}) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [guideDismissed, setGuideDismissed] = useState(false);

  const hideGuide =
    guideDismissed ||
    (mounted && window.localStorage.getItem(HIDE_GUIDE_KEY) === "1");

  const pendingAssessments = academic.assessments.filter(
    (a) => a.status !== "completed"
  );

  const semesterAvgProgress =
    academic.subjects.length > 0
      ? Math.round(
          academic.subjects.reduce((acc, s) => acc + s.progressPercent, 0) /
            academic.subjects.length
        )
      : 0;

  const onboardingSteps = [
    {
      done: academic.subjects.length > 0,
      label: "1. Cadastre suas matérias e provas",
      href: "/academico",
      hint: "Organize seu semestre",
    },
    {
      done: materialsCount > 0,
      label: "2. Envie um PDF, Word ou anotação",
      href: "/biblioteca",
      hint: "Base para a IA estudar com você",
    },
    {
      done: examStats.totalExams > 0 || flashcardsStats.totalDecks > 0,
      label: "3. Gere um simulado ou flashcards",
      href: "/simulados",
      hint: "Pratique no Modo Estudo ou Prova",
    },
    {
      done: notesData.totalGraded > 0,
      label: "4. Lance uma nota na Central de Notas",
      href: "/notas",
      hint: "Acompanhe sua média ponderada",
    },
  ];
  const completedStepsCount = onboardingSteps.filter((s) => s.done).length;

  const quickLinks = [
    {
      href: "/academico",
      title: "Acadêmico",
      description: "Semestres, disciplinas e avaliações.",
      icon: GraduationCap,
    },
    {
      href: "/notas",
      title: "Central de Notas",
      description: "Boletim de médias e caderno rápido.",
      icon: NotebookTabs,
    },
    {
      href: "/biblioteca",
      title: "Biblioteca",
      description: "PDFs, slides, Word e análise com IA.",
      icon: FileText,
    },
    {
      href: "/simulados",
      title: "Simulados",
      description: "Modo Estudo e Modo Prova com Gemini.",
      icon: BookOpenCheck,
    },
    {
      href: "/flashcards",
      title: "Flashcards",
      description: "Flip 3D, swipe e revisão espaçada.",
      icon: Layers,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Hero minimalista preto e branco */}
      <GlowCard className="p-6 md:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-elevated px-3 py-1 font-mono text-[11px] font-semibold text-ink-muted">
              <Sparkles className="h-3 w-3 text-ink" />
              <span>{profile.course}</span>
            </span>
            <h1 className="font-display text-2xl font-bold tracking-tight text-ink md:text-3xl">
              Olá, {profile.name}.
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-ink-muted">
              {academic.activeSemester
                ? `Período atual: ${academic.activeSemester.academicYear} · ${academic.activeSemester.name}.`
                : "Crie seu semestre atual em Acadêmico para organizar matérias e provas."}{" "}
              Meta diária:{" "}
              <strong className="font-mono text-ink">
                {profile.dailyGoalMinutes} min
              </strong>
              .
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href="/notas"
              className="sf-btn inline-flex items-center gap-2 rounded-xl border border-border bg-surface-elevated px-4 py-2.5 text-xs font-bold text-ink hover:border-line-strong"
            >
              <NotebookTabs className="h-4 w-4" />
              <span>Central de Notas</span>
            </Link>
            <Link
              href="/simulados"
              className="sf-btn inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-on-primary shadow-sm hover:opacity-90"
            >
              <BookOpenCheck className="h-4 w-4" />
              <span>Novo simulado</span>
            </Link>
          </div>
        </div>
      </GlowCard>

      {/* Guia rápido de Primeiros Passos (pode ser ocultado quando dominar) */}
      {!hideGuide && completedStepsCount < onboardingSteps.length && (
        <section className="rounded-2xl border border-border bg-surface p-5 shadow-card">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-surface-elevated text-ink">
                <HelpCircle className="h-4.5 w-4.5" />
              </div>
              <div>
                <h2 className="font-display text-sm font-bold text-ink">
                  Por onde começar ({completedStepsCount}/
                  {onboardingSteps.length})
                </h2>
                <p className="text-xs text-ink-muted">
                  Siga estes 4 passos ou clique em &ldquo;Como usar&rdquo; no topo a qualquer momento.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                window.localStorage.setItem(HIDE_GUIDE_KEY, "1");
                setGuideDismissed(true);
              }}
              aria-label="Ocultar guia"
              className="rounded-lg p-1 text-ink-muted hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {onboardingSteps.map((step) => (
              <Link
                key={step.href}
                href={step.href}
                className={`sf-btn flex items-start gap-2.5 rounded-xl border p-3 transition-colors ${
                  step.done
                    ? "border-success/30 bg-success-soft/35"
                    : "border-border bg-surface-elevated hover:border-line-strong"
                }`}
              >
                {step.done ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                ) : (
                  <Circle className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-bold text-ink">{step.label}</p>
                  <p className="mt-0.5 text-[11px] text-ink-muted">
                    {step.hint}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* KPIs Principais */}
      <StaggerGrid className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <StaggerItem>
          <Link href="/notas" className="block h-full">
            <GlowCard className="flex h-full flex-col justify-between p-4.5">
              <div className="flex items-center justify-between">
                <p className="font-mono text-[11px] font-semibold text-ink-muted uppercase">
                  Média geral
                </p>
                <Award className="h-4 w-4 text-ink-muted" />
              </div>
              <p className="mt-2 text-2xl font-bold text-ink md:text-3xl">
                {notesData.overallAverage !== null ? (
                  <CountUp value={notesData.overallAverage} decimals={1} />
                ) : (
                  <span className="font-mono text-ink-muted">—</span>
                )}
              </p>
              <p className="mt-1 text-[11px] text-ink-muted">
                {notesData.totalGraded} de {notesData.totalAssessments} provas
                lançadas
              </p>
            </GlowCard>
          </Link>
        </StaggerItem>

        <StaggerItem>
          <Link href="/simulados" className="block h-full">
            <GlowCard className="flex h-full items-center justify-between gap-3 p-4.5">
              <div>
                <p className="font-mono text-[11px] font-semibold text-ink-muted uppercase">
                  Taxa de acertos
                </p>
                <p className="mt-2 text-2xl font-bold text-ink md:text-3xl">
                  <CountUp value={examStats.avgScore} suffix="%" />
                </p>
                <p className="mt-1 text-[11px] text-ink-muted">
                  {examStats.completedAttempts} simulados feitos
                </p>
              </div>
              <CircularRing
                percent={examStats.avgScore}
                color={
                  examStats.avgScore >= 60 ? "var(--success)" : "var(--ink)"
                }
                label={`${examStats.avgScore}%`}
              />
            </GlowCard>
          </Link>
        </StaggerItem>

        <StaggerItem>
          <Link href="/flashcards" className="block h-full">
            <GlowCard className="flex h-full flex-col justify-between p-4.5">
              <div className="flex items-center justify-between">
                <p className="font-mono text-[11px] font-semibold text-ink-muted uppercase">
                  Revisar hoje
                </p>
                <Flame
                  className={`h-4 w-4 ${
                    flashcardsStats.totalDue > 0
                      ? "text-warning"
                      : "text-success"
                  }`}
                />
              </div>
              <p className="mt-2 text-2xl font-bold text-ink md:text-3xl">
                <CountUp value={flashcardsStats.totalDue} />
              </p>
              <p className="mt-1 text-[11px] text-ink-muted">
                de {flashcardsStats.totalCards} flashcards ({materialsCount}{" "}
                materiais)
              </p>
            </GlowCard>
          </Link>
        </StaggerItem>

        <StaggerItem>
          <Link href="/academico" className="block h-full">
            <GlowCard className="flex h-full flex-col justify-between p-4.5">
              <div className="flex items-center justify-between">
                <p className="font-mono text-[11px] font-semibold text-ink-muted uppercase">
                  Semestre
                </p>
                <TrendingUp className="h-4 w-4 text-ink-muted" />
              </div>
              <p className="mt-2 text-2xl font-bold text-ink md:text-3xl">
                <CountUp value={semesterAvgProgress} suffix="%" />
              </p>
              <div className="mt-2">
                <SpringProgressBar percent={semesterAvgProgress} />
              </div>
            </GlowCard>
          </Link>
        </StaggerItem>
      </StaggerGrid>

      {/* Evolução recente dos simulados + Progresso por disciplina */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-surface p-6 shadow-card">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-ink">
              Progresso por disciplina
            </h2>
            <Link
              href="/academico"
              className="sf-link-draw text-xs font-bold text-ink"
            >
              Gerenciar
            </Link>
          </div>
          {academic.subjects.length === 0 ? (
            <p className="mt-4 text-sm text-ink-muted">
              Cadastre as matérias do semestre em Acadêmico para acompanhar seu progresso.
            </p>
          ) : (
            <div className="sf-rows mt-4 space-y-3">
              {academic.subjects.slice(0, 4).map((subject) => (
                <Link
                  key={subject.id}
                  href={`/academico/${subject.id}`}
                  className="sf-row block rounded-xl border border-border bg-surface-elevated p-3.5"
                >
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-ink">{subject.name}</span>
                    <span className="font-mono text-ink-muted">
                      {subject.progressPercent}%
                    </span>
                  </div>
                  <div className="mt-2">
                    <SpringProgressBar percent={subject.progressPercent} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        <div className="flex flex-col gap-6">
          {examStats.recentScores.length > 0 && (
            <section className="rounded-2xl border border-border bg-surface p-6 shadow-card">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold text-ink">
                    Evolução nos simulados
                  </h2>
                  <p className="text-xs text-ink-muted">
                    Últimas {examStats.recentScores.length} tentativas concluídas
                  </p>
                </div>
                <span className="font-mono text-xs font-bold text-ink">
                  Média {examStats.avgScore}%
                </span>
              </div>
              <div className="mt-4">
                <MiniBarChart
                  values={examStats.recentScores.map((s) => s.scorePercent)}
                  height={56}
                />
              </div>
            </section>
          )}

          <section className="rounded-2xl border border-border bg-surface p-6 shadow-card">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-ink-muted" />
                <h2 className="font-display text-lg font-bold text-ink">
                  Próximas avaliações
                </h2>
              </div>
              <Link
                href="/academico"
                className="sf-link-draw text-xs font-bold text-ink"
              >
                Ver todas
              </Link>
            </div>
            {pendingAssessments.length === 0 ? (
              <p className="mt-4 text-sm text-ink-muted">
                Nenhuma avaliação pendente cadastrada.
              </p>
            ) : (
              <div className="sf-rows mt-4 divide-y divide-border">
                {pendingAssessments.slice(0, 3).map((ass) => (
                  <div
                    key={ass.id}
                    className="sf-row flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-ink">
                        {ass.title}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {ass.subjectName}
                      </p>
                    </div>
                    {ass.dueDate && (
                      <span className="shrink-0 rounded-lg border border-border bg-surface-elevated px-2.5 py-1 font-mono text-[11px] font-semibold text-ink">
                        {new Date(ass.dueDate).toLocaleDateString("pt-BR")}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {dueDecks.length > 0 && (
            <section className="rounded-2xl border border-border bg-surface p-6 shadow-card">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-ink">
                  Flashcards para revisar hoje
                </h2>
                <Link
                  href="/flashcards"
                  className="sf-link-draw text-xs font-bold text-ink"
                >
                  Abrir baralhos
                </Link>
              </div>
              <div className="sf-rows mt-3 space-y-2.5">
                {dueDecks.slice(0, 3).map((item) => (
                  <Link
                    key={item.deck.id}
                    href={`/flashcards/${item.deck.id}`}
                    className="sf-row flex items-center justify-between rounded-xl border border-border bg-surface-elevated p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-ink">
                        {item.deck.title}
                      </p>
                      <p className="font-mono text-[11px] text-warning">
                        {item.dueCards} pendentes
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-on-primary">
                      <Play className="h-3 w-3" />
                      Revisar
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      {(recentMaterials.length > 0 || recentExams.length > 0) && (
        <div className="grid gap-6 md:grid-cols-2">
          {recentMaterials.length > 0 && (
            <section className="rounded-2xl border border-border bg-surface p-6 shadow-card">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-ink">
                  Materiais recentes
                </h2>
                <Link
                  href="/biblioteca"
                  className="sf-link-draw text-xs font-bold text-ink"
                >
                  Biblioteca
                </Link>
              </div>
              <div className="sf-rows mt-3 divide-y divide-border">
                {recentMaterials.slice(0, 4).map((mat) => (
                  <div
                    key={mat.id}
                    className="sf-row flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">
                        {mat.title}
                      </p>
                      <p className="truncate text-xs text-ink-muted">
                        {mat.subjectName ?? "Geral"}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-ink-muted">
                      {mat.extractedWordCount > 0
                        ? `${mat.extractedWordCount}w`
                        : "Arquivo"}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {recentExams.length > 0 && (
            <section className="rounded-2xl border border-border bg-surface p-6 shadow-card">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-ink">
                  Simulados recentes
                </h2>
                <Link
                  href="/simulados"
                  className="sf-link-draw text-xs font-bold text-ink"
                >
                  Ver todos
                </Link>
              </div>
              <div className="sf-rows mt-3 divide-y divide-border">
                {recentExams.slice(0, 4).map((item) => (
                  <Link
                    key={item.exam.id}
                    href={`/simulados/${item.exam.id}`}
                    className="sf-row flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">
                        {item.exam.title}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {item.exam.mode === "study"
                          ? "Modo Estudo"
                          : "Modo Prova"}{" "}
                        · {item.exam.questionCount} questões
                      </p>
                    </div>
                    {item.latestAttempt?.status === "completed" && (
                      <span className="shrink-0 rounded-lg bg-success-soft px-2.5 py-0.5 font-mono text-xs font-bold text-success">
                        {item.latestAttempt.scorePercent}%
                      </span>
                    )}
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Acesso rápido */}
      <StaggerGrid className="grid grid-cols-2 gap-3.5 md:grid-cols-5">
        {quickLinks.map((item) => {
          const Icon = item.icon;
          return (
            <StaggerItem key={item.href}>
              <Link href={item.href} className="block h-full">
                <GlowCard className="h-full p-4">
                  <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface-elevated text-ink">
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <h3 className="mt-3 font-display text-sm font-bold text-ink">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs text-ink-muted">
                    {item.description}
                  </p>
                </GlowCard>
              </Link>
            </StaggerItem>
          );
        })}
      </StaggerGrid>
    </div>
  );
}
