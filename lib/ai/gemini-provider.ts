import { GoogleGenAI } from "@google/genai";
import type { z } from "zod";
import {
  AiConfigurationError,
  AiGenerationError,
  type AiGenerationInput,
  type AiGenerationMeta,
  type AiProvider,
} from "./provider";

if (typeof window !== "undefined") {
  throw new Error("lib/ai/gemini-provider.ts só pode rodar no servidor.");
}

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return trimmed;
}

function isModelUnavailableError(message: string): boolean {
  const normalized = message.toLowerCase();
  return (
    normalized.includes("404") ||
    normalized.includes("not_found") ||
    normalized.includes("no longer available")
  );
}

export class GeminiAiProvider implements AiProvider {
  readonly name = "gemini";
  readonly model: string;
  private readonly apiKey: string;

  constructor(options?: { apiKey?: string; model?: string }) {
    this.apiKey = options?.apiKey ?? process.env.GEMINI_API_KEY?.trim() ?? "";
    this.model =
      options?.model?.trim() ||
      process.env.GEMINI_MODEL?.trim() ||
      DEFAULT_GEMINI_MODEL;
  }

  isConfigured(): boolean {
    return this.apiKey.length > 0;
  }

  private async invokeModel(
    ai: GoogleGenAI,
    model: string,
    input: AiGenerationInput
  ): Promise<string> {
    const response = await ai.models.generateContent({
      model,
      contents: input.userPrompt,
      config: {
        systemInstruction: input.systemInstruction,
        responseMimeType: "application/json",
        temperature: input.temperature ?? 0.3,
      },
    });
    return response.text ?? "";
  }

  async generateJson<T>(
    input: AiGenerationInput,
    validator: z.ZodType<T>
  ): Promise<{ data: T; meta: AiGenerationMeta }> {
    if (!this.isConfigured()) {
      throw new AiConfigurationError(
        "GEMINI_API_KEY não configurada no servidor (.env.local)."
      );
    }

    const startedAt = Date.now();
    const ai = new GoogleGenAI({ apiKey: this.apiKey });

    let usedModel = this.model;
    let rawText = "";

    try {
      rawText = await this.invokeModel(ai, usedModel, input);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Falha na chamada ao Gemini.";

      // Se a variável de ambiente ainda apontar para um modelo descontinuado (ex.: gemini-2.5-flash),
      // faz fallback automático para o modelo padrão atual.
      if (
        usedModel !== DEFAULT_GEMINI_MODEL &&
        isModelUnavailableError(message)
      ) {
        try {
          usedModel = DEFAULT_GEMINI_MODEL;
          rawText = await this.invokeModel(ai, usedModel, input);
        } catch (fallbackError) {
          const fallbackMsg =
            fallbackError instanceof Error
              ? fallbackError.message
              : "Falha na chamada ao Gemini.";
          throw new AiGenerationError(`Erro ao consultar Gemini: ${fallbackMsg}`);
        }
      } else {
        throw new AiGenerationError(`Erro ao consultar Gemini: ${message}`);
      }
    }

    if (!rawText.trim()) {
      throw new AiGenerationError("O provedor Gemini retornou resposta vazia.");
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(stripJsonFences(rawText));
    } catch {
      throw new AiGenerationError(
        "A resposta da IA não veio em formato JSON válido."
      );
    }

    const validated = validator.safeParse(parsedJson);
    if (!validated.success) {
      throw new AiGenerationError(
        "A resposta da IA não corresponde ao formato esperado pelo StudyFlow."
      );
    }

    return {
      data: validated.data,
      meta: {
        provider: this.name,
        model: usedModel,
        durationMs: Date.now() - startedAt,
      },
    };
  }
}
