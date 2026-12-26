# Bid Profitability & Cashflow Calculator — Tender LK v1.5.0

Embedded inside every tender's detail view (`#/tender/<id>`), `<BidEconomicsPanel />` provides a private, multi-scenario commercial calculator built in `src/lib/bidEconomics.ts` and persisted per tender inside IndexedDB (`bidEconomics`).

## Financial Integrity Design

- **Refundable Securities Separated From P&L Expenses:** Bid security, performance security, and retention amounts are displayed in a visually separate card and **never** added into `totalExpenses` or subtracted from `grossMargin`, preventing double-counting and distorted margins.
- **Peak Cash Outlay Estimate:** Sums `totalExpenses + totalRefundableSecurities` so bidders can plan working-capital facility needs across `securityCashflowDays` and `paymentDelayDays`.
- **Zero Auto-Assumed Sri Lankan Taxes:** `taxPct` strictly defaults to `null` (0% applied). Tender LK never assumes VAT/SSCL or withholding tax rates automatically; users enter only the rate applicable to their registration and tender terms.
- **Multi-Scenario Modeling:** Supports up to **3 editable scenarios** per tender (add, clone, rename, delete, switch currencies `LKR` / `USD` / `EUR`).
- **Privacy Guarantee:** Bid scenarios are stored strictly on-device, stripped from public share links, excluded from GitHub, and **excluded from Gemini API requests** unless the user explicitly enables `includeBidEconomicsConsent` in AI Settings.
