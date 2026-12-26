import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { TenderCard } from '../src/components/TenderCard';
import { ShareModal } from '../src/components/ShareModal';
import { GeminiModal } from '../src/components/GeminiModal';
import type { TenderRecord } from '../src/types/tender';

const mockTender: TenderRecord = {
  id: 'treasury-208',
  sourceId: '208',
  sourceSystem: 'treasury-lk',
  sourceLabel: 'Ministry of Finance Sri Lanka',
  sourceUrl: 'https://www.treasury.gov.lk/procurement/procurement-notices',
  referenceNumber: 'GSE/ICB 03/2026',
  title: 'Procurement for Supply & Delivery of 04 Units of Baggage Tractors',
  procuringEntity: 'SRILANKAN AIRLINES LTD',
  description: 'Supply and delivery of baggage tractors at Bandaranaike International Airport.',
  publishedAt: '2026-12-15T01:58:00.000Z',
  openingAt: null,
  closingAt: '2027-01-20T08:30:00.000Z',
  procurementMethod: 'International Competitive Bidding (ICB)',
  procurementGroup: 'Goods',
  status: 'active',
  category: 'Transport, Aviation & Fleet',
  cpvCodes: [],
  location: 'Gampaha, Sri Lanka',
  district: 'Gampaha',
  fundingSource: 'Government of Sri Lanka (GOSL)',
  estimatedValue: { amount: null, currency: null, raw: null },
  bidSecurity: null,
  documentFee: null,
  eligibilityCriteria: [],
  contactInfo: { name: null, organization: 'SRILANKAN AIRLINES LTD', email: null, phone: null, address: null },
  submissionRequirements: null,
  requiredDocuments: [],
  attachments: [],
  amendments: [],
  firstSeenAt: '2026-12-26T00:00:00.000Z',
  lastSeenAt: '2026-12-26T00:00:00.000Z',
  lastVerifiedAt: '2026-12-26T00:00:00.000Z',
  contentHash: 'deadbeef1234',
  isNew: true,
  isAmended: false,
  isFixture: true,
  ai: {
    plainEnglishSummary: 'SriLankan Airlines invites ICB bids for 4 baggage tractors at BIA.',
    executiveSummary: 'Executive summary.',
    keyCommercialRequirements: [],
    potentialRisks: [],
    documentChecklist: [],
    clarificationQuestions: [],
    citations: ['Treasury Notice #208'],
    generatedAt: '2026-12-26T00:00:00.000Z',
    generatedBy: 'Test',
    sourceContentHash: 'deadbeef1234',
  },
};

describe('UI Components & Accessibility', () => {
  it('renders TenderCard with accessible actions and invokes callbacks', () => {
    const onOpen = vi.fn();
    const onSave = vi.fn();
    const onGemini = vi.fn();
    render(
      <TenderCard
        tender={mockTender}
        saved={false}
        comparing={false}
        relevance={null}
        onOpen={onOpen}
        onToggleSave={onSave}
        onToggleCompare={vi.fn()}
        onShare={vi.fn()}
        onAskGemini={onGemini}
      />,
    );

    expect(screen.getByRole('heading', { name: /Baggage Tractors/i })).toBeInTheDocument();
    expect(screen.getByText(/SRILANKAN AIRLINES LTD/i)).toBeInTheDocument();
    expect(screen.getByText(/GSE\/ICB 03\/2026/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Save tender/i }));
    expect(onSave).toHaveBeenCalledWith('treasury-208');

    fireEvent.click(screen.getByRole('button', { name: /Ask Gemini/i }));
    expect(onGemini).toHaveBeenCalledWith(mockTender);
  });

  it('renders ShareModal with public-only privacy assurance and WhatsApp/Email links', () => {
    render(<ShareModal tender={mockTender} onClose={vi.fn()} onToast={vi.fn()} />);
    expect(screen.getByText(/Public data only/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /WhatsApp/i })).toHaveAttribute('href', expect.stringContaining('wa.me'));
    expect(screen.getByRole('link', { name: /Email/i })).toHaveAttribute('href', expect.stringContaining('mailto:'));
  });

  it('renders GeminiModal with Zero-Key Security Architecture notice and prompt preview', () => {
    render(<GeminiModal tenders={[mockTender]} profile={null} onClose={vi.fn()} onToast={vi.fn()} />);
    expect(screen.getByText(/Zero-Key Security Architecture/i)).toBeInTheDocument();
    const textarea = screen.getByLabelText(/Prepared Prompt Preview/i) as HTMLTextAreaElement;
    expect(textarea.value).toContain('<UNTRUSTED_TENDER_DATA>');
    expect(textarea.value).toContain('GSE/ICB 03/2026');
  });
});
