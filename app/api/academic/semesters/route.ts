import { desc, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { semesters } from "@/lib/db/schema";

const createSemesterSchema = z.object({
  academicYear: z.number().int().min(2000).max(2100),
  name: z.string().trim().min(2).max(80),
  type: z.enum(["academic", "independent"]).default("academic"),
  isCurrent: z.boolean().default(false),
});

export async function GET() {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ ok: false, error: "Não autenticado." }, { status: 401 });
  }

  const db = getDb();
  const rows = await db
    .select()
    .from(semesters)
    .where(eq(semesters.profileId, profile.id))
    .orderBy(desc(semesters.isCurrent), desc(semesters.academicYear), desc(semesters.createdAt));

  return NextResponse.json({ ok: true, semesters: rows });
}

export async function POST(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ ok: false, error: "Não autenticado." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "JSON inválido." }, { status: 400 });
  }

  const parsed = createSemesterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Dados do semestre inválidos." },
      { status: 400 }
    );
  }

  const db = getDb();

  const created = await db.transaction(async (tx) => {
    const existing = await tx
      .select({ id: semesters.id })
      .from(semesters)
      .where(eq(semesters.profileId, profile.id))
      .limit(1);

    const shouldBeCurrent = parsed.data.isCurrent || existing.length === 0;

    if (shouldBeCurrent) {
      await tx
        .update(semesters)
        .set({ isCurrent: false, updatedAt: new Date() })
        .where(eq(semesters.profileId, profile.id));
    }

    const [row] = await tx
      .insert(semesters)
      .values({
        profileId: profile.id,
        academicYear: parsed.data.academicYear,
        name: parsed.data.name,
        type: parsed.data.type,
        isCurrent: shouldBeCurrent,
      })
      .returning();

    return row;
  });

  return NextResponse.json({ ok: true, semester: created }, { status: 201 });
}
