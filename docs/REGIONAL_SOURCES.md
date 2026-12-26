# Regional Sources Strategy

Tender LK covers all **9 provinces** and **25 districts** in [`config/sources.json`](../config/sources.json), with initial regional focus on **Southern Province** (Galle, Matara, Hambantota).

## Active Verified Regional Connectors

- **Southern Province:** `prda-sp-lk` — Provincial Road Development Authority (Southern Province) (`11` notices in latest run).
- **Northern Province:** `np-gov-lk` (Northern Provincial Council, `21` notices) and `jfn-ac-lk` (University of Jaffna, `13` notices).
- **Eastern Province:** `ep-gov-lk` (Eastern Provincial Council via POST table endpoint `tender_view_1.php`, `35` notices).
- **North Western Province:** `health-nw-lk` (PDHS North Western Province, `20` notices).
- **North Central Province:** `health-nc-lk` (PDHS North Central Province, `6` notices).
- **Western Province (regional/municipal/academic):** `cmc-lk` (Colombo Municipal Council, `30` notices), `uom-lk` (`20`), `cmb-ac-lk` (`23`), `sjp-ac-lk` (`25`), `ou-ac-lk` (`1`).

## Southern Province Focus (Galle, Matara, Hambantota)

29 regional entries are catalogued across Southern Province councils, ministries, hospitals, and divisional secretariats. `ds-hambantota` is HTTP-only and therefore classified as `manual-import-only` rather than fetched insecurely. `irrig-sp-lk` was audited and demoted to `under-verification` because its public page lists annual plans/rates rather than active bid notices.

## Expansion Workflow

1. Run `npm run discover:source -- https://example.gov.lk/tenders` to inspect HTTPS, `robots.txt`, tables, PDFs, and WP-JSON endpoints.
2. Verify live notices, real titles, and closing dates (never activate generic PDF dumps or policy pages).
3. Move verified sources to `state: "active"`, `enabled: true`, `scheduleTier: "regional"` or `"weekly"`.
