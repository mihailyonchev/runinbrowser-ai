import type { Chunk } from "./types";
import type { PDFWorker } from "pdfjs-dist";

/** Turns a file into chunks of text. Everything happens in the tab: the file is never uploaded. */

const MAX_FILE_BYTES = 30 * 1024 * 1024;
const MAX_TEXT_CHARS = 3_000_000;
const CHUNK_CHARS = 700;

/** An error whose message is written for the person who added the file. */
export class DocumentError extends Error {}

// --- PDF ---------------------------------------------------------------------------------------

async function createPdfReader() {
  const [pdfjs, { default: workerUrl }] = await Promise.all([
    // The legacy build also runs in browsers that lack the newest JavaScript features
    import("pdfjs-dist/legacy/build/pdf.mjs"),
    import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url"),
  ]);
  const port = new Worker(workerUrl, { type: "module" });
  // The bundled types wrongly say a port can only be null
  const options = { port } as unknown as ConstructorParameters<typeof PDFWorker>[0];
  const worker = new pdfjs.PDFWorker(options);
  await worker.promise;
  return { pdfjs, worker };
}

let pdfReader: ReturnType<typeof createPdfReader> | null = null;

function getPdfReader() {
  pdfReader ??= createPdfReader().catch((error: unknown) => {
    pdfReader = null; // Let the next attempt try again
    throw error;
  });
  return pdfReader;
}

/** Load the PDF reader ahead of time, so adding a PDF still works after going offline. */
export function preloadPdfReader() {
  getPdfReader().catch(() => undefined);
}

async function readPdf(file: File): Promise<{ chunks: Chunk[]; pages: number }> {
  let reader: Awaited<ReturnType<typeof createPdfReader>>;
  try {
    reader = await getPdfReader();
  } catch {
    throw new DocumentError("The PDF reader could not load. Go online once and try again.");
  }

  const task = reader.pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    worker: reader.worker,
  });
  try {
    const pdf = await task.promise;
    const chunks: Chunk[] = [];
    let total = 0;
    for (let page = 1; page <= pdf.numPages; page++) {
      const content = await (await pdf.getPage(page)).getTextContent();
      const text = content.items
        .map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : "") : ""))
        .join("");
      total += text.length;
      assertTextLength(total);
      chunks.push(...chunkText(text).map((chunk) => ({ text: chunk, page })));
    }
    if (chunks.length === 0) {
      throw new DocumentError("No text found. It is probably a scan, which is not supported yet.");
    }
    return { chunks, pages: pdf.numPages };
  } catch (error) {
    if (error instanceof DocumentError) throw error;
    if (error instanceof Error && error.name === "PasswordException") {
      throw new DocumentError("This PDF is password protected. Remove the password first.");
    }
    throw new DocumentError("This PDF could not be read. The file may be damaged.");
  } finally {
    void task.destroy();
  }
}

// --- Text --------------------------------------------------------------------------------------

const TEXT_EXTENSIONS = /\.(txt|md|markdown|csv|tsv|log|json|ya?ml|xml|html?|srt|vtt)$/i;

async function readText(file: File): Promise<{ chunks: Chunk[] }> {
  const bytes = await file.arrayBuffer();
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    // Older Windows exports are often not UTF-8. Anything else that fails is not text at all.
    text = TEXT_EXTENSIONS.test(file.name) ? new TextDecoder("windows-1252").decode(bytes) : "\0";
  }
  if (text.includes("\0")) {
    throw new DocumentError("This file type is not supported. Try a PDF or a text file.");
  }
  assertTextLength(text.length);
  const chunks = chunkText(text).map((chunk) => ({ text: chunk }));
  if (chunks.length === 0) throw new DocumentError("This file is empty.");
  return { chunks };
}

// --- Shared ------------------------------------------------------------------------------------

function assertTextLength(length: number) {
  if (length > MAX_TEXT_CHARS) throw new DocumentError("This document is too long to search here.");
}

/** Split into sentences and lines, then pack those into chunks that overlap by one sentence. */
export function chunkText(text: string): string[] {
  const units = text
    .replace(/\r\n?/g, "\n")
    .replace(/(\p{Ll})-\n(\p{Ll})/gu, "$1$2") // words hyphenated across lines
    .split(/\n+|(?<=[.!?…。！？])\s+/u)
    .map((unit) => unit.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    // A "sentence" can be a whole table or minified file
    .flatMap((unit) => unit.match(new RegExp(`.{1,${CHUNK_CHARS}}`, "gsu")) ?? []);

  const chunks: string[] = [];
  let current: string[] = [];
  let length = 0;
  for (const unit of units) {
    if (length > 0 && length + unit.length > CHUNK_CHARS) {
      chunks.push(current.join("\n"));
      const last = current[current.length - 1] ?? "";
      const overlap = last.length < CHUNK_CHARS / 4 && last.length + unit.length <= CHUNK_CHARS;
      current = overlap ? [last] : [];
      length = overlap ? last.length + 1 : 0;
    }
    current.push(unit);
    length += unit.length + 1;
  }
  if (current.length > 0) chunks.push(current.join("\n"));
  return chunks;
}

export async function readDocument(file: File): Promise<{ chunks: Chunk[]; pages?: number }> {
  if (file.size > MAX_FILE_BYTES) throw new DocumentError("Files can be up to 30 MB.");
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  return isPdf ? readPdf(file) : readText(file);
}
