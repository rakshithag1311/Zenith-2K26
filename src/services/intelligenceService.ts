import { useEffect, useState } from 'react';
import {
  CATEGORY_EVAL_PERFORMANCE,
  CONFUSION_MATRIX_SEVERITY,
  ISSUE_CATEGORIES,
  MODEL_EVAL_SUMMARY,
  REGIONAL_REPORTS,
  REGIONAL_SENTIMENT_HEATMAP,
  SEEDED_INCIDENTS_EVAL,
  STORE_MAP_NODES,
} from '../data/mockIntelligenceData';
import { supabase } from '../lib/supabaseClient';
export { fetchCanonicalStores, type CanonicalStoreOption } from './supabaseDataService';
import {
  fetchUserRecordsFromSupabaseDirect,
  RawSupabaseUserRecords,
  savePredictionToSupabaseDirect,
} from './supabaseDataService';
import {
  ActionItem,
  ActionStatus,
  DateRangeId,
  DeduplicatedCluster,
  Department,
  EmailNotificationInfo,
  EmergingAlert,
  FeedbackChannel,
  FeedbackEntry,
  IssueCategory,
  RegionalReport,
  RegionId,
  Severity,
  StoreMapNode,
} from '../types/intelligence';

export interface WeeklyTrendPoint {
  week: string;
  issues: number | null;
  highSeverity: number | null;
  sentiment: number;
  forecast: number | null;
}

export interface ChannelMetric {
  channel: string;
  count: number;
  share: number;
  actionablePct: number;
  color: string;
}

export interface DepartmentMetric {
  department: Department;
  issues: number;
  highSeverity: number;
  actionablePct: number;
  avgResolutionHrs: number;
}

export interface SeverityMetric {
  severity: string;
  count: number;
  share: number;
  wowDelta: number;
  color: string;
}

export interface OverviewMetricsResponse {
  dataSourceMode: 'user_supabase' | 'error';
  isNewUser?: boolean;
  totalFeedback: number;
  totalFeedbackDeltaPct: number;
  customerFeedbackCount?: number;
  employeeFeedbackCount?: number;
  rawIssueReports?: number;
  issuesDetected: number;
  issuesDetectedDeltaPct: number;
  highSeverityIssues: number;
  highSeverityDeltaPct: number;
  actionablePct: number;
  actionableDeltaPts: number;
  emergingIssues: number;
  emergingDeltaCount: number;
  escalationsThisWeek: number;
  escalationsDeltaPct: number;
  channels: ChannelMetric[];
  departments: DepartmentMetric[];
  severityBreakdown: SeverityMetric[];
  weeklyTrend: WeeklyTrendPoint[];
}

export interface UserDashboardBundle {
  userId: string | null;
  isNewUser: boolean;
  bundleLoading: boolean;
  error: string | null;
  emergingAlerts: EmergingAlert[];
  deduplicatedClusters: DeduplicatedCluster[];
  feedbackEntries: FeedbackEntry[];
  issueCategories: IssueCategory[];
  actionItems: ActionItem[];
}

export interface HeatmapRow {
  theme: string;
  department: Department;
  cells: Record<
    Exclude<RegionId, 'all'>,
    { riskScore: number; sentiment: number; volume: number; predDelta: string }
  >;
}

export interface SharedRegionalReportsBundle {
  loading: boolean;
  error: string | null;
  scope: string;
  regionalReports: Partial<Record<Exclude<RegionId, 'all'>, RegionalReport>>;
  storeMapNodes: StoreMapNode[];
  regionalHeatmap: HeatmapRow[];
}

export interface RealIncidentEvalItem {
  id: string;
  incidentTitle: string;
  storeId: string;
  storeName: string;
  region: string;
  seededDate: string;
  naiveDate: string;
  detectedDate: string;
  leadWeeks: number;
  incidentScore: number;
  validFlags: number;
  rejectedFlags: number;
}

export interface EvalSummaryPayload {
  evaluationDataset: string;
  evaluatedAt: string;
  issueClassificationAccuracy: number;
  issueMacroF1?: number;
  severityClassificationAccuracy: number;
  severityWeightedF1?: number;
  actionabilityPredictionAccuracy: number;
  actionablePrecision?: number;
  actionableRecall?: number;
  trueActionableEscalations: number;
  totalEscalations: number;
  escalationPrecision: number;
  emergingDetectionLeadTimeDays: number;
  baselineManualLeadTimeDays: number;
  primaryScore?: number;
  livePredictionsCount?: number;
  userSubmissionsCount?: number;
}

export interface CategoryEvalRow {
  category: string;
  precision: number;
  recall: number;
  f1: number;
  support: number;
}

export interface SharedReferenceBundle {
  loading: boolean;
  error: string | null;
  evalSummary: EvalSummaryPayload | null;
  confusionMatrixSeverity: { labels: string[]; matrix: number[][] } | null;
  categoryEvalPerformance: CategoryEvalRow[];
  realIncidentsEval: RealIncidentEvalItem[];
  storeMapNodes: StoreMapNode[];
  taxonomyCategories: IssueCategory[];
}

export interface LivePredictResponse {
  outcome_status?: 'recognised' | 'new_retail_review' | 'uncertain' | 'irrelevant';
  outcome_message?: string | null;
  issue_type_id?: string;
  issue_name?: string;
  owner_function?: string;
  department?: string;
  severity?: string;
  actionable?: number;
  confidence?: number;
  is_low_confidence?: boolean;
  suggested_issue_type_id?: string | null;
  suggested_issue_name?: string | null;
  escalation_rule?: string;
  resolved_store_id?: string | null;
  store_name?: string | null;
  store_identification_required?: boolean;
  resolved_region?: string | null;
  canonical_issue_id?: string | null;
  store_group_key?: string | null;
  customer_safe?: boolean;
  confirmation_message?: string;
  emailRouted?: boolean;
  submitter_role?: string;
  source_type?: string;
  source_group?: 'customer' | 'employee';
  source_label?: 'Customer' | 'Employee';
  savedToSupabase?: boolean;
  queuedForStoreSync?: boolean;
  storageError?: string | null;
  supabaseIds?: {
    feedback_id: string;
    prediction_id: string;
    action_id?: string | null;
  } | null;
  emailNotification?: EmailNotificationInfo | null;
}

export interface TaxonomyItem {
  issueTypeId: string;
  name: string;
  description: string;
  department: Department;
  severityFloor: string;
}

export interface DepartmentEmailConfigItem {
  department: Department | string;
  envVar: string;
  directConfigured: boolean;
  configured: boolean;
  email?: string;
}

