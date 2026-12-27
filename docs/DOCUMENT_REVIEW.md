# Document Extraction Review & Timeline Provenance (`#/review`)

Tender LK v1.6 separates **publicly verified extraction evidence** from **private local user corrections** so teams can audit imperfect government PDFs, OCR scans, and conflicting dates without polluting the shared public dataset.

## 1. Extraction Review Queue (`src/pages/ExtractionReviewPage.tsx`)

The Extraction Review Queue (`#/review`) lists every tender carrying one or more `extractionReviewFlags`, automatically sorted to prioritize active, closing-soon, amended, and high-relevance opportunities.

### Supported Review Flags

| Flag | Meaning |
| --- | --- |
| `missing-closing-date` | Submission-bearing notice has no verified `closingAt` timestamp |
| `date-conflict` | Two or more extracted sources/documents report conflicting dates |
| `unverified-closing-date` | Closing date was parsed without high-confidence evidence |
| `generic-title` | Source published a non-descriptive title (e.g., "Invitation for Bids") |
| `missing-reference` | No official tender/IFB reference number was detected |
| `low-confidence-ocr` | Key fields came from low-confidence Tesseract OCR on a scanned PDF |
| `uncertain-geography` | Province/district could not be verified with high confidence |
| `potential-duplicate` | Notice may duplicate another record from a different source |

### Evidence & Conflict Inspection

For each flagged record, the review card displays:
- **Original Source Link**: Direct link to the official notice or PDF for human verification.
- **Closing Date Evidence (`closingDateEvidence`)**: Shows `rawText`, extraction `method` (`api-field`, `html-table`, `pdf-text`, `pdf-ocr`, `sinhala-parse`, `tamil-parse`, etc.), `confidence`, and `pageNumber` when available.
- **Date Conflicts (`dateConflicts`)**: Lists every competing candidate date, raw snippet, and source label side-by-side.

### Private Local Corrections

Users can expand the inline **Private Correction** form on any flagged notice to record:
- Corrected closing date & time
- Corrected reference number
- Corrected title
- Verification note
- `verifiedByUser` toggle

Corrections are saved via `onSavePrivateCorrection(tenderId, correction)` into local IndexedDB (`UserTenderState.privateCorrection`). They **never** modify the public GitHub repository dataset and can be cleared or edited at any time.

## 2. Verified Procurement Timeline (`src/lib/timelineEngine.ts`)

`buildTenderTimeline(tender, plannedItems?, awardItems?)` constructs a deterministic, chronological `TimelineEvent[]` strictly from verified fields present on the record:

1. **Related Planned Procurement** (`origin: 'official'`, `kind: 'plan'`) — matched via `linkedPlanId`, `plan.linkedTenderIds`, or strict institution + keyword overlap.
2. **Original Notice Published** (`origin: 'official'`, `kind: 'published'`) — from `publishedAt`.
3. **First Discovered by Tender LK** (`origin: 'observation'`, `kind: 'discovered'`) — from `firstSeenAt`.
4. **Bidding Documents Published** (`origin: 'official'`, `kind: 'document'`) — when `attachments.length > 0`.
5. **Critical Dates** (`origin: 'official'`) — `clarification`, `pre-bid`, and `site-visit` from `criticalDates`.
6. **Amendments & Extensions** (`origin: 'official'`) — from `tender.amendments[]`, preserving `previousValue → newValue`.
7. **Bid Submission Deadline** (`origin: 'official'`, `kind: 'closing'`) — from `closingAt`.
8. **Contract Award** (`origin: 'official'`, `kind: 'award'`) — matched from `awardItems` or `status === 'awarded'`.

**Strict Provenance Guarantee**: The timeline engine never invents or estimates missing timestamps. Events with verified dates are sorted ascending chronologically; verified undated events are placed cleanly at the end in lifecycle order.
