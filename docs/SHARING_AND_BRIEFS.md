# Sharing & Structured Tender Briefs (v1.6.0)

Tender LK v1.6.0 replaces single-format text sharing with a **privacy-first, multi-format Tender Brief Generator** designed for WhatsApp, Telegram, Email, clipboard copy, and clean PDF / print distribution.

## Architecture
- **Pure Generator:** `src/lib/briefGenerator.ts` (`generateTenderBrief`)
- **UI Modal:** `src/components/ShareModal.tsx`

## Supported Brief Formats (`ShareBriefFormat`)

| Format | Key | Best For | Contents |
|---|---|---|---|
| **Quick Share** | `quick` | WhatsApp, Telegram, Email, fast forwarding | Title, entity, reference, closing deadline (Asia/Colombo), location, category, plain-English summary, official source URL, and public link (when synced). |
| **Executive Brief** | `executive` | Management go/no-go review, PDF export | Structured one-page brief with Tender LK Folded T branding, critical dates, financial terms, executive summary, key requirements, and official links. |
| **Assistant Brief** | `assistant` | Delegating bid prep to staff or assistants | Summary, source-listed required documents, verification questions, follow-up deadline, official links, and optional assigned tasks (explicit local opt-in only). |
| **Technical Brief** | `technical` | Engineers, estimators, and compliance leads | Procurement method/group, delivery/site location, technical scope, submission requirements, verified eligibility criteria, required documents, and official attachment links. |
| **Comparison Brief** | `comparison` | Reviewing multiple shortlisted tenders together | Structured side-by-side comparison table across `comparisonTenders` showing reference, entity, deadline, location, financial terms, and source link. |

## Privacy-by-Default Model
1. **Always Excluded (Hard Boundary):**
   - Profit margins & bid economics scenarios
   - Warehouse & logistics locations
   - Gemini AI chat history
   - Business profiles
   - API keys & credentials
2. **Excluded by Default (Explicit Local Opt-In Only):**
   - Private notes (`includePrivateNotes`)
   - Assigned follow-up tasks (`includeTasks`)
   - Private supplier quotes (`includeQuotes`)
   - Opt-ins apply **only** to local clipboard copy and local Print / Save PDF preview. External share links (`WhatsApp`, `Telegram`, `Email`, `Native Share`) and public Tender LK URLs **strictly exclude** all private workspace fields.
3. **Privacy & Inclusion Preview:**
   - `ShareModal` renders a live breakdown of `includedFields` vs. `excludedPrivateFields` so users know exactly what is leaving the workspace before sharing.

## Local-Only Tender Protection
- When `tender.syncState === 'local-only'` (e.g., locally crawled or manually imported notices not yet in the public GitHub dataset):
  - `generateTenderBrief` omits the public Tender LK URL so recipients never receive a broken link.
  - `ShareModal` displays a clear warning banner and disables the **Copy Public Link** button, guiding users to share the formatted brief text or official source URL instead.

## Print / Save PDF Brief
- Every format generates a self-contained, HTML-escaped `htmlDocument` with print-optimized CSS (`@media print`) and the inline **Tender LK Folded T** SVG brand mark (`#102A56`, `#3478F6`, `#87B9FF`, `#F7F9FC`).
- Clicking **Print / Save PDF Brief** opens a dedicated print preview window and triggers the browser print / Save as PDF dialog, with graceful fallback if popups are blocked.
