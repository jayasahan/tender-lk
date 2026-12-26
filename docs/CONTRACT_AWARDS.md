# Contract Awards Intelligence (`#/awards`)

The Contract Awards explorer tracks publicly disclosed government contract awards, helping suppliers understand active procuring agencies, historical procurement methods, and published contract values.

## Live Data Sources (101 Awards Verified 2026-12-26)

- **World Bank Sri Lanka Contract Awards (`worldbank-lk-awards`):** 100 awards with supplier names, countries, award dates, and disclosed USD values where published.
- **Direct institutional portals:** 1 award detected from notice classification.

Stored separately in [`public/data/awards.json`](../public/data/awards.json).

## Honest Coverage Disclosure

Sri Lanka does **not** currently expose a single universal public API covering every ministry, provincial council, and state enterprise contract award. Tender LK displays an explicit **incomplete coverage banner** on `#/awards` and never extrapolates total market share or undisclosed contract values from partial data.

## Features

- Summary KPIs including disclosed USD award total (strictly across awards publishing numeric USD values).
- Top Awarding Agencies bar chart.
- Search and filter by supplier, agency, reference number, province, and category.
- **Ask Gemini** handoff to `#/gemini?scope=awards` citing `[ID: wb-award-...]`.
