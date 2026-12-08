import mammoth from "mammoth";

if (typeof window !== "undefined") {
  throw new Error("lib/storage/extractor.ts só pode rodar no servidor.");
}

export interface ExtractionResult {
  status: "completed" | "unsupported" | "failed";
  text: string | null;
}

const TEXT_EXTENSIONS = new Set([
  "txt",
  "md",
  "markdown",
  "csv",
  "json",
  "sql",
  "ts",
  "tsx",
  "js",
  "jsx",
  "py",
  "java",
  "cs",
]);

const MAX_EXTRACTED_CHARS = 120_000;

function normalizeExtractedText(raw: string): string {
  const cleaned = raw
    .replace(/\u0000/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (cleaned.length > MAX_EXTRACTED_CHARS) {
    return cleaned.slice(0, MAX_EXTRACTED_CHARS);
  }
  return cleaned;
}

export async function extractTextFromBuffer(
  buffer: Buffer,
  fileName: string,
  mimeType: string
): Promise<ExtractionResult> {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";

  try {
    if (ext === "pdf" || mimeType === "application/pdf") {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const pdfParse = require("pdf-parse") as (
        dataBuffer: Buffer
      ) => Promise<{ text?: string }>;
      const result = await pdfParse(buffer);
      const text = normalizeExtractedText(result.text ?? "");
      return text
        ? { status: "completed", text }
        : { status: "failed", text: null };
    }

    if (
      ext === "docx" ||
      mimeType ===
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ) {
      const result = await mammoth.extractRawText({ buffer });
      const text = normalizeExtractedText(result.value ?? "");
      return text
        ? { status: "completed", text }
        : { status: "failed", text: null };
    }

    if (mimeType.startsWith("text/") || TEXT_EXTENSIONS.has(ext)) {
      const text = normalizeExtractedText(buffer.toString("utf8"));
      return text
        ? { status: "completed", text }
        : { status: "failed", text: null };
    }

    return { status: "unsupported", text: null };
  } catch (error) {
    console.warn("[storage/extractor] Falha ao extrair texto:", error);
    return { status: "failed", text: null };
  }
}
