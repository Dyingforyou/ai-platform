import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { extname, resolve } from "node:path";

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
const MAX_EXTRACTED_CHARS = 100_000;
const TEXT_MIME = new Set([
  "text/plain",
  "text/markdown",
  "text/csv",
  "text/html",
  "application/json",
  "application/xml",
  "text/xml",
]);
const IMAGE_MIME = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

export function attachmentsRoot() {
  return (
    process.env.ATTACHMENTS_DIR ??
    resolve(process.env.RUNTIME_DATA_DIR ?? "/tmp/enterprise-ai-runtime", "attachments")
  );
}

export function classifyAttachment(mime: string, filename: string) {
  const lower = mime.toLowerCase();
  const ext = extname(filename).toLowerCase();
  if (IMAGE_MIME.has(lower) || [".png", ".jpg", ".jpeg", ".webp", ".gif"].includes(ext)) {
    return "image" as const;
  }
  if (
    TEXT_MIME.has(lower) ||
    lower.startsWith("text/") ||
    lower === "application/pdf" ||
    [".txt", ".md", ".csv", ".json", ".xml", ".html", ".pdf", ".log"].includes(ext)
  ) {
    return "text" as const;
  }
  return null;
}

export function assertAttachmentSize(size: number) {
  if (size <= 0 || size > MAX_ATTACHMENT_BYTES) {
    throw new Error("VALIDATION_ERROR");
  }
}

async function extractPdfText(buffer: Buffer) {
  try {
    const { PDFParse } = await import("pdf-parse");
    const parser = new PDFParse({ data: buffer });
    try {
      const result = await parser.getText();
      return (result.text || "").slice(0, MAX_EXTRACTED_CHARS);
    } finally {
      await parser.destroy().catch(() => undefined);
    }
  } catch {
    return null;
  }
}

export async function extractAttachmentText(mime: string, filename: string, buffer: Buffer) {
  const lower = mime.toLowerCase();
  const ext = extname(filename).toLowerCase();
  if (lower === "application/pdf" || ext === ".pdf") {
    const text = await extractPdfText(buffer);
    if (text?.trim()) return text;
    return `[Attached PDF: ${filename} — text extraction unavailable]`;
  }
  if (
    TEXT_MIME.has(lower) ||
    lower.startsWith("text/") ||
    [".txt", ".md", ".csv", ".json", ".xml", ".html", ".log"].includes(ext)
  ) {
    return buffer.toString("utf8").slice(0, MAX_EXTRACTED_CHARS);
  }
  return null;
}

export async function storeAttachmentFile(
  conversationId: string,
  filename: string,
  buffer: Buffer,
) {
  const safeName = filename.replace(/[^\w.\-()+ ]+/g, "_").slice(0, 180) || "file";
  const id = randomUUID();
  const dir = resolve(attachmentsRoot(), conversationId);
  await mkdir(dir, { recursive: true });
  const storagePath = resolve(dir, `${id}-${safeName}`);
  await writeFile(storagePath, buffer);
  return { id, storagePath, digest: createHash("sha256").update(buffer).digest("hex") };
}

export async function readAttachmentAsDataUrl(mime: string, storagePath: string) {
  const buffer = await readFile(storagePath);
  return `data:${mime};base64,${buffer.toString("base64")}`;
}

export { MAX_ATTACHMENT_BYTES };
