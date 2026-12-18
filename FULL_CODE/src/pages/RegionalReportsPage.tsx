import {
  Building2,
  Download,
  FileText,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { downloadTextFile, useUserDashboard } from '../services/intelligenceService';
import { DateRangeId, Department, RegionId, Severity } from '../types/intelligence';
import { SeverityText } from '../components/ui/SeverityText';

interface RegionalReportsPageProps {
  globalRegion: RegionId;
  dateRange?: DateRangeId;
  onNotify: (msg: string) => void;
}

const REGION_TABS: { id: RegionId; label: string }[] = [
  { id: 'all', label: 'All Regions' },
  { id: 'south', label: 'South' },
  { id: 'west', label: 'West' },
  { id: 'north', label: 'North' },
  { id: 'east', label: 'East' },
  { id: 'central', label: 'Central' },
];

const DATE_RANGE_DAYS: Record<DateRangeId, number> = {
  '7d': 7,
  '14d': 14,
  '30d': 30,
  qtr: 91,
};

const DEPARTMENTS: Department[] = [
  'Store Operations',
  'Supply Chain',
  'Merchandising',
  'Digital',
  'HR',
];

const SEVERITY_RANK: Record<Severity, number> = {
  Critical: 4,
  High: 3,
  Medium: 2,
  Low: 1,
};

function parseTimestampMs(raw: string): number {
  const s = String(raw || '').trim();
  if (!s) return Number.NaN;
  const iso = s.includes(' ') && !s.includes('T') ? s.replace(' ', 'T') : s;
  const hasTz = /([zZ]|[+-]\d{2}:?\d{2})$/.test(iso);
  return Date.parse(hasTz ? iso : `${iso}Z`);
}

export function RegionalReportsPage({
  globalRegion,
  dateRange: initialDateRange = '7d',
  onNotify,
}: RegionalReportsPageProps) {
  const { feedbackEntries, actionItems, bundleLoading, error } = useUserDashboard();
  const [selectedRegion, setSelectedRegion] = useState<RegionId>(globalRegion);
  const [selectedStore, setSelectedStore] = useState<string>('ALL');
  const [localRange, setLocalRange] = useState<DateRangeId>(initialDateRange);
  const [showRecords, setShowRecords] = useState(false);

  useEffect(() => {
    setSelectedRegion(globalRegion);
  }, [globalRegion]);

  useEffect(() => {
    setLocalRange(initialDateRange);
  }, [initialDateRange]);

  const days = DATE_RANGE_DAYS[localRange] ?? 7;
  const nowMs = Date.now();
  const dayMs = 86_400_000;
  const cutoffMs = nowMs - days * dayMs;

  const isConfirmedIssue = (cat: string, text: string) => {
    const up = cat.toUpperCase();
    return (
      !up.startsWith('NI01') &&
      !up.startsWith('NI02') &&
      !up.startsWith('NI03') &&
      !up.startsWith('UNCERTAIN') &&
      !up.startsWith('MANUAL:') &&
      !text.startsWith('[Manual Task]')
    );
  };

  const availableStores = useMemo(() => {
    const set = new Set<string>();
    feedbackEntries.forEach((f) => {
      if (selectedRegion !== 'all' && f.region !== selectedRegion) return;
      if (f.storeId && f.storeId !== 'UNASSIGNED') set.add(f.storeId);
    });
    actionItems.forEach((a) => {
      if (selectedRegion !== 'all' && a.region !== selectedRegion) return;
      if (a.storeId && a.storeId !== 'STORE') set.add(a.storeId);
    });
    return Array.from(set).sort();
  }, [feedbackEntries, actionItems, selectedRegion]);

  const filteredFeedback = useMemo(() => {
    return feedbackEntries.filter((f) => {
      if (selectedRegion !== 'all' && f.region !== selectedRegion) return false;
      if (selectedStore !== 'ALL' && f.storeId !== selectedStore) return false;
      if (f.originalText.startsWith('[Manual Task]')) return false;
      const ts = parseTimestampMs(f.timestamp);
      return Number.isNaN(ts) || ts >= cutoffMs;
    });
  }, [feedbackEntries, selectedRegion, selectedStore, cutoffMs]);

  const filteredActions = useMemo(() => {
    return actionItems.filter((a) => {
      if (selectedRegion !== 'all' && a.region !== selectedRegion) return false;
      if (selectedStore !== 'ALL' && a.storeId !== selectedStore) return false;
      const ts = parseTimestampMs(a.createdAt);
      return Number.isNaN(ts) || ts >= cutoffMs;
    });
  }, [actionItems, selectedRegion, selectedStore, cutoffMs]);

  const summary = useMemo(() => {
    const confirmed = filteredFeedback.filter((f) => isConfirmedIssue(f.issueCategory, f.originalText));
    const uniqueProblemKeys = new Set(
      confirmed.map((f) => f.storeGroupKey ?? `SINGLE::${f.id}`)
    );
    const urgent = confirmed.filter((f) => f.severity === 'High' || f.severity === 'Critical');
    const actionable = confirmed.filter((f) => f.actionable);
    const resolved = filteredActions.filter((a) => a.status === 'Resolved');
    const pending = filteredActions.filter((a) => a.status !== 'Resolved' && a.status !== 'Rejected');
    const customerCount = filteredFeedback.filter(
      (f) => (f.sourceGroup ?? (f.submitterRole === 'employee' || f.channel === 'Staff WhatsApp Notes' ? 'employee' : 'customer')) === 'customer'
    ).length;
    const employeeCount = filteredFeedback.length - customerCount;
    return {
      totalFeedback: filteredFeedback.length,
      customerCount,
      employeeCount,
      confirmedProblems: uniqueProblemKeys.size,
      urgentProblems: urgent.length,
      actionableIssues: actionable.length,
      resolvedTasks: resolved.length,
      pendingTasks: pending.length,
    };
  }, [filteredFeedback, filteredActions]);

  // Real Region Comparison across current date range
  const regionComparison = useMemo(() => {
    return REGION_TABS.filter((r) => r.id !== 'all').map((reg) => {
      const regFb = feedbackEntries.filter((f) => {
        if (f.region !== reg.id || f.originalText.startsWith('[Manual Task]')) return false;
        const ts = parseTimestampMs(f.timestamp);
        return Number.isNaN(ts) || ts >= cutoffMs;
      });
      const regIssues = regFb.filter((f) => isConfirmedIssue(f.issueCategory, f.originalText));
      return {
        region: reg.label,
        feedback: regFb.length,
        problems: regIssues.length,
      };
    });
  }, [feedbackEntries, cutoffMs]);

  // Real Week-by-Week Trend (last 4 weeks)
  const weeklyTrend = useMemo(() => {
    return [3, 2, 1, 0].map((wBack) => {
      const wEnd = nowMs - wBack * 7 * dayMs;
      const wStart = wEnd - 7 * dayMs;
      const inWeek = feedbackEntries.filter((f) => {
        if (selectedRegion !== 'all' && f.region !== selectedRegion) return false;
        if (selectedStore !== 'ALL' && f.storeId !== selectedStore) return false;
        if (f.originalText.startsWith('[Manual Task]')) return false;
        const ts = parseTimestampMs(f.timestamp);
        return !Number.isNaN(ts) && ts >= wStart && ts < wEnd;
      });
      const problems = inWeek.filter((f) => isConfirmedIssue(f.issueCategory, f.originalText));
      const urgent = problems.filter((f) => f.severity === 'High' || f.severity === 'Critical');
      return {
        week: wBack === 0 ? 'This Week' : `${wBack}w ago`,
        feedback: inWeek.length,
        problems: problems.length,
        urgent: urgent.length,
      };
    });
  }, [feedbackEntries, selectedRegion, selectedStore, nowMs, dayMs]);

  // Department-wise Issue Distribution
  const departmentDistribution = useMemo(() => {
    const confirmed = filteredFeedback.filter((f) => isConfirmedIssue(f.issueCategory, f.originalText));
    return DEPARTMENTS.map((dept) => ({
      department: dept.replace('Store Operations', 'Store Ops'),
      issues: confirmed.filter((f) => f.department === dept).length,
      openTasks: filteredActions.filter(
        (a) => a.department === dept && a.status !== 'Resolved' && a.status !== 'Rejected'
      ).length,
    }));
  }, [filteredFeedback, filteredActions]);

  // Most Common Problem Categories
  const topCategories = useMemo(() => {
    const confirmed = filteredFeedback.filter((f) => isConfirmedIssue(f.issueCategory, f.originalText));
    const map = new Map<string, typeof confirmed>();
    confirmed.forEach((f) => {
      const list = map.get(f.issueCategory) ?? [];
      list.push(f);
      map.set(f.issueCategory, list);
    });
    return Array.from(map.entries())
      .map(([name, rows]) => {
        const maxSev = rows.reduce<Severity>(
          (best, r) => (SEVERITY_RANK[r.severity] > SEVERITY_RANK[best] ? r.severity : best),
          'Low'
        );
        return {
          name,
          count: rows.length,
          department: rows[0].department,
          severity: maxSev,
          sampleQuote: rows[0].originalText,
          stores: Array.from(new Set(rows.map((r) => r.storeId).filter((s) => Boolean(s) && s !== 'UNASSIGNED'))),
        };
      })
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [filteredFeedback]);

  // Stores with Highest Unresolved Tasks
  const unresolvedByStore = useMemo(() => {
    const map = new Map<string, { open: number; urgent: number; region: string }>();
    filteredActions
      .filter((a) => a.status !== 'Resolved' && a.status !== 'Rejected')
      .forEach((a) => {
        const sid = a.storeId || 'Store Unspecified';
        const cur = map.get(sid) ?? { open: 0, urgent: 0, region: a.region };
        cur.open += 1;
        if (a.severity === 'Critical' || a.severity === 'High') cur.urgent += 1;
        map.set(sid, cur);
      });
    return Array.from(map.entries())
      .map(([storeId, stats]) => ({ storeId, ...stats }))
      .sort((a, b) => b.open - a.open || b.urgent - a.urgent)
      .slice(0, 6);
  }, [filteredActions]);

  if (bundleLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-14 rounded-xl bg-[#FAF7EC] border border-[#DCE2C4]" />
        <div className="h-72 rounded-xl bg-[#FAF7EC] border border-[#DCE2C4]" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="surface-panel rounded-xl p-8 text-center space-y-2">
        <p className="text-sm font-semibold text-[#303329]">Store Reports Unavailable</p>
        <p className="text-xs text-[#5A604D]">{error}</p>
      </div>
    );
  }

  const regionLabel = REGION_TABS.find((r) => r.id === selectedRegion)?.label ?? 'All Regions';

  const handleExportCsv = () => {
    const rows = [
      ['PULSEIQ Store Report', regionLabel, selectedStore === 'ALL' ? 'All Stores' : selectedStore, `Last ${days} Days`],
      ['Metric', 'Value'],
      ['Total Feedback Received', String(summary.totalFeedback)],
      ['Confirmed Problems Identified', String(summary.confirmedProblems)],
      ['Urgent Problems', String(summary.urgentProblems)],
      ['Actionable Issues', String(summary.actionableIssues)],
      ['Resolved Tasks', String(summary.resolvedTasks)],
      ['Pending Tasks', String(summary.pendingTasks)],
      [],
      ['Feedback Records'],
      ['Date', 'Store', 'Region', 'Channel', 'Category', 'Department', 'Severity', 'Message'],
      ...filteredFeedback.map((f) => [
        f.date,
        f.storeId || f.storeName || 'Store Unspecified',
        f.region,
        f.channel,
        f.issueCategory,
        f.department,
        f.severity,
        `"${f.originalText.replace(/"/g, '""')}"`,
      ]),
    ];
    downloadTextFile(
      `PULSEIQ_store_report_${selectedRegion}_${selectedStore}_${localRange}.csv`,
      rows.map((r) => r.join(',')).join('\n'),
      'text/csv;charset=utf-8'
    );
    onNotify(`Exported ${regionLabel} store report (${filteredFeedback.length} records).`);
  };

  return (
    <div className="space-y-6">
      {/* Filter & Export Controls */}
      <section className="surface-panel rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F1E8C7] border border-[#DCE2C4] rounded-lg">
            {REGION_TABS.map((reg) => {
              const active = selectedRegion === reg.id;
              return (
                <button
                  key={reg.id}
                  type="button"
                  onClick={() => {
                    setSelectedRegion(reg.id);
                    setSelectedStore('ALL');
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#343D25] text-[#FAF7EC]'
                      : 'text-[#5A604D] hover:text-[#303329]'
                  }`}
                >
                  {reg.label}
                </button>
              );
            })}
          </div>

          <select
            aria-label="Filter by store"
            value={selectedStore}
            onChange={(e) => setSelectedStore(e.target.value)}
            className="px-3 py-2 text-xs text-[#303329] bg-[#F1E8C7]/70 border border-[#DCE2C4] rounded-lg focus:outline-none focus:border-[#343D25]"
          >
            <option value="ALL">All Stores ({availableStores.length})</option>
            {availableStores.map((sid) => (
              <option key={sid} value={sid}>
                Store {sid}
              </option>
            ))}
          </select>

          <select
            aria-label="Select date range"
            value={localRange}
            onChange={(e) => setLocalRange(e.target.value as DateRangeId)}
            className="px-3 py-2 text-xs text-[#303329] bg-[#F1E8C7]/70 border border-[#DCE2C4] rounded-lg focus:outline-none focus:border-[#343D25]"
          >
            <option value="7d">Last 7 Days</option>
            <option value="14d">Last 14 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="qtr">Last 90 Days</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#303329] bg-[#F1E8C7] hover:bg-[#DCE2C4] border border-[#DCE2C4] rounded-lg transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => {
              window.print();
              onNotify('Opened print-to-PDF view.');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#20251C] bg-[#9CA764] hover:bg-[#8E9A57] rounded-lg transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print / PDF</span>
          </button>
        </div>
      </section>

      {/* 6 Verified Report KPIs */}
      <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        <div className="surface-panel rounded-xl p-4">
          <div className="text-xs text-[#5A604D]">Feedback Received</div>
          <div className="text-2xl font-bold font-mono text-[#303329] mt-1">{summary.totalFeedback}</div>
          <div className="text-[11px] text-[#5A604D] mt-0.5">
            {summary.customerCount} Customer · {summary.employeeCount} Employee
          </div>
        </div>
        <div className="surface-panel rounded-xl p-4">
          <div className="text-xs text-[#5A604D]">Unique Store Problems</div>
          <div className="text-2xl font-bold font-mono text-[#303329] mt-1">{summary.confirmedProblems}</div>
          <div className="text-[11px] text-[#5A604D] mt-0.5">Grouped per store &amp; issue</div>
        </div>
        <div className="surface-panel rounded-xl p-4">
          <div className="text-xs text-[#5A604D]">Urgent Problems</div>
          <div className="text-2xl font-bold font-mono text-[#B83B33] mt-1">{summary.urgentProblems}</div>
          <div className="text-[11px] text-[#5A604D] mt-0.5">High or Critical severity</div>
        </div>
        <div className="surface-panel rounded-xl p-4">
          <div className="text-xs text-[#5A604D]">Actionable Issues</div>
          <div className="text-2xl font-bold font-mono text-[#343D25] mt-1">{summary.actionableIssues}</div>
          <div className="text-[11px] text-[#5A604D] mt-0.5">Need team follow-up</div>
        </div>
        <div className="surface-panel rounded-xl p-4">
          <div className="text-xs text-[#5A604D]">Pending Tasks</div>
          <div className="text-2xl font-bold font-mono text-[#B86A1B] mt-1">{summary.pendingTasks}</div>
          <div className="text-[11px] text-[#5A604D] mt-0.5">Open or in progress</div>
        </div>
        <div className="surface-panel rounded-xl p-4">
          <div className="text-xs text-[#5A604D]">Resolved Tasks</div>
          <div className="text-2xl font-bold font-mono text-[#2E6F40] mt-1">{summary.resolvedTasks}</div>
          <div className="text-[11px] text-[#5A604D] mt-0.5">Completed by teams</div>
        </div>
      </section>

      {filteredFeedback.length === 0 && filteredActions.length === 0 ? (
        <section className="surface-panel rounded-xl p-10 text-center space-y-2">
          <FileText className="w-8 h-8 text-[#9CA764] mx-auto" />
          <h3 className="text-sm font-semibold text-[#303329]">
            No store report data for {regionLabel} in this date range
          </h3>
          <p className="text-xs text-[#5A604D] max-w-md mx-auto">
            Submit customer or staff feedback on Overview or expand the date range to see real store trends here.
          </p>
        </section>
      ) : (
        <>
          {/* Charts Row: Week-by-Week Trend + Department Distribution */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 surface-panel rounded-xl p-5 space-y-3">
              <div>
                <h2 className="text-sm font-semibold text-[#303329]">
                  Week-by-Week Trend ({regionLabel})
                </h2>
                <p className="text-xs text-[#5A604D]">
                  Compares total feedback, confirmed problems, and urgent issues across the last 4 weeks.
                </p>
              </div>
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weeklyTrend} margin={{ top: 6, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DCE2C4" vertical={false} />
                    <XAxis dataKey="week" tick={{ fill: '#5A604D', fontSize: 11 }} axisLine={{ stroke: '#DCE2C4' }} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fill: '#5A604D', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FAF7EC',
                        border: '1px solid #DCE2C4',
                        borderRadius: '10px',
                        fontSize: '12px',
                        color: '#303329',
                      }}
                    />
                    <Bar dataKey="feedback" name="Total Feedback" fill="#343D25" radius={[4, 4, 0, 0]} barSize={18} />
                    <Bar dataKey="problems" name="Problems" fill="#9CA764" radius={[4, 4, 0, 0]} barSize={18} />
                    <Bar dataKey="urgent" name="Urgent" fill="#B83B33" radius={[4, 4, 0, 0]} barSize={18} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 surface-panel rounded-xl p-5 space-y-3">
              <div>
                <h2 className="text-sm font-semibold text-[#303329]">
                  Department Issue Distribution
                </h2>
                <p className="text-xs text-[#5A604D]">
                  Confirmed problems and open tasks grouped by responsible team.
                </p>
              </div>
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={departmentDistribution} margin={{ top: 6, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DCE2C4" vertical={false} />
                    <XAxis dataKey="department" tick={{ fill: '#5A604D', fontSize: 10 }} axisLine={{ stroke: '#DCE2C4' }} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fill: '#5A604D', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FAF7EC',
                        border: '1px solid #DCE2C4',
                        borderRadius: '10px',
                        fontSize: '12px',
                        color: '#303329',
                      }}
                    />
                    <Bar dataKey="issues" name="Problems" fill="#9CA764" radius={[4, 4, 0, 0]} barSize={18} />
                    <Bar dataKey="openTasks" name="Open Tasks" fill="#B86A1B" radius={[4, 4, 0, 0]} barSize={18} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          {/* Region Comparison + Top Categories + Stores with Unresolved Issues */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 surface-panel rounded-xl p-5 space-y-3">
              <div>
                <h2 className="text-sm font-semibold text-[#303329]">Most Common Problem Categories</h2>
                <p className="text-xs text-[#5A604D]">Ranked by real report count in your selected filters.</p>
              </div>
              {topCategories.length === 0 ? (
                <p className="text-xs text-[#5A604D] py-6">No confirmed problem categories in this selection.</p>
              ) : (
                <div className="divide-y divide-[#DCE2C4]">
                  {topCategories.map((cat) => (
                    <div key={cat.name} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-[#303329]">{cat.name}</div>
                        <div className="text-[#5A604D] truncate mt-0.5">&ldquo;{cat.sampleQuote}&rdquo;</div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-[#5A604D]">{cat.department}</span>
                        <SeverityText severity={cat.severity} />
                        <span className="font-mono font-bold text-[#343D25]">{cat.count}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 surface-panel rounded-xl p-5 space-y-4">
              <div>
                <h2 className="text-sm font-semibold text-[#303329]">Stores With Most Unresolved Tasks</h2>
                <p className="text-xs text-[#5A604D]">Stores currently waiting for action completion.</p>
              </div>
              {unresolvedByStore.length === 0 ? (
                <p className="text-xs text-[#5A604D] py-4">No unresolved store tasks in this range.</p>
              ) : (
                <div className="divide-y divide-[#DCE2C4]">
                  {unresolvedByStore.map((st) => (
                    <div key={st.storeId} className="py-2.5 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <Building2 className="w-3.5 h-3.5 text-[#343D25]" />
                        <span className="font-mono font-semibold text-[#303329]">{st.storeId}</span>
                        <span className="capitalize text-[#5A604D]">({st.region})</span>
                      </div>
                      <div className="flex items-center gap-3 font-mono">
                        <span className="text-[#B86A1B] font-semibold">{st.open} open</span>
                        {st.urgent > 0 && <span className="text-[#B83B33]">{st.urgent} urgent</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-3 border-t border-[#DCE2C4]">
                <h3 className="text-xs font-semibold text-[#303329] mb-2">Compare All Regions (Current Range)</h3>
                <div className="grid grid-cols-5 gap-2 text-center text-[11px]">
                  {regionComparison.map((rc) => (
                    <div key={rc.region} className="p-2 rounded-lg bg-[#F1E8C7]/60 border border-[#DCE2C4]">
                      <div className="font-semibold text-[#303329]">{rc.region}</div>
                      <div className="font-mono text-[#343D25] font-bold mt-0.5">{rc.problems}</div>
                      <div className="text-[10px] text-[#5A604D]">problems</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Underlying Feedback Records */}
          <section className="surface-panel rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-[#303329]">
                  Feedback Records Behind This Report ({filteredFeedback.length})
                </h2>
                <p className="text-xs text-[#5A604D]">
                  Inspect the exact Supabase feedback messages included in these numbers.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRecords((v) => !v)}
                className="px-3 py-1.5 text-xs font-semibold text-[#343D25] bg-[#F1E8C7] hover:bg-[#DCE2C4] border border-[#DCE2C4] rounded-lg cursor-pointer"
              >
                {showRecords ? 'Hide Records' : 'View Records'}
              </button>
            </div>

            {showRecords && (
              <div className="divide-y divide-[#DCE2C4] border-t border-[#DCE2C4] max-h-80 overflow-y-auto">
                {filteredFeedback.map((f) => (
                  <div key={f.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div className="min-w-0 space-y-0.5">
                      <div className="font-mono text-[11px] text-[#5A604D] flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded-full font-sans text-[10px] font-bold ${
                            (f.sourceLabel ?? (f.submitterRole === 'employee' || f.channel === 'Staff WhatsApp Notes' ? 'Employee' : 'Customer')) === 'Employee'
                              ? 'bg-[#343D25] text-[#FAF7EC]'
                              : 'bg-[#9CA764]/25 text-[#20251C]'
                          }`}
                        >
                          {f.sourceLabel ?? (f.submitterRole === 'employee' || f.channel === 'Staff WhatsApp Notes' ? 'Employee' : 'Customer')}
                        </span>
                        <span>
                          <strong className="text-[#343D25]">{f.storeId || f.storeName || 'Store Identification Required'}</strong> · {f.region} · {f.date} · {f.issueCategory}
                        </span>
                      </div>
                      <div className="text-[#303329]">&ldquo;{f.originalText}&rdquo;</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[#5A604D]">{f.department}</span>
                      <SeverityText severity={f.severity} />
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-2 flex items-center gap-1.5 text-[11px] text-[#5A604D]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#343D25]" />
              <span>Calculated live from your authenticated Supabase records.</span>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
