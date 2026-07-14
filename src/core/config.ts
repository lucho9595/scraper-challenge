export type AppConfig = {
  target: "oefa" | "pj";
  outputDir: string;
  maxPages: number;
  downloadPdfs: boolean;
  requestDelayMs: number;
  requirePeruIp: boolean;
};

function boolEnv(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) {
    return fallback;
  }
  return ["1", "true", "yes", "si", "sí"].includes(value.toLowerCase());
}

function intEnv(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const target = env.SCRAPER_TARGET === "pj" ? "pj" : "oefa";

  return {
    target,
    outputDir: env.OUTPUT_DIR ?? "data",
    maxPages: intEnv(env.MAX_PAGES, 2),
    downloadPdfs: boolEnv(env.DOWNLOAD_PDFS, true),
    requestDelayMs: intEnv(env.REQUEST_DELAY_MS, 1_000),
    requirePeruIp: boolEnv(env.REQUIRE_PERU_IP, target === "pj")
  };
}
