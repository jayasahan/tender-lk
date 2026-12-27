# Personal Tender Inbox (`#/inbox`)

Tender LK v1.6 introduces a **Personal Tender Inbox** designed for calm, high-signal daily triage across Sri Lankan public procurement notices. All read, unread, dismissal, and acknowledgement state lives strictly in your browser (`localStorage` + IndexedDB) and is never pushed to the public repository.

## 1. First-Launch Baseline (`tender-lk-last-visit-at`)

To prevent alert fatigue on a brand-new installation, `initializeInboxBaseline()` in `src/lib/inboxEngine.ts` checks `localStorage['tender-lk-last-visit-at']`:

- **First launch**: Records `lastVisitAt = now` immediately so the user is **not** flooded with hundreds of false "new since last visit" alerts.
- **Returning visits**: Preserves the stored timestamp and highlights only tenders discovered (`firstSeenAt`) or materially amended (`amendments[].detectedAt`) after `lastVisitAt`.
- **Manual reset**: Users can click **Reset Visit Baseline** in the Inbox header to advance `lastVisitAt` to the current time.

## 2. Unread & Material-Amendment Resurfacing Rules

The pure function `isTenderUnread(tender, userState, lastVisitAt)` enforces deterministic, noise-free state transitions:

1. **Dismissed notices stay hidden** across all future syncs as long as their `contentHash` has not changed (`dismissedContentHash === tender.contentHash`).
2. **Material amendment resurfacing**: A previously read or dismissed notice automatically re-enters the Inbox with a **Material Amendment Resurfaced** badge **only** when:
   - `tender.amendments.length > (userState.acknowledgedAmendmentCount ?? 0)`, or
   - An amended notice's `contentHash` differs from `userState.readContentHash` / `userState.dismissedContentHash`.
3. **Never resurface unchanged records**: Routine crawler refreshes that re-verify an identical tender (`lastSeenAt` / `lastVerifiedAt` updated, `contentHash` unchanged) never mark a tender unread again.

## 3. Inbox Buckets

`classifyInboxBuckets(tenders, userStates, relevanceMap, lastVisitAt)` classifies all indexed tenders into 10 actionable buckets with `tabular-nums` counters:

| Bucket ID | Label | Inclusion Criteria |
| --- | --- | --- |
| `all-actionable` | Actionable | Union of `unread`, `updated`, `closing-soon`, and `shortlisted-amended` (excluding actively dismissed items) |
| `new-since-visit` | New Since Visit | `firstSeenAt > lastVisitAt` |
| `unread` | Unread | `isTenderUnread(tender, userState, lastVisitAt) === true` |
| `updated` | Updated | Amended notices (`isAmended`, `status === 'amended'`, or `amendments.length > 0`) |
| `relevant` | Relevant | Open notices with `Pursue` or `Investigate` profile fit (score ≥ 50) |
| `shortlisted-amended` | Shortlist Amended | Saved tenders that have amendments |
| `closing-soon` | Closing ≤ 7d | Open notices closing within 7 days |
| `upcoming-meetings` | Meetings & Visits | Open notices with a future `preBidMeetingAt` or `siteVisitAt` |
| `awaiting-decision` | Awaiting Decision | Saved tenders with `decision === 'undecided'` or `stage === 'reviewing'` |
| `dismissed` | Dismissed | Actively dismissed notices (not resurfaced by a new amendment) |

## 4. Triage Actions & Undo

- **Per-item actions**: Open Details, Mark Read / Mark Unread, Save / Saved, Dismiss / Restore, Source link, Share, and Ask Gemini (`.btn-ai`).
- **Bulk actions**: Select all visible items or individual checkboxes to bulk **Mark Read**, **Save**, **Dismiss**, or **Restore**.
- **Instant Undo**: Every single or bulk read/unread/dismiss/restore action captures the exact previous `UserTenderState` snapshot and renders an accessible Undo bar to revert immediately.

## 5. Spotlight Command Palette Integration

`src/lib/commandParser.ts` provides zero-latency local natural-language routing in `CommandPalette` (no AI API call required), supporting queries such as:
- `"New tenders"`, `"unread"`, `"inbox"` → `#/inbox`
- `"IT tenders in Galle"` → `#/explore?district=Galle&q=IT`
- `"Southern Province"` → `#/explore?province=Southern+Province`
- `"Closing this week"`, `"closing soon"` → `#/explore?status=closing-soon`
- `"Show amendments"` → `#/explore?status=amended`
- `"Saved tenders"`, `"shortlist"` → `#/saved`
- `"review queue"` → `#/review`
- `"calculator"`, `"logistics"` → `#/map`
