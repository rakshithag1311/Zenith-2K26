import {
  ArrowDownRight,
  ArrowUpDown,
  ArrowUpRight,
  GitPullRequest,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { fetchIssueTaxonomy, TaxonomyItem, useUserDashboard } from '../services/intelligenceService';
import { DateRangeId, Department, IssueCategory, RegionId, Severity } from '../types/intelligence';
import { SeverityText } from '../components/ui/SeverityText';
import { SlideOverDrawer } from '../components/ui/SlideOverDrawer';

interface IssueExplorerPageProps {
  globalRegion?: RegionId;
  dateRange?: DateRangeId;
  onRouteIssueToAction: (issue: IssueCategory) => void;
  onNavigateOverview?: () => void;
}

const DATE_RANGE_DAYS: Record<DateRangeId, number> = {
  '7d': 7,
  '14d': 14,
  '30d': 30,
  qtr: 91,
};

const DEPARTMENTS: ('All' | Department)[] = [
  'All',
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

type SortField = 'reports' | 'weeklyTrendPct' | 'affectedStores' | 'actionabilityPct' | 'severity';

function MiniSparkline({ points, positiveBad }: { points: number[]; positiveBad: boolean }) {
  const max = Math.max(...points);
  const min = Math.min(...points);
  const range = Math.max(1, max - min);
  const coords = points
    .map((v, i) => {
      const x = (i / (points.length - 1)) * 68;
      const y = 20 - ((v - min) / range) * 16;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const stroke = positiveBad ? '#B83B33' : '#343D25';

  return (
    <svg width="70" height="22" viewBox="0 0 70 22" className="overflow-visible" aria-hidden="true">
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={coords}
      />
    </svg>
  );
}

export function IssueExplorerPage({
  globalRegion = 'all',
  dateRange = '7d',
  onRouteIssueToAction,
  onNavigateOverview,
}: IssueExplorerPageProps) {
  const { feedbackEntries, actionItems, bundleLoading } = useUserDashboard();
  const [department, setDepartment] = useState<'All' | Department>('All');
  const [storeFilter, setStoreFilter] = useState<string>('All');
  const [localDateFilter, setLocalDateFilter] = useState<'all' | '7d' | '30d'>('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortField>('reports');
  const [sortAsc, setSortAsc] = useState(false);
  const [selectedIssue, setSelectedIssue] = useState<IssueCategory | null>(null);
  const [expandedFeedbackId, setExpandedFeedbackId] = useState<string | null>(null);
  const [showTaxonomy, setShowTaxonomy] = useState(false);
  const [taxonomyItems, setTaxonomyItems] = useState<TaxonomyItem[]>([]);

  useEffect(() => {
    fetchIssueTaxonomy().then(setTaxonomyItems);
  }, []);

  const taxByCode = useMemo(() => {
    const map = new Map<string, TaxonomyItem>();
    taxonomyItems.forEach((t) => map.set(t.issueTypeId.toUpperCase(), t));
    return map;
  }, [taxonomyItems]);

  const storeOptions = useMemo(() => {
    const set = new Set<string>();
    feedbackEntries.forEach((e) => {
      if (e.storeId && e.storeId !== 'UNASSIGNED') set.add(e.storeId);
    });
    return ['All', ...Array.from(set).sort()];
  }, [feedbackEntries]);

  const parseEntryMs = (timestamp: string, date: string): number => {
    const raw = (timestamp || date || '').trim();
    if (!raw) return NaN;
    const iso = raw.includes('T') ? raw : raw.replace(' ', 'T');
    const ms = Date.parse(iso);
    return Number.isNaN(ms) ? Date.parse(date) : ms;
  };

  // Separate Uncertain / Manual-Review records & Non-Issue records instead of silently discarding them
  const { issueCategories, uncertainEntries, nonIssueCount } = useMemo(() => {
    const days = localDateFilter === '7d' ? 7 : localDateFilter === '30d' ? 30 : DATE_RANGE_DAYS[dateRange] ?? 7;
    const nowMs = Date.now();
    const dayMs = 86_400_000;
    const cutoffMs = nowMs - days * dayMs;
    const prevCutoffMs = nowMs - days * 2 * dayMs;

    const regionStoreScoped = feedbackEntries.filter((e) => {
      if (globalRegion !== 'all' && e.region !== globalRegion) return false;
      if (storeFilter !== 'All' && e.storeId !== storeFilter) return false;
      const cat = e.issueCategory.toUpperCase();
      if (cat.startsWith('MANUAL:') || e.originalText.startsWith('[Manual Task]')) return false;
      return true;
    });

    const timeScoped =
      localDateFilter === 'all'
        ? regionStoreScoped
        : regionStoreScoped.filter((e) => {
            const ts = parseEntryMs(e.timestamp, e.date);
            return Number.isNaN(ts) || ts >= cutoffMs;
          });

    const uncertain = timeScoped.filter((e) => {
      const cat = e.issueCategory.toUpperCase();
      return cat.startsWith('UNCERTAIN') || cat === 'UNCLASSIFIED';
    });

    const nonIssues = timeScoped.filter((e) => {
      const cat = e.issueCategory.toUpperCase();
      return cat.startsWith('NI01') || cat.startsWith('NI02') || cat.startsWith('NI03');
    });

    const validIssues = timeScoped.filter((e) => {
      const cat = e.issueCategory.toUpperCase();
      return (
        !cat.startsWith('NI01') &&
        !cat.startsWith('NI02') &&
        !cat.startsWith('NI03') &&
        !cat.startsWith('UNCERTAIN') &&
        cat !== 'UNCLASSIFIED'
      );
    });

    const byCat = new Map<string, typeof validIssues>();
    for (const entry of validIssues) {
      const code = (entry.canonicalIssueId || entry.issueCategory.split(':', 1)[0] || entry.issueCategory).trim().toUpperCase();
      const list = byCat.get(code) ?? [];
      list.push(entry);
      byCat.set(code, list);
    }

    const categories: IssueCategory[] = Array.from(byCat.entries()).map(([issueCode, rows]) => {
      const issueLabel = rows[0].issueCategory;
      const colonIdx = issueLabel.indexOf(':');
      const taxMatch = taxByCode.get(issueCode.toUpperCase());
      const issueName = taxMatch?.name ?? (colonIdx >= 0 ? issueLabel.slice(colonIdx + 1).trim() : issueLabel);
      const dept = taxMatch?.department ?? rows[0].department;
      const maxSev = rows.reduce<Severity>(
        (best, r) => (SEVERITY_RANK[r.severity] > SEVERITY_RANK[best] ? r.severity : best),
        'Low'
      );
      const sevBreakdown: Record<Severity, number> = { Critical: 0, High: 0, Medium: 0, Low: 0 };
      rows.forEach((r) => {
        sevBreakdown[r.severity] = (sevBreakdown[r.severity] ?? 0) + 1;
      });
      const storesSet = Array.from(
        new Set(rows.map((r) => r.storeId).filter((s) => s && s !== 'UNASSIGNED'))
      ).sort();
      const customerReports = rows.filter(
        (r) => (r.sourceGroup ?? (r.submitterRole === 'employee' || r.channel === 'Staff WhatsApp Notes' ? 'employee' : 'customer')) === 'customer'
      ).length;
      const employeeReports = rows.length - customerReports;
      const uniqueIncidents = new Set(rows.map((r) => r.storeGroupKey ?? `SINGLE::${r.id}`)).size;
      const actCount = rows.filter((r) => r.actionable).length;
      const nonActCount = rows.length - actCount;
      const actPct = Math.round((actCount / rows.length) * 100);

      const prevRows = regionStoreScoped.filter((e) => {
        const eCode = (e.canonicalIssueId || e.issueCategory.split(':', 1)[0] || e.issueCategory).trim().toUpperCase();
        if (eCode !== issueCode) return false;
        const ts = parseEntryMs(e.timestamp, e.date);
        return !Number.isNaN(ts) && ts >= prevCutoffMs && ts < cutoffMs;
      });
      const trendPct =
        prevRows.length > 0 ? Math.round(((rows.length - prevRows.length) / prevRows.length) * 100) : 0;

      const sparkline = [3, 2, 1, 0].map((wBack) => {
        const wEnd = nowMs - wBack * 7 * dayMs;
        const wStart = wEnd - 7 * dayMs;
        return regionStoreScoped.filter((e) => {
          const eCode = (e.canonicalIssueId || e.issueCategory.split(':', 1)[0] || e.issueCategory).trim().toUpperCase();
          if (eCode !== issueCode) return false;
          const ts = parseEntryMs(e.timestamp, e.date);
          return !Number.isNaN(ts) && ts >= wStart && ts < wEnd;
        }).length;
      });

      return {
        id: issueCode,
        name: issueName || issueLabel,
        department: dept,
        reports: rows.length,
        customerReports,
        employeeReports,
        uniqueStoreIncidents: uniqueIncidents,
        previousReports: prevRows.length,
        affectedStores: storesSet.length,
        severity: maxSev,
        actionabilityPct: actPct,
        weeklyTrendPct: trendPct,
        sparkline,
        description: taxMatch?.description ?? issueLabel,
        sampleStoreIds: storesSet.slice(0, 6),
        evidenceQuotes: rows.map((r) => ({
          storeId: r.storeId,
          channel: r.channel,
          sourceLabel:
            r.sourceLabel ??
            (r.submitterRole === 'employee' || r.channel === 'Staff WhatsApp Notes' ? 'Employee' : 'Customer'),
          quote: r.originalText,
          date: r.date,
        })),
        policyMandatoryHigh: maxSev === 'High' || maxSev === 'Critical',
        severityBreakdown: sevBreakdown,
        actionableCount: actCount,
        nonActionableCount: nonActCount,
      };
    });

    return {
      issueCategories: categories,
      uncertainEntries: uncertain,
      nonIssueCount: nonIssues.length,
    };
  }, [feedbackEntries, globalRegion, storeFilter, localDateFilter, dateRange, taxByCode]);

  const actionsByCategory = useMemo(() => {
    const map = new Map<string, typeof actionItems>();
    issueCategories.forEach((cat) => {
      const codeUpper = cat.id.toUpperCase();
      const nameLower = cat.name.toLowerCase();
      const matched = actionItems.filter((a) => {
        if (storeFilter !== 'All' && a.storeId !== storeFilter) return false;
        if (globalRegion !== 'all' && a.region !== globalRegion) return false;
        const title = a.issueTitle.toLowerCase();
        return a.issueTitle.toUpperCase().startsWith(codeUpper) || title.includes(nameLower);
      });
      map.set(cat.id, matched);
    });
    return map;
  }, [issueCategories, actionItems, storeFilter, globalRegion]);

  const toggleSort = (field: SortField) => {
    if (sortBy === field) {
      setSortAsc((v) => !v);
    } else {
      setSortBy(field);
      setSortAsc(false);
    }
  };

  const filteredIssues = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = issueCategories.filter((item) => {
      if (department !== 'All' && item.department !== department) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.department.toLowerCase().includes(q) ||
        item.sampleStoreIds.some((s) => s.toLowerCase().includes(q))
      );
    });

    return [...list].sort((a, b) => {
      let diff = 0;
      if (sortBy === 'severity') {
        diff = SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
      } else {
        diff = a[sortBy] - b[sortBy];
      }
      return sortAsc ? diff : -diff;
    });
  }, [issueCategories, department, search, sortBy, sortAsc]);

  const deptTotals = useMemo(() => {
    const counts: Record<string, number> = { All: issueCategories.length };
    issueCategories.forEach((i) => {
      counts[i.department] = (counts[i.department] ?? 0) + 1;
    });
    return counts;
  }, [issueCategories]);

  const totalReportsInView = filteredIssues.reduce((acc, i) => acc + i.reports, 0);
  const avgActionability =
    filteredIssues.length > 0
      ? (filteredIssues.reduce((acc, i) => acc + i.actionabilityPct, 0) / filteredIssues.length).toFixed(1)
      : '0.0';

  return (
    <div className="space-y-6">
      {/* Department Filter Bar & Search */}
      <section className="surface-panel rounded-xl p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          {/* Interactive Department Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {DEPARTMENTS.map((dept) => {
              const active = department === dept;
              return (
                <button
                  key={dept}
                  type="button"
                  onClick={() => setDepartment(dept)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#343D25] text-[#FAF7EC]'
                      : 'bg-[#F1E8C7]/70 text-[#5A604D] hover:text-[#303329] hover:bg-[#DCE2C4]/70'
                  }`}
                >
                  {dept}
                  <span className="ml-1.5 font-mono tabular-nums text-[11px] opacity-80">
                    {deptTotals[dept] ?? 0}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Store, Date & Search */}
          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto shrink-0">
            <select
              aria-label="Filter by store"
              value={storeFilter}
              onChange={(e) => setStoreFilter(e.target.value)}
              className="px-2.5 py-2 text-xs text-[#303329] bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-lg focus:outline-none focus:border-[#343D25]"
            >
              {storeOptions.map((s) => (
                <option key={s} value={s} className="bg-[#FAF7EC]">
                  {s === 'All' ? 'All Stores' : s}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by date range"
              value={localDateFilter}
              onChange={(e) => setLocalDateFilter(e.target.value as 'all' | '7d' | '30d')}
              className="px-2.5 py-2 text-xs text-[#303329] bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-lg focus:outline-none focus:border-[#343D25]"
            >
              <option value="all" className="bg-[#FAF7EC]">All Dates</option>
              <option value="7d" className="bg-[#FAF7EC]">Last 7 Days</option>
              <option value="30d" className="bg-[#FAF7EC]">Last 30 Days</option>
            </select>

            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 text-[#5A604D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search problem type or store..."
                className="w-full pl-8 pr-3 py-2 text-xs text-[#303329] placeholder:text-[#5A604D]/65 bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-lg focus:outline-none focus:border-[#343D25]"
              />
            </div>
          </div>
        </div>

        {/* Summary Metadata Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#DCE2C4] text-xs text-[#5A604D]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>
              Showing <strong className="font-mono tabular-nums text-[#303329]">{filteredIssues.length}</strong> of{' '}
              <span className="font-mono tabular-nums">{issueCategories.length}</span> active problem types
            </span>
            <button
              type="button"
              onClick={() => setShowTaxonomy((prev) => !prev)}
              className="px-2.5 py-1 text-[11px] font-semibold rounded-md bg-[#F1E8C7] hover:bg-[#DCE2C4] text-[#343D25] border border-[#DCE2C4] transition-colors cursor-pointer"
            >
              {showTaxonomy ? 'Hide Full Taxonomy' : 'View Full Taxonomy'}
            </button>
            <span aria-hidden="true">·</span>
            <span>
              Total reports:{' '}
              <strong className="font-mono tabular-nums text-[#343D25]">
                {totalReportsInView.toLocaleString('en-IN')}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Needs action:{' '}
              <strong className="font-mono tabular-nums text-[#303329]">{avgActionability}%</strong>
            </span>
            {nonIssueCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>{nonIssueCount} general/positive comment(s) logged</span>
              </>
            )}
          </div>
          <span>Click any problem card to read sample messages and stores</span>
        </div>
      </section>

      {showTaxonomy && (
        <section className="surface-panel rounded-xl p-4 space-y-3">
          <div>
            <h3 className="text-xs font-bold text-[#303329]">
              Full AI Issue Taxonomy ({taxonomyItems.length} Categories)
            </h3>
            <p className="text-[11px] text-[#5A604D]">
              Reference list of all issue categories and their default department routing.
            </p>
          </div>
          {taxonomyItems.length === 0 ? (
            <p className="text-xs text-[#5A604D]">Loading taxonomy from backend...</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto pr-1">
              {taxonomyItems.map((t) => (
                <div key={t.issueTypeId} className="p-2.5 rounded-lg bg-[#F1E8C7]/45 border border-[#DCE2C4] text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-[#343D25]">{t.issueTypeId}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#DCE2C4]/70 text-[#303329]">
                      {t.department}
                    </span>
                  </div>
                  <div className="font-semibold text-[#303329]">{t.name}</div>
                  <div className="text-[11px] text-[#5A604D] line-clamp-2">{t.description}</div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Visual Problem Category Cards */}
      <section>
        {bundleLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 animate-pulse">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-44 rounded-xl bg-[#FAF7EC] border border-[#DCE2C4]" />
            ))}
          </div>
        ) : filteredIssues.length === 0 ? (
          <div className="surface-panel rounded-xl py-16 text-center px-6 space-y-3">
            <p className="text-sm font-medium text-[#303329]">
              {issueCategories.length === 0
                ? 'No problems found yet. Submit feedback and AI will find them.'
                : 'No problem types match your search.'}
            </p>
            <p className="text-xs text-[#5A604D]">
              {issueCategories.length === 0
                ? 'Add a customer review or staff note to see problems grouped here.'
                : 'Clear your search or choose another team filter.'}
            </p>
            {issueCategories.length === 0 && onNavigateOverview ? (
              <button
                type="button"
                onClick={onNavigateOverview}
                className="px-4 py-2 text-xs font-semibold text-[#20251C] bg-[#9CA764] hover:bg-[#8E9A57] rounded-lg"
              >
                Go Submit Feedback
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setDepartment('All');
                }}
                className="px-4 py-2 text-xs font-semibold text-[#20251C] bg-[#9CA764] hover:bg-[#8E9A57] rounded-lg"
              >
                Show All Categories
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredIssues.map((issue) => {
              const isRising = issue.weeklyTrendPct > 0;
              return (
                <div
                  key={issue.id}
                  onClick={() => setSelectedIssue(issue)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedIssue(issue);
                    }
                  }}
                  className="surface-panel hover:border-[#9CA764] rounded-xl p-5 flex flex-col justify-between gap-4 transition-all cursor-pointer"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono text-[#343D25] font-semibold">{issue.id}</span>
                        <span className="text-[#DCE2C4]">·</span>
                        <span className="text-[#5A604D] font-medium">{issue.department}</span>
                      </div>
                      <SeverityText severity={issue.severity} />
                    </div>

                    <h3 className="text-sm font-semibold text-[#303329] mt-2 leading-snug flex items-center gap-1.5">
                      <span>{issue.name}</span>
                      {issue.policyMandatoryHigh && (
                        <ShieldAlert
                          className="w-3.5 h-3.5 text-[#B83B33] shrink-0"
                          aria-label="Safety/hygiene policy active"
                        />
                      )}
                    </h3>
                    <p className="text-xs text-[#5A604D] mt-1 line-clamp-2 leading-relaxed">
                      {issue.description}
                    </p>
                  </div>

                  <div className="space-y-3 pt-3 border-t border-[#DCE2C4]">
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <div className="text-[11px] text-[#5A604D]">Reports</div>
                        <div className="font-mono tabular-nums font-bold text-[#303329] mt-0.5">
                          {issue.reports.toLocaleString('en-IN')}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-[#5A604D]">Stores</div>
                        <div className="font-mono tabular-nums font-semibold text-[#303329] mt-0.5">
                          {issue.affectedStores}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-[#5A604D]">Actionable</div>
                        <div className="font-mono tabular-nums font-semibold text-[#2E6F40] mt-0.5">
                          {issue.actionableCount ?? 0} / {issue.reports}
                        </div>
                      </div>
                    </div>

                    {issue.severityBreakdown && (
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                        <span className="px-1.5 py-0.5 rounded bg-[#9CA764]/20 text-[#20251C] font-sans font-semibold">
                          Customer: {issue.customerReports ?? 0}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-[#343D25] text-[#FAF7EC] font-sans font-semibold">
                          Employee: {issue.employeeReports ?? 0}
                        </span>
                        {(['Critical', 'High', 'Medium', 'Low'] as Severity[]).map((sev) => {
                          const cnt = issue.severityBreakdown?.[sev] ?? 0;
                          if (cnt === 0) return null;
                          return (
                            <span
                              key={sev}
                              className="px-1.5 py-0.5 rounded bg-[#F1E8C7] border border-[#DCE2C4] text-[#303329]"
                            >
                              {sev}: {cnt}
                            </span>
                          );
                        })}
                        <span className="px-1.5 py-0.5 rounded bg-[#DCE2C4]/50 text-[#5A604D]">
                          Non-actionable: {issue.nonActionableCount ?? 0}
                        </span>
                        {(() => {
                          const linked = actionsByCategory.get(issue.id) ?? [];
                          const pending = linked.filter((a) => a.status !== 'Resolved' && a.status !== 'Rejected').length;
                          const resolved = linked.filter((a) => a.status === 'Resolved').length;
                          if (linked.length === 0) return null;
                          return (
                            <span className="px-1.5 py-0.5 rounded bg-[#9CA764]/20 text-[#343D25]">
                              Tasks: {pending} pending · {resolved} resolved
                            </span>
                          );
                        })()}
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <MiniSparkline points={issue.sparkline} positiveBad={isRising} />
                      <span className="text-[#343D25] font-semibold">
                        View details &amp; quotes →
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Dedicated Review-Required Section for Uncertain Predictions */}
      {uncertainEntries.length > 0 && (
        <section className="surface-panel rounded-xl p-5 space-y-3 border border-[#B86A1B]/35 bg-[#B86A1B]/5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#8D4F12]">
                Needs Manual Review ({uncertainEntries.length} Uncertain Prediction{uncertainEntries.length === 1 ? '' : 's'})
              </h3>
              <p className="text-xs text-[#5A604D]">
                AI confidence was low for these messages, so they were held for review instead of being assigned to a department.
              </p>
            </div>
          </div>
          <div className="space-y-2">
            {uncertainEntries.map((entry) => (
              <div
                key={entry.id}
                className="p-3 rounded-lg bg-[#FAF7EC] border border-[#DCE2C4] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="font-semibold text-[#303329]">{entry.originalText}</div>
                  <div className="text-[11px] text-[#5A604D]">
                    {entry.storeId || entry.storeName || 'Store Unspecified'} · {entry.channel} · {entry.date} · {entry.confidence}% confidence
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#B86A1B]/15 text-[#8D4F12] shrink-0">
                  Manual Review Required
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Evidence Detail Slide-Over Drawer */}
      <SlideOverDrawer
        open={Boolean(selectedIssue)}
        onClose={() => setSelectedIssue(null)}
        title={selectedIssue ? `${selectedIssue.id} · ${selectedIssue.name}` : ''}
        subtitle={
          selectedIssue
            ? `Team: ${selectedIssue.department} · ${selectedIssue.affectedStores} affected stores`
            : ''
        }
      >
        {selectedIssue && (
          <div className="space-y-6">
            <p className="text-sm text-[#5A604D] leading-relaxed">{selectedIssue.description}</p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-y border-[#DCE2C4]">
              <div>
                <div className="text-[11px] text-[#5A604D]">Weekly Reports</div>
                <div className="text-lg font-bold font-mono tabular-nums text-[#303329] mt-0.5">
                  {selectedIssue.reports}
                  <span className="text-xs font-normal text-[#5A604D] ml-1">
                    (prev {selectedIssue.previousReports})
                  </span>
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#5A604D]">Weekly Change</div>
                <div
                  className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${
                    selectedIssue.weeklyTrendPct > 0 ? 'text-[#B83B33]' : 'text-[#2E6F40]'
                  }`}
                >
                  {selectedIssue.weeklyTrendPct > 0 ? '+' : ''}
                  {selectedIssue.weeklyTrendPct.toFixed(1)}%
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#5A604D]">Severity</div>
                <div className="mt-1.5">
                  <SeverityText severity={selectedIssue.severity} />
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#5A604D]">Needs Action</div>
                <div className="text-lg font-bold font-mono tabular-nums text-[#343D25] mt-0.5">
                  {selectedIssue.actionabilityPct}%
                </div>
              </div>
            </div>

            {selectedIssue.policyMandatoryHigh && (
              <div className="p-4 rounded-lg bg-[#B83B33]/10 border border-[#B83B33]/25 text-xs text-[#7F231D] flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-[#B83B33] shrink-0 mt-0.5" />
                <div>
                  <strong className="text-[#303329]">Safety Issues Are Always Urgent:</strong> Safety,
                  allergy, hygiene, and staff issues are always marked urgent right away.
                </div>
              </div>
            )}

            <div>
              <h3 className="text-xs font-semibold text-[#303329] mb-2">
                Affected Stores ({selectedIssue.affectedStores} total)
              </h3>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-[#343D25] font-semibold">
                {selectedIssue.sampleStoreIds.map((store, idx) => (
                  <span key={store}>
                    {store}
                    {idx < selectedIssue.sampleStoreIds.length - 1 && (
                      <span className="text-[#DCE2C4] ml-3">·</span>
                    )}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-[#303329] mb-2">
                Related Action Items
              </h3>
              {(() => {
                const linked = actionsByCategory.get(selectedIssue.id) ?? [];
                if (linked.length === 0) {
                  return <p className="text-xs text-[#5A604D]">No action items linked to this category yet.</p>;
                }
                return (
                  <div className="space-y-2">
                    {linked.map((act) => (
                      <div key={act.id} className="p-2.5 rounded-lg bg-[#F1E8C7]/55 border border-[#DCE2C4] flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <div className="font-semibold text-[#303329] truncate">{act.storeName} · {act.department}</div>
                          <div className="text-[11px] text-[#5A604D] truncate">{act.recommendedAction}</div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#FAF7EC] border border-[#DCE2C4] text-[#303329] shrink-0">
                          {act.status}
                        </span>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>

            <div>
              <h3 className="text-xs font-semibold text-[#303329] mb-3">
                Feedback Records ({selectedIssue.evidenceQuotes.length})
              </h3>
              <div className="space-y-2.5">
                {selectedIssue.evidenceQuotes.map((ev, idx) => {
                  const rowKey = `${selectedIssue.id}-${idx}`;
                  const isOpen = expandedFeedbackId === rowKey;
                  return (
                    <div key={rowKey} className="rounded-lg bg-[#F1E8C7]/50 border border-[#DCE2C4] p-3 text-xs space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-[#343D25] flex flex-wrap items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded-full font-sans text-[10px] font-bold ${
                              ev.sourceLabel === 'Employee'
                                ? 'bg-[#343D25] text-[#FAF7EC]'
                                : 'bg-[#9CA764]/25 text-[#20251C]'
                            }`}
                          >
                            {ev.sourceLabel || 'Customer'}
                          </span>
                          <span>{ev.storeId || 'Store Unspecified'} · {ev.channel} · {ev.date}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setExpandedFeedbackId(isOpen ? null : rowKey)}
                          className="text-[11px] font-semibold text-[#343D25] hover:underline cursor-pointer"
                        >
                          {isOpen ? 'Hide Full Record' : 'Open Record'}
                        </button>
                      </div>
                      <p className={`text-[#303329] ${isOpen ? '' : 'line-clamp-2'}`}>{ev.quote}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-[#DCE2C4] flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setSelectedIssue(null)}
                className="px-4 py-2 text-xs font-medium text-[#5A604D] hover:text-[#303329] transition-colors"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  onRouteIssueToAction(selectedIssue);
                  setSelectedIssue(null);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#20251C] bg-[#9CA764] hover:bg-[#8E9A57] rounded-lg transition-colors"
              >
                <GitPullRequest className="w-3.5 h-3.5" />
                <span>Send to {selectedIssue.department} Team</span>
              </button>
            </div>
          </div>
        )}
      </SlideOverDrawer>
    </div>
  );
}
