import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { assessments, materials, semesters, subjects } from "@/lib/db/schema";
import { getMaterialsForProfile } from "@/lib/library/queries";
import { getStorageProvider } from "@/lib/storage";
import { extractTextFromBuffer } from "@/lib/storage/extractor";
import { isValidUuid } from "@/lib/validation";

const MAX_FILE_BYTES =
  process.env.VERCEL === "1" ? 4 * 1024 * 1024 : 25 * 1024 * 1024;

const CATEGORY_VALUES = [
  "pdf",
  "slides",
  "document",
  "exercise_list",
  "past_exam",
  "notes",
  "other",
] as const;

const createNoteSchema = z.object({
  title: z.string().trim().min(2).max(160),
  category: z.enum(CATEGORY_VALUES).default("notes"),
  semesterId: z.string().uuid().optional().nullable(),
  subjectId: z.string().uuid().optional().nullable(),
  assessmentId: z.string().uuid().optional().nullable(),
  content: z.string().trim().min(10).max(120_000),
  notes: z.string().trim().max(2000).optional().nullable(),
});

function sanitizeFileName(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "");
  return cleaned.slice(0, 120) || "material";
}

function inferCategoryFromFile(fileName: string, mimeType: string) {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "pdf" || mimeType === "application/pdf") return "pdf" as const;
  if (["ppt", "pptx", "key", "odp"].includes(ext)) return "slides" as const;
  if (["doc", "docx", "odt", "rtf"].includes(ext)) return "document" as const;
  if (["txt", "md", "markdown"].includes(ext)) return "notes" as const;
  return "other" as const;
}

async function verifyOwnership(
  profileId: string,
  ids: {
    semesterId?: string | null;
    subjectId?: string | null;
    assessmentId?: string | null;
  }
) {
  const db = getDb();

  if (ids.semesterId) {
    const [row] = await db
      .select({ id: semesters.id })
      .from(semesters)
      .where(
        and(eq(semesters.id, ids.semesterId), eq(semesters.profileId, profileId))
      )
      .limit(1);
    if (!row) return false;
  }

  if (ids.subjectId) {
    const [row] = await db
      .select({ id: subjects.id })
      .from(subjects)
      .where(
        and(eq(subjects.id, ids.subjectId), eq(subjects.profileId, profileId))
      )
      .limit(1);
    if (!row) return false;
  }

  if (ids.assessmentId) {
    const [row] = await db
      .select({ id: assessments.id })
      .from(assessments)
      .where(
        and(
          eq(assessments.id, ids.assessmentId),
          eq(assessments.profileId, profileId)
        )
      )
      .limit(1);
    if (!row) return false;
  }

  return true;
}

export async function GET(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ ok: false, error: "Não autenticado." }, { status: 401 });
  }

  const params = request.nextUrl.searchParams;
  const semesterId = params.get("semesterId");
  const subjectId = params.get("subjectId");
  const assessmentId = params.get("assessmentId");
  const category = params.get("category");

  const rows = await getMaterialsForProfile(profile.id, {
    semesterId: semesterId && isValidUuid(semesterId) ? semesterId : undefined,
    subjectId: subjectId && isValidUuid(subjectId) ? subjectId : undefined,
    assessmentId:
      assessmentId && isValidUuid(assessmentId) ? assessmentId : undefined,
    category:
      category &&
      (CATEGORY_VALUES as readonly string[]).includes(category)
        ? (category as (typeof CATEGORY_VALUES)[number])
        : undefined,
  });

  return NextResponse.json({ ok: true, materials: rows });
}

