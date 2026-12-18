export function parseNumericValue(
  raw: string | null | undefined
): number | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(",", ".").replace(/%$/, "");
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export interface SubjectGradeSummary {
  subjectId: string;
  subjectName: string;
  subjectCode: string | null;
  subjectColor: string;
  averageGrade: number | null;
  gradedCount: number;
  pendingCount: number;
  assessments: Array<{
    id: string;
    title: string;
    assessmentType: string;
    dueDate: Date | null;
    weight: string | null;
    grade: string | null;
    status: string;
  }>;
}

export interface QuickNoteItem {
  id: string;
  title: string;
  content: string;
  subjectId: string | null;
  subjectName: string | null;
  updatedAt: Date;
}

export interface NotesHubData {
  activeSemesterName: string | null;
  activeSemesterId: string | null;
  overallAverage: number | null;
  totalGraded: number;
  totalAssessments: number;
  passingRatePercent: number;
  subjectsSummary: SubjectGradeSummary[];
  allSubjects: Array<{ id: string; name: string; semesterId: string }>;
  quickNotes: QuickNoteItem[];
}
