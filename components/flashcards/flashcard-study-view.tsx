"use client";

import {
  ArrowLeft,
  Check,
  HelpCircle,
  Loader2,
  Plus,
  RotateCw,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { motion, useMotionValue, useTransform } from "motion/react";
import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import {
  EmptyState,
  fireConfetti,
  SpringProgressBar,
} from "@/components/ui/motion-primitives";
import type {
  FlashcardDeckRecord,
  FlashcardRecord,
} from "@/lib/flashcards/queries";
import type { FlashcardRating } from "@/lib/flashcards/spaced-repetition";

export function FlashcardStudyView({
  deck,
  subjectName,
  initialCards,
}: {
  deck: FlashcardDeckRecord;
  subjectName: string | null;
  initialCards: FlashcardRecord[];
}) {
  const [cards, setCards] = useState<FlashcardRecord[]>(initialCards);
  const [studyAllMode, setStudyAllMode] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [submittingRating, setSubmittingRating] = useState(false);

  const [sessionStats, setSessionStats] = useState({
    dont_know: 0,
    doubt: 0,
    know: 0,
  });

  // Add card modal
  const [showAdd, setShowAdd] = useState(false);
  const [topic, setTopic] = useState("Geral");
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [adding, setAdding] = useState(false);

  // Swipe motion values
  const dragX = useMotionValue(0);
  const dragRotate = useTransform(dragX, [-160, 0, 160], [-8, 0, 8]);
  const knowOpacity = useTransform(dragX, [40, 120], [0, 1]);
  const dontKnowOpacity = useTransform(dragX, [-120, -40], [1, 0]);

  const queue = useMemo(() => {
    if (studyAllMode) return cards;
    const now = new Date();
    const due = cards.filter((c) => new Date(c.nextReviewAt) <= now);
    return due.length > 0 ? due : cards;
  }, [cards, studyAllMode]);

  const activeCard = queue[currentIndex];
  const sessionDone = queue.length > 0 && currentIndex >= queue.length;

  async function handleRate(rating: FlashcardRating) {
    if (!activeCard || submittingRating) return;
    setSubmittingRating(true);

    try {
      const res = await fetch(`/api/flashcards/cards/${activeCard.id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          ok: boolean;
          card?: FlashcardRecord;
        };
        if (data.card) {
          setCards((prev) =>
            prev.map((c) => (c.id === data.card!.id ? data.card! : c))
          );
        }
      }

      setSessionStats((prev) => ({
        ...prev,
        [rating]: prev[rating] + 1,
      }));

      const nextIdx = currentIndex + 1;
      setFlipped(false);
      dragX.set(0);
      setCurrentIndex(nextIdx);
      if (nextIdx >= queue.length) {
        fireConfetti();
      }
    } finally {
      setSubmittingRating(false);
    }
  }

  async function handleAddCard(e: FormEvent) {
    e.preventDefault();
    setAdding(true);
    try {
      const res = await fetch("/api/flashcards/cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deckId: deck.id,
          topic: topic.trim() || "Geral",
          front: front.trim(),
          back: back.trim(),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        card?: FlashcardRecord;
      };
      if (res.ok && data.ok && data.card) {
        setCards((prev) => [...prev, data.card!]);
        setFront("");
        setBack("");
        setShowAdd(false);
      }
    } finally {
      setAdding(false);
    }
  }

  async function handleDeleteCard(cardId: string) {
    const res = await fetch(`/api/flashcards/cards/${cardId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setCards((prev) => prev.filter((c) => c.id !== cardId));
      setFlipped(false);
    }
  }

  const progressPercent =
    queue.length > 0
      ? Math.round((Math.min(currentIndex, queue.length) / queue.length) * 100)
      : 0;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/flashcards"
          className="sf-link-draw inline-flex items-center gap-1.5 text-xs font-bold text-ink-muted hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Voltar para Flashcards</span>
        </Link>

        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="sf-btn inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-on-primary"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Novo cartão</span>
        </button>
      </div>

      <div className="rounded-2xl border border-border bg-surface p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="font-display text-xl font-bold text-ink">
              {deck.title}
            </h1>
            {subjectName && (
              <p className="text-xs font-semibold text-ink-muted">
                {subjectName}
              </p>
            )}
          </div>
          <span className="font-mono text-xs font-bold text-ink-muted">
            {cards.length} {cards.length === 1 ? "cartão" : "cartões"}
          </span>
        </div>

        {queue.length > 0 && (
          <div className="mt-4 space-y-1.5">
            <div className="flex justify-between text-[11px] font-semibold text-ink-muted">
              <span>Sessão de revisão</span>
              <span className="font-mono">
                {Math.min(currentIndex + 1, queue.length)}/{queue.length}
              </span>
            </div>
            <SpringProgressBar
              percent={sessionDone ? 100 : progressPercent}
              color={deck.color}
            />
          </div>
        )}
      </div>

      {cards.length === 0 ? (
        <EmptyState
          icon={<Plus className="h-7 w-7" />}
          title="Baralho vazio"
          description="Adicione cartões com pergunta na frente e resposta no verso para começar a praticar."
          action={
            <button
              type="button"
              onClick={() => setShowAdd(true)}
              className="sf-btn inline-flex items-center gap-2 rounded-2xl bg-primary px-5 py-2.5 text-sm font-bold text-on-primary"
            >
              <Plus className="h-4 w-4" />
              <span>Adicionar primeiro cartão</span>
            </button>
          }
        />
      ) : sessionDone ? (
        <div className="animate-sf-pop rounded-2xl border border-success/35 bg-surface p-8 text-center shadow-card">
          <h2 className="font-display text-2xl font-bold text-ink">
            Revisão concluída!
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            O algoritmo já agendou os próximos intervalos conforme suas respostas.
          </p>

          <div className="mt-6 grid grid-cols-3 gap-3">
            <div className="rounded-2xl border border-danger/30 bg-danger-soft/50 p-3">
              <p className="text-xs font-bold text-danger">Não sei</p>
              <p className="mt-1 font-mono text-2xl font-bold text-ink">
                {sessionStats.dont_know}
              </p>
            </div>
            <div className="rounded-2xl border border-warning/30 bg-warning-soft/50 p-3">
              <p className="text-xs font-bold text-warning">Tenho dúvida</p>
              <p className="mt-1 font-mono text-2xl font-bold text-ink">
                {sessionStats.doubt}
              </p>
            </div>
            <div className="rounded-2xl border border-success/30 bg-success-soft/50 p-3">
              <p className="text-xs font-bold text-success">Sei</p>
              <p className="mt-1 font-mono text-2xl font-bold text-ink">
                {sessionStats.know}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setStudyAllMode(true);
              setCurrentIndex(0);
              setFlipped(false);
              setSessionStats({ dont_know: 0, doubt: 0, know: 0 });
            }}
            className="sf-btn mt-6 inline-flex items-center gap-2 rounded-2xl bg-primary px-5 py-3 text-sm font-bold text-on-primary"
          >
            <RotateCw className="h-4 w-4" />
            <span>Revisar todos novamente</span>
          </button>
        </div>
      ) : activeCard ? (
        <div className="flex flex-col gap-5">
          <p className="text-center font-mono text-[11px] text-ink-muted">
            Toque no cartão para virar · Arraste ← Não sei | → Sei
          </p>

          {/* 3D Flip + Swipe Flashcard */}
          <div style={{ perspective: "1200px" }} className="relative">
            <motion.div
              key={activeCard.id}
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.45}
              style={{
                x: dragX,
                rotate: dragRotate,
                transformStyle: "preserve-3d",
              }}
              onDragEnd={(_, info) => {
                if (info.offset.x > 95) {
                  void handleRate("know");
                } else if (info.offset.x < -95) {
                  void handleRate("dont_know");
                }
              }}
              className="relative cursor-grab active:cursor-grabbing"
            >
              {/* Indicadores visuais durante swipe */}
              <motion.span
                style={{ opacity: knowOpacity }}
                className="pointer-events-none absolute top-4 right-4 z-20 rounded-full bg-success px-3 py-1 font-mono text-xs font-bold text-white"
              >
                SEI ✓
              </motion.span>
              <motion.span
                style={{ opacity: dontKnowOpacity }}
                className="pointer-events-none absolute top-4 left-4 z-20 rounded-full bg-danger px-3 py-1 font-mono text-xs font-bold text-white"
              >
                NÃO SEI ✕
              </motion.span>

              <motion.div
                onClick={() => setFlipped((prev) => !prev)}
                animate={{ rotateY: flipped ? 180 : 0 }}
                transition={{ duration: 0.45, ease: [0.215, 0.61, 0.355, 1] }}
                style={{ transformStyle: "preserve-3d" }}
                className="relative min-h-[290px] w-full rounded-2xl"
              >
                {/* Frente */}
                <div
                  style={{ backfaceVisibility: "hidden" }}
                  className="absolute inset-0 flex flex-col justify-between rounded-2xl border border-border bg-surface p-6 shadow-card md:p-8"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-primary-soft px-3 py-1 font-mono text-[11px] font-bold text-ink">
                      Frente · {activeCard.topic}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleDeleteCard(activeCard.id);
                      }}
                      aria-label="Excluir cartão"
                      className="rounded-lg p-1.5 text-ink-muted hover:bg-danger-soft hover:text-danger"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <p className="my-auto text-center font-display text-xl leading-relaxed font-bold text-ink md:text-2xl">
                    {activeCard.front}
                  </p>

                  <p className="flex items-center justify-center gap-1.5 text-xs font-semibold text-ink-muted">
                    <RotateCw className="h-3.5 w-3.5" />
                    <span>Toque para ver a resposta</span>
                  </p>
                </div>

                {/* Verso */}
                <div
                  style={{
                    backfaceVisibility: "hidden",
                    transform: "rotateY(180deg)",
                  }}
                  className="absolute inset-0 flex flex-col justify-between rounded-2xl border border-accent/40 bg-surface-elevated p-6 shadow-card md:p-8"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-accent-soft px-3 py-1 font-mono text-[11px] font-bold text-ink-muted">
                      Verso · Resposta
                    </span>
                    <span className="font-mono text-[11px] text-ink-muted">
                      Intervalo atual: {activeCard.intervalDays}d
                    </span>
                  </div>

                  <div className="my-auto space-y-3 text-center">
                    <p className="text-base leading-relaxed font-semibold text-ink md:text-lg">
                      {activeCard.back}
                    </p>
                    {activeCard.complementaryNote && (
                      <p className="rounded-xl border border-border bg-surface-elevated p-2.5 text-xs text-ink">
                        <Sparkles className="mr-1 inline h-3.5 w-3.5 text-ink-muted" />
                        {activeCard.complementaryNote}
                      </p>
                    )}
                  </div>

                  <p className="text-center text-xs font-semibold text-ink-muted">
                    Avalie abaixo seu domínio deste cartão
                  </p>
                </div>
              </motion.div>
            </motion.div>
          </div>

          {/* Botões de autoavaliação */}
          <div className="grid grid-cols-3 gap-3">
            <button
              type="button"
              disabled={submittingRating}
              onClick={() => handleRate("dont_know")}
              className="sf-btn flex flex-col items-center justify-center gap-1 rounded-2xl border border-danger/35 bg-danger-soft/70 py-3.5 text-xs font-bold text-danger hover:bg-danger hover:text-white disabled:opacity-50"
            >
              <X className="h-4 w-4" />
              <span>Não sei</span>
            </button>

            <button
              type="button"
              disabled={submittingRating}
              onClick={() => handleRate("doubt")}
              className="sf-btn flex flex-col items-center justify-center gap-1 rounded-2xl border border-warning/35 bg-warning-soft/70 py-3.5 text-xs font-bold text-warning hover:bg-warning hover:text-white disabled:opacity-50"
            >
              <HelpCircle className="h-4 w-4" />
              <span>Tenho dúvida</span>
            </button>

            <button
              type="button"
              disabled={submittingRating}
              onClick={() => handleRate("know")}
              className="sf-btn flex flex-col items-center justify-center gap-1 rounded-2xl border border-success/35 bg-success-soft/70 py-3.5 text-xs font-bold text-success hover:bg-success hover:text-white disabled:opacity-50"
            >
              <Check className="h-4 w-4" />
              <span>Sei</span>
            </button>
          </div>
        </div>
      ) : null}

      {showAdd && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-3 backdrop-blur-xs sm:items-center"
        >
          <div className="animate-sf-pop w-full max-w-lg rounded-2xl border border-border bg-surface p-6 shadow-card">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-ink">
                Adicionar flashcard
              </h3>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="rounded-xl p-1.5 text-ink-muted hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAddCard} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-ink-muted">
                  Tópico
                </label>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  required
                  className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2 text-sm text-ink"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-muted">
                  Frente (Pergunta)
                </label>
                <textarea
                  rows={3}
                  value={front}
                  onChange={(e) => setFront(e.target.value)}
                  required
                  className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2 text-sm text-ink"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-muted">
                  Verso (Resposta)
                </label>
                <textarea
                  rows={3}
                  value={back}
                  onChange={(e) => setBack(e.target.value)}
                  required
                  className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2 text-sm text-ink"
                />
              </div>
              <button
                type="submit"
                disabled={adding}
                className="sf-btn flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-sm font-bold text-on-primary disabled:opacity-50"
              >
                {adding && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Salvar cartão</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
