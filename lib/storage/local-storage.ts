import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, resolve, sep } from "node:path";
import type { StorageProvider } from "./provider";

if (typeof window !== "undefined") {
  throw new Error("lib/storage/local-storage.ts só pode rodar no servidor.");
}

export class LocalStorageProvider implements StorageProvider {
  private readonly baseDir: string;

  constructor(baseDir?: string) {
    const configured =
      baseDir ?? process.env.STORAGE_LOCAL_DIR?.trim() ?? "./storage/uploads";
    this.baseDir = resolve(/*turbopackIgnore: true*/ process.cwd(), configured);
  }

  private resolveSafePath(key: string): string {
    const normalized = key.replace(/^[/\\]+/, "");
    const target = resolve(this.baseDir, normalized);
    if (!target.startsWith(this.baseDir + sep) && target !== this.baseDir) {
      throw new Error("Caminho de arquivo inválido.");
    }
    return target;
  }

  async save(key: string, data: Buffer): Promise<void> {
    const fullPath = this.resolveSafePath(key);
    await mkdir(dirname(fullPath), { recursive: true });
    await writeFile(fullPath, data);
  }

  async read(key: string): Promise<Buffer> {
    const fullPath = this.resolveSafePath(key);
    return readFile(fullPath);
  }

  async remove(key: string): Promise<void> {
    const fullPath = this.resolveSafePath(key);
    await rm(fullPath, { force: true });
  }
}
