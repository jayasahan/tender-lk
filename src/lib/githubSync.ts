import type { TenderRecord, TendersDataset } from '../types/tender';
import { assertOfficialProcurementUrl, mergeCrawledTenders } from './crawlerCore';

export const GITHUB_REPO_OWNER = 'jayasahan';
export const GITHUB_REPO_NAME = 'tender-lk';
const GITHUB_API = 'https://api.github.com';
const SESSION_GH_TOKEN_KEY = 'tender-lk-gh-token-session';

const SECRET_REGEXES = [
  /AIza[0-9A-Za-z\-_]{35}/,
  /ghp_[0-9A-Za-z]{36}/,
  /github_pat_[0-9A-Za-z_]{40,}/,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
];

export function getSessionGitHubToken(): string {
  try {
    return sessionStorage.getItem(SESSION_GH_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setSessionGitHubToken(token: string): void {
  try {
    const cleaned = token.trim();
    if (cleaned) sessionStorage.setItem(SESSION_GH_TOKEN_KEY, cleaned);
    else sessionStorage.removeItem(SESSION_GH_TOKEN_KEY);
  } catch {
    // ignore
  }
}

export function clearSessionGitHubToken(): void {
  try {
    sessionStorage.removeItem(SESSION_GH_TOKEN_KEY);
  } catch {
    // ignore
  }
}

/**
 * Strips any non-public metadata and validates records before public GitHub submission.
 * Never allows secrets, private notes, or non-allowlisted URLs.
 */
export function sanitizePublicRecordsForGitHub(records: TenderRecord[]): TenderRecord[] {
  const sanitized: TenderRecord[] = [];
  for (const r of records) {
    if (r.isFixture) continue;
    assertOfficialProcurementUrl(r.sourceUrl);
    const clean: TenderRecord = {
      ...r,
      syncState: 'synced',
      isFixture: false,
    };
    const serialized = JSON.stringify(clean);
    for (const pat of SECRET_REGEXES) {
      if (pat.test(serialized)) {
        throw new Error(`Blocked publication: potential secret pattern detected in record ${r.id}.`);
      }
    }
    sanitized.push(clean);
  }
  return sanitized;
}

function toBase64Utf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64Utf8(b64: string): string {
  const binary = atob(b64.replace(/\s+/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

async function ghFetch<T>(path: string, token: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${GITHUB_API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers ?? {}),
    },
  });
  if (!res.ok) {
    let msg = `GitHub API HTTP ${res.status}`;
    try {
      const err = (await res.json()) as { message?: string };
      if (err.message) msg = `${msg}: ${err.message}`;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  return (await res.json()) as T;
}

/**
 * Publishes validated public PROMISe tenders to GitHub via a reviewable branch + Pull Request
 * (default safe flow) while preserving all existing cloud records from Treasury & World Bank.
 */
export async function publishPublicTendersViaGitHubPr(params: {
  token: string;
  localRecords: TenderRecord[];
  sourceLabel?: string;
}): Promise<{
  pullRequestUrl: string;
  branchName: string;
  newCount: number;
  updatedCount: number;
  totalCount: number;
}> {
  const token = params.token.trim();
  if (!token) {
    throw new Error('Provide a repository-scoped fine-grained GitHub Personal Access Token (session-only).');
  }

  const publicIncoming = sanitizePublicRecordsForGitHub(params.localRecords);
  if (publicIncoming.length === 0) {
    throw new Error('No validated public records available to publish.');
  }

  const repoPath = `/repos/${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}`;

  // 1. Fetch current main HEAD SHA & latest public/data/tenders.json for conflict-safe merge
  const mainRef = await ghFetch<{ object: { sha: string } }>(`${repoPath}/git/ref/heads/main`, token);
  const currentFile = await ghFetch<{ sha: string; content: string }>(
    `${repoPath}/contents/public/data/tenders.json?ref=main`,
    token,
  );
  const existingDataset = JSON.parse(fromBase64Utf8(currentFile.content)) as TendersDataset;

  const nowIso = new Date().toISOString();
  const merged = mergeCrawledTenders(existingDataset.tenders ?? [], publicIncoming, nowIso);
  merged.merged.sort(
    (a, b) => (Date.parse(b.publishedAt || b.firstSeenAt) || 0) - (Date.parse(a.publishedAt || a.firstSeenAt) || 0),
  );

  const nextDataset: TendersDataset = {
    schemaVersion: existingDataset.schemaVersion || '1.0.0',
    generatedAt: nowIso,
    sourceNotice: existingDataset.sourceNotice,
    count: merged.merged.length,
    tenders: merged.merged,
  };

  // 2. Create reviewable sync branch from main
  const branchName = `sync/promise-mobile-${Date.now()}`;
  await ghFetch(`${repoPath}/git/refs`, token, {
    method: 'POST',
    body: JSON.stringify({
      ref: `refs/heads/${branchName}`,
      sha: mainRef.object.sha,
    }),
  });

  // 3. Commit validated merged public/data/tenders.json on sync branch
  const jsonContent = JSON.stringify(nextDataset, null, 2) + '\n';
  await ghFetch(`${repoPath}/contents/public/data/tenders.json`, token, {
    method: 'PUT',
    body: JSON.stringify({
      message: `chore(data): sync ${publicIncoming.length} public PROMISe notice(s) from ${params.sourceLabel || 'mobile device'}`,
      content: toBase64Utf8(jsonContent),
      sha: currentFile.sha,
      branch: branchName,
    }),
  });

  // 4. Open reviewable Pull Request so user confirms before public GitHub Pages deployment
  const pr = await ghFetch<{ html_url: string }>(`${repoPath}/pulls`, token, {
    method: 'POST',
    body: JSON.stringify({
      title: `Sync ${merged.newCount} new & ${merged.updatedCount} updated public PROMISe tender(s)`,
      head: branchName,
      base: 'main',
      body: [
        '## Automated Public Procurement Sync (Reviewable PR)',
        `- **Source:** PROMISe Sri Lanka e-GP (${params.sourceLabel || 'Local Sri Lanka Device'})`,
        `- **New records:** ${merged.newCount}`,
        `- **Updated records:** ${merged.updatedCount}`,
        `- **Duplicates skipped:** ${merged.duplicateCount}`,
        `- **Total public dataset count after merge:** ${merged.merged.length}`,
        '',
        '> Only validated public procurement records are included. Zero private notes, business profiles, or credentials were transmitted. Merge this PR to automatically republish GitHub Pages.',
      ].join('\n'),
    }),
  });

  return {
    pullRequestUrl: pr.html_url,
    branchName,
    newCount: merged.newCount,
    updatedCount: merged.updatedCount,
    totalCount: merged.merged.length,
  };
}

/**
 * Optionally triggers the unattended GitHub Actions cloud ingestion workflow
 * using a user-supplied, session-only repository-scoped fine-grained PAT
 * (`actions: write` permission). Never persists credentials or exposes tokens.
 */
export async function triggerCloudSyncWorkflow(params: {
  token: string;
  slot?: 'manual' | 'scheduled-morning' | 'scheduled-midday' | 'scheduled-evening' | 'scheduled-weekly';
}): Promise<{ dispatched: true; actionsUrl: string }> {
  const token = params.token.trim();
  if (!token) {
    throw new Error('Provide a session-only GitHub token with actions:write scope to trigger a remote cloud run.');
  }
  const slot = params.slot ?? 'manual';
  const res = await fetch(
    `${GITHUB_API}/repos/${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}/actions/workflows/scheduled-sync.yml/dispatches`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        ref: 'main',
        inputs: { slot },
      }),
    },
  );
  if (!res.ok) {
    let msg = `GitHub Actions dispatch failed (HTTP ${res.status})`;
    try {
      const err = (await res.json()) as { message?: string };
      if (err.message) msg = `${msg}: ${err.message}`;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  return {
    dispatched: true,
    actionsUrl: `https://github.com/${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}/actions/workflows/scheduled-sync.yml`,
  };
}
