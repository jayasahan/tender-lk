# Connector Development Guide

All v1.4 cloud connectors live under [`scripts/adapters/`](../scripts/adapters/) and implement the shared `SourceAdapterFn` interface defined in `scripts/adapters/types.ts`.

## Available Generic Adapters

- `treasury-nextjs` (`treasuryAdapter.ts`) — Treasury LK Next.js procurement endpoint.
- `worldbank-notices` / `worldbank-awards` (`worldbankAdapter.ts`) — World Bank Sri Lanka notices, General Procurement Notices (GPNs → Procurement Radar), and contract awards.
- `epms-plans` (`epmsPlansAdapter.ts`) — National Procurement Commission ePMS Master Procurement Plans.
- `wp-rest-api` (`wpRestAdapter.ts`) — WordPress REST API procurement feeds.
- `html-table` / `ep-post-table` (`htmlTableAdapter.ts`) — Structured HTML tables (`health-gov-lk`, `prda-sp-lk`, `ep-gov-lk`, `health-nw-lk`, `health-nc-lk`, `waterboard-lk`).
- `html-list` (`htmlListAdapter.ts`) — Filtered procurement document/announcement lists with strict generic-label rejection.
- `gazette-pdf` (`gazetteAdapter.ts`) — Government Gazette Part I Section (IIB) multilingual parser (used with manual/authorized PDF imports).
- `promise-cooldown` (`promiseCooldownAdapter.ts`) — Respects overseas cloud TCP timeout without hammering `promise.lk`.

## Adding a New Connector Safely

1. Probe the portal with the SSRF-safe CLI:
   ```bash
   npm run discover:source -- https://agency.gov.lk/tenders/
   ```
   This appends the source as `state: "under-verification"`, `enabled: false`.
2. Confirm `robots.txt` allows fetching, verify TLS certificates pass natively, and check for a crawl delay (`crawlDelaySec`).
3. Configure `connectorType` and `connectorConfig` (`mode`, `linkSelector`, `itemSelector`, `keywords`, `excludePatterns`, `maxItems`).
4. Test locally:
   ```bash
   npx tsx scripts/ingest.ts --source=<source-id> --dry-run
   ```
5. Inspect generated titles, `sourceUrl`, `closingAt`, and attachments. Only flip `state: "active"` and `enabled: true` when real procurement notices are produced with zero generic junk rows.
6. Run `npm run validate:data` and add unit test fixtures in `tests/adaptersAndStatus.test.ts`.