export interface EmailConfigStatusResponse {
  provider: string;
  senderConfigured: boolean;
  usingResendOnboardingSender?: boolean;
  fromEmail?: string;
  apiKeyConfigured: boolean;
  smtpConfigured?: boolean;
  testMode: boolean;
  testRecipientConfigured: boolean;
  testEmail?: string;
  departments: DepartmentEmailConfigItem[];
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api/v1';

const EMPTY_OVERVIEW: OverviewMetricsResponse = {
  dataSourceMode: 'user_supabase',
  isNewUser: true,
  totalFeedback: 0,
  totalFeedbackDeltaPct: 0,
  issuesDetected: 0,
  issuesDetectedDeltaPct: 0,
  highSeverityIssues: 0,
  highSeverityDeltaPct: 0,
  actionablePct: 0,
  actionableDeltaPts: 0,
  emergingIssues: 0,
  emergingDeltaCount: 0,
  escalationsThisWeek: 0,
  escalationsDeltaPct: 0,
  channels: [],
  departments: [],
  severityBreakdown: [],
  weeklyTrend: [],
};

const EMPTY_USER_BUNDLE: UserDashboardBundle = {
  userId: null,
  isNewUser: true,
  bundleLoading: false,
  error: null,
  emergingAlerts: [],
  deduplicatedClusters: [],
  feedbackEntries: [],
  issueCategories: [],
  actionItems: [],
};

let cachedUserId: string | null = null;
let cachedUserBundle: UserDashboardBundle | null = null;
let cachedRegionalUserId: string | null = null;
let cachedRegionalBundle: SharedRegionalReportsBundle | null = null;
let cachedReferenceUserId: string | null = null;
let cachedReferenceBundle: SharedReferenceBundle | null = null;

let inFlightDashboard: { userId: string; promise: Promise<UserDashboardBundle> } | null = null;
let inFlightRegional: { userId: string; promise: Promise<SharedRegionalReportsBundle> } | null = null;
let inFlightReference: { userId: string; promise: Promise<SharedReferenceBundle> } | null = null;
const inFlightOverview = new Map<string, Promise<OverviewMetricsResponse>>();

const dashboardSubscribers = new Set<(b: UserDashboardBundle) => void>();
let globalRefreshListenerBound = false;

function notifyDashboardSubscribers(bundle: UserDashboardBundle) {
  dashboardSubscribers.forEach((cb) => cb(bundle));
}

function ensureGlobalRefreshListener() {
  if (globalRefreshListenerBound || typeof window === 'undefined') return;
  globalRefreshListenerBound = true;
  window.addEventListener('pulseiq:supabase-updated', () => {
    void fetchUserDashboardBundle(true);
  });
}

export function clearIntelligenceCache(): void {
  cachedUserId = null;
  cachedUserBundle = null;
  cachedRegionalUserId = null;
  cachedRegionalBundle = null;
  cachedReferenceUserId = null;
  cachedReferenceBundle = null;
  inFlightDashboard = null;
  inFlightRegional = null;
  inFlightReference = null;
  inFlightOverview.clear();
  notifyDashboardSubscribers(EMPTY_USER_BUNDLE);
}

async function getAuthContext(): Promise<{ token: string | null; userId: string | null }> {
  if (!supabase) return { token: null, userId: null };
  const { data } = await supabase.auth.getSession();
  return {
    token: data.session?.access_token ?? null,
    userId: data.session?.user?.id ?? null,
  };
}

const DATE_RANGE_DAYS: Record<DateRangeId, number> = {
  '7d': 7,
  '14d': 14,
  '30d': 30,
  qtr: 91,
};

const CHANNEL_TO_UI: Record<string, FeedbackChannel> = {
  online_review: 'Online Reviews',
  in_app: 'App Ratings',
  staff_shift_note: 'Staff WhatsApp Notes',
  call_centre_ticket: 'Call Centre',
};

const CHANNEL_COLORS: Record<FeedbackChannel, string> = {
  'Online Reviews': '#343D25',
  'App Ratings': '#9CA764',
  'Staff WhatsApp Notes': '#5D7041',
  'Call Centre': '#B8863B',
};

const SEVERITY_COLORS: Record<Severity, string> = {
  Critical: '#B83B33',
  High: '#B86A1B',
  Medium: '#9CA764',
  Low: '#6A7B53',
};

const SEVERITY_RANK: Record<Severity, number> = {
  Low: 0,
  Medium: 1,
  High: 2,
  Critical: 3,
};

const STORE_PREFIX_REGION: Record<string, Exclude<RegionId, 'all'>> = {
  HYD: 'south', BLR: 'south', CHN: 'south', KOC: 'south', MAD: 'south', COI: 'south',
  MUM: 'west', PUN: 'west', AHM: 'west', SUR: 'west', NAG: 'west', NAS: 'west',
  DEL: 'north', GGN: 'north', NOI: 'north', JAI: 'north', LKO: 'north', CHD: 'north', DEH: 'north',
  KOL: 'east', PAT: 'east', RAN: 'east', BHU: 'east', GUW: 'east',
  IND: 'central', BHO: 'central', RAI: 'central', JBP: 'central', GWL: 'central',
};

function normRegion(raw: unknown, storeId = ''): Exclude<RegionId, 'all'> | 'unassigned' {
  const val = String(raw ?? '').trim().toLowerCase();
  if (val === 'south' || val === 'west' || val === 'north' || val === 'east' || val === 'central') {
    return val;
  }
  const sid = normStoreId(storeId);
  if (sid) {
    const parts = sid.split('-').filter((p) => p && p !== 'ST');
    if (parts[0] && STORE_PREFIX_REGION[parts[0]]) {
      return STORE_PREFIX_REGION[parts[0]];
    }
  }
  return 'unassigned';
}

const VALID_DEPARTMENTS = new Set<string>([
  'Store Operations',
  'Supply Chain',
  'Merchandising',
  'Digital',
  'HR',
]);

const HIGH_FLOOR_ISSUE_CODES = new Set(['IT04', 'IT06', 'IT08', 'IT10', 'IT16', 'IT17', 'IT18']);

const DEPT_TO_ENV: Record<string, string> = {
  'Store Operations': 'DEPT_EMAIL_STORE_OPS',
  'Supply Chain': 'DEPT_EMAIL_SUPPLY_CHAIN',
  Merchandising: 'DEPT_EMAIL_MERCHANDISING',
  Digital: 'DEPT_EMAIL_DIGITAL',
  HR: 'DEPT_EMAIL_HR',
};

function normStoreId(raw: unknown): string {
  const val = String(raw ?? '').trim().toUpperCase();
  if (!val || ['UNASSIGNED', 'STORE', 'NONE', 'NULL', 'N/A', 'UNKNOWN', 'AUTO'].includes(val)) {
    return '';
  }
  if (val.startsWith('STORE ') && val.slice(6).trim()) {
    return val.slice(6).trim();
  }
  return val;
}

function classifySourceDirect(submitterRole: unknown, source: unknown, sourceType: unknown) {
  const role = String(submitterRole ?? '').trim().toLowerCase();
  const src = String(sourceType ?? source ?? 'online_review').trim().toLowerCase();
  const isEmp =
    role === 'employee' ||
    (role !== 'customer' && role !== 'imported' && ['staff_shift_note', 'staff_note', 'shift_note'].includes(src));
  const detailMap: Record<string, string> = {
    online_review: 'Online Review',
    in_app: 'App Rating',
    staff_shift_note: 'Staff Shift Note',
    call_centre: 'Call Centre',
    call_centre_ticket: 'Call Centre',
    manual_manager_task: 'Manual Store Task',
  };
  let detail = detailMap[src] ?? CHANNEL_TO_UI[src] ?? 'Customer Feedback';
  if (role === 'imported' && !isEmp) {
    detail = `Imported · ${detail}`;
  }
  return {
    sourceGroup: (isEmp ? 'employee' : 'customer') as 'customer' | 'employee',
    sourceLabel: (isEmp ? 'Employee' : 'Customer') as 'Customer' | 'Employee',
    sourceDetail: detail,
  };
}

function canonicalizeIssueDirect(issueType: string, text: string, dept: Department) {
  const raw = String(issueType ?? '').trim();
  let code = (raw.includes(':') ? raw.split(':', 1)[0] : raw).trim().toUpperCase();
  const isGroupable =
    Boolean(code) &&
    !isNonIssueType(code) &&
    !code.startsWith('UNCERTAIN') &&
    !code.startsWith('MANUAL') &&
    code !== 'UNCLASSIFIED';
  if (!isGroupable) {
    return { code: code || 'UNCLASSIFIED', label: raw || 'Unclassified', dept, isGroupable: false };
  }
  const isCold =
    /\b(freezer|chiller|refrigerat\w*|frozen|ice\s*cream|deep\s*freeze\w*|cold\s*chain|cold\s*room|melting|thawed)\b/i.test(text) &&
    !/\b(ac|air\s*condition\w*|lift|elevator|lights?|lighting|weighing\s*scale|pos|card\s*machine|billing\s*machine|printer)\b/i.test(text);
  if (code === 'IT11' && isCold) {
    code = 'IT10';
    return {
      code,
      label: 'IT10: Refrigeration / cold-chain failure',
      dept: 'Store Operations' as Department,
      isGroupable: true,
    };
  }
  return { code, label: raw, dept, isGroupable: true };
}

function computeCombinedPriorityDirect(
  rows: Array<{
    severity: Severity;
    dtMs: number;
    sourceGroup: 'customer' | 'employee';
    canonicalCode: string;
  }>,
  canonicalCode: string
) {
  const nowMs = Date.now();
  const isPolicyHigh = HIGH_FLOOR_ISSUE_CODES.has(canonicalCode.toUpperCase());
  let maxRank = isPolicyHigh ? SEVERITY_RANK.High : SEVERITY_RANK.Low;
  let custCnt = 0;
  let empCnt = 0;
  let latestMs = 0;
  for (const r of rows) {
    if (r.sourceGroup === 'employee') empCnt += 1;
    else custCnt += 1;
    const rank = SEVERITY_RANK[r.severity] ?? 0;
    if (rank > maxRank) maxRank = rank;
    if (r.dtMs > latestMs) latestMs = r.dtMs;
  }
  const rankToSev: Record<number, Severity> = { 0: 'Low', 1: 'Medium', 2: 'High', 3: 'Critical' };
  const effectiveSeverity = rankToSev[maxRank] ?? 'Low';
  const total = rows.length;
  const hoursAgo = Math.max(0, (nowMs - (latestMs || nowMs)) / 3_600_000);
  const recencyBonus = hoursAgo <= 24 ? 3 : hoursAgo <= 72 ? 2 : hoursAgo <= 168 ? 1 : 0;
  const corroborated = custCnt >= 1 && empCnt >= 1;
  const custBonus = custCnt > 0 ? Math.min(6, 2.6 * Math.log1p(custCnt)) : 0;
  const empBonus = empCnt > 0 ? Math.min(6, 3.0 * Math.log1p(empCnt)) : 0;
  const corrBonus = corroborated ? 6 : 0;
  const repeatBonus = total >= 3 ? 4 : total === 2 ? 2 : 0;
  const impactBonus = corroborated ? 2 : 1;
  const evBonus = custBonus + empBonus + corrBonus + repeatBonus + recencyBonus + impactBonus;

  let score = 20;
  let combinedPriority: Severity = effectiveSeverity;
  if (effectiveSeverity === 'Critical') {
    score = Math.min(100, Math.round(((isPolicyHigh ? 88 : 85) + evBonus * 0.4) * 10) / 10);
    combinedPriority = 'Critical';
  } else if (effectiveSeverity === 'High') {
    score = Math.min(84, Math.round(((isPolicyHigh ? 72 : 68) + evBonus * 0.42) * 10) / 10);
    combinedPriority = 'High';
  } else if (effectiveSeverity === 'Medium') {
    score = Math.min(64, Math.round((40 + evBonus * 0.85) * 10) / 10);
    combinedPriority = 'Medium';
  } else {
    const raw = 14 + evBonus * 1.1;
    if (corroborated || total >= 3) {
      score = Math.min(56, Math.round(Math.max(38, raw) * 10) / 10);
      combinedPriority = 'Medium';
    } else {
      score = Math.min(36, Math.round(raw * 10) / 10);
      combinedPriority = 'Low';
    }
  }

  return {
    combinedPriority,
    combinedPriorityScore: score,
    effectiveSeverity,
    customerReportCount: custCnt,
    employeeReportCount: empCnt,
    totalReportCount: total,
    isCrossSourceCorroborated: corroborated,
    impactScope: corroborated
      ? 'Customer Experience & Store Operations'
      : custCnt > 0
        ? 'Customer Experience'
        : 'Store Operations',
    latestReportedMs: latestMs || nowMs,
    priorityRationale: `${effectiveSeverity} severity${isPolicyHigh ? ' · Safety/policy floor' : ''}${corroborated ? ` · Corroborated (${custCnt} customer + ${empCnt} employee)` : total > 1 ? ` · Repeated (${total} reports)` : ''}`,
  };
}

function normDept(raw: unknown): Department {
  const val = String(raw ?? '').trim();
  if (val === 'Store Ops') return 'Store Operations';
  if (VALID_DEPARTMENTS.has(val)) {
    return val as Department;
  }
  if (val === 'Needs Manual Review' || val === 'None (not actionable)') {
    return val as unknown as Department;
  }
  return 'Needs Manual Review' as unknown as Department;
}

function normSev(raw: unknown): Severity {
  const val = String(raw ?? '').trim().toLowerCase();
  if (val === 'critical') return 'Critical';
  if (val === 'high') return 'High';
  if (val === 'medium') return 'Medium';
  return 'Low';
}

function isNonIssueType(issueType: string): boolean {
  return issueType.startsWith('NI01') || issueType.startsWith('NI02') || issueType.startsWith('NI03');
}

function parseIsoMs(raw: unknown): number {
  const text = String(raw ?? '').trim();
  if (!text) return Date.now();
  const ms = Date.parse(text);
  return Number.isNaN(ms) ? Date.now() : ms;
}

function joinRawSupabaseRecords(raw: RawSupabaseUserRecords) {
  const fbById = new Map<string, Record<string, unknown>>();
  const predByFb = new Map<string, Record<string, unknown>>();
  const predById = new Map<string, Record<string, unknown>>();

  for (const fb of raw.feedback_records) {
    fbById.set(String(fb.id), fb);
  }
  for (const p of raw.ml_predictions) {
    const fid = String(p.feedback_id);
    if (!predByFb.has(fid)) {
      predByFb.set(fid, p);
    }
    predById.set(String(p.id), p);
  }

  const joinedFeedback = raw.feedback_records.map((fb) => {
    const pred = predByFb.get(String(fb.id));
    const issueType = String(pred?.issue_type ?? 'Unclassified');
    const rawDept = String(pred?.department ?? '').trim();
    const dept =
      issueType.toUpperCase().startsWith('UNCERTAIN') || rawDept === 'Needs Manual Review'
        ? ('Needs Manual Review' as unknown as Department)
        : isNonIssueType(issueType) || rawDept === 'None (not actionable)'
          ? ('None (not actionable)' as unknown as Department)
          : normDept(rawDept);
    const confRaw = Number(pred?.confidence ?? 0.9);
    const sid = normStoreId(fb.store_id);
    const text = String(fb.feedback_text ?? '');
    const canon = canonicalizeIssueDirect(issueType, text, dept);
    const groupKey = sid && canon.isGroupable ? `${sid}::${canon.code}` : null;
    const src = classifySourceDirect(fb.submitter_role, fb.source, fb.source_type);
    return {
      fb,
      pred,
      dtMs: parseIsoMs(fb.created_at),
      storeId: sid,
      storeName: sid ? `Store ${sid}` : 'Store Unspecified',
      region: normRegion(fb.region, sid),
      channel: CHANNEL_TO_UI[String(fb.source ?? '')] ?? ('Online Reviews' as FeedbackChannel),
      sourceGroup: src.sourceGroup,
      sourceLabel: src.sourceLabel,
      sourceDetail: src.sourceDetail,
      issueType,
      canonicalCode: canon.code,
      canonicalLabel: canon.label,
      canonicalDepartment: canon.dept,
      isGroupable: canon.isGroupable,
      groupKey,
      department: dept,
      severity: normSev(pred?.severity),
      actionable: Boolean(pred?.actionable),
      confidence: Number.isFinite(confRaw) ? confRaw : 0.9,
    };
  });

  const joinedActions = raw.action_items.map((act) => {
    const pred = predById.get(String(act.prediction_id));
    const fb = pred ? fbById.get(String(pred.feedback_id)) : undefined;
    return { act, pred, fb };
  });

  return { joinedFeedback, joinedActions };
}

function buildOverviewFromDirectRecords(
  raw: RawSupabaseUserRecords,
  region: RegionId,
  dateRange: DateRangeId
): OverviewMetricsResponse {
  const { joinedFeedback, joinedActions } = joinRawSupabaseRecords(raw);
  const regFilter = region.toLowerCase();
  const days = DATE_RANGE_DAYS[dateRange] ?? 7;
  const nowMs = Date.now();
  const dayMs = 86_400_000;
  const cutoff = nowMs - days * dayMs;
  const prevCutoff = nowMs - days * 2 * dayMs;

  const cur = joinedFeedback.filter(
    (r) => r.dtMs >= cutoff && (regFilter === 'all' || r.region === regFilter)
  );
  const prev = joinedFeedback.filter(
    (r) => r.dtMs >= prevCutoff && r.dtMs < cutoff && (regFilter === 'all' || r.region === regFilter)
  );

  const aggregateGroups = (rows: typeof joinedFeedback) => {
    const buckets = new Map<string, typeof joinedFeedback>();
    for (const r of rows) {
      if (isNonIssueType(r.issueType) || r.issueType.toUpperCase().startsWith('MANUAL:')) continue;
      const key = r.groupKey ?? `SINGLE::${String(r.fb.id)}`;
      const list = buckets.get(key) ?? [];
      list.push(r);
      buckets.set(key, list);
    }
    return Array.from(buckets.entries()).map(([key, grp]) => {
      const prio = computeCombinedPriorityDirect(grp, grp[0].canonicalCode);
      return {
        key,
        rows: grp,
        department: grp[0].isGroupable ? grp[0].canonicalDepartment : grp[0].department,
        effectiveSeverity: prio.effectiveSeverity,
        actionable: grp.some((r) => r.actionable),
        isGrouped: Boolean(grp[0].groupKey) && grp.length >= 2,
      };
    });
  };

  const curIssues = cur.filter(
    (r) => !isNonIssueType(r.issueType) && !r.issueType.toUpperCase().startsWith('MANUAL:')
  );
  const curGroups = aggregateGroups(cur);
  const prevGroups = aggregateGroups(prev);

  const totalFb = cur.length;
  const prevFb = prev.length;
  const issuesCnt = curGroups.length;
  const prevIssuesCnt = prevGroups.length;
  const highCnt = curGroups.filter((g) => g.effectiveSeverity === 'High' || g.effectiveSeverity === 'Critical').length;
  const prevHighCnt = prevGroups.filter((g) => g.effectiveSeverity === 'High' || g.effectiveSeverity === 'Critical').length;

  const actPct = totalFb ? Math.round((cur.filter((r) => r.actionable).length / totalFb) * 1000) / 10 : 0;
  const prevActPct = prevFb ? Math.round((prev.filter((r) => r.actionable).length / prevFb) * 1000) / 10 : 0;

  const emergingCnt = curGroups.filter((g) => g.isGrouped).length;

  const joinedByFbId = new Map(joinedFeedback.map((r) => [String(r.fb.id), r]));
  const openActionKeys = new Set<string>();
  for (const a of joinedActions) {
    const st = String(a.act.status ?? '');
    if (st === 'Resolved' || st === 'Rejected') continue;
    const fbJoined = a.fb?.id != null ? joinedByFbId.get(String(a.fb.id)) : undefined;
    const effReg = fbJoined?.region ?? normRegion(a.fb?.region, String(a.fb?.store_id ?? ''));
    if (regFilter !== 'all' && effReg !== regFilter) continue;
    openActionKeys.add(fbJoined?.groupKey ?? String(a.act.store_group_key ?? '') ?? `ACT::${String(a.act.id)}`);
  }

  const chOrder: FeedbackChannel[] = ['Online Reviews', 'App Ratings', 'Staff WhatsApp Notes', 'Call Centre'];
  const channels: ChannelMetric[] = chOrder.map((ch) => {
    const sub = cur.filter((r) => r.channel === ch);
    const cnt = sub.length;
    return {
      channel: ch,
      count: cnt,
      share: totalFb ? Math.round((cnt / totalFb) * 1000) / 10 : 0,
      actionablePct: cnt ? Math.round((sub.filter((r) => r.actionable).length / cnt) * 100) : 0,
      color: CHANNEL_COLORS[ch],
    };
  });

  const deptOrder: Department[] = ['Store Operations', 'Supply Chain', 'Digital', 'Merchandising', 'HR'];
  const departments: DepartmentMetric[] = deptOrder.map((dept) => {
    const sub = curGroups.filter((g) => g.department === dept);
    const cnt = sub.length;
    return {
      department: dept,
      issues: cnt,
      highSeverity: sub.filter((g) => g.effectiveSeverity === 'High' || g.effectiveSeverity === 'Critical').length,
      actionablePct: cnt ? Math.round((sub.filter((g) => g.actionable).length / cnt) * 100) : 0,
      avgResolutionHrs: 0,
    };
  });

  const sevOrder: Severity[] = ['Critical', 'High', 'Medium', 'Low'];
  const severityBreakdown: SeverityMetric[] = sevOrder.map((sev) => {
    const cnt = curGroups.filter((g) => g.effectiveSeverity === sev).length;
    const pCnt = prevGroups.filter((g) => g.effectiveSeverity === sev).length;
    return {
      severity: sev,
      count: cnt,
      share: issuesCnt ? Math.round((cnt / issuesCnt) * 1000) / 10 : 0,
      wowDelta: pCnt ? Math.round(((cnt - pCnt) / Math.max(pCnt, 1)) * 1000) / 10 : 0,
      color: SEVERITY_COLORS[sev],
    };
  });

  const weeklyTrend: WeeklyTrendPoint[] = [];
  for (let wBack = 3; wBack >= 0; wBack -= 1) {
    const wEnd = nowMs - wBack * 7 * dayMs;
    const wStart = wEnd - 7 * dayMs;
    const wRows = joinedFeedback.filter(
      (r) => r.dtMs >= wStart && r.dtMs < wEnd && (regFilter === 'all' || r.region === regFilter)
    );
    const wGroups = aggregateGroups(wRows);
    weeklyTrend.push({
      week: wBack === 0 ? 'Current Week' : `-${wBack}w`,
      issues: wGroups.length,
      highSeverity: wGroups.filter((g) => g.effectiveSeverity === 'High' || g.effectiveSeverity === 'Critical').length,
      sentiment: wGroups.length === 0 ? 70 : Math.max(30, 80 - wGroups.length * 4),
      forecast: wBack === 0 ? wGroups.length : null,
    });
  }

  const pctDelta = (c: number, p: number) => (p === 0 ? 0 : Math.round(((c - p) / p) * 1000) / 10);

  return {
    dataSourceMode: 'user_supabase',
    isNewUser: joinedFeedback.length === 0,
    totalFeedback: totalFb,
    totalFeedbackDeltaPct: pctDelta(totalFb, prevFb),
    customerFeedbackCount: cur.filter((r) => r.sourceGroup === 'customer').length,
    employeeFeedbackCount: cur.filter((r) => r.sourceGroup === 'employee').length,
    rawIssueReports: curIssues.length,
    issuesDetected: issuesCnt,
    issuesDetectedDeltaPct: pctDelta(issuesCnt, prevIssuesCnt),
    highSeverityIssues: highCnt,
    highSeverityDeltaPct: pctDelta(highCnt, prevHighCnt),
    actionablePct: actPct,
    actionableDeltaPts: Math.round((actPct - prevActPct) * 10) / 10,
    emergingIssues: emergingCnt,
    emergingDeltaCount: emergingCnt,
    escalationsThisWeek: openActionKeys.size,
    escalationsDeltaPct: 0,
    channels,
    departments,
    severityBreakdown,
    weeklyTrend,
  };
}

function buildDashboardFromDirectRecords(raw: RawSupabaseUserRecords): UserDashboardBundle {
  const { joinedFeedback, joinedActions } = joinRawSupabaseRecords(raw);
  const notifByFb = new Map<string, Record<string, unknown>>();
  for (const n of raw.email_notifications ?? []) {
    if (n.feedback_id != null) {
      notifByFb.set(String(n.feedback_id), n);
    }
  }
  const formatNotif = (
    fbId: string,
    issueType: string,
    sev: Severity,
    dept: Department
  ): EmailNotificationInfo | null => {
    const n = notifByFb.get(fbId);
    if (!n) {
      const upIssue = issueType.toUpperCase();
      const isUrgentDept =
        (sev === 'High' || sev === 'Critical') &&
        VALID_DEPARTMENTS.has(String(dept)) &&
        !isNonIssueType(issueType) &&
        !upIssue.startsWith('UNCERTAIN');
      if (!isUrgentDept) return null;
      return {
        feedbackId: fbId,
        status: 'failed',
        department: String(dept),
        recipientEmail: null,
        recipientConfigured: false,
        missingEnvVar: DEPT_TO_ENV[String(dept)] ?? null,
        provider: null,
        error: `Notification status unavailable or pending dispatch for ${dept}. Configure recipient email in Settings or click Retry.`,
        attempts: 0,
        sentAt: null,
      };
    }
    const st = String(n.status ?? 'pending').toLowerCase();
    const deptName = String(n.assigned_department ?? dept ?? '');
    const canonDept = normDept(deptName);
    const hasRecipient = Boolean(n.recipient_email);
    return {
      feedbackId: String(n.feedback_id ?? fbId),
      status: st === 'sent' || st === 'failed' ? st : 'pending',
      department: deptName,
      recipientEmail: (n.recipient_email as string | null) ?? null,
      recipientConfigured: hasRecipient,
      missingEnvVar: hasRecipient ? null : DEPT_TO_ENV[String(canonDept)] ?? DEPT_TO_ENV[deptName] ?? null,
      provider: (n.provider as string | null) ?? null,
      error: (n.error_message as string | null) ?? null,
      attempts: Number(n.attempts ?? 0),
      sentAt: (n.sent_at as string | null) ?? null,
    };
  };

  const joinedByFbId = new Map(joinedFeedback.map((r) => [String(r.fb.id), r]));
  const groupRowsMap = new Map<string, typeof joinedFeedback>();
  for (const r of joinedFeedback) {
    if (r.groupKey) {
      const list = groupRowsMap.get(r.groupKey) ?? [];
      list.push(r);
      groupRowsMap.set(r.groupKey, list);
    }
  }
  const groupPriorityMap = new Map<string, ReturnType<typeof computeCombinedPriorityDirect>>();
  for (const [gkey, rows] of groupRowsMap.entries()) {
    groupPriorityMap.set(gkey, computeCombinedPriorityDirect(rows, rows[0].canonicalCode));
  }

  const buildSupportingItem = (r: (typeof joinedFeedback)[number]) => {
    const confPct = r.confidence <= 1 ? Math.round(r.confidence * 100) : Math.round(r.confidence);
    return {
      id: String(r.fb.id),
      sourceGroup: r.sourceGroup,
      sourceLabel: r.sourceLabel,
      sourceDetail: r.sourceDetail,
      channel: r.channel,
      originalText: String(r.fb.feedback_text ?? ''),
      timestamp: String(r.fb.created_at ?? '').replace('T', ' ').slice(0, 16),
      date: String(r.fb.created_at ?? '').slice(0, 10),
      severity: r.severity,
      confidence: confPct,
      issueCategory: r.issueType,
      emailNotification: formatNotif(String(r.fb.id), r.issueType, r.severity, r.department),
    };
  };

  const actionByFb = new Map<string, { act: Record<string, unknown>; dept: Department; owner: string; status: ActionStatus }>();
  const actionByGroup = new Map<string, { act: Record<string, unknown>; dept: Department; owner: string; status: ActionStatus }>();
  const consolidatedBuckets = new Map<
    string,
    Array<{
      act: Record<string, unknown>;
      pred: Record<string, unknown> | undefined;
      fb: Record<string, unknown> | undefined;
      fbJoined: (typeof joinedFeedback)[number] | undefined;
      gkey: string | null;
      isManual: boolean;
      dept: Department;
      parsedOwner: string;
      normalizedStatus: ActionStatus;
    }>
  >();

  for (const { act, pred, fb } of joinedActions) {
    const dept = normDept(act.assigned_department ?? pred?.department);
    const rawActionDesc = String(act.action_description ?? `Review with ${dept}`);
    const ownerCol = String(act.assigned_to ?? '').trim();
    const ownerMatch = rawActionDesc.match(/\[Assigned:\s*([^\]]+)\]/i);
    const isManual = /\[Manual Task\]/i.test(rawActionDesc) || String(pred?.issue_type ?? '').startsWith('MANUAL:');
    const parsedOwner =
      ownerCol && ownerCol.toLowerCase() !== 'unassigned'
        ? ownerCol
        : ownerMatch?.[1]?.trim()
          ? ownerMatch[1].trim()
          : VALID_DEPARTMENTS.has(String(dept))
            ? `${dept} Team`
            : 'Unassigned';
    const rawStatus = String(act.status ?? 'Pending').trim();
    const normalizedStatus: ActionStatus =
      rawStatus === 'In Progress'
        ? 'In Progress'
        : rawStatus === 'Resolved'
          ? 'Resolved'
          : rawStatus === 'Rejected'
            ? 'Rejected'
            : 'Pending';
    const fbJoined = fb?.id != null ? joinedByFbId.get(String(fb.id)) : undefined;
    if (fb?.id != null && !actionByFb.has(String(fb.id))) {
      actionByFb.set(String(fb.id), { act, dept, owner: parsedOwner, status: normalizedStatus });
    }
    const gkey = fbJoined?.groupKey ?? (String(act.store_group_key ?? '').trim() || null);
    const isOpen = normalizedStatus !== 'Resolved' && normalizedStatus !== 'Rejected';
    if (gkey && !isManual && (!actionByGroup.has(gkey) || isOpen)) {
      actionByGroup.set(gkey, { act, dept, owner: parsedOwner, status: normalizedStatus });
    }
    const bucketKey = gkey && !isManual ? `${gkey}::${isOpen ? 'open' : 'closed'}` : `ACT::${String(act.id)}`;
    const list = consolidatedBuckets.get(bucketKey) ?? [];
    list.push({ act, pred, fb, fbJoined, gkey, isManual, dept, parsedOwner, normalizedStatus });
    consolidatedBuckets.set(bucketKey, list);
  }

