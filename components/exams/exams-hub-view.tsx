"use client";

import {
  BookOpenCheck,
  CheckCircle2,
  Clock,
  Loader2,
  Play,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { PageTip } from "@/components/help/page-tip";
import {
  CountUp,
  EmptyState,
  GlowCard,
  StaggerGrid,
  StaggerItem,
} from "@/components/ui/motion-primitives";
import type { SubjectRecord } from "@/lib/academic/queries";
import type { ExamHubItem, QuestionRecord } from "@/lib/exams/queries";
import type { MaterialListItem } from "@/lib/library/queries";

export function ExamsHubView({
  initialExams,
  initialQuestions,
  stats,
  subjects,
  materials,
  profileCourse,
}: {
  initialExams: ExamHubItem[];
  initialQuestions: QuestionRecord[];
  stats: {
    totalExams: number;
    totalQuestions: number;
    completedAttempts: number;
    avgScore: number;
  };
  subjects: SubjectRecord[];
  materials: MaterialListItem[];
  profileCourse: string;
}) {
  const router = useRouter();
  const [exams, setExams] = useState(initialExams);
  const [questions, setQuestions] = useState(initialQuestions);

  const [modal, setModal] = useState<"ai" | "bank" | "question" | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const usableMaterials = materials.filter(
    (m) => m.extractionStatus === "completed"
  );

  // AI generator state
  const [aiTitle, setAiTitle] = useState("");
  const [aiMaterialIds, setAiMaterialIds] = useState<string[]>(
    usableMaterials[0] ? [usableMaterials[0].id] : []
  );
  const [aiCount, setAiCount] = useState("5");
  const [aiDifficulty, setAiDifficulty] = useState<
    "easy" | "medium" | "hard" | "mixed"
  >("mixed");
  const [aiQuestionType, setAiQuestionType] = useState<
    "multiple_choice" | "essay" | "mixed"
  >("multiple_choice");
  const [aiMode, setAiMode] = useState<"study" | "exam">("study");
  const [aiTimeLimit, setAiTimeLimit] = useState("");
  const [aiShuffle, setAiShuffle] = useState(true);

  // Bank exam builder state
  const [bankTitle, setBankTitle] = useState("");
  const [bankSubjectId, setBankSubjectId] = useState("");
  const [bankMode, setBankMode] = useState<"study" | "exam">("study");
  const [bankDifficulty, setBankDifficulty] = useState<
    "easy" | "medium" | "hard" | "mixed"
  >("mixed");
  const [bankCount, setBankCount] = useState("10");
  const [bankTimeLimit, setBankTimeLimit] = useState("");

  // Manual question state
  const [qSubjectId, setQSubjectId] = useState(subjects[0]?.id ?? "");
  const [qType, setQType] = useState<"multiple_choice" | "essay">(
    "multiple_choice"
  );
  const [qDifficulty, setQDifficulty] = useState<"easy" | "medium" | "hard">(
    "medium"
  );
  const [qTopic, setQTopic] = useState("");
  const [qPrompt, setQPrompt] = useState("");
  const [qOptA, setQOptA] = useState("");
  const [qOptB, setQOptB] = useState("");
  const [qOptC, setQOptC] = useState("");
  const [qOptD, setQOptD] = useState("");
  const [qCorrectIndex, setQCorrectIndex] = useState(0);
  const [qExpected, setQExpected] = useState("");
  const [qExplanation, setQExplanation] = useState("");

  function toggleMaterialId(id: string) {
    setAiMaterialIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleGenerateAiExam(e: FormEvent) {
    e.preventDefault();
    if (aiMaterialIds.length === 0) {
      setError("Selecione ao menos um material com texto extraído.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/ai/generate-questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: aiTitle.trim() || undefined,
          materialIds: aiMaterialIds,
          count: Number(aiCount) || 5,
          difficulty: aiDifficulty,
          questionType: aiQuestionType,
          mode: aiMode,
          shuffleQuestions: aiShuffle,
          timeLimitMinutes: aiTimeLimit ? Number(aiTimeLimit) : null,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        exam?: { id: string };
        error?: string;
      };
      if (!res.ok || !data.ok || !data.exam) {
        setError(data.error ?? "Erro ao gerar simulado com IA.");
        setSubmitting(false);
        return;
      }

      router.push(`/simulados/${data.exam.id}`);
    } catch {
      setError("Erro de rede ao gerar simulado.");
      setSubmitting(false);
    }
  }

  async function handleCreateBankExam(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/exams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: bankTitle.trim(),
          subjectId: bankSubjectId || null,
          mode: bankMode,
          difficulty: bankDifficulty,
          questionCount: Number(bankCount) || 10,
          shuffleQuestions: true,
          timeLimitMinutes: bankTimeLimit ? Number(bankTimeLimit) : null,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        exam?: { id: string };
        error?: string;
      };
      if (!res.ok || !data.ok || !data.exam) {
        setError(data.error ?? "Erro ao montar simulado.");
        setSubmitting(false);
        return;
      }

      router.push(`/simulados/${data.exam.id}`);
    } catch {
      setError("Erro de rede ao montar simulado.");
      setSubmitting(false);
    }
  }

  async function handleCreateQuestion(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const options =
      qType === "multiple_choice"
        ? [qOptA, qOptB, qOptC, qOptD].map((o) => o.trim()).filter(Boolean)
        : [];

    const expectedAnswer =
      qType === "multiple_choice"
        ? options[qCorrectIndex] ?? options[0] ?? "Alternativa correta"
        : qExpected.trim();

    try {
      const res = await fetch("/api/exams/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectId: qSubjectId || null,
          type: qType,
          difficulty: qDifficulty,
          topic: qTopic.trim(),
          prompt: qPrompt.trim(),
          options,
          correctOptionIndex: qType === "multiple_choice" ? qCorrectIndex : null,
          expectedAnswer,
          explanation: qExplanation.trim(),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        question?: QuestionRecord;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.question) {
        setError(data.error ?? "Erro ao salvar questão.");
        setSubmitting(false);
        return;
      }

      setQuestions((prev) => [data.question!, ...prev]);
      setQTopic("");
      setQPrompt("");
      setQOptA("");
      setQOptB("");
      setQOptC("");
      setQOptD("");
      setQExpected("");
      setQExplanation("");
      setModal(null);
    } catch {
      setError("Erro de rede ao salvar questão.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteExam(id: string) {
    const res = await fetch(`/api/exams/${id}`, { method: "DELETE" });
    if (res.ok) {
      setExams((prev) => prev.filter((item) => item.exam.id !== id));
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-2xl border border-border bg-surface p-6 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-elevated px-3 py-1 font-mono text-[11px] font-semibold text-ink-muted">
              <BookOpenCheck className="h-3.5 w-3.5" />
              <span>{profileCourse}</span>
            </span>
            <h1 className="mt-3 font-display text-2xl font-bold text-ink md:text-3xl">
              Sistema de Simulados
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              Pratique em <strong>Modo Estudo</strong> (correção na hora) ou{" "}
              <strong>Modo Prova</strong> (nota e revisão ao final).
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setError(null);
                setModal("question");
              }}
              className="sf-btn inline-flex items-center gap-1.5 rounded-2xl border border-border bg-surface-elevated px-3.5 py-2.5 text-xs font-bold text-ink hover:border-primary/40"
            >
              <Plus className="h-4 w-4 text-ink" />
              <span>Nova questão</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setModal("bank");
              }}
              className="sf-btn inline-flex items-center gap-1.5 rounded-2xl border border-border bg-surface-elevated px-3.5 py-2.5 text-xs font-bold text-ink hover:border-accent/40"
            >
              <BookOpenCheck className="h-4 w-4 text-ink-muted" />
              <span>Montar do banco</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setModal("ai");
              }}
              className="sf-btn inline-flex items-center gap-1.5 rounded-2xl bg-primary px-4 py-2.5 text-xs font-bold text-on-primary shadow-sm"
            >
              <Sparkles className="h-4 w-4" />
              <span>Gerar com IA</span>
            </button>
          </div>
        </div>
      </section>

      <PageTip
        storageKey="simulados"
        title="Modo Estudo vs Modo Prova"
        description="No Modo Estudo você vê se acertou e a explicação logo após cada questão. No Modo Prova todas as respostas ficam ocultas até o final, com cronômetro e nota geral."
      />

      <StaggerGrid className="grid grid-cols-2 gap-3.5 md:grid-cols-4">
        <StaggerItem>
          <GlowCard className="p-4">
            <p className="font-mono text-[11px] font-semibold text-ink-muted uppercase">
              Simulados
            </p>
            <p className="mt-1.5 text-2xl font-bold text-ink">
              <CountUp value={exams.length} />
            </p>
          </GlowCard>
        </StaggerItem>
        <StaggerItem>
          <GlowCard accentColor="#8B5CF6" className="p-4">
            <p className="font-mono text-[11px] font-semibold text-ink-muted uppercase">
              Banco de questões
            </p>
            <p className="mt-1.5 text-2xl font-bold text-ink">
              <CountUp value={questions.length} />
            </p>
          </GlowCard>
        </StaggerItem>
        <StaggerItem>
          <GlowCard accentColor="#06B6D4" className="p-4">
            <p className="font-mono text-[11px] font-semibold text-ink-muted uppercase">
              Provas feitas
            </p>
            <p className="mt-1.5 text-2xl font-bold text-ink">
              <CountUp value={stats.completedAttempts} />
            </p>
          </GlowCard>
        </StaggerItem>
        <StaggerItem>
          <GlowCard accentColor="#10B981" className="p-4">
            <p className="font-mono text-[11px] font-semibold text-ink-muted uppercase">
              Média de acertos
            </p>
            <p className="mt-1.5 text-2xl font-bold text-ink">
              <CountUp value={stats.avgScore} suffix="%" />
            </p>
          </GlowCard>
        </StaggerItem>
      </StaggerGrid>

      {exams.length === 0 ? (
        <EmptyState
          icon={<BookOpenCheck className="h-7 w-7" />}
          title="Nenhum simulado criado ainda"
          description="Envie seus materiais na Biblioteca para gerar simulados automaticamente com a IA Gemini ou cadastre questões manualmente."
          action={
            <button
              type="button"
              onClick={() => setModal(usableMaterials.length > 0 ? "ai" : "question")}
              className="sf-btn inline-flex items-center gap-2 rounded-2xl bg-primary px-5 py-2.5 text-sm font-bold text-on-primary"
            >
              <Sparkles className="h-4 w-4" />
              <span>
                {usableMaterials.length > 0
                  ? "Gerar simulado com IA"
                  : "Criar primeira questão"}
              </span>
            </button>
          }
        />
      ) : (
        <section className="rounded-2xl border border-border bg-surface p-6 shadow-card">
          <h2 className="font-display text-lg font-bold text-ink">
            Seus Simulados
          </h2>
          <div className="sf-rows mt-4 divide-y divide-border">
            {exams.map((item) => (
              <div
                key={item.exam.id}
                className="sf-row flex flex-col gap-3 py-4 first:pt-1 last:pb-1 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                        item.exam.mode === "study"
                          ? "border border-border bg-surface-elevated text-ink"
                          : "border border-border bg-surface-elevated text-ink-muted"
                      }`}
                    >
                      {item.exam.mode === "study" ? "Modo Estudo" : "Modo Prova"}
                    </span>
                    {item.subjectName && (
                      <span className="text-xs font-semibold text-ink-muted">
                        {item.subjectName}
                      </span>
                    )}
                    <span className="font-mono text-xs text-ink-muted">
                      {item.exam.questionCount} questões
                    </span>
                    {item.exam.timeLimitMinutes && (
                      <span className="inline-flex items-center gap-1 font-mono text-xs text-ink-muted">
                        <Clock className="h-3 w-3" />
                        {item.exam.timeLimitMinutes}m
                      </span>
                    )}
                  </div>

                  <Link
                    href={`/simulados/${item.exam.id}`}
                    className="sf-link-draw inline-block font-display text-base font-bold text-ink"
                  >
                    {item.exam.title}
                  </Link>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {item.latestAttempt?.status === "completed" && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-3 py-1 font-mono text-xs font-bold text-success">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {item.latestAttempt.scorePercent}%
                    </span>
                  )}
                  <Link
                    href={`/simulados/${item.exam.id}`}
                    className="sf-btn inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-on-primary"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>
                      {item.latestAttempt?.status === "in_progress"
                        ? "Continuar"
                        : "Abrir"}
                    </span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleDeleteExam(item.exam.id)}
                    aria-label={`Excluir ${item.exam.title}`}
                    className="sf-btn rounded-xl p-2 text-ink-muted hover:bg-danger-soft hover:text-danger"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Modais */}
      {modal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-3 backdrop-blur-xs sm:items-center"
        >
          <div className="animate-sf-pop max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-2xl border border-border bg-surface p-6 shadow-card">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-ink">
                {modal === "ai" && "Gerar Simulado com Gemini"}
                {modal === "bank" && "Montar Simulado do Banco"}
                {modal === "question" && "Adicionar Questão Manual"}
              </h3>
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

            {modal === "ai" && (
              <form onSubmit={handleGenerateAiExam} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-ink-muted">
                    Título do simulado (opcional)
                  </label>
                  <input
                    type="text"
                    value={aiTitle}
                    onChange={(e) => setAiTitle(e.target.value)}
                    placeholder="Ex.: Revisão P1 — Banco de Dados"
                    className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm text-ink focus:border-primary focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink-muted">
                    Materiais base (com texto extraído)
                  </label>
                  {usableMaterials.length === 0 ? (
                    <p className="mt-1.5 rounded-xl border border-border bg-surface-elevated p-3 text-xs text-ink-muted">
                      Nenhum material com texto extraído encontrado. Envie um PDF, DOCX ou anotação na Biblioteca primeiro.
                    </p>
                  ) : (
                    <div className="mt-1.5 max-h-40 space-y-1.5 overflow-y-auto rounded-2xl border border-border bg-surface-elevated p-2.5">
                      {usableMaterials.map((m) => {
                        const checked = aiMaterialIds.includes(m.id);
                        return (
                          <label
                            key={m.id}
                            className={`flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-xs ${
                              checked
                                ? "border border-border bg-surface-elevated text-ink font-bold"
                                : "text-ink hover:bg-surface"
                            }`}
                          >
                            <span className="flex items-center gap-2 truncate">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleMaterialId(m.id)}
                                className="accent-primary"
                              />
                              <span className="truncate">{m.title}</span>
                            </span>
                            <span className="font-mono text-[10px] opacity-75">
                              {m.extractedWordCount}w
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-semibold text-ink-muted">
                      Questões (1–20)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={aiCount}
                      onChange={(e) => setAiCount(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-sm text-ink"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink-muted">
                      Dificuldade
                    </label>
                    <select
                      value={aiDifficulty}
                      onChange={(e) =>
                        setAiDifficulty(
                          e.target.value as "easy" | "medium" | "hard" | "mixed"
                        )
                      }
                      className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-sm text-ink"
                    >
                      <option value="mixed">Mista</option>
                      <option value="easy">Fácil</option>
                      <option value="medium">Média</option>
                      <option value="hard">Difícil</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink-muted">
                      Tipo
                    </label>
                    <select
                      value={aiQuestionType}
                      onChange={(e) =>
                        setAiQuestionType(
                          e.target.value as "multiple_choice" | "essay" | "mixed"
                        )
                      }
                      className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-sm text-ink"
                    >
                      <option value="multiple_choice">Múltipla Escolha</option>
                      <option value="essay">Discursiva</option>
                      <option value="mixed">Misto</option>
                    </select>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-ink-muted">
                      Modo
                    </label>
                    <select
                      value={aiMode}
                      onChange={(e) =>
                        setAiMode(e.target.value as "study" | "exam")
                      }
                      className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-sm text-ink"
                    >
                      <option value="study">Modo Estudo (feedback imediato)</option>
                      <option value="exam">Modo Prova (nota ao final)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink-muted">
                      Cronômetro (min, opcional)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={240}
                      value={aiTimeLimit}
                      onChange={(e) => setAiTimeLimit(e.target.value)}
                      placeholder="Livre"
                      className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-sm text-ink"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-ink">
                  <input
                    type="checkbox"
                    checked={aiShuffle}
                    onChange={(e) => setAiShuffle(e.target.checked)}
                    className="accent-primary"
                  />
                  <span>Ordem aleatória das questões</span>
                </label>

                <button
                  type="submit"
                  disabled={submitting || usableMaterials.length === 0}
                  className="sf-btn flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-sm font-bold text-on-primary disabled:opacity-50"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{submitting ? "Gerando questões..." : "Gerar e iniciar"}</span>
                </button>
              </form>
            )}

            {modal === "bank" && (
              <form onSubmit={handleCreateBankExam} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-ink-muted">
                    Título do simulado
                  </label>
                  <input
                    type="text"
                    value={bankTitle}
                    onChange={(e) => setBankTitle(e.target.value)}
                    required
                    placeholder="Ex.: Simulado Geral de Revisão"
                    className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm text-ink"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-ink-muted">
                      Disciplina (opcional)
                    </label>
                    <select
                      value={bankSubjectId}
                      onChange={(e) => setBankSubjectId(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-sm text-ink"
                    >
                      <option value="">Todas</option>
                      {subjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink-muted">
                      Modo
                    </label>
                    <select
                      value={bankMode}
                      onChange={(e) =>
                        setBankMode(e.target.value as "study" | "exam")
                      }
                      className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-sm text-ink"
                    >
                      <option value="study">Modo Estudo</option>
                      <option value="exam">Modo Prova</option>
                    </select>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-semibold text-ink-muted">
                      Dificuldade
                    </label>
                    <select
                      value={bankDifficulty}
                      onChange={(e) =>
                        setBankDifficulty(
                          e.target.value as "easy" | "medium" | "hard" | "mixed"
                        )
                      }
                      className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-sm text-ink"
                    >
                      <option value="mixed">Mista</option>
                      <option value="easy">Fácil</option>
                      <option value="medium">Média</option>
                      <option value="hard">Difícil</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink-muted">
                      Quantidade
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={bankCount}
                      onChange={(e) => setBankCount(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-sm text-ink"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink-muted">
                      Tempo (min)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={240}
                      value={bankTimeLimit}
                      onChange={(e) => setBankTimeLimit(e.target.value)}
                      placeholder="Livre"
                      className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-sm text-ink"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="sf-btn flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-sm font-bold text-on-primary disabled:opacity-50"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Iniciar simulado</span>
                </button>
              </form>
            )}

            {modal === "question" && (
              <form onSubmit={handleCreateQuestion} className="mt-4 space-y-3.5">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-semibold text-ink-muted">
                      Disciplina
                    </label>
                    <select
                      value={qSubjectId}
                      onChange={(e) => setQSubjectId(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs text-ink"
                    >
                      <option value="">Geral</option>
                      {subjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink-muted">
                      Tipo
                    </label>
                    <select
                      value={qType}
                      onChange={(e) =>
                        setQType(e.target.value as "multiple_choice" | "essay")
                      }
                      className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs text-ink"
                    >
                      <option value="multiple_choice">Múltipla Escolha</option>
                      <option value="essay">Discursiva</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink-muted">
                      Dificuldade
                    </label>
                    <select
                      value={qDifficulty}
                      onChange={(e) =>
                        setQDifficulty(
                          e.target.value as "easy" | "medium" | "hard"
                        )
                      }
                      className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs text-ink"
                    >
                      <option value="easy">Fácil</option>
                      <option value="medium">Média</option>
                      <option value="hard">Difícil</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink-muted">
                    Assunto / Tópico
                  </label>
                  <input
                    type="text"
                    value={qTopic}
                    onChange={(e) => setQTopic(e.target.value)}
                    required
                    placeholder="Ex.: Normalização de Dados / Hemograma"
                    className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-sm text-ink"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink-muted">
                    Enunciado
                  </label>
                  <textarea
                    rows={3}
                    value={qPrompt}
                    onChange={(e) => setQPrompt(e.target.value)}
                    required
                    className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-sm text-ink"
                  />
                </div>

                {qType === "multiple_choice" ? (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-ink-muted">
                      Alternativas (marque a correta)
                    </p>
                    {[
                      { val: qOptA, set: setQOptA, idx: 0, label: "A" },
                      { val: qOptB, set: setQOptB, idx: 1, label: "B" },
                      { val: qOptC, set: setQOptC, idx: 2, label: "C" },
                      { val: qOptD, set: setQOptD, idx: 3, label: "D" },
                    ].map((opt) => (
                      <div key={opt.label} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="correctOpt"
                          checked={qCorrectIndex === opt.idx}
                          onChange={() => setQCorrectIndex(opt.idx)}
                          className="accent-success"
                        />
                        <input
                          type="text"
                          value={opt.val}
                          onChange={(e) => opt.set(e.target.value)}
                          required={opt.idx < 2}
                          placeholder={`Alternativa ${opt.label}`}
                          className="w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs text-ink"
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-ink-muted">
                      Resposta esperada
                    </label>
                    <textarea
                      rows={2}
                      value={qExpected}
                      onChange={(e) => setQExpected(e.target.value)}
                      required
                      className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-sm text-ink"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-ink-muted">
                    Explicação da resposta
                  </label>
                  <textarea
                    rows={2}
                    value={qExplanation}
                    onChange={(e) => setQExplanation(e.target.value)}
                    required
                    className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-sm text-ink"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="sf-btn flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-sm font-bold text-on-primary disabled:opacity-50"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Salvar no banco de questões</span>
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
