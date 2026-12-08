import { attachDatabasePool } from "@vercel/functions";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

if (typeof window !== "undefined") {
  throw new Error(
    "lib/db/client.ts só pode ser importado no servidor (Route Handlers, Server Components ou scripts)."
  );
}

export type DatabaseInstance = NodePgDatabase<typeof schema>;

const globalForDb = globalThis as unknown as {
  studyflowPool?: Pool;
  studyflowDb?: DatabaseInstance;
};

/**
 * Inicializa e reutiliza o Pool PostgreSQL com Drizzle ORM.
 * Usa `node-postgres` (`pg`) com `attachDatabasePool` do `@vercel/functions` para Fluid Compute na Vercel
 * e compatibilidade total com Neon (`DATABASE_URL` pooled) e PostgreSQL local via Docker.
 */
export function getDb(): DatabaseInstance {
  if (globalForDb.studyflowDb) {
    return globalForDb.studyflowDb;
  }

  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error(
      "Variável de ambiente DATABASE_URL não configurada. Copie .env.example para .env.local e configure a conexão PostgreSQL."
    );
  }

  const pool =
    globalForDb.studyflowPool ??
    new Pool({
      connectionString: databaseUrl,
      max: process.env.VERCEL === "1" ? 5 : 10,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 10_000,
    });

  if (!globalForDb.studyflowPool) {
    attachDatabasePool(pool);
  }

  const db = drizzle(pool, { schema });

  globalForDb.studyflowPool = pool;
  globalForDb.studyflowDb = db;

  return db;
}
