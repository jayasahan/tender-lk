# Performance Budgets (v1.5.0)

Measured from `npm run build` (Vite 6) on the v1.5.0 commit.

| Asset | v1.4.0 gzip | v1.5.0 gzip | Budget |
|---|---|---|---|
| Initial JS (`index-*.js`) | 161.08 kB | 175.49 kB (+14.41) | ≤ 196 kB |
| Lazy map chunk (`GeographicMapPage-*.js`) | — | 9.99 kB | ≤ 25 kB |
| CSS | 12.12 kB | 12.14 kB | ≤ 16 kB |
| `sri-lanka-map.json` | — | 10.5 kB (30.4 kB raw) | ≤ 40 kB |
| `sri-lanka-infrastructure.json` | — | 3.3 kB (20.1 kB raw) | ≤ 10 kB |

The map page and its data load only on `#/map`. The service worker (`tender-lk-v1.5.0`) precaches both JSON files so the map works offline. No map tiles or paid APIs are used.
