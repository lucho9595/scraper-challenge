import { loadConfig } from "./core/config.js";
import { assertPeruNetworkIfRequired, detectPublicIp } from "./core/network.js";
import { logger } from "./core/logger.js";
import { targets } from "./targets/index.js";

async function main(): Promise<void> {
  const config = loadConfig();
  const target = targets[config.target];

  logger.info(`Selected target: ${target.name}`);

  if (target.requiresPeruIp) {
    const ipInfo = await detectPublicIp();
    if (ipInfo) {
      logger.info(`Public IP detected: ${ipInfo.ip} (${ipInfo.countryName})`);
    } else {
      logger.warn("Could not detect public IP country.");
    }
    assertPeruNetworkIfRequired({ requirePeruIp: config.requirePeruIp, ipInfo });
  }

  const result = await target.scrape({
    outputDir: config.outputDir,
    maxPages: config.maxPages,
    downloadPdfs: config.downloadPdfs,
    requestDelayMs: config.requestDelayMs
  });

  logger.info(
    `Finished ${result.target}: ${result.documents.length} documents, ${result.failedDownloads.length} failed downloads.`
  );
}

main().catch((error) => {
  logger.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
