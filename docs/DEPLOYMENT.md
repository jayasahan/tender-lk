# Deployment & Maintenance Guide

## Architecture Hosting Model

- **Repository:** `https://github.com/jayasahan/tender-lk` (GitHub Free public repository — required for free GitHub Pages hosting).
- **Live PWA URL:** `https://jayasahan.github.io/tender-lk/`
- **CI/CD Workflow:** `.github/workflows/deploy-pages.yml`

## Automated Deployment Flow

Every push to `main` (whether code updates or scheduled `public/data/*.json` pushes from Antigravity Cloud Automations) triggers GitHub Actions:

1. Checks out `main` and installs locked dependencies (`npm ci`).
2. Runs `npm run validate:data` to block invalid JSON, fixtures, or leaked secrets.
3. Builds the production bundle with `VITE_BASE_PATH='/tender-lk/'` (`npm run build`).
4. Uploads `./dist` via `actions/upload-pages-artifact@v3` and publishes over HTTPS via `actions/deploy-pages@v4`.

## Environment Variables

No runtime secrets or cloud credentials are required!

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_BASE_PATH` | `/tender-lk/` | Vite asset base path for GitHub Pages subdirectory hosting |

## Recovery Procedures

- **Corrupted Dataset Rollback:** Revert the last data commit with `git revert <sha> && git push origin main`; GitHub Pages automatically redeploys the prior verified dataset within ~1 minute.
- **Manual Re-deploy:** Trigger `.github/workflows/deploy-pages.yml` via GitHub Actions `workflow_dispatch` or `gh workflow run deploy-pages.yml -R jayasahan/tender-lk`.
- **Manual Ingestion Run:** Run `npm run ingest && npm run validate:data` locally or inside an Antigravity agent session and push `public/data/`.


## v1.6.0 Update
- **Brand & UX:** Official Folded T identity ([BRAND_GUIDELINES.md](BRAND_GUIDELINES.md)), animated paper-fold cold splash ([SPLASH_SCREEN.md](SPLASH_SCREEN.md)), subtle 4-color Gemini glow ([INTERACTION_DESIGN.md](INTERACTION_DESIGN.md)), and Vessa-inspired fluid shell ([UI_UX_GUIDELINES.md](UI_UX_GUIDELINES.md)).
- **Procurement Intelligence & Productivity:** Multilingual EN/SI/TA deadline extraction with provenance ([DEADLINE_EXTRACTION.md](DEADLINE_EXTRACTION.md)), Extraction Review Queue (`#/review`, [DOCUMENT_REVIEW.md](DOCUMENT_REVIEW.md)), Personal Tender Inbox (`#/inbox`, [TENDER_INBOX.md](TENDER_INBOX.md)), Unified Workspace & Quote Matrix ([TENDER_WORKSPACE.md](TENDER_WORKSPACE.md)), 5-format privacy-first briefs ([SHARING_AND_BRIEFS.md](SHARING_AND_BRIEFS.md)), local explainable personalization ([PERSONALIZATION.md](PERSONALIZATION.md)), and Gemini Concise/Detailed modes with cancellation ([AI_QUALITY.md](AI_QUALITY.md)).
- **Quality & Performance:** 12 lazy-loaded route chunks keeping initial JS at ~182.3 kB gzip (`<= 196 kB` budget), 117 passing automated tests across 23 files, zero additional recurring infrastructure cost ($0).
