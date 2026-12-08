import { z } from "zod";

export const materialAnalysisSchema = z.object({
  topics: z.array(z.string().min(1)).min(1).max(20),
  summary: z.string().min(20),
  keyConcepts: z
    .array(
      z.object({
        term: z.string().min(1),
        explanation: z.string().min(1),
      })
    )
    .max(15),
  studyTips: z.array(z.string().min(1)).max(8),
  complementaryKnowledge: z.array(z.string()).default([]),
});

export type MaterialAnalysisOutput = z.infer<typeof materialAnalysisSchema>;

export const generatedQuestionsSchema = z.object({
  questions: z
    .array(
      z.object({
        type: z.enum(["multiple_choice", "essay"]),
        difficulty: z.enum(["easy", "medium", "hard"]),
        topic: z.string().min(1),
        prompt: z.string().min(10),
        options: z.array(z.string()).default([]),
        correctOptionIndex: z.number().int().min(0).max(4).nullable(),
        expectedAnswer: z.string().min(1),
        explanation: z.string().min(5),
        complementaryNote: z.string().nullable().default(null),
      })
    )
    .min(1)
    .max(25),
});

export type GeneratedQuestionsOutput = z.infer<typeof generatedQuestionsSchema>;

export const generatedFlashcardsSchema = z.object({
  flashcards: z
    .array(
      z.object({
        topic: z.string().min(1),
        front: z.string().min(3),
        back: z.string().min(3),
        complementaryNote: z.string().nullable().default(null),
      })
    )
    .min(1)
    .max(30),
});

export type GeneratedFlashcardsOutput = z.infer<
  typeof generatedFlashcardsSchema
>;

export const essayGradingSchema = z.object({
  scorePercent: z.number().min(0).max(100),
  isCorrect: z.boolean(),
  feedback: z.string().min(5),
  missingPoints: z.array(z.string()).default([]),
  complementaryNote: z.string().nullable().default(null),
});

export type EssayGradingOutput = z.infer<typeof essayGradingSchema>;

const GROUNDING_RULES = `
REGRAS OBRIGATÓRIAS DE FIDELIDADE AOS MATERIAIS:
1. Priorize estritamente as informações presentes no material fornecido pelo estudante.
2. NÃO invente fatos, datas, fórmulas ou afirmações atribuindo-os ao documento original.
3. Se incluir contexto ou explicação complementar que NÃO esteja explícita no material enviado, separe obrigatoriamente nos campos "complementaryKnowledge" ou "complementaryNote". Caso tudo venha apenas do material, retorne lista vazia [] ou null.
4. Responda sempre em Português do Brasil, de forma didática, clara e objetiva, exclusivamente em JSON válido.
`.trim();

function clipMaterialText(text: string, maxChars = 45_000): string {
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars)}\n\n[...conteúdo truncado para caber no limite de análise...]`;
}

export function buildAnalyzeMaterialPrompt(params: {
  course: string;
  subjectName?: string | null;
  materialTitle: string;
  materialText: string;
}) {
  return {
    systemInstruction: `Você é um professor particular especialista em ${params.course}. ${GROUNDING_RULES}`,
    userPrompt: `
Analise o material abaixo e produza um JSON com exatamente estas chaves:
{
  "topics": string[] (principais assuntos/tópicos abordados no texto, 3 a 12 itens),
  "summary": string (resumo didático estruturado em parágrafos curtos baseado no material),
  "keyConcepts": [{ "term": string, "explanation": string }] (principais conceitos/definições do material),
  "studyTips": string[] (sugestões práticas de como revisar e praticar este conteúdo),
  "complementaryKnowledge": string[] (conhecimentos úteis extras que NÃO estão no documento original, ou [] se não houver)
}

Disciplina: ${params.subjectName || "Geral"}
Material: ${params.materialTitle}

