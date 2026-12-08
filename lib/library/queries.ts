import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { assessments, materials, semesters, subjects } from "@/lib/db/schema";

export type MaterialRecord = typeof materials.$inferSelect;

export interface MaterialListItem {
  id: string;
  title: string;
  category: MaterialRecord["category"];
  fileName: string;
  mimeType: string;
  fileSize: number;
  storageKey: string | null;
  extractionStatus: MaterialRecord["extractionStatus"];
  extractedTextPreview: string | null;
  extractedWordCount: number;
  notes: string | null;
  semesterId: string | null;
  semesterName: string | null;
  subjectId: string | null;
  subjectName: string | null;
  subjectColor: string | null;
  assessmentId: string | null;
  assessmentTitle: string | null;
  createdAt: Date;
}

export async function getMaterialsForProfile(
  profileId: string,
  filters?: {
    semesterId?: string;
    subjectId?: string;
    assessmentId?: string;
    category?: MaterialRecord["category"];
  }
): Promise<MaterialListItem[]> {
  const db = getDb();

  const conditions = [eq(materials.profileId, profileId)];
  if (filters?.semesterId) {
    conditions.push(eq(materials.semesterId, filters.semesterId));
  }
  if (filters?.subjectId) {
    conditions.push(eq(materials.subjectId, filters.subjectId));
  }
  if (filters?.assessmentId) {
    conditions.push(eq(materials.assessmentId, filters.assessmentId));
  }
  if (filters?.category) {
    conditions.push(eq(materials.category, filters.category));
  }

  const rows = await db
    .select({
      id: materials.id,
      title: materials.title,
      category: materials.category,
      fileName: materials.fileName,
      mimeType: materials.mimeType,
      fileSize: materials.fileSize,
      storageKey: materials.storageKey,
      extractionStatus: materials.extractionStatus,
      extractedText: materials.extractedText,
      notes: materials.notes,
      semesterId: materials.semesterId,
      semesterName: semesters.name,
      subjectId: materials.subjectId,
      subjectName: subjects.name,
      subjectColor: subjects.color,
      assessmentId: materials.assessmentId,
      assessmentTitle: assessments.title,
      createdAt: materials.createdAt,
    })
    .from(materials)
    .leftJoin(semesters, eq(materials.semesterId, semesters.id))
    .leftJoin(subjects, eq(materials.subjectId, subjects.id))
    .leftJoin(assessments, eq(materials.assessmentId, assessments.id))
    .where(and(...conditions))
    .orderBy(desc(materials.createdAt));

  return rows.map((row) => {
    const text = row.extractedText?.trim() ?? "";
    const wordCount = text ? text.split(/\s+/).length : 0;
    return {
      id: row.id,
      title: row.title,
      category: row.category,
      fileName: row.fileName,
      mimeType: row.mimeType,
      fileSize: row.fileSize,
      storageKey: row.storageKey,
      extractionStatus: row.extractionStatus,
      extractedTextPreview: text ? text.slice(0, 260) : null,
      extractedWordCount: wordCount,
      notes: row.notes,
      semesterId: row.semesterId,
      semesterName: row.semesterName,
      subjectId: row.subjectId,
      subjectName: row.subjectName,
      subjectColor: row.subjectColor,
      assessmentId: row.assessmentId,
      assessmentTitle: row.assessmentTitle,
      createdAt: row.createdAt,
    };
  });
}
