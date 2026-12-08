export type FlashcardRating = "dont_know" | "doubt" | "know";

export interface SpacedRepetitionState {
  intervalDays: number;
  easeFactor: number;
  repetitions: number;
}

export interface SpacedRepetitionResult extends SpacedRepetitionState {
  nextReviewAt: Date;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const TEN_MINUTES_MS = 10 * 60 * 1000;

/**
 * Calcula o próximo intervalo de revisão espaçada baseado na autoavaliação:
 * - "dont_know" (Não sei): reforço curto (10 min) e reinicia repetições
 * - "doubt" (Tenho dúvida): intervalo curto/intermediário (1 dia ou 1.2x)
 * - "know" (Sei): intervalo crescente progressivo
 */
export function computeNextReview(
  current: SpacedRepetitionState,
  rating: FlashcardRating,
  now = new Date()
): SpacedRepetitionResult {
  if (rating === "dont_know") {
    return {
      repetitions: 0,
      intervalDays: 0,
      easeFactor: Math.max(130, current.easeFactor - 20),
      nextReviewAt: new Date(now.getTime() + TEN_MINUTES_MS),
    };
  }

  if (rating === "doubt") {
    const nextInterval =
      current.intervalDays <= 1
        ? 1
        : Math.max(1, Math.round(current.intervalDays * 1.2));
    return {
      repetitions: Math.max(1, current.repetitions),
      intervalDays: nextInterval,
      easeFactor: Math.max(140, current.easeFactor - 10),
      nextReviewAt: new Date(now.getTime() + nextInterval * DAY_MS),
    };
  }

  const nextRepetitions = current.repetitions + 1;
  let nextInterval = 1;
  if (nextRepetitions === 2) {
    nextInterval = 3;
  } else if (nextRepetitions > 2) {
    nextInterval = Math.max(
      4,
      Math.round(current.intervalDays * (current.easeFactor / 100))
    );
  }

  return {
    repetitions: nextRepetitions,
    intervalDays: nextInterval,
    easeFactor: Math.min(300, current.easeFactor + 10),
    nextReviewAt: new Date(now.getTime() + nextInterval * DAY_MS),
  };
}
