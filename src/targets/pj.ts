import * as cheerio from "cheerio";
import path from "node:path";
import { createHttpClient } from "../core/http.js";
import { logger } from "../core/logger.js";
import { writeJsonFile } from "../core/storage.js";
import type { ScrapedDocument, ScraperContext, ScraperTarget, ScrapeResult } from "../core/types.js";
import { downloadDocumentPdf } from "../core/downloads.js";

const START_URL = "https://jurisprudencia.pj.gob.pe/jurisprudenciaweb/faces/page/resultado.xhtml";

export const pjTarget: ScraperTarget = {
  name: "pj",
  requiresPeruIp: true,
  scrape: scrapePj
};

async function scrapePj(context: ScraperContext): Promise<ScrapeResult> {
  const http = createHttpClient();
  const documents: ScrapedDocument[] = [];
  const failedDownloads = [];

  logger.info(`Opening Poder Judicial page: ${START_URL}`);
  const response = await http.get<string>(START_URL);
  documents.push(...extractPjDocuments(response.data, START_URL));

  const viewState = extractViewState(response.data);
  if (viewState) {
    logger.info("Detected JSF ViewState; target is ready for form-based pagination.");
  } else {
    logger.warn("JSF ViewState was not found on the first page.");
  }

  if (context.downloadPdfs) {
    for (const document of documents) {
      await delay(context.requestDelayMs);
      const failure = await downloadDocumentPdf({
        http,
        logger,
        document,
        outputDir: path.join(context.outputDir, "pj")
      });
      if (failure) {
        failedDownloads.push(failure);
      }
    }
  }

  const result: ScrapeResult = {
    target: "pj",
    scrapedAt: new Date().toISOString(),
    documents,
    failedDownloads
  };

  await writeJsonFile(path.join(context.outputDir, "pj", "documents.json"), result.documents);
  await writeJsonFile(path.join(context.outputDir, "pj", "failed-downloads.json"), result.failedDownloads);
  return result;
}

export function extractViewState(html: string): string | null {
  const $ = cheerio.load(html);
  return $("input[name='javax.faces.ViewState']").attr("value") ?? null;
}

function extractPjDocuments(html: string, pageUrl: string): ScrapedDocument[] {
  const $ = cheerio.load(html);
  const docs: ScrapedDocument[] = [];

  $("a[href], button, input[type='submit']").each((index, element) => {
    const $element = $(element);
    const href = $element.attr("href");
    const text = $element.text().replace(/\s+/g, " ").trim() || $element.attr("value") || "";
    const raw = `${href ?? ""} ${text}`.toLowerCase();

    if (!raw.includes("pdf") && !raw.includes("descargar") && !raw.includes("ver")) {
      return;
    }

    const pdfUrl = href && href.toLowerCase().includes("pdf") ? new URL(href, pageUrl).toString() : undefined;
    const id = extractPjId(raw, index);

    docs.push({
      id,
      title: text || id,
      source: "Poder Judicial del Peru",
      detailUrl: href && !pdfUrl ? new URL(href, pageUrl).toString() : undefined,
      pdfUrl,
      metadata: {
        element: $element.prop("tagName")?.toLowerCase() ?? "unknown",
        href: href ? new URL(href, pageUrl).toString() : ""
      }
    });
  });

  return docs;
}

function extractPjId(value: string, fallback: number): string {
  return value.match(/\d{4,}[-/]\d{2,4}/)?.[0]?.replace("/", "-") ?? `pj-${fallback + 1}`;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
