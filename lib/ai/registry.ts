import { GeminiAiProvider } from "./gemini-provider";
import { AiConfigurationError, type AiProvider } from "./provider";

if (typeof window !== "undefined") {
  throw new Error("lib/ai/registry.ts só pode rodar no servidor.");
}

/**
 * Registro central de provedores de IA.
 * Permite adicionar novos provedores (OpenAI, Anthropic, Ollama) sem alterar os módulos de negócio.
 */
export function getAiProvider(preferredProvider?: string): AiProvider {
  const target = (
    preferredProvider ??
    process.env.AI_PROVIDER?.trim() ??
    "gemini"
  ).toLowerCase();

  switch (target) {
    case "gemini":
      return new GeminiAiProvider();
    default:
      throw new AiConfigurationError(
        `Provedor de IA "${target}" não está habilitado nesta instalação.`
      );
  }
}
