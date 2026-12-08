import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { materialFiles } from "@/lib/db/schema";
import type { StorageProvider } from "./provider";

if (typeof window !== "undefined") {
  throw new Error("lib/storage/db-storage.ts só pode rodar no servidor.");
}

export class DatabaseStorageProvider implements StorageProvider {
  async save(key: string, data: Buffer, mimeType: string): Promise<void> {
    const db = getDb();
    const dataBase64 = data.toString("base64");
    await db
      .insert(materialFiles)
      .values({
        key,
        mimeType,
        sizeBytes: data.byteLength,
        dataBase64,
      })
      .onConflictDoUpdate({
        target: materialFiles.key,
        set: {
          mimeType,
          sizeBytes: data.byteLength,
          dataBase64,
        },
      });
  }

  async read(key: string): Promise<Buffer> {
    const db = getDb();
    const [row] = await db
      .select({ dataBase64: materialFiles.dataBase64 })
      .from(materialFiles)
      .where(eq(materialFiles.key, key))
      .limit(1);

    if (!row) {
      throw new Error("Arquivo não encontrado no banco.");
    }

    return Buffer.from(row.dataBase64, "base64");
  }

  async remove(key: string): Promise<void> {
    const db = getDb();
    await db.delete(materialFiles).where(eq(materialFiles.key, key));
  }
}
