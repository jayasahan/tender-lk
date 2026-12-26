# Source Registry (`config/sources.json`)

Tender LK v1.4.0 centralizes every discovered, restricted, manual-import, under-verification, and active Sri Lankan public procurement source in [`config/sources.json`](../config/sources.json).

## Registry Summary (Verified 2026-12-26)

- **Total distinct sources:** 216 (zero duplicates)
- **Geographic span:** 9/9 provinces and 25/25 districts represented in the registry
- **Lifecycle breakdown:**
  - `active` (`enabled: true`): **22** verified HTTPS connectors
  - `discovered`: **149** official government, regional, and agency URLs queued for compliance/selector review
  - `under-verification`: **13** (includes `ceb-lk`, `ceypetco-lk`, `doa-gov-lk`, `uda-gov-lk`, `irrig-sp-lk`, `prda-cp-lk`)
  - `temporarily-unavailable`: **14** (includes `promise-lk` TCP timeout from overseas runners, `airport-lk` & `nw-gov-lk` TLS certificate issues)
  - `manual-import-only`: **13** (includes `gazette-lk` `/auth` public index, HTTP-only `ds-hambantota`/`ds-ampara`, and newspapers)
  - `restricted`: **5** (`slpa-lk` `robots.txt` `Disallow: /`, `ungm-lk` HTTP 403, `boc-lk` HTTP 403, and paywalled/restricted press portals)
  - `stale` / `deprecated`: **0**

## Schema Rules

Every entry in `config/sources.json` is validated by `scripts/validate-dataset.ts` and `tests/sourceRegistry.test.ts`:

- Unique `id`, `name`, `shortLabel`, `category`, `officialWebsite`, `listingUrl`.
- Valid `state` from the 8-value `SourceLifecycleState` enum.
- Strict invariant: `enabled === true` **if and only if** `state === "active"` and both URLs use `https://`.
- Valid `province` (`"National / All Island"` or one of the 9 provinces) and optional `district` (one of the 25 districts).
- `scheduleTier`: `core`, `regional`, `weekly`, `cooldown`, or `disabled`.
- Explicit `accessPolicy`, `crawlDelaySec`, `provenanceNotes`, and `knownLimitations`.

Adding a new candidate never modifies ingestion code directly — run `npm run discover:source -- <url>` to inspect a page safely and append it as `under-verification` (`enabled: false`).


## v1.5.0 update
See [GEOGRAPHIC_INTELLIGENCE.md](GEOGRAPHIC_INTELLIGENCE.md), [SOURCE_QUALITY.md](SOURCE_QUALITY.md), [AI_ARCHITECTURE.md](AI_ARCHITECTURE.md), [AI_EVALUATION.md](AI_EVALUATION.md), [AMENDMENT_TRACKING.md](AMENDMENT_TRACKING.md) and [PERFORMANCE_BUDGETS.md](PERFORMANCE_BUDGETS.md).
Current metrics: 222 registered sources, 39 active connectors (38 returning data), 491 primary tenders (43 open), 209 archived, 60 planned, 101 awards, 9/9 provinces, 25/25 districts, Colombo share 25%, `closingAt` 30%, dataset `schemaVersion` `1.5.0`, IndexedDB v3, 101 passing tests.
