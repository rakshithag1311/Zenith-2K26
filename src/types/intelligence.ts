export type NavPageId =
  | 'overview'
  | 'employee-feedback'
  | 'issues'
  | 'emerging'
  | 'regional'
  | 'actions'
  | 'performance'
  | 'settings';

export type UserRole = 'customer' | 'employee' | 'manager';
export type SubmitterRole = 'customer' | 'employee' | 'imported' | 'unknown';

export type RegionId = 'all' | 'south' | 'west' | 'north' | 'east' | 'central';
export type StoreRegion = Exclude<RegionId, 'all'> | 'unassigned';

export type DateRangeId = '7d' | '14d' | '30d' | 'qtr';

export type FeedbackChannel =
  | 'Online Reviews'
  | 'App Ratings'
  | 'Staff WhatsApp Notes'
  | 'Call Centre';

export type Department =
  | 'Store Operations'
  | 'Supply Chain'
  | 'Merchandising'
  | 'Digital'
  | 'HR';

export type Severity = 'Critical' | 'High' | 'Medium' | 'Low';

export type LanguageCode =
  | 'English'
  | 'Hinglish'
  | 'Tamil (Transliterated)'
  | 'Marathi (Transliterated)';

export type ActionStatus =
  | 'Pending'
  | 'In Progress'
  | 'Resolved'
  | 'New'
  | 'Under Review'
  | 'Assigned'
  | 'Rejected';

export type PolicyFlag =
  | 'Safety'
  | 'Allergen'
  | 'Hygiene'
  | 'Staff Misconduct'
  | null;

export type EmailNotificationStatus = 'pending' | 'sent' | 'failed';

export interface EmailNotificationInfo {
  feedbackId: string;
  status: EmailNotificationStatus;
  department: string;
  recipientEmail?: string | null;
  recipientConfigured?: boolean;
  missingEnvVar?: string | null;
  provider?: string | null;
  error?: string | null;
  attempts?: number;
  sentAt?: string | null;
  duplicatePrevented?: boolean;
}

export interface SupportingFeedbackItem {
  id: string;
  sourceGroup: 'customer' | 'employee';
  sourceLabel: 'Customer' | 'Employee';
  sourceDetail: string;
  channel: FeedbackChannel;
  originalText: string;
  timestamp: string;
  date: string;
  severity: Severity;
  confidence: number;
  issueCategory: string;
  emailNotification?: EmailNotificationInfo | null;
}

export interface FeedbackEntry {
  id: string;
  timestamp: string;
  date: string; // YYYY-MM-DD
  channel: FeedbackChannel;
  submitterRole?: SubmitterRole;
  sourceType?: string;
  sourceGroup?: 'customer' | 'employee';
  sourceLabel?: 'Customer' | 'Employee';
  sourceDetail?: string;
  storeId: string;
  storeName: string;
  storeIdentificationRequired?: boolean;
  region: StoreRegion;
  language: LanguageCode;
  originalText: string;
  normalizedText: string;
  issueCategory: string;
  canonicalIssueId?: string;
  storeGroupKey?: string | null;
  department: Department;
  assignedDepartment?: Department | null;
  assignedOwner?: string;
  assignmentStatus?: 'Assigned' | 'Manual Review' | 'Not Actionable';
  actionId?: string | null;
  actionStatus?: ActionStatus | null;
  severity: Severity;
  combinedPriority?: Severity;
  combinedPriorityScore?: number;
  priorityRationale?: string;
  groupCustomerCount?: number;
  groupEmployeeCount?: number;
  groupTotalCount?: number;
  actionable: boolean;
  verified: boolean;
  confidence: number; // 0-100
  sentimentScore: number; // -1 to 1
  mergedIncidentId?: string;
  policyFlag?: PolicyFlag;
  emailNotification?: EmailNotificationInfo | null;
}

export interface IssueCategory {
  id: string;
  name: string;
  department: Department;
  reports: number;
  customerReports?: number;
  employeeReports?: number;
  uniqueStoreIncidents?: number;
  previousReports: number;
  affectedStores: number;
  severity: Severity;
  combinedPriority?: Severity;
  actionabilityPct: number;
  weeklyTrendPct: number;
  sparkline: number[];
  description: string;
  sampleStoreIds: string[];
  evidenceQuotes: {
    storeId: string;
    channel: FeedbackChannel;
    sourceLabel?: string;
    quote: string;
    normalized?: string;
    date: string;
  }[];
  policyMandatoryHigh?: boolean;
  severityBreakdown?: Record<Severity, number>;
  actionableCount?: number;
  nonActionableCount?: number;
}

