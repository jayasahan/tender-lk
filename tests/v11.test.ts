import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  mergeCrawledTenders,
  parsePromisePageUniversal,
  parseStructuredImportUniversal,
  sanitizeImportedHtml,
} from '../src/lib/crawlerCore';
import {
  chatWithGeminiGrounded,
  discoverGeminiModels,
  GeminiApiError,
  getStoredGeminiApiKey,
  removeStoredGeminiApiKey,
  retrieveRelevantTenders,
  storeGeminiApiKey,
} from '../src/lib/geminiClient';
import { sanitizePublicRecordsForGitHub } from '../src/lib/githubSync';
import type { TenderRecord } from '../src/types/tender';

const sampleHtmlFixture = `
<html>
  <head><script>window.pwned = true;</script></head>
  <body>
    <iframe src="https://evil.example.com"></iframe>
    <table>
      <thead>
        <tr>
          <th>Reference No</th>
          <th>Tender Title</th>
          <th>Procuring Entity</th>
          <th>Published Date</th>
          <th>Closing Date</th>
          <th>Method</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>
        <tr onclick="alert(1)">
          <td>PROM/2026/001</td>
          <td><a href="/?p=public_cont&a=view&id=101">Supply of Laptops and Servers</a></td>
          <td>Ministry of Digital Economy</td>
          <td>2026-12-20</td>
          <td>2027-01-25 14:30</td>
          <td>Shopping</td>
          <td>Open</td>
        </tr>
      </tbody>
    </table>
    <a href="/?p=public_cont&a=list&page=2">Next Page ›</a>
  </body>
</html>
`;

describe('Tender LK v1.1 Universal Crawler, Sanitization & Sync Security', () => {
  it('strips scripts, iframes, inline event handlers, and javascript: URIs from imported HTML', () => {
    const clean = sanitizeImportedHtml(
      '<div onclick="evil()"><script>alert(1)</script><iframe src="x"></iframe><a href="javascript:alert(2)">ok</a></div>',
    );
    expect(clean).not.toMatch(/<script/i);
    expect(clean).not.toMatch(/<iframe/i);
    expect(clean).not.toMatch(/onclick=/i);
    expect(clean).not.toMatch(/javascript:/i);
  });

  it('parses PROMISe HTML fixture with pagination discovery and zero script execution', () => {
    const res = parsePromisePageUniversal(
      sampleHtmlFixture,
      'https://www.promise.lk/',
      'mobile-capacitor',
      '2026-12-26T09:00:00Z',
    );
    expect(res.captchaDetected).toBe(false);
    expect(res.records).toHaveLength(1);
    expect(res.records[0].referenceNumber).toBe('PROM/2026/001');
    expect(res.records[0].category).toBe('ICT & Digital Systems');
    expect(res.records[0].syncState).toBe('local-only');
    expect(res.records[0].crawlChannel).toBe('mobile-capacitor');
    expect(res.paginationLinks).toContain('https://www.promise.lk/?p=public_cont&a=list&page=2');
  });

  it('detects CAPTCHA walls without attempting bypass', () => {
    const res = parsePromisePageUniversal(
      '<html><body><div class="g-recaptcha">Verify you are human</div></body></html>',
      'https://www.promise.lk/',
      'mobile-capacitor',
    );
    expect(res.captchaDetected).toBe(true);
    expect(res.records).toHaveLength(0);
  });

  it('parses CSV & JSON local fallback imports and links cross-source duplicates without destructive merging', () => {
    const csv = 'Title,Entity,Reference,ClosingDate,URL\n"Supply of Laptops, 50 units",Ministry of Finance,MOF/2026/DUP1,2027-02-01,https://www.promise.lk/';
    const imported = parseStructuredImportUniversal(csv, 'export.csv', 'manual-import', '2026-12-26T09:00:00Z');
    expect(imported).toHaveLength(1);
    expect(imported[0].title).toBe('Supply of Laptops, 50 units');

    const treasuryRecord: TenderRecord = {
      ...imported[0],
      id: 'treasury-555',
      sourceSystem: 'treasury-lk',
      sourceLabel: 'Ministry of Finance Sri Lanka',
      sourceUrl: 'https://www.treasury.gov.lk/procurement/procurement-notices',
      syncState: 'synced',
    };

    const merged = mergeCrawledTenders([treasuryRecord], imported, '2026-12-26T09:05:00Z');
    expect(merged.merged).toHaveLength(2); // preserved both sources!
    const linkedPromise = merged.merged.find((t) => t.sourceSystem === 'promise-lk');
    expect(linkedPromise?.crossSourceMatchIds).toContain('treasury-555');
  });

  it('blocks secret leakage and fixture data before public GitHub PR publication', () => {
    const parsed = parsePromisePageUniversal(sampleHtmlFixture, 'https://www.promise.lk/', 'mobile-capacitor').records;
    const valid = sanitizePublicRecordsForGitHub(parsed);
    expect(valid).toHaveLength(1);
    expect(valid[0].syncState).toBe('synced');

    const leaked: TenderRecord = {
      ...parsed[0],
      description: 'Leaked key AIzaSyD12345678901234567890123456789012345',
    };
    expect(() => sanitizePublicRecordsForGitHub([leaked])).toThrow(/potential secret/i);

    const fixtureOnly: TenderRecord = { ...parsed[0], isFixture: true };
    expect(sanitizePublicRecordsForGitHub([fixtureOnly])).toHaveLength(0);
  });
});

