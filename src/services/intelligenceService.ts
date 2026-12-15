import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import {
  ActionItem,
  DateRangeId,
  DeduplicatedCluster,
  Department,
  EmergingAlert,
  FeedbackEntry,
  IssueCategory,
  RegionalReport,
  RegionId,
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
  issue_type_id: string;
  issue_name: string;
  owner_function: string;
  department?: string;
  severity: string;
  actionable: number;
  confidence?: number;
  escalation_rule: string;
  resolved_store_id?: string | null;
  resolved_region?: string | null;
  savedToSupabase?: boolean;
  storageError?: string | null;
  supabaseIds?: {
    feedback_id: string;
    prediction_id: string;
    action_id?: string | null;
  } | null;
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

/**
 * Fetch user-isolated overview KPIs and charts from FastAPI (verified by Supabase JWT).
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
      if (!res.ok) {
        throw new Error(`Dashboard API returned HTTP ${res.status}`);
      }
      const payload = await res.json();
      const bundle: UserDashboardBundle = {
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
            if (!res.ok) throw new Error(`Shared reports returned HTTP ${res.status}`);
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
              if (!res.ok) throw new Error(`Reference API returned HTTP ${res.status}`);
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

export async function predictFeedbackLive(input: {
  text: string;
  channel?: string;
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
  return (await res.json()) as LivePredictResponse;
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
