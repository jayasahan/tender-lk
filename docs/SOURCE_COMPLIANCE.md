# Source Compliance & Legal Safeguards

Tender LK operates strictly as a compliant, low-frequency public procurement aggregator with zero circumvention techniques.

## Enforced Safeguards (`scripts/lib/httpClient.ts`)

- **`robots.txt` Compliance:** Checked per host before fetching; `Disallow: /` causes immediate skip (`robots-disallowed`), and `Crawl-delay` directives are honored.
- **No Circumvention:** Zero residential proxies, zero stealth plugins, zero CAPTCHA bypasses, zero paywall bypasses, zero `/auth` scraping, and zero TLS certificate verification disabling.
- **SSRF Protection:** `isPrivateOrUnsafeIp()` blocks `localhost`, RFC 1918 private ranges, link-local (`169.254.0.0/16`), CGNAT (`100.64.0.0/10`), IPv6 private/loopback, and unapproved redirect hops.
- **Conservative Rate Limits & Circuit Breakers:** Max concurrency = 4, per-host crawl delay, conditional `ETag`/`If-Modified-Since` caching, and automatic cooldowns (12 h default; 24 h for `promise-lk`).
- **Competitive Boundary:** Commercial aggregators such as TenderHub.lk are **never** scraped. Research relies solely on public descriptions and primary government notices.

## Verified Restricted / Blocked / Demoted Sources

| Source ID | State | Reason |
| --- | --- | --- |
| `slpa-lk` | `restricted` | `robots.txt` declares `Disallow: /` |
| `ungm-lk`, `boc-lk` | `restricted` | HTTP 403 returned to automated requests |
| `promise-lk` | `temporarily-unavailable` | TCP timeout from overseas cloud runners (`124.43.177.184`) |
| `airport-lk`, `nw-gov-lk` | `temporarily-unavailable` | Upstream TLS certificate errors (never bypassed) |
| `gazette-lk` | `manual-import-only` | Public index routes redirect to `/auth` |
| `ds-hambantota`, `ds-ampara` | `manual-import-only` | HTTP-only endpoints (active ingestion enforces HTTPS) |
| `ceb-lk` | `under-verification` | 32 MB HTML page + `Crawl-delay: 30` (successors `edl-lk` & `nso-lk` tracked) |
| `ceypetco-lk` | `under-verification` | `/api/tender-downloads` returns HTTP 401 |
| `doa-gov-lk` | `under-verification` | Generic `"Bid Notice Announcement"` rows pointing to Google Drive PDFs |
| `uda-gov-lk` | `under-verification` | Broken upstream attachment hrefs pointing to Amendment Act PDF |
| `irrig-sp-lk`, `prda-cp-lk` | `under-verification` | Zero structured bid notices on public HTML pages |
| 10 national newspapers | `manual-import-only` / `restricted` | Copyright/paywall compliance |
