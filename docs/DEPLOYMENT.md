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
