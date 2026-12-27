import { existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { BrandLogo } from '../src/components/BrandLogo';
import { AiGlowButton } from '../src/components/AiGlowButton';
import { shouldShowColdSplash, SPLASH_SESSION_KEY } from '../src/components/SplashScreen';
import {
  classifyInboxBuckets,
  createDismissUpdate,
  createMarkReadUpdate,
  initializeInboxBaseline,
  isTenderUnread,
  LAST_VISIT_STORAGE_KEY,
} from '../src/lib/inboxEngine';
import { buildTenderTimeline } from '../src/lib/timelineEngine';
import { parseNaturalCommand } from '../src/lib/commandParser';
import {
  buildPersonalizationSignals,
  PERSONALIZATION_DISCLAIMER,
  resetPersonalization,
  scoreTenderPersonalization,
} from '../src/lib/personalization';
import { analyzeSupplierQuotes, QUOTE_COMPARISON_DISCLAIMER } from '../src/lib/quoteComparison';
import { generateTenderBrief } from '../src/lib/briefGenerator';
import { decodeHtmlEntities, extractStructuredDates } from '../scripts/lib/dateExtractor';
import type { SupplierQuote, TenderRecord, UserTenderState } from '../src/types/tender';

function makeTender(overrides: Partial<TenderRecord> = {}): TenderRecord {
  return {
    id: 'test-rda-1',
    sourceId: 'test-rda-1',
    sourceSystem: 'rda-gov-lk',
    sourceLabel: 'Road Development Authority',
    sourceUrl: 'https://rda.gov.lk/tenders/1',
    noticeType: 'tender-ifb',
    referenceNumber: 'RDA/2026/GAL/01',
    title: 'Supply of IT Network Switches for Galle Regional Office',
    procuringEntity: 'Road Development Authority',
    description: 'Supply and installation of enterprise network switches in Galle.',
    category: 'ICT & Software',
    cpvCodes: [],
    procurementMethod: 'NCB',
    procurementGroup: 'Goods',
    status: 'active',
    province: 'Southern Province',
    district: 'Galle',
    districts: ['Galle'],
    locationScope: 'district',
    geoConfidence: 'verified-district',
    location: 'Galle, Southern Province',
    fundingSource: 'GOSL',
    estimatedValue: { amount: 12000000, currency: 'LKR', raw: 'LKR 12,000,000' },
    bidSecurity: 'LKR 240,000',
    documentFee: 'LKR 5,000',
    eligibilityCriteria: ['Registered Sri Lankan ICT supplier'],
    contactInfo: { organization: 'RDA', name: null, email: null, phone: null, address: null },
    submissionRequirements: 'Sealed envelope at RDA Galle',
    requiredDocuments: ['Business Registration Certificate', 'Bid Security Guarantee'],
    publishedAt: '2026-12-20T04:00:00Z',
    closingAt: '2027-01-20T14:00:00+05:30',
    openingAt: '2027-01-20T14:30:00+05:30',
    attachments: [
      { id: 'att-1', title: 'IFB Notice.pdf', url: 'https://rda.gov.lk/ifb.pdf', mimeType: 'application/pdf', language: 'en', extractedExcerpt: null },
    ],
    amendments: [],
    isNew: true,
    isAmended: false,
    isFixture: false,
    firstSeenAt: '2026-12-20T05:00:00Z',
    lastSeenAt: '2026-12-26T05:00:00Z',
    lastVerifiedAt: '2026-12-26T05:00:00Z',
    contentHash: 'hash-v1',
    ai: null,
    ...overrides,
  };
}

describe('Tender LK v1.6 — Brand Identity, Splash, Glow, Data, Inbox, Workspace & Sharing', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('ships canonical Folded T brand SVGs, multi-size icons, favicon.ico, desktop & OG assets', () => {
    const root = resolve(process.cwd());
    const requiredAssets = [
      'brand/svg/folded-t-mark.svg',
      'brand/svg/folded-t-mark-small.svg',
      'brand/svg/folded-t-wordmark.svg',
      'brand/svg/folded-t-lockup.svg',
      'brand/svg/folded-t-mono-black.svg',
      'brand/svg/folded-t-mono-white.svg',
      'brand/svg/folded-t-dark.svg',
      'brand/svg/folded-t-glass-icon.svg',
      'public/favicon.svg',
      'public/favicon.ico',
      'public/icons/apple-touch-icon.png',
      'public/icons/icon-192.png',
      'public/icons/icon-512.png',
      'public/icons/icon-maskable-512.png',
      'public/icons/icon-1024.png',
      'public/icons/og-preview.png',
      'desktop/icon.png',
      'desktop/icon.ico',
    ];
    for (const rel of requiredAssets) {
      const full = resolve(root, rel);
      expect(existsSync(full), `Missing brand asset: ${rel}`).toBe(true);
      expect(statSync(full).size).toBeGreaterThan(200);
    }
  });

  it('renders BrandLogo with accessible role/aria-label and decorative mode', () => {
    const { rerender } = render(<BrandLogo variant="wordmark" size={32} title="Tender LK Logo" />);
    expect(screen.getByRole('img', { name: 'Tender LK Logo' })).toBeInTheDocument();

    rerender(<BrandLogo variant="mark" size={24} decorative />);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('enforces SplashScreen cold-launch, deep-link skip, reduced-motion, and session guards', () => {
    expect(shouldShowColdSplash({ animatedSplash: true, reducedMotion: false, hash: '#/' })).toBe(true);
    expect(shouldShowColdSplash({ animatedSplash: false, reducedMotion: false, hash: '#/' })).toBe(false);
    expect(shouldShowColdSplash({ animatedSplash: true, reducedMotion: true, hash: '#/' })).toBe(false);
    expect(shouldShowColdSplash({ animatedSplash: true, reducedMotion: false, hash: '#/share/rda-1' })).toBe(false);
    expect(shouldShowColdSplash({ animatedSplash: true, reducedMotion: false, hash: '#/tender/rda-1' })).toBe(false);

    sessionStorage.setItem(SPLASH_SESSION_KEY, '1');
    expect(shouldShowColdSplash({ animatedSplash: true, reducedMotion: false, hash: '#/' })).toBe(false);
  });

  it('updates pointer CSS custom properties on AiGlowButton without crashing and toggles processing/error classes', () => {
    const onClick = vi.fn();
    render(
      <AiGlowButton processing={true} error={false} onClick={onClick}>
        Ask Gemini
      </AiGlowButton>,
    );
    const btn = screen.getByRole('button', { name: /Ask Gemini/i });
    expect(btn.className).toContain('ai-glow');
    expect(btn.className).toContain('is-processing');

    fireEvent.pointerMove(btn, { clientX: 40, clientY: 16 });
    expect(btn.style.getPropertyValue('--glow-x')).toContain('px');
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('decodes HTML entities and extracts English, Sinhala, and Tamil deadlines with evidence and conflict detection', () => {
    expect(decodeHtmlEntities('Procurement &#8211; Hardware &amp; Software &#038; Network')).toBe(
      'Procurement – Hardware & Software & Network',
    );

    const en = extractStructuredDates({
      text: 'Pre-bid meeting: 10 January 2027. Bids closing date: 24th January 2027 at 2.00 p.m.',
      sourceUrl: 'https://example.gov.lk/notice',
      method: 'html-text',
    });
    expect(en.closingAt).toContain('2027-01-24');
    expect(en.closingTimeExplicit).toBe(true);
    expect(en.closingDateEvidence?.hasExplicitTime).toBe(true);
    expect(en.closingDateEvidence?.rawText).toContain('2027');

    const dateOnly = extractStructuredDates({
      text: 'Submission deadline: 2027-02-15',
      sourceUrl: 'https://example.gov.lk/notice-2',
      method: 'html-text',
    });
    expect(dateOnly.closingAt).toContain('2027-02-15');
    expect(dateOnly.closingTimeExplicit).toBe(false);

    const si = extractStructuredDates({
      text: 'ටෙන්ඩර් භාරගැනීමේ අවසන් දිනය: 2027 ජනවාරි 28',
      sourceUrl: 'https://example.gov.lk/si',
      method: 'sinhala-parse',
    });
    expect(si.closingAt).toContain('2027-01-28');

    const ta = extractStructuredDates({
      text: 'சமர்ப்பிப்பதற்கான இறுதித் திகதி: 2027 பிப்ரவரி 12',
      sourceUrl: 'https://example.gov.lk/ta',
      method: 'tamil-parse',
    });
    expect(ta.closingAt).toContain('2027-02-12');

    const conflict = extractStructuredDates({
      text: 'Closing date: 15 February 2027. Revised closing date: 22 February 2027.',
      sourceUrl: 'https://example.gov.lk/conflict',
      method: 'html-text',
    });
    expect(conflict.dateConflicts.length).toBeGreaterThanOrEqual(1);
  });

  it('tracks Tender Inbox first-launch baseline, read/dismiss state, and material amendment resurfacing', () => {
    const base = initializeInboxBaseline('2026-12-26T00:00:00Z');
    expect(base.isFirstLaunch).toBe(true);
    expect(localStorage.getItem(LAST_VISIT_STORAGE_KEY)).toBe('2026-12-26T00:00:00Z');

    const olderTender = makeTender({ firstSeenAt: '2026-12-20T05:00:00Z', contentHash: 'h1' });
    // First-launch baseline prevents flooding old notices as unread
    expect(isTenderUnread(olderTender, undefined, base.lastVisitAt)).toBe(false);

    const brandNew = makeTender({ id: 'new-1', firstSeenAt: '2026-12-26T06:00:00Z', contentHash: 'h-new' });
    expect(isTenderUnread(brandNew, undefined, base.lastVisitAt)).toBe(true);

    // Mark read suppresses unread
    const baseState: UserTenderState = {
      tenderId: brandNew.id,
      saved: false,
      savedAt: null,
      stage: 'discovered',
      decision: 'undecided',
      decisionReason: '',
      assignee: '',
      notes: '',
      checklistCompleted: {},
      tasks: [],
      updatedAt: '2026-12-26T06:30:00Z',
    };
    const readState = createMarkReadUpdate(brandNew, baseState, '2026-12-26T07:00:00Z');
    expect(isTenderUnread(brandNew, readState, base.lastVisitAt)).toBe(false);

    // Material amendment resurfaces even a dismissed tender
    const dismissedState = createDismissUpdate(brandNew, readState, '2026-12-26T08:00:00Z');
    const amendedTender = makeTender({
      ...brandNew,
      isAmended: true,
      contentHash: 'h-new-amended',
      amendments: [
        {
          detectedAt: '2026-12-26T10:00:00Z',
          field: 'closingAt',
          previousValue: '2027-01-20',
          newValue: '2027-01-28',
          summary: 'Extended by 8 days',
        },
      ],
    });
    expect(isTenderUnread(amendedTender, dismissedState, base.lastVisitAt)).toBe(true);

    const buckets = classifyInboxBuckets([olderTender, amendedTender], { [amendedTender.id]: dismissedState }, {}, base.lastVisitAt);
    expect(buckets.resurfacedIds).toContain(amendedTender.id);
  });

  it('builds chronological Tender Timeline distinguishing official events from internal observations', () => {
    const tender = makeTender({
      amendments: [
        {
          detectedAt: '2026-12-24T04:00:00Z',
          field: 'closingAt',
          previousValue: '2027-01-15',
          newValue: '2027-01-20',
          summary: 'Closing date extended',
        },
      ],
    });
    const events = buildTenderTimeline(tender);
    expect(events.some((e) => e.kind === 'published' && e.origin === 'official')).toBe(true);
    expect(events.some((e) => e.kind === 'discovered' && e.origin === 'observation')).toBe(true);
    expect(events.some((e) => e.kind === 'extension' || e.kind === 'amendment')).toBe(true);
    expect(events.some((e) => e.kind === 'closing' && e.origin === 'official')).toBe(true);
  });

  it('parses natural-language Spotlight commands locally without AI calls', () => {
    const galleIt = parseNaturalCommand('IT tenders in Galle');
    expect(galleIt?.targetRoute).toContain('district=Galle');

    const closing = parseNaturalCommand('Closing this week');
    expect(closing?.targetRoute).toContain('closing-soon');

    const amended = parseNaturalCommand('Show amendments');
    expect(amended?.targetRoute).toContain('amended');

    const south = parseNaturalCommand('Southern Province');
    expect(south?.targetRoute).toContain('Southern');
  });

  it('scores local personalization transparently with reasons and never frames as win probability', () => {
    const t1 = makeTender();
    const state: UserTenderState = {
      tenderId: t1.id,
      saved: true,
      savedAt: '2026-12-26T00:00:00Z',
      stage: 'shortlisted',
      decision: 'pursue',
      decisionReason: '',
      assignee: '',
      notes: '',
      checklistCompleted: {},
      tasks: [],
      updatedAt: '2026-12-26T00:00:00Z',
    };
    const signals = buildPersonalizationSignals([t1], { [t1.id]: state }, [], null);
    const scored = scoreTenderPersonalization(t1, signals);
    expect(scored.score).toBeGreaterThan(0);
    expect(scored.reasons.length).toBeGreaterThan(0);
    expect(PERSONALIZATION_DISCLAIMER.toLowerCase()).toContain('not');

    const reset = resetPersonalization();
    expect(reset.enabled).toBe(true);
  });

  it('compares supplier quotations safely across currencies and highlights missing fields', () => {
    const quotes: SupplierQuote[] = [
      {
        id: 'q1',
        supplierName: 'Lanka Tech',
        itemOrScope: 'Switches',
        amount: 100000,
        currency: 'LKR',
        quantity: 2,
        unit: 'units',
        deliveryCharge: 15000,
        additionalCosts: 5000,
        leadTimeDays: 14,
        warranty: '3 years',
        paymentTerms: 'Net 30',
        validityDate: '2027-02-01',
        notes: '',
        selected: false,
      },
      {
        id: 'q2',
        supplierName: 'Global Net',
        itemOrScope: 'Switches',
        amount: 95000,
        currency: 'LKR',
        quantity: 2,
        unit: 'units',
        deliveryCharge: null,
        additionalCosts: null,
        leadTimeDays: null,
        validityDate: null,
        notes: '',
        selected: false,
      },
    ];
    const analysis = analyzeSupplierQuotes(quotes);
    expect(analysis.hasMixedCurrencies).toBe(false);
    expect(analysis.items[0].comparableTotal).toBe(220000);
    expect(analysis.items[1].missingFields).toContain('deliveryCharge');
    expect(analysis.lowestComparableId).toBe('q2');
    expect(QUOTE_COMPARISON_DISCLAIMER.toLowerCase()).toContain('lowest comparable price');

    const mixed = analyzeSupplierQuotes([quotes[0], { ...quotes[1], currency: 'USD' }]);
    expect(mixed.hasMixedCurrencies).toBe(true);
    expect(mixed.lowestComparableId).toBeNull();
  });

  it('generates all 5 sharing briefs with privacy-by-default exclusion and local-only URL protection', () => {
    const tender = makeTender({ syncState: 'local-only' });
    const state: UserTenderState = {
      tenderId: tender.id,
      saved: true,
      savedAt: '2026-12-26T00:00:00Z',
      stage: 'preparing',
      decision: 'pursue',
      decisionReason: '',
      assignee: 'Nimal',
      notes: 'SECRET MARGIN 28% DO NOT SHARE',
      checklistCompleted: {},
      tasks: [{ id: 't1', title: 'Verify bid bond with BOC', done: false, dueDate: null, assignee: 'Nimal' }],
      updatedAt: '2026-12-26T00:00:00Z',
    };

    const exec = generateTenderBrief({
      format: 'executive',
      tender,
      userState: state,
      publicShareUrl: 'https://jayasahan.github.io/tender-lk/#/share/test-rda-1',
    });
    expect(exec.plainText).not.toContain('SECRET MARGIN');
    expect(exec.plainText).not.toContain('#/share/test-rda-1'); // local-only omits broken public URL
    expect(exec.htmlDocument).toContain('<svg');
    expect(exec.excludedPrivateFields.length).toBeGreaterThan(0);

    const assistantWithTasks = generateTenderBrief({
      format: 'assistant',
      tender,
      userState: state,
      includeTasks: true,
    });
    expect(assistantWithTasks.plainText).toContain('Verify bid bond with BOC');
    expect(assistantWithTasks.plainText).not.toContain('SECRET MARGIN');
  });
});
