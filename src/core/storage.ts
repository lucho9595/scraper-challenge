import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

export function sanitizeFilename(value: string, fallback = "document"): string {
  const cleaned = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\\/:*?"<>|]/g, "-")
    .replace(/[°º]/g, "")
    .replace(/\s+/g, " ")
    .replace(/-+/g, "-")
    .replace(/-\s+/g, " ")
    .replace(/\s+-/g, " ")
    .trim();

  return cleaned.replace(/^-+|-+$/g, "") || fallback;
}

export async function ensureDir(dir: string): Promise<void> {
  await mkdir(dir, { recursive: true });
}

export async function writeJsonFile(filePath: string, data: unknown): Promise<void> {
  await ensureDir(path.dirname(filePath));
  await writeFile(filePath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

export async function writeBinaryFile(filePath: string, data: Buffer): Promise<void> {
  await ensureDir(path.dirname(filePath));
  await writeFile(filePath, data);
}
