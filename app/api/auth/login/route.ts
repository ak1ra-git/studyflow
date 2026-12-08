import { eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getCurrentSessionVersion } from "@/lib/auth/current-profile";
import {
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  signSessionToken,
} from "@/lib/auth/session-token";
import { getDb } from "@/lib/db/client";
import { profiles } from "@/lib/db/schema";
import { isValidUuid } from "@/lib/validation";

interface LoginBody {
  profileId?: unknown;
}

export async function POST(request: NextRequest) {
  let body: LoginBody;
  try {
    body = (await request.json()) as LoginBody;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Requisição inválida." },
      { status: 400 }
    );
  }

  const profileId =
    typeof body.profileId === "string" ? body.profileId.trim() : "";

  if (!profileId || !isValidUuid(profileId)) {
    return NextResponse.json(
      { ok: false, error: "Perfil inválido." },
      { status: 400 }
    );
  }

  try {
    const db = getDb();
    const [[profile], sessionVersion] = await Promise.all([
      db
        .select({
          id: profiles.id,
          name: profiles.name,
          course: profiles.course,
          accent: profiles.accent,
        })
        .from(profiles)
        .where(eq(profiles.id, profileId))
        .limit(1),
      getCurrentSessionVersion(),
    ]);

    if (!profile) {
      return NextResponse.json(
        { ok: false, error: "Perfil não encontrado." },
        { status: 404 }
      );
    }

    const token = await signSessionToken({
      profileId: profile.id,
      accent: profile.accent,
      sv: sessionVersion,
    });

    const response = NextResponse.json(
      { ok: true, profile },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
    });

    return response;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Erro interno ao selecionar perfil.";
    return NextResponse.json(
      { ok: false, error: message },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
