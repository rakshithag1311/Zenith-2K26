import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Layers,
  MessageSquareWarning,
  RefreshCw,
  RotateCcw,
  Search,
  Store,
  Unlink,
  Wrench,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { TestMLPredictionPanel } from '../components/overview/TestMLPredictionPanel';
import { DeduplicationVisualizer } from '../components/ui/DeduplicationVisualizer';
import { EmailNotificationBadge } from '../components/ui/EmailNotificationBadge';
import { PolicyFlagNote, SeverityText } from '../components/ui/SeverityText';
import { retryAllFailedEmailNotifications, useUserDashboard } from '../services/intelligenceService';
import {
  ActionItem,
  EmailNotificationInfo,
  FeedbackEntry,
  NavPageId,
  RegionId,
  Severity,
  UserRole,
} from '../types/intelligence';

interface EmployeeFeedbackPageProps {
  globalRegion: RegionId;
  userRole?: UserRole;
  onNavigate?: (page: NavPageId) => void;
}

const VALID_DEPARTMENTS = new Set([
  'Store Operations',
  'Supply Chain',
  'Merchandising',
  'Digital',
  'HR',
]);

const QUICK_TOPICS = [
  'Stock shortages',
  'Equipment problems',
  'Cleanliness issues',
  'Staff shortages',
  'Customer complaints',
  'Delivery problems',
  'Other operational issues',
];

const SEVERITY_OPTIONS: ('All' | Severity)[] = ['All', 'Critical', 'High', 'Medium', 'Low'];
const REGION_OPTIONS: { value: 'all' | 'south' | 'west' | 'north' | 'east' | 'central' | 'unassigned'; label: string }[] = [
  { value: 'all', label: 'All Regions' },
  { value: 'south', label: 'South' },
  { value: 'west', label: 'West' },
  { value: 'north', label: 'North' },
  { value: 'east', label: 'East' },
  { value: 'central', label: 'Central' },
  { value: 'unassigned', label: 'Store ID Needed' },
];

function getEntrySourceGroup(entry: FeedbackEntry): 'customer' | 'employee' {
  if (entry.sourceGroup === 'employee' || entry.sourceGroup === 'customer') {
    return entry.sourceGroup;
  }
  if (entry.submitterRole === 'employee' || entry.channel === 'Staff WhatsApp Notes') {
    return 'employee';
  }
  return 'customer';
}

function getEntrySourceLabel(entry: FeedbackEntry): 'Customer' | 'Employee' {
  if (entry.sourceLabel === 'Customer' || entry.sourceLabel === 'Employee') {
    return entry.sourceLabel;
  }
  return getEntrySourceGroup(entry) === 'employee' ? 'Employee' : 'Customer';
}

