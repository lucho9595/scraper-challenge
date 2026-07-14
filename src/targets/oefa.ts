import * as cheerio from "cheerio";
import path from "node:path";
import { createHttpClient } from "../core/http.js";
import { logger } from "../core/logger.js";
import { retryWithBackoff } from "../core/retry.js";
import { writeJsonFile } from "../core/storage.js";
import type { ScrapedDocument, ScraperContext, ScraperTarget, ScrapeResult } from "../core/types.js";
import { downloadDocumentPdf } from "../core/downloads.js";
import { sanitizeFilename, writeBinaryFile } from "../core/storage.js";

const BASE_URL = "https://publico.oefa.gob.pe";
const START_URL = `${BASE_URL}/repdig/consulta/consultaTfa.xhtml`;
const utf8Decoder = new TextDecoder("utf-8");

export const oefaTarget: ScraperTarget = {
  name: "oefa",
  requiresPeruIp: false,
  scrape: scrapeOefa
};

async function scrapeOefa(context: ScraperContext): Promise<ScrapeResult> {
  const http = createHttpClient();
  const documents: ScrapedDocument[] = [];
  const failedDownloads = [];

  logger.info(`Opening OEFA search page: ${START_URL}`);
  const firstPage = await getHtml(START_URL);
  const searchPage = await submitInitialSearch(firstPage, START_URL);
  let currentPageHtml = searchPage.html;
  documents.push(...extractDocuments(currentPageHtml, searchPage.actionUrl));
  const totalPages = getTotalPages(currentPageHtml) ?? context.maxPages;
  const pagesToScrape = Math.min(context.maxPages, totalPages);
  logger.info(`OEFA page 1/${totalPages}: extracted ${documents.length} documents.`);

  for (let page = 2; page <= pagesToScrape; page += 1) {
    await delay(context.requestDelayMs);
    currentPageHtml = await fetchResultsPage(searchPage.actionUrl, currentPageHtml, page);
    const pageDocuments = extractDocuments(currentPageHtml, searchPage.actionUrl);
    documents.push(...pageDocuments);
    logger.info(`OEFA page ${page}/${totalPages}: extracted ${pageDocuments.length} documents.`);
  }

  if (context.downloadPdfs) {
    const uniqueDocuments = uniqueById(documents);
    for (const [index, document] of uniqueDocuments.entries()) {
      await delay(context.requestDelayMs);
      logger.info(`Downloading OEFA PDF ${index + 1}/${uniqueDocuments.length}: ${document.id}`);
      const failure = document.metadata.jsfCommand
        ? await downloadOefaJsfPdf({
            document,
            actionUrl: searchPage.actionUrl,
            html: searchPage.html,
            outputDir: path.join(context.outputDir, "oefa")
          })
        : await downloadDocumentPdf({
            http,
            logger,
            document,
            outputDir: path.join(context.outputDir, "oefa")
          });
      if (failure) {
        failedDownloads.push(failure);
      }
    }
  }

  const result: ScrapeResult = {
    target: "oefa",
    scrapedAt: new Date().toISOString(),
    documents: uniqueById(documents).map(stripRuntimeMetadata),
    failedDownloads
  };

  await writeJsonFile(path.join(context.outputDir, "oefa", "documents.json"), result.documents);
  await writeJsonFile(path.join(context.outputDir, "oefa", "failed-downloads.json"), result.failedDownloads);
  return result;

  async function getHtml(url: string): Promise<string> {
    const response = await http.get<ArrayBuffer>(url, { responseType: "arraybuffer" });
    return utf8Decoder.decode(response.data);
  }

  async function submitInitialSearch(html: string, pageUrl: string): Promise<{ html: string; actionUrl: string }> {
    const $ = cheerio.load(html);
    const form = $("form#listarDetalleInfraccionRAAForm");
    const actionUrl = new URL(form.attr("action") ?? pageUrl, BASE_URL).toString();
    const params = buildFormParams($);
    params.set("listarDetalleInfraccionRAAForm:btnBuscar", "listarDetalleInfraccionRAAForm:btnBuscar");

    logger.info("Submitting OEFA search form.");
    const response = await http.post<ArrayBuffer>(actionUrl, params.toString(), {
      responseType: "arraybuffer",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Referer: pageUrl
      }
    });

    return { html: utf8Decoder.decode(response.data), actionUrl };
  }

  async function fetchResultsPage(actionUrl: string, html: string, page: number): Promise<string> {
    const $ = cheerio.load(html);
    const params = buildFormParams($);
    const first = (page - 1) * 10;
    params.set("javax.faces.partial.ajax", "true");
    params.set("javax.faces.source", "listarDetalleInfraccionRAAForm:dt");
    params.set("javax.faces.partial.execute", "listarDetalleInfraccionRAAForm:dt");
    params.set("javax.faces.partial.render", "listarDetalleInfraccionRAAForm:dt");
    params.set("listarDetalleInfraccionRAAForm:dt", "listarDetalleInfraccionRAAForm:dt");
    params.set("listarDetalleInfraccionRAAForm:dt_pagination", "true");
    params.set("listarDetalleInfraccionRAAForm:dt_first", String(first));
    params.set("listarDetalleInfraccionRAAForm:dt_rows", "10");
    params.set("listarDetalleInfraccionRAAForm:dt_skipChildren", "true");
    params.set("listarDetalleInfraccionRAAForm:dt_encodeFeature", "true");

    const response = await http.post<ArrayBuffer>(actionUrl, params.toString(), {
      responseType: "arraybuffer",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
        "Faces-Request": "partial/ajax",
        "X-Requested-With": "XMLHttpRequest",
        Referer: START_URL
      }
    });

    return partialResponseToTableHtml(utf8Decoder.decode(response.data));
  }

  async function downloadOefaJsfPdf(params: {
    document: ScrapedDocument;
    actionUrl: string;
    html: string;
    outputDir: string;
  }) {
    const { document, actionUrl, html, outputDir } = params;
    try {
      const buffer = await retryWithBackoff(
        async () => {
          const $ = cheerio.load(html);
          const formParams = buildFormParams($);
          if (document.metadata.pageViewState) {
            formParams.set("javax.faces.ViewState", document.metadata.pageViewState);
          }
          formParams.set(document.metadata.jsfCommand, document.metadata.jsfCommand);
          formParams.set("param_uuid", document.metadata.paramUuid);

          const response = await http.post<ArrayBuffer>(actionUrl, formParams.toString(), {
            responseType: "arraybuffer",
            headers: {
              "Content-Type": "application/x-www-form-urlencoded",
              Referer: START_URL
            }
          });
          const buffer = Buffer.from(response.data);
          if (!isPdfBuffer(buffer)) {
            throw new Error(`Server returned a non-PDF response for ${document.id}`);
          }
          return buffer;
        },
        {
          maxRetries: 4,
          baseDelayMs: 1_000,
          maxDelayMs: 30_000,
          shouldRetry: (error) => error?.response?.status === 429 || error?.status === 429,
          onRetry: (_error, attempt, delayMs) => {
            logger.warn(`429 downloading ${document.id}; retry ${attempt} in ${delayMs}ms`);
          }
        }
      );

      const filename = sanitizeFilename(`${document.id}-${document.title}.pdf`);
      await writeBinaryFile(path.join(outputDir, "pdfs", filename), buffer);
      return null;
    } catch (error) {
      return {
        documentId: document.id,
        title: document.title,
        reason: error instanceof Error ? error.message : String(error)
      };
    }
  }
}

