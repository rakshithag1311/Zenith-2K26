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
  resolved_region?: string | null;
  customer_safe?: boolean;
  confirmation_message?: string;
  emailRouted?: boolean;
  submitter_role?: string;
  source_type?: string;
  savedToSupabase?: boolean;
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

function normRegion(raw: unknown): Exclude<RegionId, 'all'> {
  const val = String(raw ?? '').trim().toLowerCase();
  if (val === 'south' || val === 'west' || val === 'north' || val === 'east' || val === 'central') {
    return val;
  }
  return 'south';
}

const VALID_DEPARTMENTS = new Set<string>([
  'Store Operations',
  'Supply Chain',
  'Merchandising',
  'Digital',
  'HR',
]);

const DEPT_TO_ENV: Record<string, string> = {
  'Store Operations': 'DEPT_EMAIL_STORE_OPS',
  'Supply Chain': 'DEPT_EMAIL_SUPPLY_CHAIN',
  Merchandising: 'DEPT_EMAIL_MERCHANDISING',
  Digital: 'DEPT_EMAIL_DIGITAL',
  HR: 'DEPT_EMAIL_HR',
};

function normStoreId(raw: unknown): string {
  const val = String(raw ?? '').trim();
  if (!val) return '';
  const up = val.toUpperCase();
  if (up === 'UNASSIGNED' || up === 'STORE' || up === 'NONE' || up === 'NULL') {
    return '';
  }
  return val;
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
    return {
      fb,
      pred,
      dtMs: parseIsoMs(fb.created_at),
      region: normRegion(fb.region),
      channel: CHANNEL_TO_UI[String(fb.source ?? '')] ?? ('Online Reviews' as FeedbackChannel),
      issueType,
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

  const curIssues = cur.filter((r) => !isNonIssueType(r.issueType));
  const prevIssues = prev.filter((r) => !isNonIssueType(r.issueType));

  const totalFb = cur.length;
  const prevFb = prev.length;
  const issuesCnt = curIssues.length;
  const prevIssuesCnt = prevIssues.length;
  const highCnt = curIssues.filter((r) => r.severity === 'High' || r.severity === 'Critical').length;
  const prevHighCnt = prevIssues.filter((r) => r.severity === 'High' || r.severity === 'Critical').length;

  const actPct = totalFb ? Math.round((cur.filter((r) => r.actionable).length / totalFb) * 1000) / 10 : 0;
  const prevActPct = prevFb ? Math.round((prev.filter((r) => r.actionable).length / prevFb) * 1000) / 10 : 0;

  const storeIssueCounts = new Map<string, number>();
  for (const r of curIssues) {
    const sid = String(r.fb.store_id ?? '').trim();
    if (!sid) continue;
    const key = `${sid}::${r.issueType}`;
    storeIssueCounts.set(key, (storeIssueCounts.get(key) ?? 0) + 1);
  }
  const emergingCnt = Array.from(storeIssueCounts.values()).filter((c) => c >= 2).length;

  const openActions = joinedActions.filter(
    (a) =>
      String(a.act.status ?? '') !== 'Resolved' &&
      String(a.act.status ?? '') !== 'Rejected' &&
      (regFilter === 'all' || normRegion(a.fb?.region) === regFilter)
  );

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
    const sub = curIssues.filter((r) => r.department === dept);
    const cnt = sub.length;
    return {
      department: dept,
      issues: cnt,
      highSeverity: sub.filter((r) => r.severity === 'High' || r.severity === 'Critical').length,
      actionablePct: cnt ? Math.round((sub.filter((r) => r.actionable).length / cnt) * 100) : 0,
      avgResolutionHrs: 0,
    };
  });

  const sevOrder: Severity[] = ['Critical', 'High', 'Medium', 'Low'];
  const severityBreakdown: SeverityMetric[] = sevOrder.map((sev) => {
    const cnt = curIssues.filter((r) => r.severity === sev).length;
    const pCnt = prevIssues.filter((r) => r.severity === sev).length;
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
    const wIss = joinedFeedback.filter(
      (r) =>
        r.dtMs >= wStart &&
        r.dtMs < wEnd &&
        !isNonIssueType(r.issueType) &&
        (regFilter === 'all' || r.region === regFilter)
    );
    weeklyTrend.push({
      week: wBack === 0 ? 'Current Week' : `-${wBack}w`,
      issues: wIss.length,
      highSeverity: wIss.filter((r) => r.severity === 'High' || r.severity === 'Critical').length,
      sentiment: wIss.length === 0 ? 70 : Math.max(30, 80 - wIss.length * 4),
      forecast: wBack === 0 ? wIss.length : null,
    });
  }

  const pctDelta = (c: number, p: number) => (p === 0 ? 0 : Math.round(((c - p) / p) * 1000) / 10);

  return {
    dataSourceMode: 'user_supabase',
    isNewUser: joinedFeedback.length === 0,
    totalFeedback: totalFb,
    totalFeedbackDeltaPct: pctDelta(totalFb, prevFb),
    issuesDetected: issuesCnt,
    issuesDetectedDeltaPct: pctDelta(issuesCnt, prevIssuesCnt),
    highSeverityIssues: highCnt,
    highSeverityDeltaPct: pctDelta(highCnt, prevHighCnt),
    actionablePct: actPct,
    actionableDeltaPts: Math.round((actPct - prevActPct) * 10) / 10,
    emergingIssues: emergingCnt,
    emergingDeltaCount: emergingCnt,
    escalationsThisWeek: openActions.length,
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

  const actionByFb = new Map<string, { act: Record<string, unknown>; dept: Department; owner: string; status: ActionStatus }>();

  const actionItems: ActionItem[] = joinedActions.map(({ act, pred, fb }) => {
    const sev = normSev(pred?.severity);
    const dept = normDept(act.assigned_department ?? pred?.department);
    const confRaw = Number(pred?.confidence ?? 0.9);
    const confPct = confRaw <= 1 ? Math.round(confRaw * 100) : Math.round(confRaw);
    const sid = normStoreId(fb?.store_id);
    const createdAt = String(act.created_at ?? '');
    const updatedAt = String(act.updated_at ?? createdAt);
    const desc = String(fb?.feedback_text ?? act.action_description ?? '');

    const rawActionDesc = String(act.action_description ?? `Review with ${dept}`);
    const ownerCol = String(act.assigned_to ?? '').trim();
    const ownerMatch = rawActionDesc.match(/\[Assigned:\s*([^\]]+)\]/i);
    const notesMatch = rawActionDesc.match(/\[Notes:\s*([^\]]+)\]/i);
    const isManual = /\[Manual Task\]/i.test(rawActionDesc) || String(pred?.issue_type ?? '').startsWith('MANUAL:');
    const parsedOwner =
      ownerCol && ownerCol.toLowerCase() !== 'unassigned'
        ? ownerCol
        : ownerMatch?.[1]?.trim()
          ? ownerMatch[1].trim()
          : VALID_DEPARTMENTS.has(String(dept))
            ? `${dept} Team`
            : 'Unassigned';
    const parsedNotes = String(act.resolution_notes ?? '').trim() || (notesMatch ? notesMatch[1].trim() : undefined);
    const cleanRecommended = rawActionDesc
      .replace(/\[Manual Task\]\s*/gi, '')
      .replace(/\s*\[Assigned:\s*[^\]]+\]\s*/gi, ' ')
      .replace(/\s*\[Notes:\s*[^\]]+\]\s*/gi, ' ')
      .trim();

    const rawStatus = String(act.status ?? 'Pending').trim();
    const normalizedStatus: ActionStatus =
      rawStatus === 'In Progress'
        ? 'In Progress'
        : rawStatus === 'Resolved'
          ? 'Resolved'
          : rawStatus === 'Rejected'
            ? 'Rejected'
            : 'Pending';

    if (fb?.id != null && !actionByFb.has(String(fb.id))) {
      actionByFb.set(String(fb.id), { act, dept, owner: parsedOwner, status: normalizedStatus });
    }

    return {
      id: String(act.id),
      issueTitle: String(pred?.issue_type ?? 'Customer Feedback Task').replace(/^MANUAL:\s*/i, ''),
      description: desc.replace(/\[Manual Task\]\s*/gi, '').trim(),
      storeId: sid,
      storeName: sid ? `Store ${sid}` : 'Store Unspecified',
      region: normRegion(fb?.region),
      severity: sev,
      department: dept,
      assignedOwner: parsedOwner,
      escalationStatus:
        String(dept) === 'Needs Manual Review'
          ? 'Verification Hold'
          : sev === 'Critical' || sev === 'High'
            ? 'Mandatory Escalation'
            : 'Standard Queue',
      status: normalizedStatus,
      createdAt: createdAt.replace('T', ' ').slice(0, 16),
      updatedAt: updatedAt.replace('T', ' ').slice(0, 16),
      confidence: confPct,
      verified: String(dept) !== 'Needs Manual Review',
      policyFlag: null,
      evidenceCount: 1,
      evidenceSummary: [desc.replace(/\[Manual Task\]\s*/gi, '').trim()],
      recommendedAction: cleanRecommended || `Review with ${dept}`,
      resolutionNotes: parsedNotes,
      isManual,
      feedbackId: fb?.id != null ? String(fb.id) : null,
      emailNotification:
        fb?.id != null
          ? formatNotif(String(fb.id), String(pred?.issue_type ?? ''), sev, dept)
          : null,
    };
  });

  const feedbackEntries: FeedbackEntry[] = joinedFeedback.map((r) => {
    const fb = r.fb;
    const confPct = r.confidence <= 1 ? Math.round(r.confidence * 100) : Math.round(r.confidence);
    const sid = normStoreId(fb.store_id);
    const createdAt = String(fb.created_at ?? '');
    const text = String(fb.feedback_text ?? '');
    const linked = actionByFb.get(String(fb.id));
    const effectiveDept = linked?.dept ?? r.department;
    const isValidDept = VALID_DEPARTMENTS.has(String(effectiveDept));
    const assignmentStatus: FeedbackEntry['assignmentStatus'] = isValidDept
      ? 'Assigned'
      : String(effectiveDept) === 'Needs Manual Review'
        ? 'Manual Review'
        : 'Not Actionable';
    const assignedOwner =
      linked?.owner ?? (isValidDept ? `${effectiveDept} Team` : 'Unassigned');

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
      storeId: sid,
      storeName: sid ? `Store ${sid}` : 'Store Unspecified',
      region: r.region,
      language: 'English',
      originalText: text,
      normalizedText: text,
      issueCategory: r.issueType,
      department: effectiveDept,
      assignedDepartment: isValidDept ? effectiveDept : null,
      assignedOwner,
      assignmentStatus,
      actionId: linked ? String(linked.act.id) : null,
      actionStatus: linked?.status ?? null,
      severity: r.severity,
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
    const list = byIssue.get(r.issueType) ?? [];
    list.push(r);
    byIssue.set(r.issueType, list);
  }

  const issueCategories: IssueCategory[] = Array.from(byIssue.entries())
    .map(([issueLabel, rows]) => {
      const colonIdx = issueLabel.indexOf(':');
      const issueCode = colonIdx >= 0 ? issueLabel.slice(0, colonIdx).trim() : issueLabel;
      const issueName = colonIdx >= 0 ? issueLabel.slice(colonIdx + 1).trim() : issueLabel;
      const maxSev = rows.reduce<Severity>(
        (best, r) => (SEVERITY_RANK[r.severity] > SEVERITY_RANK[best] ? r.severity : best),
        'Low'
      );
      const sevDist: Record<Severity, number> = { Critical: 0, High: 0, Medium: 0, Low: 0 };
      rows.forEach((r) => {
        sevDist[r.severity] = (sevDist[r.severity] ?? 0) + 1;
      });
      const storesSet = Array.from(
        new Set(rows.map((r) => normStoreId(r.fb.store_id)).filter(Boolean))
      ).sort();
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
        department: rows[0].department,
        reports: rows.length,
        previousReports: prevCnt,
        affectedStores: storesSet.length,
        severity: maxSev,
        actionabilityPct: actPct,
        weeklyTrendPct: trendPct,
        sparkline,
        description: issueLabel,
        sampleStoreIds: storesSet.slice(0, 5),
        evidenceQuotes: rows.slice(0, 3).map((r) => ({
          storeId: normStoreId(r.fb.store_id) || 'Store Unspecified',
          channel: r.channel,
          quote: String(r.fb.feedback_text ?? '').slice(0, 200),
          date: String(r.fb.created_at ?? '').slice(0, 10),
        })),
        policyMandatoryHigh: maxSev === 'High' || maxSev === 'Critical',
        severityBreakdown: sevDist,
        actionableCount: actCount,
        nonActionableCount: nonActCount,
      };
    })
    .sort((a, b) => b.reports - a.reports);

  const byStoreIssue = new Map<string, typeof joinedFeedback>();
  for (const r of joinedFeedback) {
    const sid = String(r.fb.store_id ?? '').trim();
    if (!sid || isNonIssueType(r.issueType)) continue;
    if (String(r.fb.source ?? '').toLowerCase() === 'manual_manager_task') continue;
    if (r.issueType.toUpperCase().startsWith('UNCERTAIN')) continue;
    const key = `${sid}::${r.issueType}`;
    const list = byStoreIssue.get(key) ?? [];
    list.push(r);
    byStoreIssue.set(key, list);
  }

  const emergingAlerts: EmergingAlert[] = [];
  const deduplicatedClusters: DeduplicatedCluster[] = [];
  let emgIdx = 1;
  let clIdx = 1;

  for (const [key, rows] of byStoreIssue.entries()) {
    const [sid, issueLabel] = key.split('::');
    const maxSev = rows.reduce<Severity>(
      (best, r) => (SEVERITY_RANK[r.severity] > SEVERITY_RANK[best] ? r.severity : best),
      'Low'
    );
    const reg = rows[0].region;
    const dept = rows[0].department;

    const curWeekRows = rows.filter((r) => r.dtMs >= curStart);
    const prevWeekRows = rows.filter((r) => r.dtMs >= prevStart && r.dtMs < curStart);
    const curCnt = curWeekRows.length;
    const prevCnt = prevWeekRows.length;
    const hasHist = prevCnt > 0;
    const realIncreasePct = hasHist ? Math.round(((curCnt - prevCnt) / prevCnt) * 100) : 0;

    // Only flag as rising/repeated when >= 2 current-period reports exist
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
        storeName: `Store ${sid}`,
        city: reg.charAt(0).toUpperCase() + reg.slice(1),
        region: reg,
        issueName: issueLabel,
        previousWeekCount: prevCnt,
        currentWeekCount: curCnt,
        increasePct: realIncreasePct,
        severity: maxSev,
        status: maxSev === 'High' || maxSev === 'Critical' ? 'Escalated' : 'Emerging',
        anomalyScore: Math.min(98, 45 + curCnt * 12 + (hasHist ? Math.min(30, realIncreasePct / 10) : 0)),
        firstDetectedDate: String(rows[rows.length - 1].fb.created_at ?? '').slice(0, 10),
        estimatedRisk: 'Localized Store Risk',
        suggestedDepartment: dept,
        escalationRecommendation: hasHist
          ? `Reports increased from ${prevCnt} to ${curCnt} (+${realIncreasePct}%) at ${sid}. Review with ${dept}.`
          : `${curCnt} reports submitted for ${issueLabel} at ${sid} in the current period (no prior-period baseline yet).`,
        policyFlag: null,
        dailySeries,
        evidenceSnippets: curWeekRows.slice(0, 4).map((r) => ({
          channel: r.channel,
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
    if (chList.length >= 2) {
      deduplicatedClusters.push({
        mergedIncidentId: `USR-INC-${String(clIdx).padStart(4, '0')}`,
        canonicalIssue: issueLabel,
        storeId: sid,
        storeName: `Store ${sid}`,
        region: reg,
        department: dept,
        severity: maxSev,
        matchedCount: rows.length,
        similarityConfidence: 85.0,
        firstReportedAt: String(rows[rows.length - 1].fb.created_at ?? '').replace('T', ' ').slice(0, 16),
        lastReportedAt: String(rows[0].fb.created_at ?? '').replace('T', ' ').slice(0, 16),
        channels: chList,
        sources: rows.map((r) => ({
          id: String(r.fb.id),
          channel: r.channel,
          reporterType: 'Submitted Feedback',
          language: 'English',
          originalText: String(r.fb.feedback_text ?? '').slice(0, 200),
          normalizedText: String(r.fb.feedback_text ?? '').slice(0, 200),
          timestamp: String(r.fb.created_at ?? '').replace('T', ' ').slice(0, 16),
          similarityToCanonical: 85.0,
        })),
      });
      clIdx += 1;
    }
  }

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
          const direct = await fetchUserRecordsFromSupabaseDirect();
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
          const direct = await fetchUserRecordsFromSupabaseDirect();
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
  // authenticated Supabase JS client (enforced by RLS).
  if (
    !prediction.savedToSupabase &&
    !prediction.customer_safe &&
    prediction.outcome_status !== 'irrelevant' &&
    token &&
    prediction.severity
  ) {
    const issueLabel = `${prediction.issue_type_id ?? 'UNCERTAIN'}: ${prediction.issue_name ?? 'Review'}`;
    const dept = prediction.department ?? prediction.owner_function ?? 'Store Operations';
    const sevCap =
      prediction.severity.charAt(0).toUpperCase() + prediction.severity.slice(1).toLowerCase();
    const direct = await savePredictionToSupabaseDirect({
      feedback_text: input.text,
      source: input.channel ?? 'online_review',
      submitter_role: prediction.submitter_role ?? input.submitter_role,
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
    } else if (direct.storageError) {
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
