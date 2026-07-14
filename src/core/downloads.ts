import path from "node:path";
import { retryWithBackoff } from "./retry.js";
import { sanitizeFilename, writeBinaryFile } from "./storage.js";
import type { FailedDownload, ScrapedDocument } from "./types.js";
import type { HttpClient } from "./http.js";
import type { Logger } from "./logger.js";

export async function downloadDocumentPdf(params: {
  http: HttpClient;
  logger: Logger;
  document: ScrapedDocument;
  outputDir: string;
}): Promise<FailedDownload | null> {
  const { http, logger, document, outputDir } = params;

  if (!document.pdfUrl) {
    return {
      documentId: document.id,
      title: document.title,
      reason: "Document does not expose a PDF URL"
    };
  }

  try {
    const buffer = await retryWithBackoff(() => http.download(document.pdfUrl as string), {
      maxRetries: 4,
      baseDelayMs: 1_000,
      maxDelayMs: 30_000,
      shouldRetry: (error) => error?.response?.status === 429 || error?.status === 429,
      onRetry: (_error, attempt, delayMs) => {
        logger.warn(`429 downloading ${document.id}; retry ${attempt} in ${delayMs}ms`);
      }
    });

    const filename = sanitizeFilename(`${document.id}-${document.title}.pdf`);
    await writeBinaryFile(path.join(outputDir, "pdfs", filename), buffer);
    return null;
  } catch (error) {
    return {
      documentId: document.id,
      title: document.title,
      pdfUrl: document.pdfUrl,
      reason: error instanceof Error ? error.message : String(error)
    };
  }
}