function extractDocuments(html: string, pageUrl: string): ScrapedDocument[] {
  const $ = cheerio.load(html);
  const docs: ScrapedDocument[] = [];

  const rows = $("#listarDetalleInfraccionRAAForm\\:dt_data tr").length
    ? $("#listarDetalleInfraccionRAAForm\\:dt_data tr")
    : $("tr[data-ri]");

  rows.each((index, element) => {
    const cells = $(element).find("td");
    if (cells.length < 7) {
      return;
    }

    const expediente = cleanText($(cells[1]).text());
    const administrado = cleanText($(cells[2]).text());
    const unidadFiscalizable = cleanText($(cells[3]).text());
    const sector = cleanText($(cells[4]).text());
    const resolucion = cleanText($(cells[5]).text());
    const onclick = $(cells[6]).find("a[onclick]").attr("onclick") ?? "";
    const jsfCommand = onclick.match(/'([^']+j_idt63)'/)?.[1] ?? "";
    const paramUuid = onclick.match(/'param_uuid':'([^']+)'/)?.[1] ?? "";
    const pageViewState = $("input[name='javax.faces.ViewState']").attr("value") ?? "";
    const id = resolucion || expediente || `oefa-${index + 1}`;

    docs.push({
      id,
      title: resolucion || expediente,
      source: "OEFA",
      detailUrl: pageUrl,
      metadata: {
        expediente,
        administrado,
        unidadFiscalizable,
        sector,
        resolucion,
        jsfCommand,
        paramUuid,
        pageViewState
      }
    });
  });

  return docs;
}

function getTotalPages(html: string): number | null {
  const $ = cheerio.load(html);
  const text = $(".ui-paginator-current").first().text();
  const match = text.match(/Página\s+\d+\s+de\s+(\d+)/i);
  return match ? Number.parseInt(match[1], 10) : null;
}

function partialResponseToTableHtml(xml: string): string {
  const match = xml.match(/<update id="listarDetalleInfraccionRAAForm:dt"><!\[CDATA\[([\s\S]*?)\]\]><\/update>/);
  const rows = match?.[1] ?? "";
  return `<table><tbody id="listarDetalleInfraccionRAAForm:dt_data">${rows}</tbody></table>${extractViewStateInput(xml)}`;
}

function extractViewStateInput(xml: string): string {
  const match = xml.match(/<update id="j_id1:javax.faces.ViewState:0"><!\[CDATA\[([\s\S]*?)\]\]><\/update>/);
  return match ? `<input type="hidden" name="javax.faces.ViewState" value="${match[1]}" />` : "";
}

function isPdfBuffer(buffer: Buffer): boolean {
  return buffer.subarray(0, 5).toString("ascii") === "%PDF-";
}

function buildFormParams($: cheerio.CheerioAPI): URLSearchParams {
  const params = new URLSearchParams();
  $("form input, form select").each((_index, element) => {
    const name = $(element).attr("name");
    if (!name) {
      return;
    }
    const value = $(element).is("select")
      ? $(element).find("option[selected]").attr("value") ?? ""
      : $(element).attr("value") ?? "";
    params.set(name, value);
  });
  return params;
}

function cleanText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function uniqueById(documents: ScrapedDocument[]): ScrapedDocument[] {
  return [...new Map(documents.map((document) => [document.id, document])).values()];
}

function stripRuntimeMetadata(document: ScrapedDocument): ScrapedDocument {
  const { pageViewState: _pageViewState, ...metadata } = document.metadata;
  return { ...document, metadata };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
