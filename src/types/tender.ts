export type SourceSystem = 'promise-lk' | 'treasury-lk' | 'worldbank-lk' | 'manual-import';

export type ProcurementGroup =
  | 'Goods'
  | 'Works'
  | 'Consulting Services'
  | 'Non-Consulting Services'
  | 'Mixed / Unspecified';

export type TenderStatus =
  | 'active'
  | 'closing-soon'
  | 'amended'
  | 'closed'
  | 'awarded'
  | 'cancelled'
  | 'unknown';

export interface EstimatedValue {
  amount: number | null;
  currency: string | null;
  raw: string | null;
}

export interface ContactInfo {
  name: string | null;
  organization: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
}

export interface TenderAttachment {
  id: string;
  title: string;
  url: string;
  mimeType: string | null;
  language: string | null;
  extractedExcerpt: string | null;
}

export interface TenderAmendment {
  detectedAt: string;
  field: string;
  previousValue: string | null;
  newValue: string | null;
  summary: string;
}

export interface TenderAiInsight {
  plainEnglishSummary: string;
  executiveSummary: string;
  keyCommercialRequirements: string[];
  potentialRisks: string[];
  documentChecklist: string[];
  clarificationQuestions: string[];
  citations: string[];
  generatedAt: string;
  generatedBy: string;
  sourceContentHash: string;
}

export interface TenderRecord {
  id: string;
  sourceId: string;
  sourceSystem: SourceSystem;
  sourceLabel: string;
  sourceUrl: string;
  referenceNumber: string | null;
  title: string;
  procuringEntity: string;
  description: string;
  publishedAt: string | null;
  openingAt: string | null;
  closingAt: string | null;
  procurementMethod: string | null;
  procurementGroup: ProcurementGroup;
  status: TenderStatus;
  category: string;
  cpvCodes: string[];
  location: string | null;
  district: string | null;
  fundingSource: string | null;
  estimatedValue: EstimatedValue;
  bidSecurity: string | null;
  documentFee: string | null;
  eligibilityCriteria: string[];
  contactInfo: ContactInfo;
  submissionRequirements: string | null;
  requiredDocuments: string[];
  attachments: TenderAttachment[];
  amendments: TenderAmendment[];
  firstSeenAt: string;
  lastSeenAt: string;
  lastVerifiedAt: string;
  contentHash: string;
  isNew: boolean;
  isAmended: boolean;
  isFixture: boolean;
  /** 'synced' = present in public GitHub dataset; 'local-only' = crawled/imported locally on device */
  syncState?: 'synced' | 'local-only';
  /** Execution channel that captured this record */
  crawlChannel?: 'cloud-actions' | 'mobile-capacitor' | 'mobile-pwa' | 'ios-shortcut' | 'windows-local' | 'manual-import';
  /** IDs of related tenders from other sources referring to the same procurement */
  crossSourceMatchIds?: string[];
  ai: TenderAiInsight | null;
}

export type CrawlExecutionMethod =
  | 'direct-pwa-cors'
  | 'android-native-capacitor'
  | 'windows-desktop-app'
  | 'macos-desktop-app'
  | 'ios-shortcut'
  | 'windows-local'
  | 'manual-fallback';

export type CrawlerState =
  | 'ready'
  | 'checking-compatibility'
  | 'connecting'
  | 'fetching-pages'
  | 'parsing'
  | 'processing-attachments'
  | 'validating'
  | 'completed'
  | 'partial-success'
  | 'unsupported-method'
  | 'connection-failure'
  | 'source-unavailable'
  | 'cancelled';

export type CrawlFailureCategory =
  | 'browser-unsupported'
  | 'network-connection'
  | 'source-unavailable'
  | 'parser-mismatch'
  | 'captcha-blocked'
  | 'cancelled';

export interface CrawlRunTelemetry {
  id: string;
  source: 'promise-lk';
  method: CrawlExecutionMethod;
  startedAt: string;
  completedAt: string | null;
  status: 'idle' | 'running' | 'success' | 'partial' | 'cancelled' | 'error';
  state?: CrawlerState;
  failureCategory?: CrawlFailureCategory | null;
  summaryMessage?: string;
  recommendedAction?: string;
  diagnostics?: string[];
  pagesProcessed: number;
  noticesDiscovered: number;
  newRecords: number;
  updatedRecords: number;
  duplicateRecords: number;
  attachmentsProcessed: number;
  warnings: string[];
  errors: string[];
  syncStatus: 'local-only' | 'published-pr' | 'published-main' | 'not-synced';
  pullRequestUrl?: string | null;
}

