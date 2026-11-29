import {
  CHANNEL_DISTRIBUTION,
  DATE_MULTIPLIERS,
  DEPARTMENT_DISTRIBUTION,
  REGION_MULTIPLIERS,
  SEVERITY_BREAKDOWN,
  WEEKLY_TREND_SERIES,
} from '../data/mockIntelligenceData';
import { DateRangeId, RegionId } from '../types/intelligence';

export interface WeeklyTrendPoint {
  week: string;
  issues: number | null;
  highSeverity: number | null;
  sentiment: number;
  forecast: number | null;
}

export interface OverviewMetricsResponse {
  dataSourceMode: 'illustrative_sample';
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
  channels: typeof CHANNEL_DISTRIBUTION;
  departments: typeof DEPARTMENT_DISTRIBUTION;
  severityBreakdown: typeof SEVERITY_BREAKDOWN;
  weeklyTrend: WeeklyTrendPoint[];
}

/**
 * API-ready service abstraction.
 * Currently computes deterministic slices over the illustrative sample dataset.
 * Swap internal implementations with fetch('/api/v1/...') when connecting a live backend.
 */
export async function fetchOverviewMetrics(
  region: RegionId,
  dateRange: DateRangeId
): Promise<OverviewMetricsResponse> {
  // Brief simulated async boundary to keep loading states real and responsive (160ms)
  await new Promise((resolve) => setTimeout(resolve, 160));

  const rMult = REGION_MULTIPLIERS[region];
  const dMult = DATE_MULTIPLIERS[dateRange];
  const scale = rMult * dMult;

  const totalFeedback = Math.round(42860 * scale);
  const issuesDetected = Math.round(2118 * scale);
  const highSeverityIssues = Math.round(356 * scale);
  const emergingByRegion: Record<RegionId, number> = {
    all: 7,
    south: 3,
    west: 2,
    north: 1,
    east: 1,
    central: 0,
  };
  const emergingIssues = emergingByRegion[region];
  const escalationsThisWeek = Math.max(2, Math.round(48 * rMult * (dateRange === '7d' ? 1 : dateRange === '14d' ? 1.8 : 3.2)));

  const regionSentimentOffset: Record<RegionId, number> = {
    all: 0,
    south: -4,
    west: -2,
    north: -1,
    east: 2,
    central: 5,
  };

  return {
    dataSourceMode: 'illustrative_sample',
    totalFeedback,
    totalFeedbackDeltaPct: region === 'south' ? 11.4 : region === 'west' ? 8.2 : region === 'central' ? -1.6 : 7.8,
    issuesDetected,
    issuesDetectedDeltaPct: region === 'south' ? 9.6 : region === 'west' ? 6.1 : region === 'central' ? -3.4 : 4.2,
    highSeverityIssues,
    highSeverityDeltaPct: region === 'south' ? 14.8 : region === 'west' ? 11.2 : region === 'central' ? -8.0 : 9.4,
    actionablePct: region === 'south' ? 79.4 : region === 'west' ? 81.2 : region === 'central' ? 74.8 : 78.6,
    actionableDeltaPts: region === 'central' ? 1.4 : 2.3,
    emergingIssues,
    emergingDeltaCount: region === 'central' ? 0 : region === 'all' ? 3 : 1,
    escalationsThisWeek,
    escalationsDeltaPct: region === 'south' ? 18.5 : region === 'west' ? 14.0 : 11.6,
    channels: CHANNEL_DISTRIBUTION.map((c) => ({
      ...c,
      count: Math.round(c.count * scale),
    })),
    departments: DEPARTMENT_DISTRIBUTION.map((d) => ({
      ...d,
      issues: Math.max(4, Math.round(d.issues * scale)),
      highSeverity: Math.max(1, Math.round(d.highSeverity * scale)),
    })),
    severityBreakdown: SEVERITY_BREAKDOWN.map((s) => ({
      ...s,
      count: Math.max(1, Math.round(s.count * scale)),
    })),
    weeklyTrend: WEEKLY_TREND_SERIES.map((w) => ({
      ...w,
      issues: w.issues !== null ? Math.round(w.issues * rMult) : null,
      highSeverity: w.highSeverity !== null ? Math.round(w.highSeverity * rMult) : null,
      forecast: w.forecast !== null ? Math.round(w.forecast * rMult) : null,
      sentiment: Math.min(92, Math.max(35, w.sentiment + regionSentimentOffset[region])),
    })),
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