  const actionItems: ActionItem[] = Array.from(consolidatedBuckets.values())
    .map((bucket) => {
      const primary = bucket[0];
      const { act, pred, fb, fbJoined, gkey, isManual, dept, parsedOwner, normalizedStatus } = primary;
      const rawActionDesc = String(act.action_description ?? `Review with ${dept}`);
      const notesMatch = rawActionDesc.match(/\[Notes:\s*([^\]]+)\]/i);
      const parsedNotes =
        String(act.resolution_notes ?? '').trim() || (notesMatch ? notesMatch[1].trim() : undefined);
      const cleanRecommended = rawActionDesc
        .replace(/\[Manual Task\]\s*/gi, '')
        .replace(/\s*\[Assigned:\s*[^\]]+\]\s*/gi, ' ')
        .replace(/\s*\[Notes:\s*[^\]]+\]\s*/gi, ' ')
        .trim();
      const groupedActionIds = bucket.map((b) => String(b.act.id));

      if (gkey && groupRowsMap.has(gkey) && !isManual) {
        const suppRows = [...(groupRowsMap.get(gkey) ?? [])].sort((a, b) => b.dtMs - a.dtMs);
        const prio = groupPriorityMap.get(gkey)!;
        const sev = prio.effectiveSeverity;
        const sid = suppRows[0].storeId;
        const supportingFeedback = suppRows.map(buildSupportingItem);
        const latestStr = new Date(prio.latestReportedMs).toISOString().replace('T', ' ').slice(0, 16);
        const repNotif =
          supportingFeedback.find((sf) => sf.emailNotification && sf.emailNotification.status !== 'sent')?.emailNotification ??
          supportingFeedback.find((sf) => sf.emailNotification)?.emailNotification ??
          null;
        return {
          id: String(act.id),
          groupedActionIds,
          storeGroupKey: gkey,
          issueTitle: suppRows[0].canonicalLabel,
          description: String(suppRows[0].fb.feedback_text ?? ''),
          storeId: sid,
          storeName: suppRows[0].storeName,
          storeIdentificationRequired: !sid,
          region: suppRows[0].region,
          severity: sev,
          combinedPriority: prio.combinedPriority,
          combinedPriorityScore: prio.combinedPriorityScore,
          priorityRationale: prio.priorityRationale,
          impactScope: prio.impactScope,
          department: VALID_DEPARTMENTS.has(String(suppRows[0].canonicalDepartment))
            ? suppRows[0].canonicalDepartment
            : dept,
          assignedOwner: parsedOwner,
          escalationStatus:
            String(dept) === 'Needs Manual Review'
              ? 'Verification Hold'
              : sev === 'Critical' || sev === 'High'
                ? 'Mandatory Escalation'
                : 'Standard Queue',
          status: normalizedStatus,
          createdAt: String(act.created_at ?? '').replace('T', ' ').slice(0, 16),
          updatedAt: String(act.updated_at ?? act.created_at ?? '').replace('T', ' ').slice(0, 16),
          latestReportedAt: latestStr,
          confidence: Math.round(
            Math.max(...suppRows.map((sr) => (sr.confidence <= 1 ? sr.confidence * 100 : sr.confidence)))
          ),
          verified: String(dept) !== 'Needs Manual Review',
          policyFlag: null,
          mergedIncidentId: suppRows.length >= 2 ? `GRP-${sid}-${suppRows[0].canonicalCode}` : undefined,
          customerReportCount: prio.customerReportCount,
          employeeReportCount: prio.employeeReportCount,
          evidenceCount: supportingFeedback.length,
          evidenceSummary: supportingFeedback.map(
            (sf) => `[${sf.sourceLabel} · ${sf.sourceDetail}] ${sf.originalText.slice(0, 180)}`
          ),
          supportingFeedback,
          recommendedAction: cleanRecommended || `Review with ${dept}`,
          resolutionNotes: parsedNotes,
          isManual,
          feedbackId: repNotif?.feedbackId ?? (fb?.id != null ? String(fb.id) : null),
          emailNotification: repNotif,
        } satisfies ActionItem;
      }

      const sev = normSev(pred?.severity);
      const confRaw = Number(pred?.confidence ?? 0.9);
      const confPct = confRaw <= 1 ? Math.round(confRaw * 100) : Math.round(confRaw);
      const sid = normStoreId(fb?.store_id);
      const desc = String(fb?.feedback_text ?? act.action_description ?? '').replace(/\[Manual Task\]\s*/gi, '').trim();
      const prio = fbJoined
        ? computeCombinedPriorityDirect([fbJoined], fbJoined.canonicalCode)
        : null;
      const supp = fbJoined ? [buildSupportingItem(fbJoined)] : [];
      return {
        id: String(act.id),
        groupedActionIds,
        storeGroupKey: gkey,
        issueTitle: String(pred?.issue_type ?? 'Store Feedback Task').replace(/^MANUAL:\s*/i, ''),
        description: desc,
        storeId: sid,
        storeName: sid ? `Store ${sid}` : 'Store Unspecified',
        storeIdentificationRequired: !sid,
        region: fbJoined?.region ?? normRegion(fb?.region, sid),
        severity: sev,
        combinedPriority: prio?.combinedPriority ?? sev,
        combinedPriorityScore: prio?.combinedPriorityScore ?? (sev === 'Critical' ? 88 : sev === 'High' ? 72 : sev === 'Medium' ? 45 : 20),
        priorityRationale: prio?.priorityRationale ?? `${sev} severity`,
        impactScope: prio?.impactScope ?? 'Store Operations',
        department: dept,
        assignedOwner: parsedOwner,
        escalationStatus:
          String(dept) === 'Needs Manual Review'
            ? 'Verification Hold'
            : sev === 'Critical' || sev === 'High'
              ? 'Mandatory Escalation'
              : 'Standard Queue',
        status: normalizedStatus,
        createdAt: String(act.created_at ?? '').replace('T', ' ').slice(0, 16),
        updatedAt: String(act.updated_at ?? act.created_at ?? '').replace('T', ' ').slice(0, 16),
        latestReportedAt: String(fb?.created_at ?? act.created_at ?? '').replace('T', ' ').slice(0, 16),
        confidence: confPct,
        verified: String(dept) !== 'Needs Manual Review',
        policyFlag: null,
        customerReportCount: prio?.customerReportCount ?? 0,
        employeeReportCount: prio?.employeeReportCount ?? (isManual ? 1 : 0),
        evidenceCount: Math.max(1, supp.length),
        evidenceSummary: supp.length
          ? supp.map((sf) => `[${sf.sourceLabel} · ${sf.sourceDetail}] ${sf.originalText.slice(0, 180)}`)
          : [desc],
        supportingFeedback: supp,
        recommendedAction: cleanRecommended || `Review with ${dept}`,
        resolutionNotes: parsedNotes,
        isManual,
        feedbackId: fb?.id != null ? String(fb.id) : null,
        emailNotification:
          fb?.id != null
            ? formatNotif(String(fb.id), String(pred?.issue_type ?? ''), sev, dept)
            : null,
      } satisfies ActionItem;
    })
    .sort((a, b) => {
      const aOpen = a.status !== 'Resolved' && a.status !== 'Rejected' ? 0 : 1;
      const bOpen = b.status !== 'Resolved' && b.status !== 'Rejected' ? 0 : 1;
      if (aOpen !== bOpen) return aOpen - bOpen;
      return (b.combinedPriorityScore ?? 0) - (a.combinedPriorityScore ?? 0);
    });

  const feedbackEntries: FeedbackEntry[] = joinedFeedback.map((r) => {
    const fb = r.fb;
    const confPct = r.confidence <= 1 ? Math.round(r.confidence * 100) : Math.round(r.confidence);
    const sid = r.storeId;
    const createdAt = String(fb.created_at ?? '');
    const text = String(fb.feedback_text ?? '');
    const linked = actionByFb.get(String(fb.id)) ?? (r.groupKey ? actionByGroup.get(r.groupKey) : undefined);
    const effectiveDept = linked?.dept ?? r.department;
    const isValidDept = VALID_DEPARTMENTS.has(String(effectiveDept));
    const assignmentStatus: FeedbackEntry['assignmentStatus'] = isValidDept
      ? 'Assigned'
      : String(effectiveDept) === 'Needs Manual Review'
        ? 'Manual Review'
        : 'Not Actionable';
    const assignedOwner =
      linked?.owner ?? (isValidDept ? `${effectiveDept} Team` : 'Unassigned');
    const prio =
      (r.groupKey ? groupPriorityMap.get(r.groupKey) : undefined) ??
      computeCombinedPriorityDirect([r], r.canonicalCode);
    const grpRows = r.groupKey ? groupRowsMap.get(r.groupKey) : undefined;

    return {
      id: String(fb.id),
      timestamp: createdAt.replace('T', ' ').slice(0, 16),
      date: createdAt.slice(0, 10),
      channel: r.channel,
      submitterRole:
        (fb.submitter_role as FeedbackEntry['submitterRole']) ||
        (String(fb.source ?? '') === 'staff_shift_note'
          ? 'employee'
          : String(fb.source ?? '') === 'call_centre' ||
              String(fb.source ?? '') === 'call_centre_ticket'
            ? 'imported'
            : String(fb.source ?? '') === 'online_review' || String(fb.source ?? '') === 'in_app'
              ? 'customer'
              : 'unknown'),
      sourceType:
        (fb.source_type as string) ||
        (String(fb.source ?? '') === 'call_centre_ticket'
          ? 'call_centre'
          : String(fb.source ?? 'online_review')),
      sourceGroup: r.sourceGroup,
      sourceLabel: r.sourceLabel,
      sourceDetail: r.sourceDetail,
      storeId: sid,
      storeName: r.storeName,
      storeIdentificationRequired: !sid,
      region: r.region,
      language: 'English',
      originalText: text,
      normalizedText: text,
      issueCategory: r.issueType,
      canonicalIssueId: r.canonicalCode,
      storeGroupKey: r.groupKey,
      mergedIncidentId: grpRows && grpRows.length >= 2 ? `GRP-${sid}-${r.canonicalCode}` : undefined,
      department: effectiveDept,
      assignedDepartment: isValidDept ? effectiveDept : null,
      assignedOwner,
      assignmentStatus,
      actionId: linked ? String(linked.act.id) : null,
      actionStatus: linked?.status ?? null,
      severity: r.severity,
      combinedPriority: prio.combinedPriority,
      combinedPriorityScore: prio.combinedPriorityScore,
      priorityRationale: prio.priorityRationale,
      groupCustomerCount: prio.customerReportCount,
      groupEmployeeCount: prio.employeeReportCount,
      groupTotalCount: prio.totalReportCount,
      actionable: r.actionable,
      verified: String(effectiveDept) !== 'Needs Manual Review',
      confidence: confPct,
      sentimentScore: r.actionable ? -0.5 : 0.2,
      policyFlag: null,
      emailNotification: formatNotif(String(fb.id), r.issueType, r.severity, effectiveDept),
    };
  });

  const nowMs = Date.now();
  const dayMs = 86_400_000;
  const curStart = nowMs - 7 * dayMs;
  const prevStart = nowMs - 14 * dayMs;

  const byIssue = new Map<string, typeof joinedFeedback>();
  for (const r of joinedFeedback) {
    if (isNonIssueType(r.issueType)) continue;
    if (String(r.fb.source ?? '').toLowerCase() === 'manual_manager_task') continue;
    if (r.issueType.toUpperCase().startsWith('UNCERTAIN')) continue;
    const list = byIssue.get(r.canonicalCode) ?? [];
    list.push(r);
    byIssue.set(r.canonicalCode, list);
  }

  const issueCategories: IssueCategory[] = Array.from(byIssue.entries())
    .map(([issueCode, rows]) => {
      const issueLabel = rows[0].canonicalLabel;
      const colonIdx = issueLabel.indexOf(':');
      const issueName = colonIdx >= 0 ? issueLabel.slice(colonIdx + 1).trim() : issueLabel;
      const prio = computeCombinedPriorityDirect(rows, issueCode);
      const sevDist: Record<Severity, number> = { Critical: 0, High: 0, Medium: 0, Low: 0 };
      rows.forEach((r) => {
        sevDist[r.severity] = (sevDist[r.severity] ?? 0) + 1;
      });
      const storesSet = Array.from(new Set(rows.map((r) => r.storeId).filter(Boolean))).sort();
      const uniqueInc = new Set(rows.map((r) => r.groupKey ?? `SINGLE::${String(r.fb.id)}`)).size;
      const actCount = rows.filter((r) => r.actionable).length;
      const nonActCount = rows.length - actCount;
      const actPct = Math.round((actCount / rows.length) * 100);

      const curCnt = rows.filter((r) => r.dtMs >= curStart).length;
      const prevCnt = rows.filter((r) => r.dtMs >= prevStart && r.dtMs < curStart).length;
      const trendPct = prevCnt > 0 ? Math.round(((curCnt - prevCnt) / prevCnt) * 100) : 0;
      const sparkline = [3, 2, 1, 0].map((wBack) => {
        const wEnd = nowMs - wBack * 7 * dayMs;
        const wStart = wEnd - 7 * dayMs;
        return rows.filter((r) => r.dtMs >= wStart && r.dtMs < wEnd).length;
      });

      return {
        id: issueCode,
        name: issueName || issueLabel,
        department: rows[0].canonicalDepartment,
        reports: rows.length,
        customerReports: prio.customerReportCount,
        employeeReports: prio.employeeReportCount,
        uniqueStoreIncidents: uniqueInc,
        previousReports: prevCnt,
        affectedStores: storesSet.length,
        severity: prio.effectiveSeverity,
        combinedPriority: prio.combinedPriority,
        actionabilityPct: actPct,
        weeklyTrendPct: trendPct,
        sparkline,
        description: issueLabel,
        sampleStoreIds: storesSet.slice(0, 5),
        evidenceQuotes: rows.slice(0, 4).map((r) => ({
          storeId: r.storeId || 'Store Unspecified',
          channel: r.channel,
          sourceLabel: r.sourceLabel,
          quote: String(r.fb.feedback_text ?? '').slice(0, 200),
          date: String(r.fb.created_at ?? '').slice(0, 10),
        })),
        policyMandatoryHigh: prio.effectiveSeverity === 'High' || prio.effectiveSeverity === 'Critical',
        severityBreakdown: sevDist,
        actionableCount: actCount,
        nonActionableCount: nonActCount,
      };
    })
    .sort((a, b) => b.reports - a.reports);

  const emergingAlerts: EmergingAlert[] = [];
  const deduplicatedClusters: DeduplicatedCluster[] = [];
  let emgIdx = 1;

  for (const [gkey, rows] of groupRowsMap.entries()) {
    const sid = rows[0].storeId;
    const canonCode = rows[0].canonicalCode;
    const issueLabel = rows[0].canonicalLabel;
    const prio = groupPriorityMap.get(gkey)!;
    const maxSev = prio.effectiveSeverity;
    const reg = rows[0].region;
    const dept = rows[0].canonicalDepartment;

    const curWeekRows = rows.filter((r) => r.dtMs >= curStart);
    const prevWeekRows = rows.filter((r) => r.dtMs >= prevStart && r.dtMs < curStart);
    const curCnt = curWeekRows.length;
    const prevCnt = prevWeekRows.length;
    const hasHist = prevCnt > 0;
    const realIncreasePct = hasHist ? Math.round(((curCnt - prevCnt) / prevCnt) * 100) : 0;

    if (curCnt >= 2 && (hasHist ? realIncreasePct > 0 : curCnt >= 2)) {
      const dailySeries = [6, 5, 4, 3, 2, 1, 0].map((dBack) => {
        const dEnd = nowMs - dBack * dayMs;
        const dStart = dEnd - dayMs;
        const dayLabel = new Date(dStart).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
        const dayCount = rows.filter((r) => r.dtMs >= dStart && r.dtMs < dEnd).length;
        return {
          day: dayLabel,
          reports: dayCount,
          baseline: hasHist ? Number((prevCnt / 7).toFixed(2)) : 0,
        };
      });

      emergingAlerts.push({
        id: `USR-EMG-${String(emgIdx).padStart(3, '0')}`,
        storeId: sid,
        storeName: rows[0].storeName,
        city: reg.charAt(0).toUpperCase() + reg.slice(1),
        region: reg,
        issueName: issueLabel,
        previousWeekCount: prevCnt,
        currentWeekCount: curCnt,
        increasePct: realIncreasePct,
        severity: maxSev,
        combinedPriority: prio.combinedPriority,
        combinedPriorityScore: prio.combinedPriorityScore,
        customerReportCount: prio.customerReportCount,
        employeeReportCount: prio.employeeReportCount,
        status: maxSev === 'High' || maxSev === 'Critical' ? 'Escalated' : 'Emerging',
        anomalyScore: Math.round(prio.combinedPriorityScore),
        firstDetectedDate: String(rows[rows.length - 1].fb.created_at ?? '').slice(0, 10),
        estimatedRisk: maxSev === 'High' || maxSev === 'Critical' ? 'Severe Operational Risk' : 'Localized Store Risk',
        suggestedDepartment: dept,
        escalationRecommendation: `${prio.customerReportCount} customer + ${prio.employeeReportCount} employee report(s) for ${issueLabel} at ${sid}. ${prio.priorityRationale}.`,
        policyFlag: null,
        mergedIncidentId: `GRP-${sid}-${canonCode}`,
        dailySeries,
        evidenceSnippets: curWeekRows.slice(0, 6).map((r) => ({
          channel: r.channel,
          sourceLabel: r.sourceLabel,
          language: 'English',
          original: String(r.fb.feedback_text ?? '').slice(0, 200),
          normalized: String(r.fb.feedback_text ?? '').slice(0, 200),
          timestamp: String(r.fb.created_at ?? '').replace('T', ' ').slice(0, 16),
        })),
        hasHistoricalBaseline: hasHist,
      });
      emgIdx += 1;
    }

    const chList = Array.from(new Set(rows.map((r) => r.channel))).sort();
    if (rows.length >= 2) {
      deduplicatedClusters.push({
        mergedIncidentId: `GRP-${sid}-${canonCode}`,
        canonicalIssue: issueLabel,
        storeId: sid,
        storeName: rows[0].storeName,
        region: reg,
        department: dept,
        severity: maxSev,
        combinedPriority: prio.combinedPriority,
        combinedPriorityScore: prio.combinedPriorityScore,
        priorityRationale: prio.priorityRationale,
        customerReportCount: prio.customerReportCount,
        employeeReportCount: prio.employeeReportCount,
        matchedCount: rows.length,
        similarityConfidence: prio.isCrossSourceCorroborated ? 90.0 : 85.0,
        firstReportedAt: String(rows[rows.length - 1].fb.created_at ?? '').replace('T', ' ').slice(0, 16),
        lastReportedAt: String(rows[0].fb.created_at ?? '').replace('T', ' ').slice(0, 16),
        channels: chList,
        sources: rows.map((r) => ({
          id: String(r.fb.id),
          channel: r.channel,
          reporterType: r.sourceLabel,
          sourceDetail: r.sourceDetail,
          language: 'English',
          originalText: String(r.fb.feedback_text ?? '').slice(0, 200),
          normalizedText: String(r.fb.feedback_text ?? '').slice(0, 200),
          timestamp: String(r.fb.created_at ?? '').replace('T', ' ').slice(0, 16),
          similarityToCanonical: 90.0,
        })),
      });
    }
  }

  emergingAlerts.sort((a, b) => (b.combinedPriorityScore ?? 0) - (a.combinedPriorityScore ?? 0));
  deduplicatedClusters.sort((a, b) => (b.combinedPriorityScore ?? 0) - (a.combinedPriorityScore ?? 0));

  return {
    userId: raw.userId,
    isNewUser: joinedFeedback.length === 0,
    bundleLoading: false,
    error: null,
    emergingAlerts,
    deduplicatedClusters,
    feedbackEntries,
    issueCategories,
    actionItems,
  };
}

