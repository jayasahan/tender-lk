export type KnownSourceSystem =
  | 'promise-lk'
  | 'treasury-lk'
  | 'worldbank-lk'
  | 'worldbank-lk-awards'
  | 'epms-nprocom-plans'
  | 'gazette-lk'
  | 'health-gov-lk'
  | 'manual-import';

export type SourceSystem = KnownSourceSystem | (string & {});

export type NoticeType =
  | 'tender-ifb'
  | 'rfq'
  | 'rfp'
  | 'rfi'
  | 'eoi'
  | 'prequalification'
  | 'supplier-registration'
  | 'framework-agreement'
  | 'auction-disposal'
  | 'amendment'
  | 'cancellation'
  | 'contract-award'
  | 'planned-procurement'
  | 'general-notice';

export type SourceLifecycleState =
  | 'discovered'
  | 'under-verification'
  | 'active'
  | 'temporarily-unavailable'
  | 'stale'
  | 'restricted'
  | 'manual-import-only'
  | 'deprecated';

export type SourceCategory =
  | 'national-portal'
  | 'ministry'
  | 'department'
  | 'soe-statutory'
  | 'provincial-council'
  | 'district-secretariat'
  | 'local-authority'
  | 'university'
  | 'hospital-health'
  | 'bank-financial'
  | 'multilateral'
  | 'gazette'
  | 'newspaper'
  | 'corporate';

export type ExtractionMethod =
  | 'api-json'
  | 'rss-feed'
  | 'html-structured'
  | 'wp-rest-api'
  | 'pdf-text'
  | 'ocr-tesseract'
  | 'manual-import';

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
  ocrUsed?: boolean;
  extractionMethod?: ExtractionMethod;
}

export interface TenderAmendment {
  detectedAt: string;
  field: string;
  previousValue: string | null;
  newValue: string | null;
  summary: string;
}

export interface SourceCitation {
  sourceId: string;
  sourceLabel: string;
  sourceUrl: string;
  language?: string | null;
  seenAt: string;
}

