# Logistics & Distance Calculator — Tender LK v1.5.0

Accessible inside the **Sri Lanka Map (`#/map`)** page under **Logistics Calculator**, this tool runs 100% locally in the browser with zero paid routing APIs.

## Capabilities

1. **Private Logistics Profile (`LogisticsProfile` in IndexedDB `kvMeta`):** Store head office, warehouses, suppliers, distribution points, preferred ports, default LKR/km rate, vehicle capacity (tons), and return-trip preference privately on your device (never synced to GitHub).
2. **Straight-Line Haversine Distance:** `haversineKm()` and `estimateDistrictStraightLineKm()` compute approximate great-circle distances between verified facilities or district town centers. Every display explicitly states *"Approximate straight-line distance — NOT road travel distance."*
3. **Zero-Cost External Directions Link:** `buildGoogleMapsDirectionsUrl()` generates an official Google Maps Directions URL (`https://www.google.com/maps/dir/?api=1&origin=...&destination=...&travelmode=driving`) so users can inspect confirmed road distance and travel time manually without a Directions API billing account.
4. **Multi-Scenario Logistics Expense Calculator (`src/lib/logisticsCalculator.ts`):**
   - Compare up to **3 route scenarios**.
   - Inputs: Confirmed one-way road km, return-trip toggle (`2×`), transport rate/km, cargo weight (tons), vehicle capacity (tons), loading/unloading, tolls & handling fees.
   - Outputs: Required trips (`ceil(cargo / capacity)`), billable distance, transport subtotal, ancillary subtotal, total estimated cost, and cost per ton.
   - Missing inputs are flagged explicitly — never fabricated.
5. **Nearby Verified Infrastructure Matcher:** Lists nearest commercial ports, airports, and fishery harbours from the selected district town center with strict `Cargo Capable` vs `Non-Cargo / Domestic` labels.
