import { and, asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import {
  assessments,
  materials,
  semesters,
  subjects,
} from "@/lib/db/schema";
import {
  parseNumericValue,
  type NotesHubData,
  type QuickNoteItem,
  type SubjectGradeSummary,
} from "./types";

export type { NotesHubData, QuickNoteItem, SubjectGradeSummary };

export async function getNotesHubData(profileId: string): Promise<NotesHubData> {
  const db = getDb();

  const [semesterRows, subjectRows, assessmentRows, noteMaterials] =
    await Promise.all([
      db
        .select()
        .from(semesters)
        .where(eq(semesters.profileId, profileId))
        .orderBy(desc(semesters.isCurrent), desc(semesters.academicYear)),
      db
        .select()
        .from(subjects)
        .where(eq(subjects.profileId, profileId))
        .orderBy(asc(subjects.name)),
      db
        .select()
        .from(assessments)
        .where(eq(assessments.profileId, profileId))
        .orderBy(asc(assessments.dueDate), desc(assessments.createdAt)),
      db
        .select({
          id: materials.id,
          title: materials.title,
          extractedText: materials.extractedText,
          notes: materials.notes,
          subjectId: materials.subjectId,
          subjectName: subjects.name,
          updatedAt: materials.updatedAt,
        })
        .from(materials)
        .leftJoin(subjects, eq(materials.subjectId, subjects.id))
        .where(
          and(
            eq(materials.profileId, profileId),
            eq(materials.category, "notes")
          )
        )
        .orderBy(desc(materials.updatedAt)),
    ]);

  const activeSemester =
    semesterRows.find((s) => s.isCurrent) ?? semesterRows[0] ?? null;

  const visibleSubjects = activeSemester
    ? subjectRows.filter((s) => s.semesterId === activeSemester.id)
    : subjectRows;

  const assessmentsBySubject = new Map<string, typeof assessmentRows>();
  for (const ass of assessmentRows) {
    const list = assessmentsBySubject.get(ass.subjectId) ?? [];
    list.push(ass);
    assessmentsBySubject.set(ass.subjectId, list);
  }

  let totalGraded = 0;
  let totalAssessments = 0;
  let subjectAveragesSum = 0;
  let subjectAveragesCount = 0;
  let subjectsPassing = 0;

  const subjectsSummary: SubjectGradeSummary[] = visibleSubjects.map((sub) => {
    const list = assessmentsBySubject.get(sub.id) ?? [];
    totalAssessments += list.length;

    let weightedSum = 0;
    let weightsSum = 0;
    let gradedCount = 0;

    for (const item of list) {
      const numericGrade = parseNumericValue(item.grade);
      if (numericGrade !== null) {
        gradedCount += 1;
        totalGraded += 1;
        const parsedWeight = parseNumericValue(item.weight);
        const weight = parsedWeight !== null && parsedWeight > 0 ? parsedWeight : 1;
        weightedSum += numericGrade * weight;
        weightsSum += weight;
      }
    }

    const averageGrade =
      gradedCount > 0 && weightsSum > 0
        ? Math.round((weightedSum / weightsSum) * 10) / 10
        : null;

    if (averageGrade !== null) {
      subjectAveragesSum += averageGrade;
      subjectAveragesCount += 1;
      if (averageGrade >= 6) subjectsPassing += 1;
    }

    return {
      subjectId: sub.id,
      subjectName: sub.name,
      subjectCode: sub.code,
      subjectColor: sub.color,
      averageGrade,
      gradedCount,
      pendingCount: list.length - gradedCount,
      assessments: list.map((a) => ({
        id: a.id,
        title: a.title,
        assessmentType: a.assessmentType,
        dueDate: a.dueDate,
        weight: a.weight,
        grade: a.grade,
        status: a.status,
      })),
    };
  });

  const overallAverage =
    subjectAveragesCount > 0
      ? Math.round((subjectAveragesSum / subjectAveragesCount) * 10) / 10
      : null;

  const passingRatePercent =
    subjectAveragesCount > 0
      ? Math.round((subjectsPassing / subjectAveragesCount) * 100)
      : 0;

  const quickNotes: QuickNoteItem[] = noteMaterials.map((n) => ({
    id: n.id,
    title: n.title,
    content: n.extractedText ?? n.notes ?? "",
    subjectId: n.subjectId,
    subjectName: n.subjectName,
    updatedAt: n.updatedAt,
  }));

  return {
    activeSemesterName: activeSemester?.name ?? null,
    activeSemesterId: activeSemester?.id ?? null,
    overallAverage,
    totalGraded,
    totalAssessments,
    passingRatePercent,
    subjectsSummary,
    allSubjects: subjectRows.map((s) => ({
      id: s.id,
      name: s.name,
      semesterId: s.semesterId,
    })),
    quickNotes,
  };
}
