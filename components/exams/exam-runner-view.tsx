"use client";

import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Loader2,
  RotateCcw,
  Sparkles,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  CountUp,
  fireConfetti,
  GlowCard,
  SpringProgressBar,
} from "@/components/ui/motion-primitives";
import type {
  MockExamAnswerRecord,
  MockExamAttemptRecord,
  MockExamRecord,
  QuestionRecord,
} from "@/lib/exams/queries";

interface StudyFeedback {
  isCorrect: boolean | null;
  scorePercent: number | null;
  aiFeedback: string | null;
  correctOptionIndex: number | null;
  expectedAnswer: string;
  explanation: string;
  complementaryNote: string | null;
}

function formatTimer(totalSeconds: number): string {
  const mins = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
  const secs = String(totalSeconds % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

export function ExamRunnerView({
  exam,
  subjectName,
  questions,
  initialAttempt,
  initialAnswers,
}: {
  exam: MockExamRecord;
  subjectName: string | null;
  questions: QuestionRecord[];
  initialAttempt: MockExamAttemptRecord | null;
  initialAnswers: MockExamAnswerRecord[];
}) {
  const [attempt, setAttempt] = useState<MockExamAttemptRecord | null>(
    initialAttempt
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOptions, setSelectedOptions] = useState<
    Record<string, number>
  >(() => {
    const map: Record<string, number> = {};
    for (const a of initialAnswers) {
      if (a.selectedOptionIndex !== null) {
        map[a.questionId] = a.selectedOptionIndex;
      }
    }
    return map;
  });
  const [essayTexts, setEssayTexts] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const a of initialAnswers) {
      if (a.essayText) map[a.questionId] = a.essayText;
    }
    return map;
  });
  const [studyFeedback, setStudyFeedback] = useState<
    Record<string, StudyFeedback>
  >({});
  const [answersByQ, setAnswersByQ] = useState<
    Record<string, MockExamAnswerRecord>
  >(() => {
    const map: Record<string, MockExamAnswerRecord> = {};
    for (const a of initialAnswers) map[a.questionId] = a;
    return map;
  });

  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [savingAnswer, setSavingAnswer] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [startingNew, setStartingNew] = useState(false);

  const confettiFiredRef = useRef(false);

  const isCompleted = attempt?.status === "completed";
  const currentQuestion = questions[currentIndex];

  useEffect(() => {
    if (!attempt || isCompleted) return;
    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [attempt, isCompleted]);

  useEffect(() => {
    if (isCompleted && attempt && attempt.scorePercent >= 60 && !confettiFiredRef.current) {
      confettiFiredRef.current = true;
      fireConfetti();
    }
  }, [isCompleted, attempt]);

  async function handleStartNewAttempt(mode: "study" | "exam") {
    setStartingNew(true);
    try {
      const res = await fetch(`/api/exams/${exam.id}/attempts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        attempt?: MockExamAttemptRecord;
      };
      if (res.ok && data.ok && data.attempt) {
        setAttempt(data.attempt);
        setSelectedOptions({});
        setEssayTexts({});
        setStudyFeedback({});
        setAnswersByQ({});
        setCurrentIndex(0);
        setElapsedSeconds(0);
        confettiFiredRef.current = false;
      }
    } finally {
      setStartingNew(false);
    }
  }

  async function handleSelectOption(questionId: string, optionIndex: number) {
    if (!attempt || isCompleted || savingAnswer) return;
    setSelectedOptions((prev) => ({ ...prev, [questionId]: optionIndex }));
    setSavingAnswer(true);

    try {
      const res = await fetch(`/api/exams/attempts/${attempt.id}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId,
          selectedOptionIndex: optionIndex,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        answer?: MockExamAnswerRecord;
        feedback?: StudyFeedback;
      };
      if (res.ok && data.ok) {
        if (data.answer) {
          setAnswersByQ((prev) => ({ ...prev, [questionId]: data.answer! }));
        }
        if (data.feedback) {
          setStudyFeedback((prev) => ({ ...prev, [questionId]: data.feedback! }));
        }
      }
    } finally {
      setSavingAnswer(false);
    }
  }

  async function handleSaveEssay(questionId: string) {
    if (!attempt || isCompleted || savingAnswer) return;
    const text = essayTexts[questionId] ?? "";
    setSavingAnswer(true);
    try {
      const res = await fetch(`/api/exams/attempts/${attempt.id}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId,
          essayText: text,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        answer?: MockExamAnswerRecord;
        feedback?: StudyFeedback;
      };
      if (res.ok && data.ok) {
        if (data.answer) {
          setAnswersByQ((prev) => ({ ...prev, [questionId]: data.answer! }));
        }
        if (data.feedback) {
          setStudyFeedback((prev) => ({ ...prev, [questionId]: data.feedback! }));
        }
      }
    } finally {
      setSavingAnswer(false);
    }
  }

  async function handleFinishExam() {
    if (!attempt || finishing) return;
    setFinishing(true);
    try {
      // Salva discursiva atual se não salva ainda
      if (
        currentQuestion?.type === "essay" &&
        essayTexts[currentQuestion.id]?.trim()
      ) {
        await handleSaveEssay(currentQuestion.id);
      }

      const res = await fetch(`/api/exams/attempts/${attempt.id}/finish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ durationSeconds: elapsedSeconds }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        attempt?: MockExamAttemptRecord;
      };
      if (res.ok && data.ok && data.attempt) {
        // Recarrega respostas finais corrigidas
        const refreshRes = await fetch(`/api/exams/${exam.id}`);
        if (refreshRes.ok) {
          const refreshed = (await refreshRes.json()) as {
            answers?: MockExamAnswerRecord[];
          };
          const map: Record<string, MockExamAnswerRecord> = {};
          for (const a of refreshed.answers ?? []) map[a.questionId] = a;
          setAnswersByQ(map);
        }
        setAttempt(data.attempt);
      }
    } finally {
      setFinishing(false);
    }
  }

  if (!attempt) {
    return (
      <GlowCard className="mx-auto max-w-xl p-8 text-center">
        <h1 className="font-display text-2xl font-bold text-ink">
          {exam.title}
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          Escolha o modo para iniciar uma nova tentativa com {questions.length}{" "}
          questões.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            disabled={startingNew}
            onClick={() => handleStartNewAttempt("study")}
            className="sf-btn rounded-2xl bg-primary px-5 py-3 text-sm font-bold text-on-primary"
          >
            Iniciar Modo Estudo
          </button>
          <button
            type="button"
            disabled={startingNew}
            onClick={() => handleStartNewAttempt("exam")}
            className="sf-btn rounded-2xl bg-primary px-5 py-3 text-sm font-bold text-on-primary"
          >
            Iniciar Modo Prova
          </button>
        </div>
      </GlowCard>
    );
  }

  const timeLimitSeconds = exam.timeLimitMinutes
    ? exam.timeLimitMinutes * 60
    : null;
  const remainingSeconds =
    timeLimitSeconds !== null
      ? Math.max(0, timeLimitSeconds - elapsedSeconds)
      : null;

  if (isCompleted) {
    return (
      <div className="flex flex-col gap-6">
        <Link
          href="/simulados"
          className="sf-link-draw inline-flex w-fit items-center gap-1.5 text-xs font-bold text-ink-muted hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Voltar para Simulados</span>
        </Link>

        <GlowCard
          accentColor={attempt.scorePercent >= 60 ? "#10B981" : "#F59E0B"}
          className="p-6 md:p-8"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="rounded-full bg-primary-soft px-3 py-1 font-mono text-xs font-bold text-ink">
                {attempt.mode === "study" ? "Modo Estudo" : "Modo Prova"} · Finalizado
              </span>
              <h1 className="mt-3 font-display text-2xl font-bold text-ink md:text-3xl">
                {exam.title}
              </h1>
              {subjectName && (
                <p className="mt-1 text-sm text-ink-muted">{subjectName}</p>
              )}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={startingNew}
                onClick={() => handleStartNewAttempt("study")}
                className="sf-btn inline-flex items-center gap-1.5 rounded-2xl border border-border bg-surface-elevated px-4 py-2.5 text-xs font-bold text-ink"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Refazer (Estudo)</span>
              </button>
              <button
                type="button"
                disabled={startingNew}
                onClick={() => handleStartNewAttempt("exam")}
                className="sf-btn inline-flex items-center gap-1.5 rounded-2xl bg-primary px-4 py-2.5 text-xs font-bold text-on-primary"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Refazer (Prova)</span>
              </button>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-3 gap-3">
            <div className="rounded-2xl border border-border bg-surface-elevated p-4">
              <p className="font-mono text-[11px] text-ink-muted uppercase">
                Nota / Aproveitamento
              </p>
              <p className="mt-1 text-3xl font-bold text-ink">
                <CountUp value={attempt.scorePercent} suffix="%" />
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-surface-elevated p-4">
              <p className="font-mono text-[11px] text-ink-muted uppercase">
                Acertos
              </p>
              <p className="mt-1 text-3xl font-bold text-success">
                <CountUp value={attempt.correctCount} />
                <span className="font-mono text-base text-ink-muted">
                  /{attempt.totalCount}
                </span>
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-surface-elevated p-4">
              <p className="font-mono text-[11px] text-ink-muted uppercase">
                Tempo gasto
              </p>
              <p className="mt-1 font-mono text-2xl font-bold text-ink md:text-3xl">
                {formatTimer(attempt.durationSeconds)}
              </p>
            </div>
          </div>
        </GlowCard>

        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-ink">
            Gabarito &amp; Explicações
          </h2>

          {questions.map((q, idx) => {
            const ans = answersByQ[q.id];
            const isCorrect = ans?.isCorrect ?? false;

            return (
              <div
                key={q.id}
                className="rounded-2xl border border-border bg-surface p-5 shadow-card"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-ink-muted">
                    Questão {idx + 1} · {q.topic}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      isCorrect
                        ? "bg-success-soft text-success"
                        : "bg-danger-soft text-danger"
                    }`}
                  >
                    {isCorrect ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5" />
                    )}
                    <span>{isCorrect ? "Correta" : "Incorreta / Pendente"}</span>
                  </span>
                </div>

                <p className="mt-3 text-sm font-semibold text-ink">
                  {q.prompt}
                </p>

                {q.type === "multiple_choice" ? (
                  <div className="mt-3 space-y-2">
                    {q.options.map((opt, optIdx) => {
                      const isRightOption = optIdx === q.correctOptionIndex;
                      const isSelected = ans?.selectedOptionIndex === optIdx;
                      return (
                        <div
                          key={optIdx}
                          className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                            isRightOption
                              ? "border-success/50 bg-success-soft text-ink font-semibold"
                              : isSelected
                              ? "border-danger/50 bg-danger-soft text-danger"
                              : "border-border bg-surface-elevated text-ink-muted"
                          }`}
                        >
                          {opt}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="mt-3 space-y-2 text-xs">
                    <div className="rounded-xl border border-border bg-surface-elevated p-3">
                      <p className="font-mono text-[10px] font-bold text-ink-muted uppercase">
                        Sua resposta
                      </p>
                      <p className="mt-1 text-ink">
                        {ans?.essayText || "Não respondida."}
                      </p>
                    </div>
                    <div className="rounded-xl border border-success/30 bg-success-soft/50 p-3">
                      <p className="font-mono text-[10px] font-bold text-success uppercase">
                        Resposta esperada
                      </p>
                      <p className="mt-1 text-ink">{q.expectedAnswer}</p>
                    </div>
                    {ans?.aiFeedback && (
                      <div className="rounded-xl border border-border bg-surface-elevated/50 p-3">
                        <p className="font-mono text-[10px] font-bold text-ink uppercase">
                          Feedback da IA
                        </p>
                        <p className="mt-1 text-ink">{ans.aiFeedback}</p>
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-4 rounded-2xl border border-border bg-surface-elevated p-3.5 text-xs leading-relaxed text-ink-muted">
                  <strong className="text-ink">Explicação:</strong>{" "}
                  {q.explanation}
                </div>
              </div>
            );
          })}
        </section>
      </div>
    );
  }

  if (!currentQuestion) {
    return null;
  }

  const feedback = studyFeedback[currentQuestion.id];
  const selectedOpt = selectedOptions[currentQuestion.id];
  const progressPercent = Math.round(
    ((currentIndex + 1) / questions.length) * 100
  );

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/simulados"
          className="sf-link-draw inline-flex items-center gap-1.5 text-xs font-bold text-ink-muted hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Sair do simulado</span>
        </Link>

        <div className="flex items-center gap-2.5">
          <span
            className={`rounded-full px-3 py-1 font-mono text-xs font-bold ${
              attempt.mode === "study"
                ? "border border-border bg-surface-elevated text-ink"
                : "border border-border bg-surface-elevated text-ink-muted"
            }`}
          >
            {attempt.mode === "study" ? "Modo Estudo" : "Modo Prova"}
          </span>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 font-mono text-xs font-bold text-ink">
            <Clock className="h-3.5 w-3.5 text-ink" />
            <span>
              {remainingSeconds !== null
                ? formatTimer(remainingSeconds)
                : formatTimer(elapsedSeconds)}
            </span>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
          <span>
            Questão {currentIndex + 1} de {questions.length}
          </span>
          <span className="font-mono">{currentQuestion.topic}</span>
        </div>
        <SpringProgressBar percent={progressPercent} />
      </div>

      <motion.div
        key={currentQuestion.id}
        initial={{ opacity: 0, x: 14 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.22, ease: [0.215, 0.61, 0.355, 1] }}
        className="rounded-2xl border border-border bg-surface p-6 shadow-card md:p-8"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full border border-border bg-surface-elevated px-2.5 py-0.5 font-mono text-[11px] uppercase text-ink-muted">
            {currentQuestion.difficulty}
          </span>
          {savingAnswer && (
            <span className="inline-flex items-center gap-1 text-xs text-ink-muted">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Salvando...
            </span>
          )}
        </div>

        <h2 className="mt-4 font-display text-lg leading-snug font-bold text-ink md:text-xl">
          {currentQuestion.prompt}
        </h2>

        {currentQuestion.type === "multiple_choice" ? (
          <div className="mt-6 space-y-3">
            {currentQuestion.options.map((opt, idx) => {
              const isSelected = selectedOpt === idx;
              const revealed = Boolean(feedback);
              const isRight =
                revealed && feedback.correctOptionIndex === idx;
              const isWrongPicked =
                revealed && isSelected && feedback.isCorrect === false;

              return (
                <motion.button
                  key={idx}
                  type="button"
                  disabled={revealed && attempt.mode === "study"}
                  onClick={() => handleSelectOption(currentQuestion.id, idx)}
                  animate={
                    isRight
                      ? { scale: [1, 1.02, 1] }
                      : undefined
                  }
                  transition={{ duration: 0.3 }}
                  className={`sf-btn flex w-full items-center gap-3 rounded-2xl border p-4 text-left text-sm transition-colors ${
                    isRight
                      ? "border-success bg-success-soft font-bold text-ink"
                      : isWrongPicked
                      ? "animate-sf-shake border-danger bg-danger-soft text-danger"
                      : isSelected
                      ? "border-primary bg-surface-elevated font-semibold text-ink"
                      : "border-border bg-surface-elevated text-ink hover:border-primary/40"
                  }`}
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border bg-surface font-mono text-xs font-bold">
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <span className="flex-1">{opt}</span>
                </motion.button>
              );
            })}
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            <textarea
              rows={5}
              value={essayTexts[currentQuestion.id] ?? ""}
              onChange={(e) =>
                setEssayTexts((prev) => ({
                  ...prev,
                  [currentQuestion.id]: e.target.value,
                }))
              }
              placeholder="Escreva sua resposta discursiva aqui..."
              className="w-full rounded-2xl border border-border bg-surface-elevated p-4 text-sm text-ink focus:border-primary focus:outline-none"
            />
            <button
              type="button"
              disabled={savingAnswer}
              onClick={() => handleSaveEssay(currentQuestion.id)}
              className="sf-btn rounded-xl border border-border bg-surface-elevated px-4 py-2 text-xs font-bold text-ink hover:border-primary/40"
            >
              {attempt.mode === "study"
                ? "Corrigir resposta"
                : "Salvar resposta"}
            </button>
          </div>
        )}

        {feedback && attempt.mode === "study" && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className={`mt-6 rounded-2xl border p-4 text-xs leading-relaxed ${
              feedback.isCorrect
                ? "border-success/35 bg-success-soft/60 text-ink"
                : "border-danger/35 bg-danger-soft/60 text-ink"
            }`}
          >
            <p className="font-display text-sm font-bold">
              {feedback.isCorrect
                ? "Mandou bem! Resposta correta."
                : "Ops! Vamos revisar esse ponto:"}
            </p>
            {feedback.aiFeedback && (
              <p className="mt-1.5 text-ink">{feedback.aiFeedback}</p>
            )}
            <p className="mt-2 text-ink-muted">
              <strong className="text-ink">Explicação:</strong>{" "}
              {feedback.explanation}
            </p>
            {feedback.complementaryNote && (
              <p className="mt-2 rounded-xl border border-border bg-surface-elevated p-2.5 text-ink">
                <Sparkles className="mr-1 inline h-3.5 w-3.5 text-ink-muted" />
                <strong>Nota complementar:</strong>{" "}
                {feedback.complementaryNote}
              </p>
            )}
          </motion.div>
        )}
      </motion.div>

      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          disabled={currentIndex === 0}
          onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
          className="sf-btn inline-flex items-center gap-1.5 rounded-2xl border border-border bg-surface px-4 py-3 text-xs font-bold text-ink disabled:opacity-40"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Anterior</span>
        </button>

        {currentIndex < questions.length - 1 ? (
          <button
            type="button"
            onClick={() =>
              setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))
            }
            className="sf-btn inline-flex items-center gap-1.5 rounded-2xl bg-primary px-5 py-3 text-xs font-bold text-on-primary"
          >
            <span>Próxima</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            disabled={finishing}
            onClick={handleFinishExam}
            className="sf-btn inline-flex items-center gap-2 rounded-2xl bg-primary px-5 py-3 text-xs font-bold text-on-primary shadow-sm disabled:opacity-50"
          >
            {finishing && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Finalizar simulado</span>
          </button>
        )}
      </div>
    </div>
  );
}