/**
 * Fetch user-isolated overview KPIs and charts from FastAPI, with direct RLS-enforced
 * browser Supabase fallback when the Python backend cannot reach Supabase over TLS.
 */
export async function fetchOverviewMetrics(
  region: RegionId,
  dateRange: DateRangeId
): Promise<OverviewMetricsResponse> {
  const { token, userId } = await getAuthContext();
  if (!token || !userId) {
    return EMPTY_OVERVIEW;
  }

  const key = `${userId}:${region}:${dateRange}`;
  const existing = inFlightOverview.get(key);
  if (existing) {
    return existing;
  }

  const params = new URLSearchParams({ region, dateRange });
  const req = fetch(`${API_BASE}/overview?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
    .then(async (res) => {
      if (!res.ok) {
        if (res.status >= 500) {
          const authRole = (await supabase?.auth.getSession())?.data.session?.user?.user_metadata?.role as string | undefined;
          const direct = await fetchUserRecordsFromSupabaseDirect(authRole);
          if (direct) return buildOverviewFromDirectRecords(direct, region, dateRange);
        }
        throw new Error(`Overview API returned HTTP ${res.status}`);
      }
      return (await res.json()) as OverviewMetricsResponse;
    })
    .finally(() => {
      inFlightOverview.delete(key);
    });

  inFlightOverview.set(key, req);
  return req;
}

/**
 * Fetch ONLY the authenticated user's own feedback, predictions, and action items.
 */
export async function fetchUserDashboardBundle(forceRefresh = false): Promise<UserDashboardBundle> {
  const { token, userId } = await getAuthContext();
  if (!token || !userId) {
    clearIntelligenceCache();
    return EMPTY_USER_BUNDLE;
  }

  if (cachedUserId && cachedUserId !== userId) {
    clearIntelligenceCache();
  }

  if (!forceRefresh && cachedUserBundle && cachedUserId === userId) {
    return cachedUserBundle;
  }

  if (inFlightDashboard && inFlightDashboard.userId === userId) {
    return inFlightDashboard.promise;
  }

  const promise = (async (): Promise<UserDashboardBundle> => {
    try {
      const res = await fetch(`${API_BASE}/dashboard`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      let bundle: UserDashboardBundle;
      if (!res.ok) {
        if (res.status >= 500) {
          const authRole = (await supabase?.auth.getSession())?.data.session?.user?.user_metadata?.role as string | undefined;
          const direct = await fetchUserRecordsFromSupabaseDirect(authRole);
          if (direct) {
            bundle = buildDashboardFromDirectRecords(direct);
          } else {
            throw new Error(`Dashboard API returned HTTP ${res.status}`);
          }
        } else {
          throw new Error(`Dashboard API returned HTTP ${res.status}`);
        }
      } else {
        const payload = await res.json();
        bundle = {
          userId: payload.userId ?? userId,
          isNewUser: Boolean(payload.isNewUser),
          bundleLoading: false,
          error: null,
          emergingAlerts: payload.emergingAlerts ?? [],
          deduplicatedClusters: payload.deduplicatedClusters ?? [],
          feedbackEntries: payload.feedbackEntries ?? [],
          issueCategories: payload.issueCategories ?? [],
          actionItems: payload.actionItems ?? [],
        };
      }
      cachedUserId = userId;
      cachedUserBundle = bundle;
      notifyDashboardSubscribers(bundle);
      return bundle;
    } catch (err) {
      const errBundle = {
        ...EMPTY_USER_BUNDLE,
        userId,
        error: err instanceof Error ? err.message : 'Unable to load user records.',
      };
      notifyDashboardSubscribers(errBundle);
      return errBundle;
    } finally {
      if (inFlightDashboard?.userId === userId) {
        inFlightDashboard = null;
      }
    }
  })();

  inFlightDashboard = { userId, promise };
  return promise;
}

/**
 * Shared React hook providing strictly user-isolated records (deduplicated across all consumers).
 */
export function useUserDashboard(): UserDashboardBundle {
  const [bundle, setBundle] = useState<UserDashboardBundle>(
    cachedUserBundle ?? { ...EMPTY_USER_BUNDLE, bundleLoading: true }
  );

  useEffect(() => {
    ensureGlobalRefreshListener();
    let active = true;
    const onBundle = (next: UserDashboardBundle) => {
      if (active) setBundle(next);
    };
    dashboardSubscribers.add(onBundle);

    fetchUserDashboardBundle(false).then((data) => {
      if (active) setBundle(data);
    });

    return () => {
      active = false;
      dashboardSubscribers.delete(onBundle);
    };
  }, []);

  return bundle;
}

/**
 * Fetch shared chain-wide regional store reports (authorized JWT required, cached per user).
 */
export function useSharedRegionalReports(): SharedRegionalReportsBundle {
  const [state, setState] = useState<SharedRegionalReportsBundle>(
    cachedRegionalBundle ?? {
      loading: true,
      error: null,
      scope: 'shared_chain_reports',
      regionalReports: {},
      storeMapNodes: [],
      regionalHeatmap: [],
    }
  );

  useEffect(() => {
    let active = true;
    getAuthContext().then(({ token, userId }) => {
      if (!token || !userId) {
        if (active) {
          setState((prev) => ({ ...prev, loading: false, error: 'Sign in required to view shared store reports.' }));
        }
        return;
      }

      if (cachedRegionalBundle && cachedRegionalUserId === userId) {
        if (active) setState(cachedRegionalBundle);
        return;
      }

      if (!inFlightRegional || inFlightRegional.userId !== userId) {
        const promise = fetch(`${API_BASE}/shared/regional-reports`, {
          headers: { Authorization: `Bearer ${token}` },
        })
          .then(async (res) => {
            if (!res.ok) {
              if (res.status >= 500) {
                return {
                  scope: 'shared_chain_reports',
                  regionalReports: REGIONAL_REPORTS,
                  storeMapNodes: STORE_MAP_NODES,
                  regionalHeatmap: REGIONAL_SENTIMENT_HEATMAP,
                };
              }
              throw new Error(`Shared reports returned HTTP ${res.status}`);
            }
            return res.json();
          })
          .then((data): SharedRegionalReportsBundle => {
            const next: SharedRegionalReportsBundle = {
              loading: false,
              error: null,
              scope: data.scope ?? 'shared_chain_reports',
              regionalReports: data.regionalReports ?? {},
              storeMapNodes: data.storeMapNodes ?? [],
              regionalHeatmap: data.regionalHeatmap ?? [],
            };
            cachedRegionalUserId = userId;
            cachedRegionalBundle = next;
            return next;
          })
          .catch((err): SharedRegionalReportsBundle => ({
            loading: false,
            error: err instanceof Error ? err.message : 'Unable to load shared store reports.',
            scope: 'shared_chain_reports',
            regionalReports: {},
            storeMapNodes: [],
            regionalHeatmap: [],
          }))
          .finally(() => {
            if (inFlightRegional?.userId === userId) {
              inFlightRegional = null;
            }
          });
        inFlightRegional = { userId, promise };
      }

      inFlightRegional.promise.then((next) => {
        if (active) setState(next);
      });
    });

    return () => {
      active = false;
    };
  }, []);

  return state;
}

/**
 * Fetch authorized AI evaluation metrics & 60-store / 30-category reference schema (cached & deduplicated).
 */
export function useSharedReference(): SharedReferenceBundle {
  const [state, setState] = useState<SharedReferenceBundle>(
    cachedReferenceBundle ?? {
      loading: true,
      error: null,
      evalSummary: null,
      confusionMatrixSeverity: null,
      categoryEvalPerformance: [],
      realIncidentsEval: [],
      storeMapNodes: [],
      taxonomyCategories: [],
    }
  );

  useEffect(() => {
    let active = true;
    const load = (force = false) => {
      getAuthContext().then(({ token, userId }) => {
        if (!token || !userId) {
          if (active) {
            setState((prev) => ({ ...prev, loading: false, error: 'Sign in required.' }));
          }
          return;
        }

        if (!force && cachedReferenceBundle && cachedReferenceUserId === userId) {
          if (active) setState(cachedReferenceBundle);
          return;
        }

        if (!inFlightReference || inFlightReference.userId !== userId) {
          const promise = fetch(`${API_BASE}/shared/reference`, {
            headers: { Authorization: `Bearer ${token}` },
          })
            .then(async (res) => {
              if (!res.ok) {
                if (res.status >= 500) {
                  return {
                    evalSummary: MODEL_EVAL_SUMMARY,
                    confusionMatrixSeverity: {
                      labels: [...CONFUSION_MATRIX_SEVERITY.labels],
                      matrix: CONFUSION_MATRIX_SEVERITY.matrix.map((row) => [...row]),
                    },
                    categoryEvalPerformance: CATEGORY_EVAL_PERFORMANCE,
                    realIncidentsEval: SEEDED_INCIDENTS_EVAL.map((inc) => ({
                      id: inc.id,
                      incidentTitle: inc.incidentTitle,
                      storeId: inc.storeId,
                      storeName: `Store ${inc.storeId}`,
                      region: inc.region,
                      seededDate: inc.seededDate,
                      naiveDate: inc.detectedDate,
                      detectedDate: inc.detectedDate,
                      leadWeeks: Math.max(0, Math.round(inc.leadTimeDays / 7)),
                      incidentScore: 0.85,
                      validFlags: inc.channelsMatched,
                      rejectedFlags: 0,
                    })),
                    storeMapNodes: STORE_MAP_NODES,
                    taxonomyCategories: ISSUE_CATEGORIES,
                  };
                }
                throw new Error(`Reference API returned HTTP ${res.status}`);
              }
              return res.json();
            })
            .then((data): SharedReferenceBundle => {
              const next: SharedReferenceBundle = {
                loading: false,
                error: null,
                evalSummary: data.evalSummary ?? null,
                confusionMatrixSeverity: data.confusionMatrixSeverity ?? null,
                categoryEvalPerformance: data.categoryEvalPerformance ?? [],
                realIncidentsEval: data.realIncidentsEval ?? [],
                storeMapNodes: data.storeMapNodes ?? [],
                taxonomyCategories: data.taxonomyCategories ?? [],
              };
              cachedReferenceUserId = userId;
              cachedReferenceBundle = next;
              return next;
            })
            .catch((err): SharedReferenceBundle => ({
              loading: false,
              error: err instanceof Error ? err.message : 'Unable to load reference metrics.',
              evalSummary: null,
              confusionMatrixSeverity: null,
              categoryEvalPerformance: [],
              realIncidentsEval: [],
              storeMapNodes: [],
              taxonomyCategories: [],
            }))
            .finally(() => {
              if (inFlightReference?.userId === userId) {
                inFlightReference = null;
              }
            });
          inFlightReference = { userId, promise };
        }

        inFlightReference.promise.then((next) => {
          if (active) setState(next);
        });
      });
    };

    load(false);
    const onRefresh = () => {
      cachedReferenceBundle = null;
      load(true);
    };
    window.addEventListener('pulseiq:supabase-updated', onRefresh);
    return () => {
      active = false;
      window.removeEventListener('pulseiq:supabase-updated', onRefresh);
    };
  }, []);

  return state;
}

export async function fetchAuthRole(): Promise<{ role: 'customer' | 'employee' | 'manager'; department: string | null }> {
  const { token } = await getAuthContext();
  if (!token) return { role: 'customer', department: null };
  try {
    const res = await fetch(`${API_BASE}/auth/role`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const data = await res.json();
      const role = data.role === 'customer' || data.role === 'employee' ? data.role : 'manager';
      return { role, department: data.department ?? null };
    }
  } catch {
    // Fallback below if FastAPI is unreachable
  }
  return { role: 'manager', department: null };
}

export async function fetchIssueTaxonomy(): Promise<TaxonomyItem[]> {
  try {
    const res = await fetch(`${API_BASE}/taxonomy`);
    if (res.ok) {
      const data = await res.json();
      return (data.items ?? []) as TaxonomyItem[];
    }
  } catch {
    // Ignore when backend is offline
  }
  return [];
}

export async function predictFeedbackLive(input: {
  text: string;
  channel?: string;
  source_type?: string;
  submitter_role?: string;
  is_imported?: boolean;
  store_id?: string;
  region?: string;
  rating?: number;
}): Promise<LivePredictResponse> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const { token } = await getAuthContext();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}/predict`, {
    method: 'POST',
    headers,
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(`Predict API returned ${res.status}`);
  }
  const prediction = (await res.json()) as LivePredictResponse;

  // If Python backend could not reach Supabase over TLS, persist via the browser's
  // Supabase JS client (enforced by RLS for both authenticated and public customer submissions).
  if (
    !prediction.savedToSupabase &&
    !prediction.queuedForStoreSync &&
    !prediction.customer_safe &&
    prediction.outcome_status !== 'irrelevant' &&
    prediction.severity
  ) {
    const issueLabel = `${prediction.issue_type_id ?? 'UNCERTAIN'}: ${prediction.issue_name ?? 'Review'}`;
    const dept = prediction.department ?? prediction.owner_function ?? 'Store Operations';
    const sevCap =
      prediction.severity.charAt(0).toUpperCase() + prediction.severity.slice(1).toLowerCase();
    const direct = await savePredictionToSupabaseDirect({
      feedback_text: input.text,
      source: input.channel ?? 'online_review',
      submitter_role: prediction.submitter_role ?? input.submitter_role ?? (!token ? 'customer' : undefined),
      source_type: prediction.source_type ?? input.source_type,
      store_id: prediction.resolved_store_id ?? input.store_id ?? null,
      region: prediction.resolved_region ?? input.region ?? null,
      issue_type: issueLabel,
      severity: sevCap,
      actionable: Number(prediction.actionable ?? 0),
      department: dept,
      confidence: Number(prediction.confidence ?? 0.9),
      action_description: `Review ${issueLabel} for ${
        prediction.resolved_store_id || 'store/digital'
      } (${prediction.escalation_rule ?? 'Standard'}).`,
    });
    if (direct.savedToSupabase) {
      prediction.savedToSupabase = true;
      prediction.storageError = null;
      prediction.supabaseIds = direct.supabaseIds;
    } else if (!prediction.storageError && direct.storageError) {
      prediction.storageError = direct.storageError;
    }
  }

  return prediction;
}

export async function fetchEmailConfigStatusResult(): Promise<{
  data: EmailConfigStatusResponse | null;
  error: string | null;
}> {
  const { token } = await getAuthContext();
  if (!token) {
    return { data: null, error: 'Authentication session missing. Please sign in again.' };
  }
  try {
    const res = await fetch(`${API_BASE}/notifications/config-status`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const text = await res.text();
    let parsed: Record<string, unknown> = {};
    try {
      parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
    } catch {
      parsed = {};
    }
    if (!res.ok) {
      const detail = typeof parsed.detail === 'string' ? parsed.detail : text;
      return { data: null, error: detail || `Failed to load email settings (HTTP ${res.status}).` };
    }
    return { data: parsed as unknown as EmailConfigStatusResponse, error: null };
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : 'Unable to reach backend email service.',
    };
  }
}

export async function fetchEmailConfigStatus(): Promise<EmailConfigStatusResponse | null> {
  const res = await fetchEmailConfigStatusResult();
  return res.data;
}

export async function saveDepartmentEmailsConfig(
  emails: Record<string, string>,
  options?: { testMode?: boolean; alertTestEmail?: string }
): Promise<{
  ok: boolean;
  config?: EmailConfigStatusResponse;
  savedToSupabase?: boolean;
  error?: string;
}> {
  const { token } = await getAuthContext();
  if (!token) {
    return { ok: false, error: 'Authentication session missing. Please sign in again.' };
  }
  try {
    const res = await fetch(`${API_BASE}/notifications/department-emails`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        emails,
        ...(options?.testMode !== undefined ? { test_mode: options.testMode } : {}),
        ...(options?.alertTestEmail !== undefined ? { alert_test_email: options.alertTestEmail } : {}),
      }),
    });
    const text = await res.text();
    let parsed: Record<string, unknown> = {};
    try {
      parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
    } catch {
      parsed = {};
    }
    if (!res.ok) {
      const detail = typeof parsed.detail === 'string' ? parsed.detail : text;
      return { ok: false, error: detail || `Save failed (HTTP ${res.status})` };
    }
    return {
      ok: true,
      config: parsed.config as EmailConfigStatusResponse | undefined,
      savedToSupabase: Boolean(parsed.savedToSupabase),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to reach backend server.',
    };
  }
}

