import { and, asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import {
  mockExamAnswers,
  mockExamAttempts,
  mockExamQuestions,
  mockExams,
  questions,
  subjects,
} from "@/lib/db/schema";

export type QuestionRecord = typeof questions.$inferSelect;
export type MockExamRecord = typeof mockExams.$inferSelect;
export type MockExamAttemptRecord = typeof mockExamAttempts.$inferSelect;
export type MockExamAnswerRecord = typeof mockExamAnswers.$inferSelect;

export interface ExamHubItem {
  exam: MockExamRecord;
  subjectName: string | null;
  subjectColor: string | null;
  latestAttempt: MockExamAttemptRecord | null;
  attemptCount: number;
}

export async function getExamsHubData(profileId: string) {
  const db = getDb();

  const [examRows, attemptRows, questionRows] = await Promise.all([
    db
      .select({
        exam: mockExams,
        subjectName: subjects.name,
        subjectColor: subjects.color,
      })
      .from(mockExams)
      .leftJoin(subjects, eq(mockExams.subjectId, subjects.id))
      .where(eq(mockExams.profileId, profileId))
      .orderBy(desc(mockExams.createdAt)),
    db
      .select()
      .from(mockExamAttempts)
      .where(eq(mockExamAttempts.profileId, profileId))
      .orderBy(desc(mockExamAttempts.startedAt)),
    db
      .select()
      .from(questions)
      .where(eq(questions.profileId, profileId))
      .orderBy(desc(questions.createdAt)),
  ]);

  const attemptsByExam = new Map<string, MockExamAttemptRecord[]>();
  for (const att of attemptRows) {
    const list = attemptsByExam.get(att.mockExamId) ?? [];
    list.push(att);
    attemptsByExam.set(att.mockExamId, list);
  }

  const exams: ExamHubItem[] = examRows.map((row) => {
    const list = attemptsByExam.get(row.exam.id) ?? [];
    return {
      exam: row.exam,
      subjectName: row.subjectName,
      subjectColor: row.subjectColor,
      latestAttempt: list[0] ?? null,
      attemptCount: list.length,
    };
  });

  const completedAttempts = attemptRows.filter((a) => a.status === "completed");
  const avgScore =
    completedAttempts.length > 0
      ? Math.round(
          completedAttempts.reduce((acc, a) => acc + a.scorePercent, 0) /
            completedAttempts.length
        )
      : 0;

  const recentScores = completedAttempts
    .slice(0, 7)
    .reverse()
    .map((a) => ({
      id: a.id,
      scorePercent: a.scorePercent,
    }));

  return {
    exams,
    questions: questionRows,
    stats: {
      totalExams: exams.length,
      totalQuestions: questionRows.length,
      completedAttempts: completedAttempts.length,
      avgScore,
      recentScores,
    },
  };
}

export async function getExamRunnerData(profileId: string, examId: string) {
  const db = getDb();

  const [examRow] = await db
    .select({
      exam: mockExams,
      subjectName: subjects.name,
      subjectColor: subjects.color,
    })
    .from(mockExams)
    .leftJoin(subjects, eq(mockExams.subjectId, subjects.id))
    .where(and(eq(mockExams.id, examId), eq(mockExams.profileId, profileId)))
    .limit(1);

  if (!examRow) return null;

  const [orderedQuestions, attempts] = await Promise.all([
    db
      .select({
        orderIndex: mockExamQuestions.orderIndex,
        question: questions,
      })
      .from(mockExamQuestions)
      .innerJoin(questions, eq(mockExamQuestions.questionId, questions.id))
      .where(eq(mockExamQuestions.mockExamId, examId))
      .orderBy(asc(mockExamQuestions.orderIndex)),
    db
      .select()
      .from(mockExamAttempts)
      .where(
        and(
          eq(mockExamAttempts.mockExamId, examId),
          eq(mockExamAttempts.profileId, profileId)
        )
      )
      .orderBy(desc(mockExamAttempts.startedAt)),
  ]);

  const activeAttempt =
    attempts.find((a) => a.status === "in_progress") ?? attempts[0] ?? null;

  const answers = activeAttempt
    ? await db
        .select()
        .from(mockExamAnswers)
        .where(eq(mockExamAnswers.attemptId, activeAttempt.id))
    : [];

  return {
    exam: examRow.exam,
    subjectName: examRow.subjectName,
    subjectColor: examRow.subjectColor,
    questions: orderedQuestions.map((q) => q.question),
    activeAttempt,
    answers,
    attemptsHistory: attempts,
  };
}