export interface GeminiChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  createdAt: string;
  modelUsed?: string;
  citedTenderIds?: string[];
  tokenEstimate?: number;
}

export interface SourceHealth {
  sourceSystem: SourceSystem;
  label: string;
  officialUrl: string;
  status: 'ok' | 'degraded' | 'unreachable' | 'skipped';
  lastAttemptedAt: string;
  lastSucceededAt: string | null;
  fetchedCount: number;
  newCount: number;
  updatedCount: number;
  errorMessage: string | null;
  notes: string;
}

export interface SyncRunEntry {
  runId: string;
  startedAt: string;
  completedAt: string;
  trigger: 'scheduled-morning' | 'scheduled-midday' | 'scheduled-evening' | 'manual';
  status: 'success' | 'partial' | 'failed';
  totalTenders: number;
  newTenders: number;
  updatedTenders: number;
  amendedTenders: number;
  aiSummarizedCount: number;
  durationMs: number;
  sourceSummaries: {
    sourceSystem: SourceSystem;
    status: SourceHealth['status'];
    fetchedCount: number;
    errorMessage: string | null;
  }[];
}

export interface SyncStatus {
  schemaVersion: string;
  timezone: 'Asia/Colombo';
  lastAttemptedAt: string;
  lastSuccessfulAt: string | null;
  nextScheduledColombo: string;
  scheduleSlotsColombo: ['08:00', '12:00', '18:00'];
  totals: {
    all: number;
    active: number;
    closingSoon: number;
    newRecent: number;
    amended: number;
    awarded: number;
    closed: number;
  };
  categories: Record<string, number>;
  sources: SourceHealth[];
  recentRuns: SyncRunEntry[];
}

export interface DigestEntry {
  id: string;
  slot: 'morning' | 'midday' | 'evening';
  slotLabel: string;
  dateColombo: string;
  generatedAt: string;
  summary: string;
  newTenderIds: string[];
  closingSoonIds: string[];
  amendedTenderIds: string[];
  stats: {
    totalActive: number;
    newCount: number;
    closingSoonCount: number;
    amendedCount: number;
  };
}

export interface AmendmentsFile {
  updatedAt: string;
  items: (TenderAmendment & {
    tenderId: string;
    tenderTitle: string;
    procuringEntity: string;
    referenceNumber: string | null;
  })[];
}

export interface TendersDataset {
  schemaVersion: string;
  generatedAt: string;
  sourceNotice: string;
  count: number;
  tenders: TenderRecord[];
}

// Local-only private user state (stored ONLY in IndexedDB / localStorage, NEVER pushed to GitHub)
export type WorkflowStage =
  | 'watching'
  | 'evaluating'
  | 'pursue'
  | 'preparing'
  | 'submitted'
  | 'no-bid';

export interface FollowUpTask {
  id: string;
  title: string;
  assignee: string;
  dueDate: string | null;
  done: boolean;
}

export interface UserTenderState {
  tenderId: string;
  saved: boolean;
  savedAt: string | null;
  stage: WorkflowStage;
  decision: 'undecided' | 'pursue' | 'investigate' | 'no-bid';
  decisionReason: string;
  assignee: string;
  notes: string;
  checklistCompleted: Record<string, boolean>;
  tasks: FollowUpTask[];
  updatedAt: string;
}

export interface BusinessProfile {
  id: string;
  name: string;
  industries: string[];
  productsAndServices: string[];
  districts: string[];
  maxContractValueLkr: number | null;
  minContractValueLkr: number | null;
  yearsExperience: number;
  certifications: string[];
  availableResources: string;
  excludedCategories: string[];
  isActive: boolean;
  updatedAt: string;
}

export type RelevanceRecommendation = 'Pursue' | 'Investigate' | 'Low Fit';

export interface RelevanceDimension {
  label: string;
  status: 'match' | 'partial' | 'unknown' | 'mismatch';
  detail: string;
}

export interface RelevanceEvaluation {
  score: number; // 0-100 deterministic fit index (NOT a win probability)
  recommendation: RelevanceRecommendation;
  profileName: string;
  matchedSignals: string[];
  missingInfo: string[];
  dimensions: RelevanceDimension[];
}