export async function retryEmailNotification(feedbackId: string): Promise<EmailNotificationInfo> {
  const headers: Record<string, string> = {};
  const { token } = await getAuthContext();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(`${API_BASE}/notifications/${encodeURIComponent(feedbackId)}/retry`, {
    method: 'POST',
    headers,
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    let msg = errText || `Retry failed (${res.status})`;
    try {
      const parsed = JSON.parse(errText) as { detail?: string };
      if (parsed.detail) msg = parsed.detail;
    } catch {
      // Keep raw text fallback
    }
    throw new Error(msg);
  }
  const data = (await res.json()) as { emailNotification: EmailNotificationInfo };
  window.dispatchEvent(new CustomEvent('pulseiq:supabase-updated'));
  return data.emailNotification;
}

export async function retryAllFailedEmailNotifications(): Promise<{
  retried: number;
  sent: number;
  failed: number;
  lastError: string | null;
}> {
  const headers: Record<string, string> = {};
  const { token } = await getAuthContext();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(`${API_BASE}/notifications/retry-failed`, {
    method: 'POST',
    headers,
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    let msg = errText || `Bulk retry failed (${res.status})`;
    try {
      const parsed = JSON.parse(errText) as { detail?: string };
      if (parsed.detail) msg = parsed.detail;
    } catch {
      // Keep raw text fallback
    }
    throw new Error(msg);
  }
  const data = (await res.json()) as {
    retried: number;
    sent: number;
    failed: number;
    lastError?: string | null;
  };
  window.dispatchEvent(new CustomEvent('pulseiq:supabase-updated'));
  return {
    retried: Number(data.retried ?? 0),
    sent: Number(data.sent ?? 0),
    failed: Number(data.failed ?? 0),
    lastError: data.lastError ?? null,
  };
}

export function downloadTextFile(filename: string, content: string, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