--- CONTEÚDO DO MATERIAL ---
${clipMaterialText(params.materialText)}
`.trim(),
  };
}

export function buildGenerateQuestionsPrompt(params: {
  course: string;
  subjectName?: string | null;
  materialTitles: string[];
  combinedText: string;
  count: number;
  difficulty: "easy" | "medium" | "hard" | "mixed";
  questionType: "multiple_choice" | "essay" | "mixed";
}) {
  const typeInstruction =
    params.questionType === "multiple_choice"
      ? "Gere APENAS questões de múltipla escolha (type = 'multiple_choice', 4 alternativas em options, correctOptionIndex entre 0 e 3)."
      : params.questionType === "essay"
      ? "Gere APENAS questões discursivas (type = 'essay', options = [], correctOptionIndex = null, expectedAnswer com resposta esperada)."
      : "Misture questões de múltipla escolha e discursivas de forma equilibrada.";

  const difficultyInstruction =
    params.difficulty === "mixed"
      ? "Varie a dificuldade entre easy, medium e hard."
      : `Todas as questões devem ter difficulty = "${params.difficulty}".`;

  return {
    systemInstruction: `Você é um professor universitário de ${params.course} criando questões de avaliação. ${GROUNDING_RULES}`,
    userPrompt: `
Crie exatamente ${params.count} questões baseadas nos materiais abaixo.
${typeInstruction}
${difficultyInstruction}

Retorne um JSON com exatamente este formato:
{
  "questions": [
    {
      "type": "multiple_choice" | "essay",
      "difficulty": "easy" | "medium" | "hard",
      "topic": string,
      "prompt": string,
      "options": string[] (4 opções para multiple_choice, ou [] para essay),
      "correctOptionIndex": number | null (0..3 para multiple_choice, ou null para essay),
      "expectedAnswer": string (texto da resposta correta/esperada),
      "explanation": string (explicação didática do porquê da resposta correta e dos erros comuns),
      "complementaryNote": string | null (nota externa se usar conhecimento complementar, senão null)
    }
  ]
}

Disciplina: ${params.subjectName || "Geral"}
Materiais: ${params.materialTitles.join(", ")}

--- CONTEÚDO BASE ---
${clipMaterialText(params.combinedText)}
`.trim(),
  };
}

export function buildGenerateFlashcardsPrompt(params: {
  course: string;
  subjectName?: string | null;
  materialTitles: string[];
  combinedText: string;
  count: number;
}) {
  return {
    systemInstruction: `Você é um especialista em aprendizagem ativa e memorização em ${params.course}. ${GROUNDING_RULES}`,
    userPrompt: `
Crie exatamente ${params.count} flashcards de alta qualidade (pergunta objetiva na frente e resposta clara e concisa no verso) baseados nos materiais abaixo.

Retorne um JSON com exatamente este formato:
{
  "flashcards": [
    {
      "topic": string,
      "front": string,
      "back": string,
      "complementaryNote": string | null
    }
  ]
}

Disciplina: ${params.subjectName || "Geral"}
Materiais: ${params.materialTitles.join(", ")}

--- CONTEÚDO BASE ---
${clipMaterialText(params.combinedText)}
`.trim(),
  };
}

export function buildGradeEssayPrompt(params: {
  course: string;
  questionPrompt: string;
  expectedAnswer: string;
  studentAnswer: string;
}) {
  return {
    systemInstruction: `Você é um corretor didático de ${params.course}. Avalie a resposta discursiva do aluno comparando com a resposta esperada, valorizando acertos parciais e explicando claramente o que faltou. Responda em JSON válido.`,
    userPrompt: `
Retorne um JSON com:
{
  "scorePercent": number (0 a 100),
  "isCorrect": boolean (true se scorePercent >= 60),
  "feedback": string (feedback claro e acolhedor explicando acertos e melhorias),
  "missingPoints": string[] (pontos importantes que faltaram, ou []),
  "complementaryNote": string | null
}

Enunciado: ${params.questionPrompt}
Resposta esperada: ${params.expectedAnswer}
Resposta do estudante: ${params.studentAnswer}
`.trim(),
  };
}
