# Transparent Local Personalization (v1.6.0)

Tender LK v1.6.0 introduces **transparent, purely local preference scoring** to help users spot relevant Sri Lankan procurement notices faster without creating filter bubbles or opaque black-box rankings.

## Module & Storage
- **Implementation:** `src/lib/personalization.ts`
- **Storage Key:** `tender-lk-personalization-v1` in `localStorage`
- **Controls:**
  - `loadPersonalizationConfig()` — reads `{ enabled, updatedAt }` (defaults to `enabled: true`).
  - `savePersonalizationConfig(config)` — toggles local personalization on/off.
  - `resetPersonalization()` — clears stored personalization preferences and restores defaults.

## Signal Sources (`buildPersonalizationSignals`)
Weights are derived strictly on-device from four transparent user inputs:
1. **Saved & Active Workspace Tenders:** Tenders marked `saved`, `pursue`, `investigate`, `shortlisted`, `preparing-bid`, `submitted`, or `won` contribute positive weights to their category, procuring entity, and district(s).
2. **Explicitly Watched Filters (`WatchedFilter[]`):** Watched categories, institutions, districts, and provinces receive the highest explicit weights.
3. **Active Business Profile (`BusinessProfile`):** Profile `industries` and `districts` contribute positive weights; `excludedCategories` contribute gentle negative weights.
4. **Dismissed / No-Bid Categories:** Tenders marked `dismissed` or `no-bid` gently lower their category weight when that category is not otherwise positively weighted.

## Scoring & Explainability (`scoreTenderPersonalization`)
- Returns `{ score, reasons, disclaimer }` where `score` is clamped to `0..100` (or `0` when personalization is disabled).
- Every contributing factor emits a human-readable explanation in `reasons`, such as:
  - `"Matches your saved category: ICT & Software"`
  - `"Institution you follow: Road Development Authority"`
  - `"In your watched district: Galle"`

## Core Design Principles
- **Never a Win Probability:** The score measures local preference alignment only — it never predicts bid outcome, eligibility, or award likelihood.
- **Never Hides Unfamiliar Opportunities:** Unfamiliar tenders start at a neutral discovery baseline (`30`) and even dismissed categories are clamped at a floor (`>= 10`) rather than hidden from the feed.
- **100% Local & Private:** No personalization signals, saved-tender histories, or profile preferences ever leave the user's browser.