export interface EmergingAlert {
  id: string;
  storeId: string;
  storeName: string;
  city: string;
  region: StoreRegion;
  issueName: string;
  previousWeekCount: number;
  currentWeekCount: number;
  increasePct: number;
  severity: Severity;
  combinedPriority?: Severity;
  combinedPriorityScore?: number;
  customerReportCount?: number;
  employeeReportCount?: number;
  status: 'Emerging' | 'Accelerating' | 'Escalated';
  anomalyScore: number; // 0-100
  firstDetectedDate: string;
  estimatedRisk: 'Severe Operational Risk' | 'Regulatory & Safety Risk' | 'Revenue & Churn Risk' | 'Localized Store Risk';
  suggestedDepartment: Department;
  escalationRecommendation: string;
  policyFlag: PolicyFlag;
  dailySeries: { day: string; reports: number; baseline: number }[];
  evidenceSnippets: {
    channel: FeedbackChannel;
    sourceLabel?: string;
    language: LanguageCode;
    original: string;
    normalized: string;
    timestamp: string;
  }[];
  mergedIncidentId?: string;
  routedActionId?: string;
  hasHistoricalBaseline?: boolean;
}

export interface DeduplicatedCluster {
  mergedIncidentId: string;
  canonicalIssue: string;
  storeId: string;
  storeName: string;
  region: StoreRegion;
  department: Department;
  severity: Severity;
  combinedPriority?: Severity;
  combinedPriorityScore?: number;
  priorityRationale?: string;
  customerReportCount?: number;
  employeeReportCount?: number;
  matchedCount: number;
  similarityConfidence: number;
  firstReportedAt: string;
  lastReportedAt: string;
  channels: FeedbackChannel[];
  sources: {
    id: string;
    channel: FeedbackChannel;
    reporterType: string;
    sourceDetail?: string;
    language: LanguageCode;
    originalText: string;
    normalizedText: string;
    timestamp: string;
    similarityToCanonical: number;
  }[];
}

export interface ActionItem {
  id: string;
  groupedActionIds?: string[];
  storeGroupKey?: string | null;
  issueTitle: string;
  description: string;
  storeId: string;
  storeName: string;
  storeIdentificationRequired?: boolean;
  region: StoreRegion;
  severity: Severity;
  combinedPriority?: Severity;
  combinedPriorityScore?: number;
  priorityRationale?: string;
  impactScope?: string;
  department: Department;
  assignedOwner: string;
  escalationStatus: 'Mandatory Escalation' | 'Escalated' | 'Standard Queue' | 'Verification Hold';
  status: ActionStatus;
  createdAt: string;
  updatedAt: string;
  latestReportedAt?: string;
  confidence: number;
  verified: boolean;
  policyFlag: PolicyFlag;
  mergedIncidentId?: string;
  customerReportCount?: number;
  employeeReportCount?: number;
  evidenceCount: number;
  evidenceSummary: string[];
  supportingFeedback?: SupportingFeedbackItem[];
  recommendedAction: string;
  reviewedBy?: string;
  resolutionNotes?: string;
  isManual?: boolean;
  feedbackId?: string | null;
  emailNotification?: EmailNotificationInfo | null;
}

export interface RegionalTopIssue {
  rank: number;
  issueName: string;
  description: string;
  evidenceQuote: string;
  evidenceSource: string;
  affectedStoreIds: string[];
  severity: Severity;
  trendPct: number;
  department: Department;
  recommendedNextAction: string;
}

export interface RegionalReport {
  regionId: Exclude<RegionId, 'all'>;
  regionName: string;
  regionalDirector: string;
  activeStores: number;
  feedbackVolume: number;
  wowVolumePct: number;
  sentimentIndex: number; // 0-100
  sentimentDelta: number;
  predictedRiskNext7d: 'Elevated' | 'Moderate' | 'Stable';
  executiveSummary: string;
  weeklyTrend?: {
    week: string;
    feedback: number;
    problems: number;
    urgent: number;
  }[];
  topIssues: RegionalTopIssue[];
}

export interface StoreMapNode {
  storeId: string;
  name: string;
  city: string;
  region: Exclude<RegionId, 'all'>;
  x: number; // 0-100 SVG coord
  y: number; // 0-100 SVG coord
  feedbackCount: number;
  sentimentScore: number; // 0-100
  predictedRiskDelta: number; // %
  emergingCount: number;
  topIssue: string;
  severity: Severity;
}

export interface SeededIncidentEval {
  id: string;
  incidentTitle: string;
  storeId: string;
  region: Exclude<RegionId, 'all'>;
  seededDate: string;
  detectedDate: string;
  leadTimeDays: number;
  channelsInjected: FeedbackChannel[];
  channelsMatched: number;
  dedupAccuracy: string;
  assignedSeverity: Severity;
  expectedSeverity: Severity;
  policyTriggered: string;
  outcome: 'Detected Early' | 'Detected On Time';
}

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  time: string;
  severity: Severity;
  targetPage: NavPageId;
  unread: boolean;
}
