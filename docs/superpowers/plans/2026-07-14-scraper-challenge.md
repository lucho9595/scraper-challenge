# Scraper Challenge Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a TypeScript HTTP scraper with target-specific implementations for OEFA and Poder Judicial.

**Architecture:** A reusable core provides config, HTTP, retry, storage, and network checks. Each target implements discovery, pagination, metadata extraction, and PDF download URL resolution.

**Tech Stack:** TypeScript, Node.js, axios, cheerio, vitest, tsx.

---

### Tasks

- [ ] Scaffold Node/TypeScript project with scripts, lint-friendly compiler options, and ignored output folders.
- [ ] Add tests for retry/backoff, filename sanitization, and Peru IP validation behavior.
- [ ] Implement core modules: config, logger, retry, storage, network detection, HTTP client.
- [ ] Implement OEFA target for no-VPN development and sample scraping.
- [ ] Implement PJ target skeleton with JSF ViewState helpers and VPN/IP guard.
- [ ] Add CLI entrypoint and README with usage, environment variables, and delivery notes.
- [ ] Run tests and TypeScript build.