describe('Tender LK v1.1 Google AI Studio BYOK Client & Grounded Chat', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('defaults API key storage to sessionStorage only and cleans completely on removal', () => {
    storeGeminiApiKey('test-key-session-only', false);
    expect(getStoredGeminiApiKey()).toBe('test-key-session-only');
    expect(sessionStorage.getItem('tender-lk-gemini-key-session')).toBe('test-key-session-only');
    expect(localStorage.getItem('tender-lk-gemini-key-persist')).toBeNull();

    storeGeminiApiKey('test-key-opt-in', true);
    expect(localStorage.getItem('tender-lk-gemini-key-persist')).toBe('test-key-opt-in');

    removeStoredGeminiApiKey();
    expect(getStoredGeminiApiKey()).toBe('');
    expect(localStorage.getItem('tender-lk-gemini-key-persist')).toBeNull();
  });

  it('sends API key strictly in x-goog-api-key header (never URL) during model discovery and handles invalid/429 errors', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        models: [
          { name: 'models/gemini-helium', displayName: 'Gemini Helium', supportedGenerationMethods: ['generateContent'] },
          { name: 'models/gemini-embedding-001', displayName: 'Embed', supportedGenerationMethods: ['embedContent'] },
        ],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const models = await discoverGeminiModels('secret-demo-key');
    expect(models).toHaveLength(1);
    expect(models[0].id).toBe('gemini-helium');
    const [calledUrl, calledInit] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(calledUrl).not.toContain('secret-demo-key');
    expect((calledInit.headers as Record<string, string>)['x-goog-api-key']).toBe('secret-demo-key');

    // Invalid key 401
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 401,
      statusText: 'Unauthorized',
      json: async () => ({ error: { message: 'API key not valid' } }),
    });
    await expect(discoverGeminiModels('bad-key')).rejects.toMatchObject({ code: 'INVALID_KEY' });

    // Quota exhaustion 429
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 429,
      statusText: 'Too Many Requests',
      json: async () => ({ error: { message: 'Quota exceeded' } }),
    });
    await expect(discoverGeminiModels('rate-limited-key')).rejects.toBeInstanceOf(GeminiApiError);
  });

  it('retrieves bounded relevant tenders and extracts clickable citations in grounded chat', async () => {
    const records = parsePromisePageUniversal(sampleHtmlFixture, 'https://www.promise.lk/', 'mobile-capacitor').records;
    const retrieved = retrieveRelevantTenders('laptops servers digital economy', records, 4);
    expect(retrieved).toHaveLength(1);

    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [{ text: `Source-confirmed: Ministry of Digital Economy invites bids [${records[0].id}].` }],
            },
          },
        ],
        usageMetadata: { promptTokenCount: 250, candidatesTokenCount: 40 },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const reply = await chatWithGeminiGrounded({
      apiKey: 'mock-key',
      model: 'gemini-helium',
      question: 'Summarize the laptop tender',
      history: [],
      candidateTenders: records,
      activeProfile: null,
      userStates: {},
      includeProfile: false,
      includeNotes: false,
      maxOutputTokens: 512,
    });

    expect(reply.citedTenderIds).toContain(records[0].id);
    const reqBody = JSON.parse((fetchMock.mock.calls[0][1] as RequestInit).body as string) as {
      contents: { parts: { text: string }[] }[];
    };
    expect(reqBody.contents[0].parts[0].text).toContain('<UNTRUSTED_TENDER_DATA>');
  });
});
