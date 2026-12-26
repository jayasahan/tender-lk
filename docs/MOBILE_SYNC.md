# Mobile & Desktop Public Data Synchronization (`src/lib/githubSync.ts`)

Tender LK retains **GitHub Free** (`jayasahan/tender-lk`) as the zero-cost persistent store for **public procurement data only**, while keeping all private user data strictly inside local **IndexedDB**.

## Synchronization Guarantees

1. **Immediate Local Availability:** Newly crawled PROMISe tenders on Android, iOS, or Windows are saved to local IndexedDB immediately and appear in Dashboard, Explore, and Gemini Chat with a `Local Only` badge before any GitHub push.
2. **Conflict-Safe Merging:** Before opening a GitHub Pull Request, `publishPublicTendersViaGitHubPr` fetches the latest `public/data/tenders.json` from `origin/main` and merges via `mergeCrawledTenders`, preserving all cloud-synced Ministry of Finance Treasury and World Bank Sri Lanka notices.
3. **Cross-Source Deduplication:** Detects matching normalized reference numbers across sources (`crossSourceMatchIds`) without destructively deleting or merging unrelated opportunities.
4. **Reviewable Pull Request Workflow:** Rather than pushing unreviewed browser-originated data blindly onto `main`, Tender LK creates a timestamped branch (`sync/promise-mobile-<timestamp>`) and opens a **GitHub Pull Request** listing exact new/updated/duplicate counts. Merging the PR automatically triggers GitHub Actions validation (`validate:data`) and republishes GitHub Pages to all devices within ~60 seconds.

## Creating a Minimal Fine-Grained GitHub Token (Optional, Only If You Want Mobile → GitHub Sync)

1. Open GitHub → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. **Repository access:** Select **Only select repositories** → choose **`jayasahan/tender-lk`** ONLY (never grant access to your other repositories!).
3. **Repository permissions:**
   - **Contents:** `Read and write`
   - **Pull requests:** `Read and write`
   - Leave all other permissions set to `No access`.
4. Set a short expiration (e.g., 30–90 days) and paste the token into the **Cross-Device Public GitHub Sync** drawer on the **Crawl PROMISe Now** page when you want to open a PR.

## Token & Privacy Safeguards

- The GitHub token is stored in **`sessionStorage` only** (never `localStorage`, never committed to GitHub, never in URLs, logs, Service Worker caches, or JSON workspace backups).
- `sanitizePublicRecordsForGitHub` rejects fixture records, non-allowlisted URLs, and any record matching secret patterns before transmission.
- Private notes, bookmarks, follow-up tasks, chat history, and business profiles are **never** included in GitHub PRs.