export async function POST(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ ok: false, error: "Não autenticado." }, { status: 401 });
  }

  const contentType = request.headers.get("content-type") ?? "";
  const db = getDb();

  // Criação direta de anotação de texto sem arquivo
  if (contentType.includes("application/json")) {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ ok: false, error: "JSON inválido." }, { status: 400 });
    }

    const parsed = createNoteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Dados da anotação inválidos." },
        { status: 400 }
      );
    }

    const owned = await verifyOwnership(profile.id, parsed.data);
    if (!owned) {
      return NextResponse.json(
        { ok: false, error: "Vínculo acadêmico não encontrado." },
        { status: 404 }
      );
    }

    const [created] = await db
      .insert(materials)
      .values({
        profileId: profile.id,
        semesterId: parsed.data.semesterId || null,
        subjectId: parsed.data.subjectId || null,
        assessmentId: parsed.data.assessmentId || null,
        title: parsed.data.title,
        category: parsed.data.category,
        fileName: `${sanitizeFileName(parsed.data.title)}.md`,
        mimeType: "text/markdown",
        fileSize: Buffer.byteLength(parsed.data.content, "utf8"),
        storageKey: null,
        extractedText: parsed.data.content,
        extractionStatus: "completed",
        notes: parsed.data.notes || null,
      })
      .returning();

    return NextResponse.json({ ok: true, material: created }, { status: 201 });
  }

  // Upload multipart de arquivo
  if (!contentType.includes("multipart/form-data")) {
    return NextResponse.json(
      { ok: false, error: "Envie multipart/form-data ou JSON." },
      { status: 400 }
    );
  }

  const formData = await request.formData();
  const file = formData.get("file");

  if (!(file instanceof File)) {
    return NextResponse.json(
      { ok: false, error: "Arquivo obrigatório." },
      { status: 400 }
    );
  }

  if (file.size === 0 || file.size > MAX_FILE_BYTES) {
    const limitLabel = process.env.VERCEL === "1" ? "4 MB" : "25 MB";
    return NextResponse.json(
      { ok: false, error: `O arquivo deve ter entre 1 byte e ${limitLabel}.` },
      { status: 400 }
    );
  }

  const rawTitle = String(formData.get("title") ?? "").trim();
  const rawCategory = String(formData.get("category") ?? "").trim();
  const rawSemesterId = String(formData.get("semesterId") ?? "").trim() || null;
  const rawSubjectId = String(formData.get("subjectId") ?? "").trim() || null;
  const rawAssessmentId =
    String(formData.get("assessmentId") ?? "").trim() || null;
  const rawNotes = String(formData.get("notes") ?? "").trim() || null;

  if (
    (rawSemesterId && !isValidUuid(rawSemesterId)) ||
    (rawSubjectId && !isValidUuid(rawSubjectId)) ||
    (rawAssessmentId && !isValidUuid(rawAssessmentId))
  ) {
    return NextResponse.json(
      { ok: false, error: "Identificadores inválidos." },
      { status: 400 }
    );
  }

  const owned = await verifyOwnership(profile.id, {
    semesterId: rawSemesterId,
    subjectId: rawSubjectId,
    assessmentId: rawAssessmentId,
  });

  if (!owned) {
    return NextResponse.json(
      { ok: false, error: "Vínculo acadêmico não pertence ao perfil." },
      { status: 404 }
    );
  }

  const safeName = sanitizeFileName(file.name);
  const mimeType = file.type || "application/octet-stream";
  const category = (CATEGORY_VALUES as readonly string[]).includes(rawCategory)
    ? (rawCategory as (typeof CATEGORY_VALUES)[number])
    : inferCategoryFromFile(file.name, mimeType);

  const buffer = Buffer.from(await file.arrayBuffer());
  const storageKey = `${profile.id}/${randomUUID()}-${safeName}`;

  const storage = getStorageProvider();
  await storage.save(storageKey, buffer, mimeType);

  const extraction = await extractTextFromBuffer(buffer, file.name, mimeType);

  const [created] = await db
    .insert(materials)
    .values({
      profileId: profile.id,
      semesterId: rawSemesterId,
      subjectId: rawSubjectId,
      assessmentId: rawAssessmentId,
      title: rawTitle || file.name.replace(/\.[^.]+$/, ""),
      category,
      fileName: file.name,
      mimeType,
      fileSize: file.size,
      storageKey,
      extractedText: extraction.text,
      extractionStatus: extraction.status,
      notes: rawNotes,
    })
    .returning();

  return NextResponse.json({ ok: true, material: created }, { status: 201 });
}
