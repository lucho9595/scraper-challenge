export type ScrapedDocument = {
  id: string;
  title: string;
  source: string;
  detailUrl?: string;
  pdfUrl?: string;
  metadata: Record<string, string>;
};

export type FailedDownload = {
  documentId: string;
  title: string;
  pdfUrl?: string;
  reason: string;
};

export type ScrapeResult = {
  target: string;
  scrapedAt: string;
  documents: ScrapedDocument[];
  failedDownloads: FailedDownload[];
};

export type ScraperTarget = {
  name: string;
  requiresPeruIp: boolean;
  scrape: (context: ScraperContext) => Promise<ScrapeResult>;
};

export type ScraperContext = {
  outputDir: string;
  maxPages: number;
  downloadPdfs: boolean;
  requestDelayMs: number;
};
