import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { flashcardDecks, subjects } from "@/lib/db/schema";
import { getFlashcardsHubData } from "@/lib/flashcards/queries";

const createDeckSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(400).optional().nullable(),
  subjectId: z.string().uuid().optional().nullable(),
  color: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).default("#8B5CF6"),
});

export async function GET() {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ ok: false, error: "Não autenticado." }, { status: 401 });
  }

  const data = await getFlashcardsHubData(profile.id);
  return NextResponse.json({ ok: true, ...data });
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

  const parsed = createDeckSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Dados do baralho inválidos." }, { status: 400 });
  }

  const db = getDb();
  if (parsed.data.subjectId) {
    const [sub] = await db
      .select({ id: subjects.id })
      .from(subjects)
      .where(
        and(
          eq(subjects.id, parsed.data.subjectId),
          eq(subjects.profileId, profile.id)
        )
      )
      .limit(1);
    if (!sub) {
      return NextResponse.json({ ok: false, error: "Disciplina não encontrada." }, { status: 404 });
    }
  }

  const [deck] = await db
    .insert(flashcardDecks)
    .values({
      profileId: profile.id,
      subjectId: parsed.data.subjectId ?? null,
      title: parsed.data.title,
      description: parsed.data.description ?? null,
      color: parsed.data.color,
    })
    .returning();

  return NextResponse.json({ ok: true, deck }, { status: 201 });
}
