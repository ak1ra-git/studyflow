import { and, asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { assessments, semesters, subjects } from "@/lib/db/schema";

export type SemesterRecord = typeof semesters.$inferSelect;
export type SubjectRecord = typeof subjects.$inferSelect;
export type AssessmentRecord = typeof assessments.$inferSelect;

export interface AcademicOverviewData {
  semesters: SemesterRecord[];
  activeSemester: SemesterRecord | null;
  subjects: SubjectRecord[];
  assessments: Array<
    AssessmentRecord & {
      subjectName: string;
      subjectColor: string;
    }
  >;
}

export async function getAcademicOverview(
  profileId: string,
  requestedSemesterId?: string
): Promise<AcademicOverviewData> {
  const db = getDb();

  const semesterRows = await db
    .select()
    .from(semesters)
    .where(eq(semesters.profileId, profileId))
    .orderBy(desc(semesters.isCurrent), desc(semesters.academicYear), desc(semesters.createdAt));

  if (semesterRows.length === 0) {
    return {
      semesters: [],
      activeSemester: null,
      subjects: [],
      assessments: [],
    };
  }

  const activeSemester =
    (requestedSemesterId
      ? semesterRows.find((s) => s.id === requestedSemesterId)
      : undefined) ??
    semesterRows.find((s) => s.isCurrent) ??
    semesterRows[0];

  const subjectRows = await db
    .select()
    .from(subjects)
    .where(
      and(
        eq(subjects.profileId, profileId),
        eq(subjects.semesterId, activeSemester.id)
      )
    )
    .orderBy(asc(subjects.name));

  const assessmentRows = await db
    .select({
      id: assessments.id,
      profileId: assessments.profileId,
      subjectId: assessments.subjectId,
      title: assessments.title,
      assessmentType: assessments.assessmentType,
      dueDate: assessments.dueDate,
      topics: assessments.topics,
      weight: assessments.weight,
      grade: assessments.grade,
      status: assessments.status,
      notes: assessments.notes,
      createdAt: assessments.createdAt,
      updatedAt: assessments.updatedAt,
      subjectName: subjects.name,
      subjectColor: subjects.color,
    })
    .from(assessments)
    .innerJoin(subjects, eq(assessments.subjectId, subjects.id))
    .where(
      and(
        eq(assessments.profileId, profileId),
        eq(subjects.semesterId, activeSemester.id)
      )
    )
    .orderBy(asc(assessments.dueDate), desc(assessments.createdAt));

  return {
    semesters: semesterRows,
    activeSemester,
    subjects: subjectRows,
    assessments: assessmentRows,
  };
}

export async function getSubjectDetail(profileId: string, subjectId: string) {
  const db = getDb();

  const [row] = await db
    .select({
      subject: subjects,
      semesterName: semesters.name,
      semesterYear: semesters.academicYear,
    })
    .from(subjects)
    .innerJoin(semesters, eq(subjects.semesterId, semesters.id))
    .where(and(eq(subjects.id, subjectId), eq(subjects.profileId, profileId)))
    .limit(1);

  if (!row) {
    return null;
  }

  const subjectAssessments = await db
    .select()
    .from(assessments)
    .where(
      and(
        eq(assessments.subjectId, subjectId),
        eq(assessments.profileId, profileId)
      )
    )
    .orderBy(asc(assessments.dueDate), desc(assessments.createdAt));

  return {
    subject: row.subject,
    semesterName: row.semesterName,
    semesterYear: row.semesterYear,
    assessments: subjectAssessments,
  };
}