export interface FieldConflict {
  field: string;
  values: { sourceId: string; value: string }[];
  detectedAt: string;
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

export type GeoConfidence =
  | 'verified-exact'
  | 'verified-locality'
  | 'verified-district'
  | 'inferred-district'
  | 'unknown';

export type LocationScope =
  | 'district'
  | 'multi-district'
  | 'province'
  | 'nationwide'
  | 'unknown';

export interface CriticalDateEntry {
  kind:
    | 'published'
    | 'pre-bid-meeting'
    | 'site-visit'
    | 'clarification-deadline'
    | 'bid-closing'
    | 'bid-opening'
    | 'validity-end'
    | 'document-sale-end'
    | 'amendment-notice';
  label: string;
  date: string; // ISO date or datetime
  rawText: string;
  mandatory: boolean | null; // null unless explicitly stated in source
  location?: string | null;
}

export interface CriticalDates {
  preBidMeetingAt: string | null;
  siteVisitAt: string | null;
  clarificationDeadlineAt: string | null;
  documentSaleEndAt: string | null;
  bidClosingAt: string | null;
  bidOpeningAt: string | null;
  validityDays: number | null;
  hasMandatorySiteVisit: boolean | null;
  entries: CriticalDateEntry[];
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
  /** v1.4 nationwide enrichment fields (optional for backwards compatibility) */
  noticeType?: NoticeType;
  province?: string | null;
  projectLocation?: string | null;
  officeLocation?: string | null;
  /** v1.5 rich geography & critical dates (optional for backwards compatibility) */
  districts?: string[];
  locationScope?: LocationScope;
  geoConfidence?: GeoConfidence;
  geoEvidence?: string | null;
  deliveryLocation?: string | null;
  submissionLocation?: string | null;
  siteVisitLocation?: string | null;
  criticalDates?: CriticalDates;
  hasMandatorySiteVisit?: boolean | null;
  languages?: ('English' | 'Sinhala' | 'Tamil')[];
  extractionMethod?: ExtractionMethod;
  extractionConfidence?: 'high' | 'medium' | 'low';
  ocrUsed?: boolean;
  sourceCitations?: SourceCitation[];
  fieldConflicts?: FieldConflict[];
  potentialDuplicateIds?: string[];
  linkedPlanId?: string | null;
  linkedAwardId?: string | null;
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
  /** v1.6 verified closing-date provenance & extraction review metadata */
  closingDateEvidence?: DateEvidence | null;
  closingTimeExplicit?: boolean;
  dateConflicts?: DateConflict[];
  extractionReviewFlags?: ExtractionReviewFlag[];
  ai: TenderAiInsight | null;
}

export interface PlannedProcurement {
  id: string;
  sourceId: string;
  sourceSystem: SourceSystem;
  sourceLabel: string;
  sourceUrl: string;
  procuringEntity: string;
  title: string;
  fiscalYear: string | null;
  planType: 'Master Procurement Plan' | 'Annual Procurement Plan' | 'General Procurement Notice' | 'Project Pipeline';
  category: string;
  province: string | null;
  district: string | null;
  estimatedBudget: EstimatedValue;
  expectedTimeline: string | null;
  documentUrl: string | null;
  summary: string;
  linkedTenderIds: string[];
  publishedAt: string | null;
  firstSeenAt: string;
  lastVerifiedAt: string;
  extractionMethod: ExtractionMethod;
  isFixture: boolean;
}

export interface ContractAward {
  id: string;
  sourceId: string;
  sourceSystem: SourceSystem;
  sourceLabel: string;
  sourceUrl: string;
  referenceNumber: string | null;
  title: string;
  procuringEntity: string;
  awardedSupplier: string | null;
  supplierCountry: string | null;
  awardValue: EstimatedValue;
  awardDate: string | null;
  publishedAt: string | null;
  procurementMethod: string | null;
  category: string;
  province: string | null;
  district: string | null;
  fundingSource: string | null;
  summary: string;
  linkedTenderId: string | null;
  firstSeenAt: string;
  lastVerifiedAt: string;
  isFixture: boolean;
}

export type ScheduleTier = 'core' | 'regional' | 'weekly' | 'cooldown' | 'disabled';

export interface SourceRegistryEntry {
  id: string;
  name: string;
  shortLabel: string;
  category: SourceCategory;
  officialWebsite: string;
  listingUrl: string;
  documentUrlPatterns: string[];
  province: string; // e.g. 'National / All Island' or one of the 9 provinces
  district: string | null;
  geographicCoverage: string;
  languages: ('English' | 'Sinhala' | 'Tamil')[];
  dataFormat: 'json-api' | 'rss' | 'html-table' | 'html-list' | 'wp-json' | 'pdf-index' | 'pdf-document' | 'spa' | 'mixed' | 'epaper';
  accessPolicy: string;
  robotsCheckedAt: string | null;
  crawlDelaySec: number;
  connectorType:
    | 'treasury-nextjs'
    | 'worldbank-notices'
    | 'worldbank-awards'
    | 'epms-plans'
    | 'gazette-pdf'
    | 'wp-rest-api'
    | 'html-table'
    | 'html-list'
    | 'ep-post-table'
    | 'doa-drive-ocr'
    | 'ceb-bounded'
    | 'embassy-table'
    | 'rda-json'
    | 'promise-cooldown'
    | 'manual-import'
    | 'backlog';
  connectorConfig?: Record<string, unknown>;
  priority: 'critical' | 'high' | 'medium' | 'low';
  scheduleTier: ScheduleTier;
  expectedFrequency: string;
  crawlIntervalHours: number;
  state: SourceLifecycleState;
  enabled: boolean;
  failureThreshold: number;
  provenanceNotes: string;
  knownLimitations: string | null;
}

export type SourceStatusClassification =
  | 'healthy'
  | 'degraded'
  | 'unreachable'
  | 'empty-upstream'
  | 'legitimate-empty'
  | 'restricted'
  | 'cooldown'
  | 'stale';

export interface SourceQualityMetrics {
  closingDateRate: number; // 0..1
  publishedDateRate: number; // 0..1
  districtSpecificityRate: number; // 0..1 (non-null non-HQ fallback)
  attachmentRate: number; // 0..1
  referenceNumberRate: number; // 0..1
  activeRecordRatio: number; // 0..1
  overallScore: number; // 0..100
  sampleSize: number;
  evaluatedAt: string;
}

export interface SourceRuntimeMetrics {
  id: string;
  name: string;
  shortLabel: string;
  category: SourceCategory;
  officialWebsite: string;
  listingUrl: string;
  province: string;
  district: string | null;
  state: SourceLifecycleState;
  enabled: boolean;
  scheduleTier: ScheduleTier;
  connectorType: SourceRegistryEntry['connectorType'];
  priority: SourceRegistryEntry['priority'];
  languages: ('English' | 'Sinhala' | 'Tamil')[];
  accessPolicy: string;
  knownLimitations: string | null;
  lastAttemptedAt: string | null;
  lastSucceededAt: string | null;
  consecutiveFailures: number;
  circuitState: 'closed' | 'open' | 'half-open';
  cooldownUntil: string | null;
  recordsActive: number;
  recordsTotal: number;
  recordsPlanned: number;
  recordsAwarded: number;
  httpStatus: number | null;
  failureKind:
    | 'none'
    | 'dns'
    | 'tcp-timeout'
    | 'tls-error'
    | 'http-4xx'
    | 'http-5xx'
    | 'rate-limited'
    | 'parse-error'
    | 'robots-disallowed'
    | 'cooldown'
    | 'empty-result';
  diagnostic: string | null;
  statusClassification?: SourceStatusClassification;
  extractedClosingRate?: number;
  quality?: SourceQualityMetrics;
}

export interface DistrictCoverageRow {
  district: string;
  province: string;
  registrySourcesCount: number;
  activeConnectorsCount: number;
  liveTenderCount: number;
  plannedCount: number;
  awardCount: number;
}

export interface ProvinceCoverageRow {
  province: string;
  code: string;
  priorityRegion: boolean;
  registrySourcesCount: number;
  activeConnectorsCount: number;
  liveTenderCount: number;
  plannedCount: number;
  awardCount: number;
  districts: DistrictCoverageRow[];
}

export interface SourceCoverageSnapshot {
  schemaVersion: string;
  generatedAt: string;
  totalRegistrySources: number;
  stateCounts: Record<SourceLifecycleState, number>;
  provincesWithLiveData: number;
  districtsWithLiveData: number;
  sources: SourceRuntimeMetrics[];
  provinces: ProvinceCoverageRow[];
  ocrCapabilities: {
    pdfParseAvailable: boolean;
    pdftotextAvailable: boolean;
    pdftoppmAvailable: boolean;
    tesseractAvailable: boolean;
    languages: string[];
  };
}

export interface SearchIndexItem {
  id: string;
  t: string; // title
  e: string; // procuringEntity
  c: string; // category
  p: string | null; // province
  d: string | null; // district
  s: TenderStatus;
  nt: NoticeType;
  src: string; // sourceSystem
  ref: string | null;
  cl: string | null; // closingAt
  pub: string | null; // publishedAt
  docs: number;
}

export interface PlannedDataset {
  schemaVersion: string;
  generatedAt: string;
  sourceNotice: string;
  count: number;
  items: PlannedProcurement[];
}

export interface AwardsDataset {
  schemaVersion: string;
  generatedAt: string;
  coverageNotice: string;
  count: number;
  items: ContractAward[];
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
  trigger: 'scheduled-morning' | 'scheduled-midday' | 'scheduled-evening' | 'scheduled-weekly' | 'manual';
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
    planned?: number;
    awards?: number;
    supplierRegistrations?: number;
    archived?: number;
  };
  registrySourceCount?: number;
  activeConnectorCount?: number;
  provincesWithLiveData?: number;
  districtsWithLiveData?: number;
  deadlineMetrics?: {
    submissionBearingTotal: number;
    submissionBearingWithClosingAt: number;
    submissionClosingRate: number;
    dateConflictsCount: number;
    reviewQueueCount: number;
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
export type LegacyWorkflowStage =
  | 'watching'
  | 'evaluating'
  | 'pursue'
  | 'preparing'
  | 'submitted'
  | 'no-bid';

export type WorkflowStage =
  | 'discovered'
  | 'reviewing'
  | 'shortlisted'
  | 'site-visit'
  | 'preparing-bid'
  | 'clarification-sent'
  | 'submitted'
  | 'won'
  | 'lost'
  | 'no-bid'
  | LegacyWorkflowStage;

export interface FollowUpTask {
  id: string;
  title: string;
  assignee: string;
  dueDate: string | null;
  done: boolean;
}

export interface SupplierQuote {
  id: string;
  supplierName: string;
  itemOrScope: string;
  amount: number | null;
  currency: string;
  quantity?: number | null;
  unit?: string;
  deliveryCharge?: number | null;
  additionalCosts?: number | null;
  leadTimeDays: number | null;
  warranty?: string;
  paymentTerms?: string;
  validityDate: string | null;
  notes: string;
  selected: boolean;
}

export interface ReminderSetting {
  leadHours: 24 | 72 | 168;
  enabled: boolean;
}

export interface ChecklistItemOverride {
  id: string;
  label: string;
  classification: 'verified-mandatory' | 'recommended';
  evidenceNote?: string;
  owner?: string;
  completed: boolean;
}

export interface PrivateExtractionCorrection {
  closingAt?: string | null;
  title?: string | null;
  referenceNumber?: string | null;
  district?: string | null;
  verifiedByUser: boolean;
  note: string;
  updatedAt: string;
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
  /** v1.5 private workflow extensions */
  supplierQuotes?: SupplierQuote[];
  reminderSettings?: ReminderSetting[];
  /** v1.6 personal Tender Inbox, checklist overrides & private review corrections */
  readAt?: string | null;
  readContentHash?: string | null;
  dismissed?: boolean;
  dismissedAt?: string | null;
  dismissedContentHash?: string | null;
  acknowledgedAmendmentCount?: number;
  manualChecklistItems?: ChecklistItemOverride[];
  privateCorrection?: PrivateExtractionCorrection | null;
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

// =========================================================================
// v1.5 Geographic Intelligence, Infrastructure, Logistics & Economics Types
// =========================================================================

export type InfrastructureCategory = 'commercial-port' | 'fishery-harbour' | 'airport';

export interface InfrastructureFacility {
  id: string;
  name: string;
  altNames: string[];
  category: InfrastructureCategory;
  subType: string;
  lat: number;
  lng: number;
  province: string;
  district: string;
  operationalStatus: 'operational' | 'limited' | 'domestic-only' | 'unknown';
  cargoCapable: boolean;
  services: string[];
  officialUrl: string;
  coordinateSource: string;
  verifiedAt: string;
  notes?: string;
}

export interface InfrastructureDataset {
  schemaVersion: string;
  generatedAt: string;
  attribution: string;
  facilities: InfrastructureFacility[];
}

export interface DistrictMapFeature {
  district: string;
  province: string;
  code: string;
  path: string;
  labelX: number;
  labelY: number;
  area: number;
  centroidLat: number;
  centroidLng: number;
}

export interface SriLankaMapDataset {
  schemaVersion: string;
  source: string;
  sourceId: string;
  license: string;
  attribution: string;
  boundaryYear: string;
  viewBox: { width: number; height: number };
  bbox?: { minLon: number; maxLon: number; minLat: number; maxLat: number };
  generatedAt: string;
  districts: DistrictMapFeature[];
}

export interface UserGeoPoint {
  id: string;
  label: string;
  kind: 'head-office' | 'warehouse' | 'supplier' | 'distribution';
  district: string;
  lat: number | null;
  lng: number | null;
  notes?: string;
}

export interface LogisticsProfile {
  locations: UserGeoPoint[];
  preferredPortIds: string[];
  defaultRatePerKmLkr: number | null;
  defaultVehicleCapacityTons: number | null;
  defaultReturnTrip: boolean;
  deliveryNotes: string;
  updatedAt: string;
}

export interface LogisticsScenario {
  id: string;
  name: string;
  originLabel: string;
  destinationLabel: string;
  oneWayRoadKm: number | null;
  returnTrip: boolean;
  ratePerKm: number | null;
  vehicleCapacityTons: number | null;
  cargoWeightTons: number | null;
  loadingCost: number | null;
  unloadingCost: number | null;
  tolls: number | null;
  handlingFees: number | null;
  currency: string;
}

export interface BidEconomicsCostItem {
  id: string;
  label: string;
  amount: number | null;
  category:
    | 'supply'
    | 'subcontractor'
    | 'labour'
    | 'transport'
    | 'insurance'
    | 'document-fee'
    | 'finance-cost'
    | 'overhead'
    | 'other';
  notes?: string;
}

export interface BidEconomicsScenario {
  id: string;
  name: string;
  proposedBidAmount: number | null;
  currency: string;
  costItems: BidEconomicsCostItem[];
  contingencyPct: number | null;
  taxPct: number | null; // Never auto-assumed; strictly user-entered
  /** Refundable securities tracked separately from expenses */
  bidSecurityAmount: number | null;
  performanceSecurityAmount: number | null;
  retentionAmount: number | null;
  securityCashflowDays: number | null;
  paymentDelayDays: number | null;
}

export interface BidEconomicsModel {
  tenderId: string;
  activeScenarioId: string;
  scenarios: BidEconomicsScenario[];
  updatedAt: string;
}

export interface SavedSearch {
  id: string;
  name: string;
  query: string;
  filters: Record<string, string | boolean>;
  createdAt: string;
}

export interface WatchedFilter {
  id: string;
  kind: 'district' | 'province' | 'institution' | 'category';
  value: string;
  createdAt: string;
}

export interface UserGeoOverride {
  tenderId: string;
  province: string | null;
  district: string | null;
  districts: string[];
  deliveryLocation: string | null;
  evidence: string;
  updatedAt: string;
}

export interface OpportunityDecisionBrief {
  tenderId: string;
  summary: string;
  fitRating: 'Strong Fit' | 'Moderate Fit' | 'Verify First' | 'Low Fit';
  keyRequirements: string[];
  eligibilityCheck: string[];
  commercialAndLogisticsRisks: string[];
  mandatoryDatesAndSiteVisit: string[];
  questionsForClarification: string[];
  recommendedNextStep: string;
  citations: string[];
  generatedAt: string;
  modelUsed: string;
  promptVersion: string;
  fromCache?: boolean;
}

export type DateExtractionMethod =
  | 'api-field'
  | 'html-table'
  | 'html-text'
  | 'detail-page'
  | 'pdf-text'
  | 'pdf-ocr'
  | 'sinhala-parse'
  | 'tamil-parse'
  | 'manual-private';

export interface DateEvidence {
  rawText: string;
  sourceUrl: string;
  documentId?: string | null;
  pageNumber?: number | null;
  method: DateExtractionMethod;
  confidence: 'high' | 'medium' | 'low';
  hasExplicitTime: boolean;
  verifiedAt: string;
}

export interface DateConflict {
  field: 'closingAt' | 'preBidMeetingAt' | 'siteVisitAt' | 'openingAt';
  candidates: { value: string; rawText: string; source: string }[];
  note: string;
}

export type ExtractionReviewFlag =
  | 'missing-closing-date'
  | 'unverified-closing-date'
  | 'date-conflict'
  | 'generic-title'
  | 'missing-reference'
  | 'low-confidence-ocr'
  | 'uncertain-geography'
  | 'potential-duplicate';

export interface TimelineEvent {
  id: string;
  timestamp: string | null;
  kind:
    | 'plan'
    | 'published'
    | 'discovered'
    | 'document'
    | 'clarification'
    | 'pre-bid'
    | 'site-visit'
    | 'amendment'
    | 'extension'
    | 'cancellation'
    | 'closing'
    | 'award';
  origin: 'official' | 'observation';
  title: string;
  detail?: string;
  previousValue?: string | null;
  newValue?: string | null;
  sourceLabel?: string;
  sourceUrl?: string | null;
}

export type ShareBriefFormat = 'quick' | 'executive' | 'assistant' | 'technical' | 'comparison';

export interface PersonalizationSignals {
  enabled: boolean;
  preferredCategories: Record<string, number>;
  preferredInstitutions: Record<string, number>;
  preferredDistricts: Record<string, number>;
  dismissedCategories: Record<string, number>;
  updatedAt: string;
}


