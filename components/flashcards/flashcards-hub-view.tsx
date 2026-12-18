"use client";

import {
  Flame,
  Layers,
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
import type { DeckHubItem, FlashcardDeckRecord } from "@/lib/flashcards/queries";
import type { MaterialListItem } from "@/lib/library/queries";

export function FlashcardsHubView({
  initialDecks,
  stats,
  subjects,
  materials,
  profileCourse,
}: {
  initialDecks: DeckHubItem[];
  stats: {
    totalDecks: number;
    totalCards: number;
    totalDue: number;
  };
  subjects: SubjectRecord[];
  materials: MaterialListItem[];
  profileCourse: string;
}) {
  const router = useRouter();
  const [decks, setDecks] = useState(initialDecks);
  const [modal, setModal] = useState<"ai" | "manual" | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const usableMaterials = materials.filter(
    (m) => m.extractionStatus === "completed"
  );

  // Manual deck form
  const [deckTitle, setDeckTitle] = useState("");
  const [deckSubjectId, setDeckSubjectId] = useState(subjects[0]?.id ?? "");
  const [deckDesc, setDeckDesc] = useState("");

  // AI deck form
  const [aiTitle, setAiTitle] = useState("");
  const [aiMaterialIds, setAiMaterialIds] = useState<string[]>(
    usableMaterials[0] ? [usableMaterials[0].id] : []
  );
  const [aiCount, setAiCount] = useState("10");

  function toggleMaterialId(id: string) {
    setAiMaterialIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleCreateManualDeck(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const selectedSub = subjects.find((s) => s.id === deckSubjectId);

    try {
      const res = await fetch("/api/flashcards/decks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: deckTitle.trim(),
          subjectId: deckSubjectId || null,
          description: deckDesc.trim() || null,
          color: selectedSub?.color ?? "#8B5CF6",
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        deck?: FlashcardDeckRecord;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.deck) {
        setError(data.error ?? "Erro ao criar baralho.");
        setSubmitting(false);
        return;
      }

      router.push(`/flashcards/${data.deck.id}`);
    } catch {
      setError("Erro de rede ao criar baralho.");
      setSubmitting(false);
    }
  }

  async function handleGenerateAiDeck(e: FormEvent) {
    e.preventDefault();
    if (aiMaterialIds.length === 0) {
      setError("Selecione ao menos um material com texto extraído.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/ai/generate-flashcards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: aiTitle.trim() || undefined,
          materialIds: aiMaterialIds,
          count: Number(aiCount) || 10,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        deckId?: string;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.deckId) {
        setError(data.error ?? "Erro ao gerar flashcards com IA.");
        setSubmitting(false);
        return;
      }

      router.push(`/flashcards/${data.deckId}`);
    } catch {
      setError("Erro de rede ao gerar flashcards.");
      setSubmitting(false);
    }
  }

  async function handleDeleteDeck(id: string) {
    const res = await fetch(`/api/flashcards/decks/${id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setDecks((prev) => prev.filter((d) => d.deck.id !== id));
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-2xl border border-border bg-surface p-6 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-elevated px-3 py-1 font-mono text-[11px] font-semibold text-ink-muted">
              <Layers className="h-3.5 w-3.5" />
              <span>{profileCourse}</span>
            </span>
            <h1 className="mt-3 font-display text-2xl font-bold text-ink md:text-3xl">
              Flashcards &amp; Revisão Espaçada
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              Vire os cartões em 3D, arraste para responder e deixe o algoritmo agendar suas próximas revisões.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setError(null);
                setModal("manual");
              }}
              className="sf-btn inline-flex items-center gap-1.5 rounded-2xl border border-border bg-surface-elevated px-4 py-2.5 text-xs font-bold text-ink hover:border-primary/40"
            >
              <Plus className="h-4 w-4 text-ink" />
              <span>Novo baralho</span>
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
        storageKey="flashcards"
        title="Como revisar"
        description="Toque no cartão para virar em 3D. Você pode arrastar para a esquerda ('Não sei', volta em 10 min) ou direita ('Sei', aumenta o intervalo), ou usar os 3 botões abaixo do cartão."
      />

      <StaggerGrid className="grid grid-cols-3 gap-3.5">
        <StaggerItem>
          <GlowCard className="p-4">
            <p className="font-mono text-[11px] font-semibold text-ink-muted uppercase">
              Baralhos
            </p>
            <p className="mt-1.5 text-2xl font-bold text-ink">
              <CountUp value={decks.length} />
            </p>
          </GlowCard>
        </StaggerItem>
        <StaggerItem>
          <GlowCard accentColor="#8B5CF6" className="p-4">
            <p className="font-mono text-[11px] font-semibold text-ink-muted uppercase">
              Cartões
            </p>
            <p className="mt-1.5 text-2xl font-bold text-ink">
              <CountUp value={stats.totalCards} />
            </p>
          </GlowCard>
        </StaggerItem>
        <StaggerItem>
          <GlowCard accentColor="#F59E0B" className="p-4">
            <p className="flex items-center gap-1 font-mono text-[11px] font-semibold text-ink-muted uppercase">
              <Flame className="h-3.5 w-3.5 text-warning" />
              <span>Para revisar</span>
            </p>
            <p className="mt-1.5 text-2xl font-bold text-warning">
              <CountUp value={stats.totalDue} />
            </p>
          </GlowCard>
        </StaggerItem>
      </StaggerGrid>

      {decks.length === 0 ? (
        <EmptyState
          icon={<Layers className="h-7 w-7" />}
          title="Nenhum baralho de flashcards ainda"
          description="Crie um baralho manualmente ou peça para a IA Gemini transformar seus PDFs e anotações em flashcards."
          action={
            <button
              type="button"
              onClick={() => setModal(usableMaterials.length > 0 ? "ai" : "manual")}
              className="sf-btn inline-flex items-center gap-2 rounded-2xl bg-primary px-5 py-2.5 text-sm font-bold text-on-primary"
            >
              <Sparkles className="h-4 w-4" />
              <span>
                {usableMaterials.length > 0
                  ? "Gerar baralho com IA"
                  : "Criar primeiro baralho"}
              </span>
            </button>
          }
        />
      ) : (
        <StaggerGrid className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {decks.map((item) => (
            <StaggerItem key={item.deck.id}>
              <GlowCard
                accentColor={item.subjectColor ?? item.deck.color}
                className="flex h-full flex-col justify-between p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                        item.dueCards > 0
                          ? "bg-warning-soft text-warning"
                          : "bg-success-soft text-success"
                      }`}
                    >
                      {item.dueCards > 0
                        ? `${item.dueCards} pendentes`
                        : "Em dia"}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteDeck(item.deck.id)}
                      aria-label={`Excluir ${item.deck.title}`}
                      className="sf-btn rounded-lg p-1.5 text-ink-muted hover:bg-danger-soft hover:text-danger"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <h2 className="mt-3 font-display text-lg font-bold text-ink">
                    {item.deck.title}
                  </h2>

                  {item.subjectName && (
                    <p className="mt-1 text-xs font-semibold text-ink-muted">
                      {item.subjectName}
                    </p>
                  )}

                  {item.deck.description && (
                    <p className="mt-2 line-clamp-2 text-xs text-ink-muted">
                      {item.deck.description}
                    </p>
                  )}
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-border pt-3">
                  <span className="font-mono text-xs text-ink-muted">
                    {item.totalCards}{" "}
                    {item.totalCards === 1 ? "cartão" : "cartões"}
                  </span>
                  <Link
                    href={`/flashcards/${item.deck.id}`}
                    className="sf-btn inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-on-primary"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>Estudar</span>
                  </Link>
                </div>
              </GlowCard>
            </StaggerItem>
          ))}
        </StaggerGrid>
      )}

      {modal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-3 backdrop-blur-xs sm:items-center"
        >
          <div className="animate-sf-pop max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-surface p-6 shadow-card">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-ink">
                {modal === "ai"
                  ? "Gerar Flashcards com Gemini"
                  : "Novo baralho manual"}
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

            {modal === "manual" ? (
              <form onSubmit={handleCreateManualDeck} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-ink-muted">
                    Título do baralho
                  </label>
                  <input
                    type="text"
                    value={deckTitle}
                    onChange={(e) => setDeckTitle(e.target.value)}
                    required
                    placeholder="Ex.: Padrões GoF / Bioquímica Metabólica"
                    className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm text-ink"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink-muted">
                    Disciplina (opcional)
                  </label>
                  <select
                    value={deckSubjectId}
                    onChange={(e) => setDeckSubjectId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3 py-2.5 text-sm text-ink"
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
                    Descrição (opcional)
                  </label>
                  <textarea
                    rows={2}
                    value={deckDesc}
                    onChange={(e) => setDeckDesc(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2 text-sm text-ink"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="sf-btn flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-sm font-bold text-on-primary disabled:opacity-50"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Criar baralho</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleGenerateAiDeck} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-ink-muted">
                    Nome do baralho (opcional)
                  </label>
                  <input
                    type="text"
                    value={aiTitle}
                    onChange={(e) => setAiTitle(e.target.value)}
                    placeholder="Ex.: Revisão Rápida P1"
                    className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm text-ink"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink-muted">
                    Materiais base (com texto extraído)
                  </label>
                  {usableMaterials.length === 0 ? (
                    <p className="mt-1.5 rounded-xl border border-border bg-surface-elevated p-3 text-xs text-ink-muted">
                      Nenhum material com texto extraído encontrado na Biblioteca ainda.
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

                <div>
                  <label className="block text-xs font-semibold text-ink-muted">
                    Quantidade de cartões (2–30)
                  </label>
                  <input
                    type="number"
                    min={2}
                    max={30}
                    value={aiCount}
                    onChange={(e) => setAiCount(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-sm text-ink"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting || usableMaterials.length === 0}
                  className="sf-btn flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-sm font-bold text-on-primary disabled:opacity-50"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>
                    {submitting ? "Gerando cartões..." : "Gerar flashcards"}
                  </span>
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
