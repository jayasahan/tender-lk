# Source Scheduling & Automation Tiers

Tender LK runs unattended on free public GitHub Actions runners (`ubuntu-latest`) via [`.github/workflows/scheduled-sync.yml`](../.github/workflows/scheduled-sync.yml) with zero local computer dependency.

## Schedule (Asia/Colombo / UTC)

| Schedule | UTC Cron | Colombo Time (LKT, UTC+05:30) | Slot / Trigger |
| --- | --- | --- | --- |
| Morning | `30 2 * * *` | 08:00 AM daily | `scheduled-morning` (`--slot=all`) |
| Midday | `30 6 * * *` | 12:00 PM daily | `scheduled-midday` (`--slot=all`) |
| Evening | `30 12 * * *` | 06:00 PM daily | `scheduled-evening` (`--slot=all`) |
| Weekly Deep Sweep | `0 1 * * 0` | 06:30 AM Sundays | `scheduled-weekly` (`--slot=weekly`) |

## Execution Tiers (`scheduleTier`)

- **`core`**: High-priority national portals (Treasury LK, World Bank notices/awards, ePMS plans, Health, Water Board).
- **`regional`**: Provincial councils, municipal councils, universities, and regional health directorates.
- **`weekly`**: Slower-changing or lower-frequency portals swept during the Sunday slot.
- **`cooldown`**: Sources encountering persistent cloud reachability issues (e.g., `promise-lk` 24 h cooldown).
- **`disabled`**: All non-`active` registry entries (`discovered`, `under-verification`, `restricted`, `manual-import-only`).

## Runtime Budgets & Reliability

- GitHub Actions job timeout: `timeout-minutes: 15`.
- Orchestrator soft budget: `--budget-ms=480000` (8 min) — remaining sources defer cleanly to the next run.
- Conditional HTTP caching (`source-http-cache.json`) skips unchanged pages via `ETag` / `Last-Modified` (`HTTP 304`).
- Dataset commit/push and Pages redeploy run only when `public/data` actually changes.
- Manual trigger: users with a session-only fine-grained GitHub PAT (`actions: write`) can dispatch `scheduled-sync.yml` from the **Universal Refresh Menu** inside the PWA.
