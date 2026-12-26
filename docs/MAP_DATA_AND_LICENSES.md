# Map Data & Licenses — Tender LK v1.5.0

Tender LK uses **zero paid mapping APIs**, **zero external map tiles**, and **zero runtime geocoding calls**. All vector geometry and infrastructure coordinates are pre-compiled into compact static JSON files cached offline by the Service Worker (`tender-lk-v1.5.0-data`).

## 1. Administrative District Geometry (`public/data/sri-lanka-map.json`)

- **Source:** geoBoundaries `gbOpen` LKA ADM2 (`https://www.geoboundaries.org/api/current/gbOpen/LKA/ADM2/`)
- **Boundary ID:** `LKA-ADM2-46371173` (year represented: `2017`)
- **Upstream Data Origin:** OpenStreetMap contributors & Wambacher
- **License:** Open Data Commons Open Database License (**ODbL 1.0**)
- **Geometry Processing (`npm run build:map` / `scripts/build-map-assets.ts`):**
  - 25 district geometries sharing **89 TopoJSON arcs**.
  - Shared arcs are projected using equirectangular projection with `cos(7.87°)` aspect correction into a `600 × 840` SVG `viewBox`, then simplified using Ramer–Douglas–Peucker (`ε = 1.1 px`) **before** stitching polygon rings so shared boundaries remain watertight with zero gaps.
  - Emits exact WGS84 `bbox` so port, harbour, airport, and private user markers project accurately onto the SVG coastline.
  - Output size: **29.6 kB raw / 10.2 kB gzip**.
- **Required Attribution:** Displayed in the `#/map` footer: *"Administrative boundaries © OpenStreetMap contributors, Wambacher, via geoBoundaries (gbOpen LKA ADM2, ODbL 1.0). Boundaries are simplified for web visualization; not for legal/cadastral demarcation."*

## 2. Logistics Infrastructure Dataset (`public/data/sri-lanka-infrastructure.json`)

31 verified Sri Lankan facilities with **zero fabricated coordinates**:

| Category | Count | Coordinate Source & License | Cargo Capability Classification |
| :--- | :---: | :--- | :--- |
| Commercial Seaports (SLPA) | 6 | Wikidata (**CC0**) | 5 `cargoCapable: true` (Colombo, Hambantota, Galle, Trincomalee, KKS); Oluvil marked `limited` / `cargoCapable: false` |
| Fishery Harbours (CFHC) | 15 | Wikidata (**CC0**) & Wikipedia GeoCoordinates (**CC BY-SA 4.0**) | All 15 strictly `cargoCapable: false` (non-commercial cargo) |
| Airports (AASL / CAASL) | 10 | OurAirports (**Public Domain**) | Only `VCBI/CMB` & `VCRI/HRI` marked `cargoCapable: true`; all 8 regional/domestic airfields marked `cargoCapable: false` |

Always confirm berth draft, customs clearance, and air-cargo acceptance directly with SLPA, CFHC, CAASL, or AASL before quoting.
