# Government Gazette Ingestion (`documents.gov.lk`)

The Sri Lanka Government Gazette **Part I, Section (IIB)** publishes government tender notices, supplier registrations, and public auctions (such as disused motor vehicles) across English, Sinhala, and Tamil.

## Live Access Finding (Verified 2026-12-26)

- The direct PDF proxy endpoint (`https://documents.gov.lk/api/content-file-proxy?file=/gazette-content/...`) returns real 2026 Gazette PDFs (`HTTP 200`, `application/pdf`).
- However, the Next.js public Gazette listing/index pages redirect unauthenticated requests to `/auth`.
- Therefore, `gazette-lk` is honestly classified as **`manual-import-only`** (`enabled: false`) in `config/sources.json` — we do not bypass `/auth` redirects.

## Ready Multilingual Parser (`scripts/adapters/gazetteAdapter.ts`)

`parseGazettePart1Sec2bText()` is implemented and tested (`tests/adaptersAndStatus.test.ts`):

- Splits Gazette text into individual notices at `My No.`, `TENDER NOTICE`, `INVITATION FOR/TO BIDS`, `PUBLIC AUCTION`, and `REGISTRATION OF SUPPLIERS`.
- Detects procurement keywords across **English, Sinhala (`ටෙන්ඩර්`, `මිල ගණන්`, `ලංසු`), and Tamil (`ஒப்பந்தப்புள்ளி`, `ஏல`, `விற்பனை`)**.
- Filters out unrelated legal/corporate advertisements (`Companies Act` amalgamations, lost deeds, marriage registrars, examinations, vacancies).
- Classifies notice type (`tender`, `supplier-registration`, `auction-disposal`) and infers province/district from text.
- When an authorized PDF is provided locally, `scripts/lib/documentIntelligence.ts` runs `pdf-parse` → `pdftotext` → Tesseract OCR (`eng+sin+tam`) before passing text to the parser.
