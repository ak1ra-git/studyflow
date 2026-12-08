import { DatabaseStorageProvider } from "./db-storage";
import { LocalStorageProvider } from "./local-storage";
import type { StorageProvider } from "./provider";

if (typeof window !== "undefined") {
  throw new Error("lib/storage/index.ts só pode rodar no servidor.");
}

let cachedProvider: StorageProvider | null = null;

/**
 * Seleciona automaticamente o provedor de armazenamento:
 * - Na Vercel (`VERCEL=1`), em produção ou com `STORAGE_PROVIDER=database`: persiste no PostgreSQL.
 * - Localmente com `STORAGE_PROVIDER=local` (ou dev sem Vercel): usa disco em `./storage/uploads`.
 */
export function getStorageProvider(): StorageProvider {
  if (cachedProvider) {
    return cachedProvider;
  }

  const mode = process.env.STORAGE_PROVIDER?.trim().toLowerCase();
  const useDatabase =
    mode === "database" ||
    (mode !== "local" &&
      (process.env.VERCEL === "1" || process.env.NODE_ENV === "production"));

  cachedProvider = useDatabase
    ? new DatabaseStorageProvider()
    : new LocalStorageProvider();

  return cachedProvider;
}