export function EmployeeFeedbackPage({
  globalRegion,
  userRole = 'manager',
  onNavigate,
}: EmployeeFeedbackPageProps) {
  const { feedbackEntries, actionItems, deduplicatedClusters, bundleLoading } = useUserDashboard();

  const [sourceFilter, setSourceFilter] = useState<'all' | 'customer' | 'employee'>('all');
  const [storeFilter, setStoreFilter] = useState<string>('ALL');
  const [regionFilter, setRegionFilter] = useState<string>('inherit');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [severityFilter, setSeverityFilter] = useState<'All' | Severity>('All');
  const [priorityFilter, setPriorityFilter] = useState<'All' | Severity>('All');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | '7d' | '30d'>('all');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'stream' | 'grouped'>('stream');

  const [notifOverrides, setNotifOverrides] = useState<Record<string, EmailNotificationInfo>>({});
  const [retryingAll, setRetryingAll] = useState(false);
  const [retryAllNote, setRetryAllNote] = useState<string | null>(null);

  const effectiveRegionFilter = regionFilter === 'inherit' ? globalRegion : regionFilter;

  const visibleBaseEntries = useMemo(() => {
    return feedbackEntries.filter(
      (entry) =>
        !entry.issueCategory.toUpperCase().startsWith('MANUAL:') &&
        !entry.originalText.startsWith('[Manual Task]')
    );
  }, [feedbackEntries]);

  const { actionByFeedbackId, actionByGroupKey, actionByStoreIssue } = useMemo(() => {
    const byFb = new Map<string, ActionItem>();
    const byGroup = new Map<string, ActionItem>();
    const byStoreIssue = new Map<string, ActionItem>();
    actionItems.forEach((a) => {
      if (a.feedbackId && !byFb.has(a.feedbackId)) {
        byFb.set(a.feedbackId, a);
      }
      if (a.storeGroupKey && !byGroup.has(a.storeGroupKey)) {
        byGroup.set(a.storeGroupKey, a);
      }
      const key = `${a.storeId || ''}::${a.issueTitle}`;
      if (!byStoreIssue.has(key)) {
        byStoreIssue.set(key, a);
      }
    });
    return { actionByFeedbackId: byFb, actionByGroupKey: byGroup, actionByStoreIssue: byStoreIssue };
  }, [actionItems]);

  const storeOptions = useMemo(() => {
    const map = new Map<string, string>();
    let hasUnspecified = false;
    visibleBaseEntries.forEach((e) => {
      if (!e.storeId) {
        hasUnspecified = true;
      } else {
        map.set(e.storeId, e.storeName && e.storeName !== `Store ${e.storeId}` ? `${e.storeId} · ${e.storeName}` : e.storeId);
      }
    });
    const list = Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([value, label]) => ({ value, label }));
    if (hasUnspecified) {
      list.push({ value: '__UNSPECIFIED__', label: 'Store Identification Required' });
    }
    return list;
  }, [visibleBaseEntries]);

  const categoryOptions = useMemo(() => {
    const set = new Set<string>();
    visibleBaseEntries.forEach((e) => {
      if (e.issueCategory) set.add(e.issueCategory);
    });
    return Array.from(set).sort();
  }, [visibleBaseEntries]);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    const nowMs = Date.now();
    const todayStr = new Date().toISOString().slice(0, 10);

    return visibleBaseEntries.filter((entry) => {
      const srcGroup = getEntrySourceGroup(entry);
      if (sourceFilter !== 'all' && srcGroup !== sourceFilter) return false;
      if (effectiveRegionFilter !== 'all' && entry.region !== effectiveRegionFilter) return false;

      if (storeFilter === '__UNSPECIFIED__') {
        if (entry.storeId) return false;
      } else if (storeFilter !== 'ALL') {
        if (entry.storeId.toUpperCase() !== storeFilter.toUpperCase()) return false;
      }

      if (categoryFilter !== 'ALL' && entry.issueCategory !== categoryFilter) return false;
      if (severityFilter !== 'All' && entry.severity !== severityFilter) return false;

      const entryPriority = entry.combinedPriority ?? entry.severity;
      if (priorityFilter !== 'All' && entryPriority !== priorityFilter) return false;

      if (dateFilter === 'today' && entry.date !== todayStr) return false;
      if (dateFilter === '7d') {
        const ts = Date.parse((entry.timestamp || entry.date).replace(' ', 'T'));
        if (!Number.isNaN(ts) && nowMs - ts > 7 * 86_400_000) return false;
      }
      if (dateFilter === '30d') {
        const ts = Date.parse((entry.timestamp || entry.date).replace(' ', 'T'));
        if (!Number.isNaN(ts) && nowMs - ts > 30 * 86_400_000) return false;
      }

      if (!q) return true;
      return (
        entry.originalText.toLowerCase().includes(q) ||
        entry.storeId.toLowerCase().includes(q) ||
        entry.storeName.toLowerCase().includes(q) ||
        entry.issueCategory.toLowerCase().includes(q) ||
        entry.department.toLowerCase().includes(q) ||
        getEntrySourceLabel(entry).toLowerCase().includes(q) ||
        (entry.sourceDetail ?? entry.channel).toLowerCase().includes(q) ||
        (entry.assignedOwner ?? '').toLowerCase().includes(q)
      );
    });
  }, [
    visibleBaseEntries,
    sourceFilter,
    effectiveRegionFilter,
    storeFilter,
    categoryFilter,
    severityFilter,
    priorityFilter,
    dateFilter,
    search,
  ]);

  const filteredClusters = useMemo(() => {
    return deduplicatedClusters.filter((c) => {
      if (effectiveRegionFilter !== 'all' && c.region !== effectiveRegionFilter) return false;
      if (storeFilter === '__UNSPECIFIED__') return false;
      if (storeFilter !== 'ALL' && c.storeId.toUpperCase() !== storeFilter.toUpperCase()) return false;
      return true;
    });
  }, [deduplicatedClusters, effectiveRegionFilter, storeFilter]);

  const resolveLinkedAction = (entry: FeedbackEntry): ActionItem | undefined => {
    return (
      actionByFeedbackId.get(entry.id) ??
      (entry.storeGroupKey ? actionByGroupKey.get(entry.storeGroupKey) : undefined) ??
      actionByStoreIssue.get(`${entry.storeId || ''}::${entry.issueCategory}`)
    );
  };

  const totalCount = visibleBaseEntries.length;
  const customerCount = visibleBaseEntries.filter((e) => getEntrySourceGroup(e) === 'customer').length;
  const employeeCount = visibleBaseEntries.filter((e) => getEntrySourceGroup(e) === 'employee').length;
  const groupedIncidentCount = deduplicatedClusters.length;

  const failedEmailCount = visibleBaseEntries.filter((n) => {
    const notif = notifOverrides[n.id] ?? n.emailNotification;
    return notif && notif.status !== 'sent';
  }).length;

  const hasActiveFilters =
    sourceFilter !== 'all' ||
    storeFilter !== 'ALL' ||
    regionFilter !== 'inherit' ||
    categoryFilter !== 'ALL' ||
    severityFilter !== 'All' ||
    priorityFilter !== 'All' ||
    dateFilter !== 'all' ||
    Boolean(search);

  const resetFilters = () => {
    setSourceFilter('all');
    setStoreFilter('ALL');
    setRegionFilter('inherit');
    setCategoryFilter('ALL');
    setSeverityFilter('All');
    setPriorityFilter('All');
    setDateFilter('all');
    setSearch('');
  };

  const handleRetryAllFailed = async () => {
    if (retryingAll) return;
    setRetryingAll(true);
    setRetryAllNote(null);
    try {
      const res = await retryAllFailedEmailNotifications();
      setNotifOverrides({});
      setRetryAllNote(
        res.sent > 0 && res.failed === 0
          ? `Sent ${res.sent} email alert(s) successfully.`
          : res.lastError
            ? `Sent ${res.sent}, failed ${res.failed}: ${res.lastError}`
            : `Processed ${res.retried} alert(s).`
      );
    } catch (err) {
      setRetryAllNote(err instanceof Error ? err.message : 'Retry failed.');
    } finally {
      setRetryingAll(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Unified Store Feedback Summary */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setSourceFilter('all')}
          className={`surface-panel rounded-xl p-4 text-left transition-colors cursor-pointer ${
            sourceFilter === 'all' ? 'border-[#343D25]' : 'hover:border-[#9CA764]'
          }`}
        >
          <div className="text-xs text-[#5A604D]">All Store Feedback</div>
          <div className="text-2xl font-bold font-mono text-[#303329] mt-1">{totalCount}</div>
          <div className="text-[11px] text-[#5A604D] mt-0.5">Customer + Employee combined</div>
        </button>

        <button
          type="button"
          onClick={() => setSourceFilter(sourceFilter === 'customer' ? 'all' : 'customer')}
          className={`surface-panel rounded-xl p-4 text-left transition-colors cursor-pointer ${
            sourceFilter === 'customer' ? 'border-[#343D25]' : 'hover:border-[#9CA764]'
          }`}
        >
          <div className="text-xs text-[#5A604D]">Customer Feedback</div>
          <div className="text-2xl font-bold font-mono text-[#343D25] mt-1">{customerCount}</div>
          <div className="text-[11px] text-[#5A604D] mt-0.5">Reviews, ratings, call logs</div>
        </button>

        <button
          type="button"
          onClick={() => setSourceFilter(sourceFilter === 'employee' ? 'all' : 'employee')}
          className={`surface-panel rounded-xl p-4 text-left transition-colors cursor-pointer ${
            sourceFilter === 'employee' ? 'border-[#343D25]' : 'hover:border-[#9CA764]'
          }`}
        >
          <div className="text-xs text-[#5A604D]">Employee Feedback</div>
          <div className="text-2xl font-bold font-mono text-[#2E6F40] mt-1">{employeeCount}</div>
          <div className="text-[11px] text-[#5A604D] mt-0.5">Shift notes &amp; floor reports</div>
        </button>

        <button
          type="button"
          onClick={() => setViewMode(viewMode === 'grouped' ? 'stream' : 'grouped')}
          className={`surface-panel rounded-xl p-4 text-left transition-colors cursor-pointer ${
            viewMode === 'grouped' ? 'border-[#343D25]' : 'hover:border-[#9CA764]'
          }`}
        >
          <div className="text-xs text-[#5A604D]">Grouped Store Problems</div>
          <div className="text-2xl font-bold font-mono text-[#B86A1B] mt-1">{groupedIncidentCount}</div>
          <div className="text-[11px] text-[#5A604D] mt-0.5">Matched by exact Store ID</div>
        </button>
      </section>

      {/* Topic Guide */}
      <section className="surface-panel rounded-2xl p-5 space-y-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#9CA764]/20 border border-[#9CA764]/35 flex items-center justify-center shrink-0">
            <Wrench className="w-4.5 h-4.5 text-[#343D25]" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-[#303329]">
              Unified Store Feedback &amp; Shift Notes
            </h2>
            <p className="text-xs text-[#5A604D] mt-0.5">
              Submit store shift notes below and inspect every customer and employee report for each store in one place.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {QUICK_TOPICS.map((topic) => (
            <span
              key={topic}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-[#F1E8C7]/75 border border-[#DCE2C4] text-[#303329]"
            >
              <ClipboardList className="w-3 h-3 text-[#343D25]" aria-hidden="true" />
              {topic}
            </span>
          ))}
        </div>
      </section>

      {/* Existing Employee Submission Form */}
      <TestMLPredictionPanel mode="employee" userRole={userRole} onNavigate={onNavigate} />

      {/* Unified Store-Level Feedback Workspace */}
      <section className="surface-panel rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[#303329]">
              Store Feedback Workspace ({filteredEntries.length})
            </h3>
            <p className="text-xs text-[#5A604D]">
              Customer reviews, app ratings, call transcripts, and employee shift notes matched by exact Store ID.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {userRole !== 'customer' && failedEmailCount > 0 && (
              <button
                type="button"
                disabled={retryingAll}
                onClick={() => void handleRetryAllFailed()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#343D25] bg-[#F1E8C7] hover:bg-[#DCE2C4] border border-[#9CA764]/50 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${retryingAll ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>{retryingAll ? 'Retrying Alerts...' : `Retry Failed Alerts (${failedEmailCount})`}</span>
              </button>
            )}

            <div className="inline-flex p-0.5 rounded-lg bg-[#F1E8C7] border border-[#DCE2C4]">
              <button
                type="button"
                onClick={() => setViewMode('stream')}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  viewMode === 'stream' ? 'bg-[#343D25] text-[#FAF7EC]' : 'text-[#5A604D] hover:text-[#303329]'
                }`}
              >
                All Messages ({filteredEntries.length})
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grouped')}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  viewMode === 'grouped' ? 'bg-[#343D25] text-[#FAF7EC]' : 'text-[#5A604D] hover:text-[#303329]'
                }`}
              >
                Grouped By Store ({filteredClusters.length})
              </button>
            </div>
          </div>
        </div>

        {/* Source Filter Tabs + Store/Region/Category/Severity/Priority/Date Filters */}
        <div className="p-3.5 rounded-xl bg-[#F1E8C7]/45 border border-[#DCE2C4] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `All Feedback (${totalCount})` },
                  { id: 'customer', label: `Customer Feedback (${customerCount})` },
                  { id: 'employee', label: `Employee Feedback (${employeeCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSourceFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                    sourceFilter === tab.id
                      ? 'bg-[#343D25] text-[#FAF7EC]'
                      : 'bg-[#FAF7EC] border border-[#DCE2C4] text-[#5A604D] hover:text-[#303329]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#343D25] hover:text-[#20251C] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset filters</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5">
            <div className="lg:col-span-2 relative">
              <Search className="w-3.5 h-3.5 text-[#5A604D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search message, store (e.g. HYD-024), or issue..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#FAF7EC] border border-[#DCE2C4] rounded-lg text-[#303329] placeholder:text-[#5A604D]/70 focus:outline-none focus:border-[#343D25]"
              />
            </div>

            <select
              aria-label="Filter by store"
              value={storeFilter}
              onChange={(e) => setStoreFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-[#FAF7EC] border border-[#DCE2C4] rounded-lg text-[#303329] focus:outline-none focus:border-[#343D25]"
            >
              <option value="ALL">All Stores</option>
              {storeOptions.map((st) => (
                <option key={st.value} value={st.value}>
                  {st.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by region"
              value={regionFilter}
              onChange={(e) => setRegionFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-[#FAF7EC] border border-[#DCE2C4] rounded-lg text-[#303329] focus:outline-none focus:border-[#343D25]"
            >
              <option value="inherit">
                {globalRegion === 'all' ? 'All Regions' : `Header: ${globalRegion}`}
              </option>
              {REGION_OPTIONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by issue category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-[#FAF7EC] border border-[#DCE2C4] rounded-lg text-[#303329] focus:outline-none focus:border-[#343D25]"
            >
              <option value="ALL">All Categories</option>
              {categoryOptions.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <div className="grid grid-cols-2 gap-1.5">
              <select
                aria-label="Filter by severity"
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value as 'All' | Severity)}
                className="px-2 py-1.5 text-xs bg-[#FAF7EC] border border-[#DCE2C4] rounded-lg text-[#303329] focus:outline-none focus:border-[#343D25]"
              >
                {SEVERITY_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s === 'All' ? 'Severity' : s}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by combined priority"
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value as 'All' | Severity)}
                className="px-2 py-1.5 text-xs bg-[#FAF7EC] border border-[#DCE2C4] rounded-lg text-[#303329] focus:outline-none focus:border-[#343D25]"
              >
                {SEVERITY_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s === 'All' ? 'Priority' : s}
                  </option>
                ))}
              </select>
            </div>

            <select
              aria-label="Filter by date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value as 'all' | 'today' | '7d' | '30d')}
              className="px-2.5 py-1.5 text-xs bg-[#FAF7EC] border border-[#DCE2C4] rounded-lg text-[#303329] focus:outline-none focus:border-[#343D25]"
            >
              <option value="all">All Dates</option>
              <option value="today">Today</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
            </select>
          </div>
        </div>

        {retryAllNote && (
          <div className="text-xs px-3 py-2 rounded-lg bg-[#FAF7EC] border border-[#DCE2C4] text-[#303329]">
            {retryAllNote}
          </div>
        )}

        {viewMode === 'grouped' ? (
          filteredClusters.length === 0 ? (
            <div className="py-8 text-center space-y-2 bg-[#F1E8C7]/35 rounded-xl border border-[#DCE2C4]">
              <Layers className="w-6 h-6 text-[#5A604D] mx-auto" aria-hidden="true" />
              <p className="text-xs font-medium text-[#303329]">
                No grouped store issues yet for this selection.
              </p>
              <p className="text-xs text-[#5A604D]">
                When multiple customer or employee reports share a Store ID and issue, they are grouped automatically.
              </p>
            </div>
          ) : (
            <DeduplicationVisualizer clusters={filteredClusters} />
          )
        ) : bundleLoading && visibleBaseEntries.length === 0 ? (
          <div className="text-xs text-[#5A604D] py-6 text-center">Loading unified store feedback...</div>
        ) : filteredEntries.length === 0 ? (
          <div className="py-8 text-center space-y-2 bg-[#F1E8C7]/35 rounded-xl border border-[#DCE2C4]">
            <MessageSquareWarning className="w-6 h-6 text-[#5A604D] mx-auto" aria-hidden="true" />
            <p className="text-xs font-medium text-[#303329]">
              {visibleBaseEntries.length === 0
                ? 'No customer or employee feedback saved yet.'
                : 'No feedback matches the selected filters.'}
            </p>
            <p className="text-xs text-[#5A604D]">
              {visibleBaseEntries.length === 0
                ? 'Submit a shift note above or receive customer feedback to populate this workspace.'
                : 'Reset filters to see all customer and employee feedback.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredEntries.map((note) => {
              const linkedAction = resolveLinkedAction(note);
              const assignedDept = String(
                linkedAction?.department ?? note.assignedDepartment ?? note.department ?? ''
              );
              const hasValidDept = VALID_DEPARTMENTS.has(assignedDept);
              const isManualReview =
                assignedDept === 'Needs Manual Review' ||
                note.issueCategory.toUpperCase().startsWith('UNCERTAIN');
              const rawOwner =
                (linkedAction?.assignedOwner && linkedAction.assignedOwner !== 'Unassigned'
                  ? linkedAction.assignedOwner
                  : null) ??
                (note.assignedOwner && note.assignedOwner !== 'Unassigned'
                  ? note.assignedOwner
                  : null);
              const assignedOwner = rawOwner ?? (hasValidDept ? `${assignedDept} Team` : 'Unassigned');

              const srcLabel = getEntrySourceLabel(note);
              const srcDetail = note.sourceDetail || note.channel;
              const combinedPriority = note.combinedPriority ?? note.severity;
              const needsStoreId = !note.storeId || note.storeIdentificationRequired;
              const storeIdDisplay = note.storeId || 'Unassigned';
              const storeNameDisplay = note.storeId
                ? note.storeName && note.storeName !== `Store ${note.storeId}`
                  ? note.storeName
                  : `Store ${note.storeId}`
                : 'Store Identification Required';

              const taskStatus = isManualReview
                ? 'Needs Review'
                : note.actionStatus ?? linkedAction?.status ?? (note.actionable ? 'Routed' : 'Logged');

              return (
                <article
                  key={note.id}
                  className="p-4 rounded-xl bg-[#F1E8C7]/45 border border-[#DCE2C4] flex flex-col gap-3"
                >
                  {/* Row 1: Source Label + Channel + Store ID/Name + Timestamp */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex flex-wrap items-center gap-2 text-[#5A604D]">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-bold border ${
                          srcLabel === 'Employee'
                            ? 'bg-[#343D25] text-[#FAF7EC] border-[#343D25]'
                            : 'bg-[#9CA764]/25 text-[#20251C] border-[#9CA764]/50'
                        }`}
                      >
                        {srcLabel}
                      </span>

                      <span className="px-2 py-0.5 rounded-full bg-[#FAF7EC] border border-[#DCE2C4] text-[#303329] font-medium">
                        {srcDetail}
                      </span>

                      {needsStoreId ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#B86A1B]/12 border border-[#B86A1B]/30 text-[#8D4F12] font-semibold">
                          <AlertCircle className="w-3 h-3" aria-hidden="true" />
                          <span>Store Identification Required</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#343D25]">
                          <Store className="w-3.5 h-3.5" aria-hidden="true" />
                          <span className="font-mono">{storeIdDisplay}</span>
                          {storeNameDisplay !== `Store ${storeIdDisplay}` && (
                            <span className="font-sans text-[#5A604D]">· {storeNameDisplay}</span>
                          )}
                        </span>
                      )}

                      <span className="capitalize">{note.region}</span>
                      <span>·</span>
                      <span className="font-mono tabular-nums">{note.timestamp || note.date}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {note.mergedIncidentId && (
                        <span className="px-2 py-0.5 rounded-full bg-[#DCE2C4]/70 text-[#343D25] font-mono font-semibold">
                          Grouped: {note.groupCustomerCount ?? 0}C + {note.groupEmployeeCount ?? 0}E
                        </span>
                      )}
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FAF7EC] border border-[#DCE2C4] text-[#303329]">
                        {taskStatus}
                      </span>
                    </div>
                  </div>

                  {/* Row 2: Original Feedback Message */}
                  <p className="text-xs sm:text-sm text-[#303329] font-medium leading-relaxed">
                    &ldquo;{note.originalText}&rdquo;
                  </p>

                  {/* Row 3: ML Classification, Severity, Combined Priority, Confidence, Department, Actionability */}
                  <div className="pt-2.5 border-t border-[#DCE2C4]/80 flex flex-wrap items-center justify-between gap-2.5 text-xs">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                      <span className="font-semibold text-[#303329]">{note.issueCategory}</span>
                      <span className="text-[#DCE2C4]">·</span>
                      <span className="text-[#5A604D]">
                        Dept: <strong className="text-[#343D25]">{assignedDept || 'Needs Manual Review'}</strong>
                      </span>
                      {hasValidDept && (
                        <>
                          <span className="text-[#DCE2C4]">·</span>
                          <span className="text-[#2E6F40] font-medium">Owner: {assignedOwner}</span>
                        </>
                      )}
                      {note.policyFlag && (
                        <>
                          <span className="text-[#DCE2C4]">·</span>
                          <PolicyFlagNote flag={note.policyFlag} />
                        </>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-[11px]">
                      <span className="inline-flex items-center gap-1">
                        <span className="text-[#5A604D]">Severity:</span>
                        <SeverityText severity={note.severity} />
                      </span>

                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FAF7EC] border border-[#DCE2C4]">
                        <span className="text-[#5A604D]">Priority:</span>
                        <SeverityText severity={combinedPriority} showIcon={false} />
                        {typeof note.combinedPriorityScore === 'number' && (
                          <span className="font-mono text-[#5A604D]">({Math.round(note.combinedPriorityScore)})</span>
                        )}
                      </span>

                      <span className="font-mono tabular-nums text-[#303329] font-medium">
                        {note.confidence}% conf.
                      </span>

                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          note.actionable ? 'text-[#2E6F40]' : 'text-[#5A604D]'
                        }`}
                      >
                        {note.actionable ? (
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <Unlink className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>{note.actionable ? 'Actionable' : 'Not Actionable'}</span>
                      </span>
                    </div>
                  </div>

                  {/* Row 4: High-Severity Email Notification Status */}
                  {userRole !== 'customer' && note.emailNotification && (
                    <div className="pt-2 border-t border-[#DCE2C4]/70 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-[#5A604D]">
                        Department Email Alert ({assignedDept})
                      </span>
                      <EmailNotificationBadge
                        notification={notifOverrides[note.id] ?? note.emailNotification}
                        onUpdated={(updated) =>
                          setNotifOverrides((prev) => ({ ...prev, [note.id]: updated }))
                        }
                        onOpenSettings={
                          userRole === 'manager' && onNavigate
                            ? () => onNavigate('settings')
                            : undefined
                        }
                      />
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
