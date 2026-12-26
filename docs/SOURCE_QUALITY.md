# Source Quality (v1.5.0)

`scripts/lib/sourceQuality.ts` computes `SourceQualityMetrics` per connector every run:
closing-date rate, published-date rate, district specificity (non-HQ), attachment rate, reference-number rate, active ratio, and a weighted `overallScore` (0–100).

`classifySourceStatus()` labels each run: `ok`, `legitimate-empty`, `cooldown`, `tls-error`, `http-4xx/5xx`, `rate-limited`, `parse-error`, `robots-disallowed`, `empty-result`.

Scores appear under the state badge in **Source Coverage** (`Score: N/100 · X% dates`).

## Measured (v1.5.0 run)
| Metric | v1.4.0 | v1.5.0 |
|---|---|---|
| Registered sources | 216 | 222 |
| Active connectors | 22 | 39 |
| Connectors returning data | 21 | 38 (BOI legitimately empty, PROMISe overseas cooldown) |
| Primary tenders | 346 | 491 |
| Open tenders | 7 | 43 |
| Districts covered | 22/25 | 25/25 |
| Records with `closingAt` | 24% | 30% |
| Colombo share | 64% | 25% |
| Full ingestion run | 25.5 s | 89.1 s |

`uda-gov-lk` stays `under-verification`: its CMS links 332 notices to the same 1979 Act PDF.
