import type { z } from "zod";

export interface AiGenerationInput {
  systemInstruction: string;
  userPrompt: string;
  temperature?: number;
}

export interface AiGenerationMeta {
  provider: string;
  model: string;
  durationMs: number;
}

export interface AiProvider {
  readonly name: string;
  readonly model: string;
  isConfigured(): boolean;
  generateJson<T>(
    input: AiGenerationInput,
    validator: z.ZodType<T>
  ): Promise<{ data: T; meta: AiGenerationMeta }>;
}

export class AiConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiConfigurationError";
  }
}

export class AiGenerationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiGenerationError";
  }
}
