import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/client";

export async function GET() {
  try {
    const db = getDb();
    await db.execute(sql`SELECT 1`);
    return NextResponse.json(
      { ok: true, database: "connected", timestamp: new Date().toISOString() },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Erro ao conectar ao banco.";
    return NextResponse.json(
      { ok: false, database: "error", error: message },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
