import {
  ArrowDownRight,
  ArrowUpDown,
  ArrowUpRight,
  GitPullRequest,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useUserDashboard } from '../services/intelligenceService';
import { Department, IssueCategory, Severity } from '../types/intelligence';
import { SeverityText } from '../components/ui/SeverityText';
import { SlideOverDrawer } from '../components/ui/SlideOverDrawer';

interface IssueExplorerPageProps {
  onRouteIssueToAction: (issue: IssueCategory) => void;
  onNavigateOverview?: () => void;
}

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
  const stroke = positiveBad ? '#FF6B7A' : '#42D9E8';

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

export function IssueExplorerPage({ onRouteIssueToAction, onNavigateOverview }: IssueExplorerPageProps) {
  const { issueCategories, bundleLoading } = useUserDashboard();
  const [department, setDepartment] = useState<'All' | Department>('All');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortField>('reports');
  const [sortAsc, setSortAsc] = useState(false);
  const [selectedIssue, setSelectedIssue] = useState<IssueCategory | null>(null);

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
                      ? 'bg-[#9275FF] text-white'
                      : 'bg-white/[0.03] text-slate-400 hover:text-white hover:bg-white/[0.07]'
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

          {/* Search */}
          <div className="relative w-full lg:w-72 shrink-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search issue category or store..."
              className="w-full pl-8 pr-3 py-2 text-xs text-white placeholder:text-slate-500 bg-[#0B1020] border border-white/10 rounded-lg focus:outline-none focus:border-[#9275FF]"
            />
          </div>
        </div>

        {/* Summary Metadata Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/8 text-xs text-slate-400">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>
              Showing <strong className="font-mono tabular-nums text-white">{filteredIssues.length}</strong> of{' '}
              <span className="font-mono tabular-nums">{issueCategories.length}</span> problem categories
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Total reports:{' '}
              <strong className="font-mono tabular-nums text-[#42D9E8]">
                {totalReportsInView.toLocaleString('en-IN')}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Needs action:{' '}
              <strong className="font-mono tabular-nums text-white">{avgActionability}%</strong>
            </span>
          </div>
          <span>Click any problem card to read sample messages and stores</span>
        </div>
      </section>

      {/* Visual Problem Category Cards (Beginner-Friendly Grid) */}
      <section>
        {bundleLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 animate-pulse">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-44 rounded-xl bg-white/[0.04] border border-white/6" />
            ))}
          </div>
        ) : filteredIssues.length === 0 ? (
          <div className="surface-panel rounded-xl py-16 text-center px-6 space-y-3">
            <p className="text-sm font-medium text-white">
              {issueCategories.length === 0
                ? 'No problem categories in your workspace yet.'
                : `No problem categories match "${search}".`}
            </p>
            <p className="text-xs text-slate-400">
              {issueCategories.length === 0
                ? 'Submit your first feedback on Overview to see your own store problem categories here.'
                : 'Try clearing your search or department filter.'}
            </p>
            {issueCategories.length === 0 && onNavigateOverview ? (
              <button
                type="button"
                onClick={onNavigateOverview}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#9275FF] hover:bg-[#8263FA] rounded-lg"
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
                className="px-4 py-2 text-xs font-semibold text-white bg-[#9275FF] hover:bg-[#8263FA] rounded-lg"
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
                  className="surface-panel hover:border-[#9275FF]/45 rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors cursor-pointer"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono text-[#42D9E8] font-semibold">{issue.id}</span>
                        <span className="text-slate-600">·</span>
                        <span className="text-slate-300 font-medium">{issue.department}</span>
                      </div>
                      <SeverityText severity={issue.severity} />
                    </div>

                    <h3 className="text-sm font-semibold text-white mt-2 leading-snug flex items-center gap-1.5">
                      <span>{issue.name}</span>
                      {issue.policyMandatoryHigh && (
                        <ShieldAlert
                          className="w-3.5 h-3.5 text-[#FF6B7A] shrink-0"
                          aria-label="Safety/hygiene policy active"
                        />
                      )}
                    </h3>
                    <p className="text-xs text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                      {issue.description}
                    </p>
                  </div>

                  <div className="space-y-3 pt-3 border-t border-white/8">
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <div className="text-[11px] text-slate-400">Reports</div>
                        <div className="font-mono tabular-nums font-bold text-white mt-0.5">
                          {issue.reports.toLocaleString('en-IN')}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-400">Stores</div>
                        <div className="font-mono tabular-nums font-semibold text-slate-200 mt-0.5">
                          {issue.affectedStores}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-400">Weekly Change</div>
                        <div
                          className={`inline-flex items-center gap-0.5 font-mono tabular-nums font-semibold mt-0.5 ${
                            isRising ? 'text-[#FF6B7A]' : 'text-[#34D399]'
                          }`}
                        >
                          {isRising ? (
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          ) : (
                            <ArrowDownRight className="w-3.5 h-3.5" />
                          )}
                          {isRising ? '+' : ''}
                          {issue.weeklyTrendPct.toFixed(1)}%
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <MiniSparkline points={issue.sparkline} positiveBad={isRising} />
                      <span className="text-[#42D9E8] font-medium">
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

      {/* Evidence Detail Slide-Over Drawer */}
      <SlideOverDrawer
        open={Boolean(selectedIssue)}
        onClose={() => setSelectedIssue(null)}
        title={selectedIssue ? `${selectedIssue.id} · ${selectedIssue.name}` : ''}
        subtitle={
          selectedIssue
            ? `Owning Function: ${selectedIssue.department} · ${selectedIssue.affectedStores} affected stores`
            : ''
        }
      >
        {selectedIssue && (
          <div className="space-y-6">
            <p className="text-sm text-slate-300 leading-relaxed">{selectedIssue.description}</p>

            {/* Key Metrics Row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-y border-white/8">
              <div>
                <div className="text-[11px] text-slate-400">Weekly Reports</div>
                <div className="text-lg font-bold font-mono tabular-nums text-white mt-0.5">
                  {selectedIssue.reports}
                  <span className="text-xs font-normal text-slate-500 ml-1">
                    (prev {selectedIssue.previousReports})
                  </span>
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Weekly Velocity</div>
                <div
                  className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${
                    selectedIssue.weeklyTrendPct > 0 ? 'text-[#FF6B7A]' : 'text-[#34D399]'
                  }`}
                >
                  {selectedIssue.weeklyTrendPct > 0 ? '+' : ''}
                  {selectedIssue.weeklyTrendPct.toFixed(1)}%
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Severity</div>
                <div className="mt-1.5">
                  <SeverityText severity={selectedIssue.severity} />
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Actionability</div>
                <div className="text-lg font-bold font-mono tabular-nums text-[#42D9E8] mt-0.5">
                  {selectedIssue.actionabilityPct}%
                </div>
              </div>
            </div>

            {selectedIssue.policyMandatoryHigh && (
              <div className="p-4 rounded-lg bg-[#FF6B7A]/10 border border-[#FF6B7A]/25 text-xs text-[#FFD3D8] flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-[#FF6B7A] shrink-0 mt-0.5" />
                <div>
                  <strong className="text-white">Mandatory High-Severity Policy Active:</strong> Safety,
                  allergens, hygiene, and staff misconduct categories bypass minimum volume thresholds for escalation.
                </div>
              </div>
            )}

            {/* Affected Stores */}
            <div>
              <h3 className="text-xs font-semibold text-slate-300 mb-2">
                Primary Affected Store IDs ({selectedIssue.affectedStores} total)
              </h3>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-[#42D9E8]">
                {selectedIssue.sampleStoreIds.map((store, idx) => (
                  <span key={store}>
                    {store}
                    {idx < selectedIssue.sampleStoreIds.length - 1 && (
                      <span className="text-slate-600 ml-3">·</span>
                    )}
                  </span>
                ))}
              </div>
            </div>

            {/* Verbatim Evidence Quotes */}
            <div>
              <h3 className="text-xs font-semibold text-slate-300 mb-3">Supporting Feedback Evidence</h3>
              <div className="space-y-3">
                {selectedIssue.evidenceQuotes.map((ev, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-lg bg-[#0B1020] border border-white/8 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono tabular-nums">
                      <span>
                        <strong className="text-[#42D9E8]">{ev.storeId}</strong> · {ev.channel}
                      </span>
                      <span>{ev.date}</span>
                    </div>
                    <p className="text-xs text-slate-100 leading-relaxed">"{ev.quote}"</p>
                    {ev.normalized && (
                      <p className="text-xs text-slate-400">
                        <span className="text-[#9275FF]">Normalized:</span> {ev.normalized}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Route to Action Center */}
            <div className="pt-4 border-t border-white/8 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setSelectedIssue(null)}
                className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-white transition-colors"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  onRouteIssueToAction(selectedIssue);
                  setSelectedIssue(null);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#9275FF] hover:bg-[#8263FA] rounded-lg transition-colors"
              >
                <GitPullRequest className="w-3.5 h-3.5" />
                <span>Route to {selectedIssue.department} Action Center</span>
              </button>
            </div>
          </div>
        )}
      </SlideOverDrawer>
    </div>
  );
}
