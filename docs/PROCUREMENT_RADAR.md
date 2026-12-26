# Procurement Radar (`#/radar`)

Procurement Radar surfaces **upcoming and planned Sri Lankan public procurements** before formal tender notices are published, giving suppliers extra lead time to prepare partnerships, financing, certifications, and technical dossiers.

## Live Data Sources (60 Items Verified 2026-12-26)

1. **National Procurement Commission ePMS (`epms-nprocom-plans`):** 40 Master Procurement Plans (MPPs) and Annual Procurement Plans.
2. **World Bank Sri Lanka General Procurement Notices (`worldbank-lk` GPNs):** 20 project pipeline notices.

Stored separately from active tenders in [`public/data/planned.json`](../public/data/planned.json) so planned budgets and tentative timelines are never confused with live bid closing dates.

## Features

- Filter by province, fiscal year, plan type, keyword, and watched status.
- Local-only **Watchlist** persisted in `localStorage` (`tender-lk-watched-plans`). Never uploaded to GitHub.
- Direct links to published Plan PDFs and official source portals.
- **Ask Gemini Prep Guide** button that opens `#/gemini?scope=plans` grounded with exact `[ID: epms-plan-...]` citations.
