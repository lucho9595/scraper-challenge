# Scraper Challenge Design

## Goal

Build a TypeScript scraper from scratch, without browser automation, that can scrape document metadata, paginate results, download PDFs, and handle 429 responses with exponential backoff.

## Approach

The project is organized as a small framework plus site-specific targets. The reusable core handles configuration, HTTP requests, retry behavior, file persistence, logging, and network/IP validation. Targets implement the details for each website.

## Targets

- `oefa`: development target that does not require a Peruvian VPN.
- `pj`: primary challenge target for the Poder Judicial site. It validates Peruvian network access when configured and includes JSF helpers for ViewState/form-based flows.

## Network Strategy

The scraper does not try to start FortiClient, RadminVPN, or any VPN client. Instead, it detects the current public IP country and supports `HTTP_PROXY` / `HTTPS_PROXY`. When `SCRAPER_TARGET=pj` and `REQUIRE_PERU_IP=true`, it stops early if the detected country is not Peru.

## Output

The scraper writes structured document metadata to JSON, downloads PDFs into a target-specific folder, and records failures in a separate JSON file so they can be retried later.

## Reliability

PDF downloads use exponential backoff for 429 responses. After the configured retry limit is exceeded, the scraper logs the failed document and continues with the next one.
