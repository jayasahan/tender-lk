# Document Intelligence & OCR Pipeline

Tender LK extracts searchable text from public procurement PDFs and image notices using zero-cost open-source tools in [`scripts/lib/documentIntelligence.ts`](../scripts/lib/documentIntelligence.ts).

## Three-Stage Fallback Chain

1. **`pdf-parse` (pure Node.js):** Fast text extraction for digitally generated PDFs.
2. **`pdftotext` (Poppler utils):** Fallback when `pdf-parse` yields sparse or malformed output.
3. **`pdftoppm` + `tesseract` OCR (`eng+sin+tam`):** Triggered only for scanned PDFs or PNG/JPEG image notices when OCR binaries are installed and enabled.

## Safety & Resource Caps

- **Byte ceiling:** `httpClient.ts` caps downloads at **8 MB** per document to protect free GitHub Actions runners from memory exhaustion.
- **Page & per-run caps:** `maxPages = 6`, `maxOcrPages = 3`, and `maxOcrDocsRemaining = 4` per sync run.
- **Timeouts:** 20 s per Tesseract page invocation.
- **Graceful degradation:** If binaries are absent (e.g., local developer machine without Tesseract), `detectOcrCapabilities()` reports false and ingestion continues normally without crashing. Empty, HTML-login, or corrupted PDF buffers return `text: ""`, `confidence: "low"`.
- **Cloud automation:** `.github/workflows/scheduled-sync.yml` installs `poppler-utils`, `tesseract-ocr`, `tesseract-ocr-eng`, `tesseract-ocr-sin`, and `tesseract-ocr-tam` on `ubuntu-latest`.

## Verified Capabilities in Runtime Snapshot

`sources-coverage.json` publishes live OCR availability (`pdfParseAvailable`, `pdftotextAvailable`, `pdftoppmAvailable`, `tesseractAvailable`, and installed language codes) so `#/coverage` accurately reflects what the latest runner executed.
