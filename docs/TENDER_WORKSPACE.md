# Tender Workspace (v1.6.0)

Tender LK includes a **strictly local, private Tender Workspace** for each procurement notice so teams can track preparation readiness, compare supplier quotations, and feed landed costs into bid profitability modeling without ever publishing private commercial data.

## Core Modules

### 1. Evidence-Based Document Readiness Checklist
- **Component:** `src/components/DocumentChecklistPanel.tsx`
- **Source-Verified vs. Recommended Distinction:**
  - Items present in `tender.requiredDocuments` are tagged **`Verified Mandatory`** with provenance pointing to the official source notice.
  - Standard Sri Lankan public procurement readiness items (Business Registration, Tax Clearance / TIN, Technical & Financial Proposal Forms, Bid Security, Past Experience Evidence) are clearly tagged **`Recommended Prep`** so they are never confused with official source mandates.
- **Manual Additions & Delegation:**
  - Users can add custom preparation items (selecting `Recommended Prep` or `Verified Mandatory`), attach an optional evidence note (e.g., bidding document section number), and assign an **Owner** label for Assistant Brief delegation.
- **Progress Transparency:**
  - Displays exact completion progress (`X of Y items checked`) with an explicit notice that checklist completion tracks internal preparation tasks only — not official eligibility or compliance.

### 2. Private Supplier Quotation Matrix
- **Helper:** `src/lib/quoteComparison.ts`
- **Component:** `src/components/SupplierQuoteMatrix.tsx`
- **Supported Commercial Fields:**
  - `supplierName`, `itemOrScope`, `amount`, `currency`, `quantity`, `unit`, `deliveryCharge`, `additionalCosts`, `leadTimeDays`, `warranty`, `paymentTerms`, `validityDate`, `notes`, `selected`.
- **Comparable Total Formula:**
  - When `amount !== null`:
    `comparableTotal = (amount * (quantity ?? 1)) + (deliveryCharge ?? 0) + (additionalCosts ?? 0)`
- **Guardrails & Honesty:**
  - **Mixed-currency protection:** Detects mixed currencies (`hasMixedCurrencies`) and refuses to falsely rank quotes across currencies without manual exchange-rate conversion.
  - **Unit consistency check:** Detects mixed units (`hasMixedUnits`) before highlighting a lowest comparable price.
  - **Lowest comparable identification:** `lowestComparableId` is only highlighted when `>= 2` priced quotes share the same currency and unit, accompanied by an explicit disclaimer that lowest price does not automatically mean best technical compliance, warranty coverage, or delivery reliability.
  - **Missing-field badges:** Flags missing `amount`, `deliveryCharge`, `leadTimeDays`, `warranty`, `paymentTerms`, and `validityDate` per quote so commercial gaps are visible before bid submission.
- **Profitability Calculator Handoff:**
  - Each priced quote exposes a **"Use in Profitability Calculator"** action (`onApplyToEconomics(quote, total)`) to seed cost scenarios in `BidEconomicsPanel`.

## Privacy & Storage Guarantee
- All checklist states, manual checklist overrides, follow-up tasks, notes, and supplier quotations live **exclusively in browser local storage / IndexedDB** (`UserTenderState`).
- None of this workspace data is pushed to GitHub or included in public share links.
