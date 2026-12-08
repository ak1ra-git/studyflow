"use client";

import {
  BookOpenCheck,
  Calendar,
  FileText,
  Flame,
  GraduationCap,
  Layers,
  Play,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import {
  CountUp,
  GlowCard,
  SpringProgressBar,
  StaggerGrid,
  StaggerItem,
} from "@/components/ui/motion-primitives";
import type { AcademicOverviewData } from "@/lib/academic/queries";
import type { CurrentProfile } from "@/lib/auth/current-profile";
import type { ExamHubItem } from "@/lib/exams/queries";
import type { DeckHubItem } from "@/lib/flashcards/queries";
import type { MaterialListItem } from "@/lib/library/queries";

export function DashboardOverview({
  profile,
  academic,
  materialsCount,
  recentMaterials,
  examStats,
  recentExams,
  flashcardsStats,
  dueDecks,
}: {
  profile: CurrentProfile;
  academic: AcademicOverviewData;
  materialsCount: number;
  recentMaterials: MaterialListItem[];
  examStats: {
    totalExams: number;
    totalQuestions: number;
    completedAttempts: number;
    avgScore: number;
  };
  recentExams: ExamHubItem[];
  flashcardsStats: {
    totalDecks: number;
    totalCards: number;
    totalDue: number;
  };
  dueDecks: DeckHubItem[];
}) {
  const isViolet = profile.accent === "violet";
  const pendingAssessments = academic.assessments.filter(
    (a) => a.status !== "completed"
  );

  const quickLinks = [
    {
      href: "/academico",
      title: "Acadêmico",
      description: "Semestres, disciplinas e avaliações.",
      icon: GraduationCap,
      accent: "#3B82F6",
    },
    {
      href: "/biblioteca",
      title: "Biblioteca",
      description: "PDFs, slides, Word e análise com IA.",
      icon: FileText,
      accent: "#06B6D4",
    },
    {
      href: "/simulados",
      title: "Simulados",
      description: "Modo Estudo e Modo Prova com Gemini.",
      icon: BookOpenCheck,
      accent: "#8B5CF6",
    },
    {
      href: "/flashcards",
      title: "Flashcards",
      description: "Flip 3D, swipe e revisão espaçada.",
      icon: Layers,
      accent: "#10B981",
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <GlowCard
        accentColor={isViolet ? "#8B5CF6" : "#3B82F6"}
        className="p-6 md:p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary-soft px-3 py-1 text-xs font-bold text-primary">
              <Sparkles className="h-3.5 w-3.5" />
              <span>{profile.course}</span>
            </span>
            <h1 className="font-display text-2xl font-bold text-ink md:text-3xl">
              Olá, {profile.name}. Vamos estudar?
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-ink-muted">
              {academic.activeSemester
                ? `Período atual: ${academic.activeSemester.academicYear} · ${academic.activeSemester.name}.`
                : "Comece criando seu semestre atual na aba Acadêmico para organizar matérias e provas."}{" "}
              Meta diária:{" "}
              <strong className="font-mono text-ink">
                {profile.dailyGoalMinutes} min
              </strong>
              .
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href="/simulados"
              className="sf-btn inline-flex items-center gap-2 rounded-2xl border border-border bg-surface-elevated px-4 py-2.5 text-xs font-bold text-ink hover:border-primary/40"
            >
              <BookOpenCheck className="h-4 w-4 text-primary" />
              <span>Novo simulado</span>
            </Link>
            <Link
              href="/biblioteca"
              className="sf-btn inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-primary to-accent px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-primary/20"
            >
              <FileText className="h-4 w-4" />
              <span>Enviar material</span>
            </Link>
          </div>
        </div>
      </GlowCard>

      {/* Métricas principais com Count-Up */}
      <StaggerGrid className="grid grid-cols-2 gap-3.5 md:grid-cols-4">
        <StaggerItem>
          <GlowCard className="p-4">
            <p className="font-mono text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
              Materiais
            </p>
            <p className="mt-2 text-2xl font-bold text-ink md:text-3xl">
              <CountUp value={materialsCount} />
            </p>
            <p className="mt-1 text-[11px] text-ink-muted">
              em {academic.subjects.length} disciplinas
            </p>
          </GlowCard>
        </StaggerItem>

        <StaggerItem>
          <GlowCard accentColor="#8B5CF6" className="p-4">
            <p className="font-mono text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
              Simulados feitos
            </p>
            <p className="mt-2 text-2xl font-bold text-ink md:text-3xl">
              <CountUp value={examStats.completedAttempts} />
            </p>
            <p className="mt-1 text-[11px] text-ink-muted">
              {examStats.totalQuestions} questões no banco
            </p>
          </GlowCard>
        </StaggerItem>

        <StaggerItem>
          <GlowCard accentColor="#10B981" className="p-4">
            <p className="font-mono text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
              Taxa de acertos
            </p>
            <p className="mt-2 text-2xl font-bold text-success md:text-3xl">
              <CountUp value={examStats.avgScore} suffix="%" />
            </p>
            <p className="mt-1 text-[11px] text-ink-muted">
              média dos simulados
            </p>
          </GlowCard>
        </StaggerItem>

        <StaggerItem>
          <GlowCard accentColor="#F59E0B" className="p-4">
            <p className="flex items-center gap-1 font-mono text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
              <Flame className="h-3.5 w-3.5 text-warning" />
              <span>Revisar hoje</span>
            </p>
            <p className="mt-2 text-2xl font-bold text-warning md:text-3xl">
              <CountUp value={flashcardsStats.totalDue} />
            </p>
            <p className="mt-1 text-[11px] text-ink-muted">
              de {flashcardsStats.totalCards} flashcards
            </p>
          </GlowCard>
        </StaggerItem>
      </StaggerGrid>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Progresso por disciplina */}
        <section className="rounded-3xl border border-border bg-surface p-6 shadow-card">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-ink">
              Progresso por disciplina
            </h2>
            <Link
              href="/academico"
              className="sf-link-draw text-xs font-bold text-primary"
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
                  className="sf-row block rounded-2xl border border-border bg-surface-elevated p-3.5"
                >
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="flex items-center gap-2 text-ink">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: subject.color }}
                      />
                      <span>{subject.name}</span>
                    </span>
                    <span className="font-mono text-ink-muted">
                      {subject.progressPercent}%
                    </span>
                  </div>
                  <div className="mt-2">
                    <SpringProgressBar
                      percent={subject.progressPercent}
                      color={subject.color}
                    />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Próximas avaliações + Flashcards pendentes */}
        <div className="flex flex-col gap-6">
          <section className="rounded-3xl border border-border bg-surface p-6 shadow-card">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-accent" />
                <h2 className="font-display text-lg font-bold text-ink">
                  Próximas avaliações
                </h2>
              </div>
              <Link
                href="/academico"
                className="sf-link-draw text-xs font-bold text-primary"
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
                      <span className="shrink-0 rounded-full bg-primary-soft px-2.5 py-1 font-mono text-[11px] font-bold text-primary">
                        {new Date(ass.dueDate).toLocaleDateString("pt-BR")}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {dueDecks.length > 0 && (
            <section className="rounded-3xl border border-border bg-surface p-6 shadow-card">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-ink">
                  Flashcards para revisar hoje
                </h2>
                <Link
                  href="/flashcards"
                  className="sf-link-draw text-xs font-bold text-primary"
                >
                  Abrir baralhos
                </Link>
              </div>
              <div className="sf-rows mt-3 space-y-2.5">
                {dueDecks.slice(0, 3).map((item) => (
                  <Link
                    key={item.deck.id}
                    href={`/flashcards/${item.deck.id}`}
                    className="sf-row flex items-center justify-between rounded-2xl border border-border bg-surface-elevated p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-ink">
                        {item.deck.title}
                      </p>
                      <p className="font-mono text-[11px] text-warning">
                        {item.dueCards} pendentes
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-xl bg-primary px-3 py-1.5 text-xs font-bold text-white">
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

      {/* Atividades recentes: Materiais & Simulados */}
      {(recentMaterials.length > 0 || recentExams.length > 0) && (
        <div className="grid gap-6 md:grid-cols-2">
          {recentMaterials.length > 0 && (
            <section className="rounded-3xl border border-border bg-surface p-6 shadow-card">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-ink">
                  Materiais recentes
                </h2>
                <Link
                  href="/biblioteca"
                  className="sf-link-draw text-xs font-bold text-primary"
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
            <section className="rounded-3xl border border-border bg-surface p-6 shadow-card">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-ink">
                  Simulados recentes
                </h2>
                <Link
                  href="/simulados"
                  className="sf-link-draw text-xs font-bold text-primary"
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
                        {item.exam.mode === "study" ? "Modo Estudo" : "Modo Prova"} ·{" "}
                        {item.exam.questionCount} questões
                      </p>
                    </div>
                    {item.latestAttempt?.status === "completed" && (
                      <span className="shrink-0 rounded-full bg-success-soft px-2.5 py-0.5 font-mono text-xs font-bold text-success">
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

      {/* Acesso rápido aos módulos */}
      <StaggerGrid className="grid grid-cols-2 gap-3.5 md:grid-cols-4">
        {quickLinks.map((item) => {
          const Icon = item.icon;
          return (
            <StaggerItem key={item.href}>
              <Link href={item.href} className="block h-full">
                <GlowCard accentColor={item.accent} className="h-full p-4">
                  <div
                    style={{ color: item.accent }}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-border bg-surface-elevated"
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-3 font-display text-base font-bold text-ink">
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
