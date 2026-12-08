import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getCurrentProfile } from "@/lib/auth/current-profile";
import { getDb } from "@/lib/db/client";
import { materials } from "@/lib/db/schema";
import { getStorageProvider } from "@/lib/storage";
import { isValidUuid } from "@/lib/validation";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ ok: false, error: "Não autenticado." }, { status: 401 });
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ ok: false, error: "ID inválido." }, { status: 400 });
  }

  const db = getDb();
  const [material] = await db
    .select()
    .from(materials)
    .where(and(eq(materials.id, id), eq(materials.profileId, profile.id)))
    .limit(1);

  if (!material) {
    return NextResponse.json({ ok: false, error: "Material não encontrado." }, { status: 404 });
  }

  const preview = request.nextUrl.searchParams.get("preview") === "1";
  const safeFileName = material.fileName.replace(/["\r\n]/g, "_");
  const disposition = `${preview ? "inline" : "attachment"}; filename="${safeFileName}"`;

  if (!material.storageKey) {
    const content = material.extractedText ?? material.notes ?? "";
    return new NextResponse(content, {
      status: 200,
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": disposition,
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  try {
    const storage = getStorageProvider();
    const buffer = await storage.read(material.storageKey);

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": material.mimeType || "application/octet-stream",
        "Content-Disposition": disposition,
        "Content-Length": String(buffer.byteLength),
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Arquivo físico não encontrado no armazenamento." },
      { status: 404 }
    );
  }
}
