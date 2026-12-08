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

export class GeminiAiProvider implements AiProvider {
  readonly name = "gemini";
  readonly model: string;
  private readonly apiKey: string;

  constructor(options?: { apiKey?: string; model?: string }) {
    this.apiKey = options?.apiKey ?? process.env.GEMINI_API_KEY?.trim() ?? "";
    this.model =
      options?.model ??
      process.env.GEMINI_MODEL?.trim() ??
      "gemini-2.5-flash";
  }

  isConfigured(): boolean {
    return this.apiKey.length > 0;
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

    let rawText = "";
    try {
      const response = await ai.models.generateContent({
        model: this.model,
        contents: input.userPrompt,
        config: {
          systemInstruction: input.systemInstruction,
          responseMimeType: "application/json",
          temperature: input.temperature ?? 0.3,
        },
      });
      rawText = response.text ?? "";
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Falha na chamada ao Gemini.";
      throw new AiGenerationError(`Erro ao consultar Gemini: ${message}`);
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
        model: this.model,
        durationMs: Date.now() - startedAt,
      },
    };
  }
}
