import {
  AlertOctagon,
  CheckCircle2,
  Clock,
  Eye,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
  Wrench,
} from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import {
  ActionItem,
  ActionStatus,
  Department,
  EmailNotificationInfo,
  RegionId,
  Severity,
} from '../types/intelligence';
import { EmailNotificationBadge } from '../components/ui/EmailNotificationBadge';
import { ActionStatusText, PolicyFlagNote, SeverityText } from '../components/ui/SeverityText';
import { SlideOverDrawer } from '../components/ui/SlideOverDrawer';

const DEPARTMENTS_ONLY: Department[] = [
  'Store Operations',
  'Supply Chain',
  'Merchandising',
  'Digital',
  'HR',
];

const DEPARTMENT_DESCRIPTIONS: Record<Department, string> = {
  'Store Operations': 'Queues, freezers, equipment, cleanliness, safety',
  'Supply Chain': 'Stockouts, freshness, delivery delays, missing items',
  Merchandising: 'Shelf pricing, promotions, labels, product range',
  Digital: 'UPI/card payments, app crashes, refunds, loyalty points',
  HR: 'Floor staffing, staff conduct, shift support',
};

interface ActionCenterPageProps {
  globalRegion: RegionId;
  items: ActionItem[];
  loading?: boolean;
  userName?: string;
  onAssignOwner: (id: string, owner: string) => void;
  onEscalate: (id: string) => void;
  onUpdateStatus: (id: string, status: ActionStatus) => void;
  onSaveNotes?: (id: string, notes: string) => void;
  onCreateTask?: (task: {
    title: string;
    description: string;
    storeId: string;
    region: Exclude<RegionId, 'all'>;
    department: Department;
    severity: Severity;
    assignedOwner: string;
  }) => void;
  onNavigateOverview?: () => void;
  onOpenSettings?: () => void;
}

const ALL_STATUSES: ActionStatus[] = ['Pending', 'In Progress', 'Resolved'];
const DEPARTMENTS: ('All' | Department)[] = ['All', ...DEPARTMENTS_ONLY];
const SEVERITIES: ('All' | Severity)[] = ['All', 'Critical', 'High', 'Medium', 'Low'];

export function ActionCenterPage({
  globalRegion,
  items,
  loading = false,
  userName = 'Store Manager',
  onAssignOwner,
  onEscalate,
  onUpdateStatus,
  onSaveNotes,
  onCreateTask,
  onNavigateOverview,
  onOpenSettings,
}: ActionCenterPageProps) {
  const [statusFilter, setStatusFilter] = useState<'All' | ActionStatus>('All');
  const [deptFilter, setDeptFilter] = useState<'All' | Department>('All');
  const [userRoleScope, setUserRoleScope] = useState<'manager' | Department>('manager');
  const [severityFilter, setSeverityFilter] = useState<'All' | Severity>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [assigneeDrafts, setAssigneeDrafts] = useState<Record<string, string>>({});
  const [notesDraft, setNotesDraft] = useState('');
  const [notifOverrides, setNotifOverrides] = useState<Record<string, EmailNotificationInfo>>({});

  // Manual Store Task Drawer State
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newStoreId, setNewStoreId] = useState('');
  const [newRegion, setNewRegion] = useState<Exclude<RegionId, 'all'>>('south');
  const [newDepartment, setNewDepartment] = useState<Department>('Store Operations');
  const [newSeverity, setNewSeverity] = useState<Severity>('High');
  const [newAssignee, setNewAssignee] = useState('');

  const effectiveDeptFilter: 'All' | Department =
    userRoleScope === 'manager' ? deptFilter : userRoleScope;
  const isAuthorisedManager = userRoleScope === 'manager';

  const selectedItem = items.find((i) => i.id === selectedId) ?? null;

  const knownAssignees = useMemo(() => {
    const set = new Set<string>();
    if (userName.trim()) set.add(userName.trim());
    items.forEach((i) => {
      if (i.assignedOwner && i.assignedOwner !== 'Unassigned') {
        set.add(i.assignedOwner);
      }
    });
    return Array.from(set);
  }, [items, userName]);

  const regionItems = useMemo(() => {
    return items.filter((item) => {
      if (globalRegion !== 'all' && item.region !== globalRegion) return false;
      if (userRoleScope !== 'manager' && item.department !== userRoleScope) return false;
      return true;
    });
  }, [items, globalRegion, userRoleScope]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return regionItems.filter((item) => {
      if (statusFilter !== 'All' && item.status !== statusFilter) return false;
      if (effectiveDeptFilter !== 'All' && item.department !== effectiveDeptFilter) return false;
      if (severityFilter !== 'All' && item.severity !== severityFilter) return false;
      if (
        q &&
        !item.issueTitle.toLowerCase().includes(q) &&
        !item.description.toLowerCase().includes(q) &&
        !item.storeId.toLowerCase().includes(q) &&
        !item.assignedOwner.toLowerCase().includes(q) &&
        !item.department.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [regionItems, statusFilter, effectiveDeptFilter, severityFilter, searchQuery]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { All: 0 };
    ALL_STATUSES.forEach((s) => {
      counts[s] = 0;
    });
    regionItems.forEach((item) => {
      if (effectiveDeptFilter !== 'All' && item.department !== effectiveDeptFilter) return;
      counts.All += 1;
      const st = ALL_STATUSES.includes(item.status) ? item.status : 'Pending';
      counts[st] = (counts[st] ?? 0) + 1;
    });
    return counts;
  }, [regionItems, effectiveDeptFilter]);

  const summary = useMemo(() => {
    const open = regionItems.filter((i) => i.status !== 'Resolved' && i.status !== 'Rejected');
    const urgent = open.filter((i) => i.severity === 'Critical' || i.severity === 'High');
    const unassigned = open.filter((i) => i.assignedOwner === 'Unassigned');
    const inProgress = regionItems.filter((i) => i.status === 'In Progress');
    const resolved = regionItems.filter((i) => i.status === 'Resolved');
    const byDept: Record<string, number> = {};
    open.forEach((i) => {
      byDept[i.department] = (byDept[i.department] ?? 0) + 1;
    });
    return {
      openCount: open.length,
      urgentCount: urgent.length,
      unassignedCount: unassigned.length,
      inProgressCount: inProgress.length,
      resolvedCount: resolved.length,
      byDept,
    };
  }, [regionItems]);

  const handleOpenDrawer = (item: ActionItem) => {
    setSelectedId(item.id);
    setNotesDraft(item.resolutionNotes ?? '');
  };

  const handleCreateSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!onCreateTask || !newTitle.trim()) return;
    onCreateTask({
      title: newTitle.trim(),
      description: newDescription.trim() || newTitle.trim(),
      storeId: newStoreId.trim() || 'STORE',
      region: newRegion,
      department: newDepartment,
      severity: newSeverity,
      assignedOwner: newAssignee.trim() || 'Unassigned',
    });
    setNewTitle('');
    setNewDescription('');
    setNewStoreId('');
    setNewAssignee('');
    setCreateOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* A. Task Summary (5 Key Metrics) */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <button
          type="button"
          onClick={() => {
            setStatusFilter('All');
            setSeverityFilter('All');
          }}
          className="surface-panel rounded-xl p-4 text-left hover:border-[#9CA764] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#5A604D]">
            <span>Open Tasks</span>
            <Clock className="w-4 h-4 text-[#343D25]" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#303329] mt-2">
            {summary.openCount}
          </div>
          <div className="text-[11px] text-[#5A604D] mt-1">Pending + In Progress</div>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter('All');
            setSeverityFilter(severityFilter === 'High' ? 'All' : 'High');
          }}
          className="surface-panel rounded-xl p-4 text-left hover:border-[#9CA764] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#5A604D]">
            <span>Urgent Tasks</span>
            <ShieldAlert className="w-4 h-4 text-[#B83B33]" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#B83B33] mt-2">
            {summary.urgentCount}
          </div>
          <div className="text-[11px] text-[#5A604D] mt-1">High or Critical priority</div>
        </button>

        <div className="surface-panel rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-[#5A604D]">
            <span>Unassigned</span>
            <Users className="w-4 h-4 text-[#B86A1B]" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#B86A1B] mt-2">
            {summary.unassignedCount}
          </div>
          <div className="text-[11px] text-[#5A604D] mt-1">Needs an employee</div>
        </div>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'In Progress' ? 'All' : 'In Progress')}
          className="surface-panel rounded-xl p-4 text-left hover:border-[#9CA764] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#5A604D]">
            <span>In Progress</span>
            <Wrench className="w-4 h-4 text-[#343D25]" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#343D25] mt-2">
            {summary.inProgressCount}
          </div>
          <div className="text-[11px] text-[#5A604D] mt-1">Currently being fixed</div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'Resolved' ? 'All' : 'Resolved')}
          className="surface-panel rounded-xl p-4 text-left hover:border-[#9CA764] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#5A604D]">
            <span>Resolved</span>
            <CheckCircle2 className="w-4 h-4 text-[#2E6F40]" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#2E6F40] mt-2">
            {summary.resolvedCount}
          </div>
          <div className="text-[11px] text-[#5A604D] mt-1">Completed tasks</div>
        </button>
      </section>

      {/* B. Department Action Inbox & Permissions */}
      <section className="surface-panel rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#303329]">Department Action Inbox</h2>
            <p className="text-xs text-[#5A604D]">
              {isAuthorisedManager
                ? 'Select a department inbox to view its assigned tasks, or create a manual store task.'
                : `Department view: showing only tasks routed to ${userRoleScope}.`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="inline-flex items-center gap-2 text-xs text-[#5A604D]">
              <span>Role View:</span>
              <select
                aria-label="Select department access role"
                value={userRoleScope}
                onChange={(e) => {
                  const val = e.target.value as 'manager' | Department;
                  setUserRoleScope(val);
                  if (val !== 'manager') setDeptFilter(val);
                }}
                className="px-2.5 py-1.5 text-xs font-medium text-[#303329] bg-[#F1E8C7]/70 border border-[#DCE2C4] rounded-lg focus:outline-none focus:border-[#343D25]"
              >
                <option value="manager">Store Manager (All Departments)</option>
                {DEPARTMENTS_ONLY.map((d) => (
                  <option key={d} value={d}>
                    {d} Department Only
                  </option>
                ))}
              </select>
            </label>
            {onCreateTask && isAuthorisedManager && (
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#20251C] bg-[#9CA764] hover:bg-[#8E9A57] rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Add Store Task</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {DEPARTMENTS_ONLY.filter((d) => isAuthorisedManager || d === userRoleScope).map((dept) => {
            const isSelected = effectiveDeptFilter === dept;
            const openForDept = summary.byDept[dept] ?? 0;
            return (
              <button
                key={dept}
                type="button"
                disabled={!isAuthorisedManager}
                onClick={() => setDeptFilter(isSelected ? 'All' : dept)}
                className={`text-left rounded-xl p-3.5 border transition-colors flex flex-col justify-between gap-2 ${
                  isAuthorisedManager ? 'cursor-pointer' : 'cursor-default'
                } ${
                  isSelected
                    ? 'bg-[#DCE2C4]/70 border-[#343D25]'
                    : 'bg-[#F1E8C7]/55 border-[#DCE2C4] hover:border-[#9CA764]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-[#303329]">{dept}</span>
                    <span className="text-[11px] font-mono font-semibold text-[#343D25] bg-[#FAF7EC] border border-[#DCE2C4] px-1.5 py-0.5 rounded">
                      {openForDept} open
                    </span>
                  </div>
                  <p className="text-[11px] text-[#5A604D] mt-1.5 leading-snug">
                    {DEPARTMENT_DESCRIPTIONS[dept]}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Filter & Search Bar */}
      <section className="surface-panel rounded-xl p-4 space-y-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['All', ...ALL_STATUSES] as ('All' | ActionStatus)[]).map((st) => {
            const active = statusFilter === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#343D25] text-[#FAF7EC] font-semibold shadow-xs'
                    : 'bg-[#F1E8C7]/60 text-[#5A604D] hover:text-[#303329] hover:bg-[#DCE2C4]/70'
                }`}
              >
                {st}
                <span className="ml-1.5 font-mono tabular-nums text-[11px] opacity-80">
                  {statusCounts[st] ?? 0}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#DCE2C4]">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-[#5A604D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search feedback, store, or employee..."
                className="w-full pl-8 pr-3 py-1.5 text-xs text-[#303329] placeholder:text-[#5A604D]/65 bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-lg focus:outline-none focus:border-[#343D25]"
              />
            </div>

            {isAuthorisedManager && (
              <select
                aria-label="Filter by department"
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value as 'All' | Department)}
                className="px-3 py-1.5 text-xs text-[#303329] bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-lg focus:outline-none focus:border-[#343D25]"
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d} className="bg-[#FAF7EC] text-[#303329]">
                    {d === 'All' ? 'All Departments' : d}
                  </option>
                ))}
              </select>
            )}

            <select
              aria-label="Filter by severity"
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value as 'All' | Severity)}
              className="px-3 py-1.5 text-xs text-[#303329] bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-lg focus:outline-none focus:border-[#343D25]"
            >
              {SEVERITIES.map((s) => (
                <option key={s} value={s} className="bg-[#FAF7EC] text-[#303329]">
                  {s === 'All' ? 'All Severities' : s}
                </option>
              ))}
            </select>
          </div>

          <div className="text-xs text-[#5A604D] font-mono tabular-nums">
            Showing {filteredItems.length} task{filteredItems.length === 1 ? '' : 's'}
          </div>
        </div>
      </section>

      {/* C & D. Task List */}
      <section>
        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 animate-pulse">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="h-52 rounded-xl bg-[#FAF7EC] border border-[#DCE2C4]" />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="surface-panel rounded-xl py-14 text-center px-6 space-y-3">
            <p className="text-sm font-medium text-[#303329]">
              {items.length === 0 ? 'No tasks in your inbox yet.' : 'No tasks match your filters.'}
            </p>
            <p className="text-xs text-[#5A604D] max-w-md mx-auto">
              {items.length === 0
                ? 'Analyse actionable customer or employee feedback on Overview or Employee Feedback to create unified store tasks automatically.'
                : 'Clear your search or filters to view other tasks.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              {items.length === 0 && onCreateTask && (
                <button
                  type="button"
                  onClick={() => setCreateOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#20251C] bg-[#9CA764] hover:bg-[#8E9A57] rounded-lg cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Store Task</span>
                </button>
              )}
              {items.length === 0 && onNavigateOverview ? (
                <button
                  type="button"
                  onClick={onNavigateOverview}
                  className="px-4 py-2 text-xs font-medium text-[#303329] bg-[#F1E8C7] hover:bg-[#DCE2C4] border border-[#DCE2C4] rounded-lg cursor-pointer"
                >
                  Go to Overview
                </button>
              ) : items.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('All');
                    setDeptFilter('All');
                    setSeverityFilter('All');
                    setSearchQuery('');
                  }}
                  className="px-4 py-2 text-xs font-semibold text-[#20251C] bg-[#9CA764] hover:bg-[#8E9A57] rounded-lg cursor-pointer"
                >
                  Clear Filters
                </button>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredItems.map((item) => {
              const draftOwner = assigneeDrafts[item.id] ?? (item.assignedOwner === 'Unassigned' ? '' : item.assignedOwner);
              return (
                <div
                  key={item.id}
                  className="surface-panel rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-[#9CA764] transition-colors"
                >
                  <div className="space-y-2.5">
                    {/* Store, Region, Latest Reported Time & Severity / Combined Priority */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#5A604D]">
                        {item.storeId ? (
                          <span className="text-[#303329] font-semibold">
                            {item.storeId}
                            {item.storeName && item.storeName !== `Store ${item.storeId}` ? ` · ${item.storeName}` : ''}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full font-sans font-semibold bg-[#B86A1B]/12 text-[#8D4F12] border border-[#B86A1B]/25">
                            Store Identification Required
                          </span>
                        )}
                        <span>·</span>
                        <span className="font-sans capitalize">{item.region} Region</span>
                        <span>·</span>
                        <span>Latest {item.latestReportedAt || item.createdAt || 'Recently'}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 text-[11px]">
                          <span className="text-[#5A604D]">Severity:</span>
                          <SeverityText severity={item.severity} />
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FAF7EC] border border-[#DCE2C4] text-[11px]">
                          <span className="text-[#5A604D]">Combined Priority:</span>
                          <SeverityText severity={item.combinedPriority ?? item.severity} showIcon={false} />
                          {typeof item.combinedPriorityScore === 'number' && (
                            <span className="font-mono text-[#5A604D]">
                              ({Math.round(item.combinedPriorityScore)})
                            </span>
                          )}
                        </span>
                      </div>
                    </div>

                    {/* Issue Category + Unified / Manual Badge */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-[11px] text-[#5A604D]">Identified Problem / Category</div>
                        <h3 className="text-sm font-semibold text-[#303329] leading-snug">
                          {item.issueTitle}
                        </h3>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                          item.isManual
                            ? 'bg-[#F1E8C7] border-[#9CA764] text-[#343D25]'
                            : 'bg-[#DCE2C4]/60 border-[#DCE2C4] text-[#343D25]'
                        }`}
                      >
                        {item.isManual ? <Wrench className="w-3 h-3" /> : <Sparkles className="w-3 h-3" />}
                        <span>
                          {item.isManual
                            ? 'Manual Store Task'
                            : item.mergedIncidentId
                              ? `Unified Store Issue (${item.evidenceCount} reports)`
                              : 'AI-Routed Task'}
                        </span>
                      </span>
                    </div>

                    {/* Supporting Customer & Employee Report Counts */}
                    {!item.isManual && (
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="px-2 py-0.5 rounded-full bg-[#9CA764]/20 border border-[#9CA764]/45 text-[#20251C] font-semibold">
                          Customer Reports: {item.customerReportCount ?? 0}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#343D25] text-[#FAF7EC] font-semibold">
                          Employee Reports: {item.employeeReportCount ?? 0}
                        </span>
                        {item.priorityRationale && (
                          <span className="text-[#5A604D]">{item.priorityRationale}</span>
                        )}
                      </div>
                    )}

                    {/* Original Supporting Feedback */}
                    <div className="p-2.5 rounded-lg bg-[#F1E8C7]/55 border border-[#DCE2C4] space-y-1">
                      <div className="text-[11px] font-medium text-[#5A604D]">
                        {item.isManual ? 'Manager Task Details' : `Supporting Feedback (${item.evidenceCount} report${item.evidenceCount === 1 ? '' : 's'})`}
                      </div>
                      {item.evidenceSummary && item.evidenceSummary.length > 1 ? (
                        <ul className="space-y-1 text-xs text-[#303329]">
                          {item.evidenceSummary.slice(0, 2).map((line, idx) => (
                            <li key={idx} className="line-clamp-1 leading-relaxed">
                              {line}
                            </li>
                          ))}
                          {item.evidenceSummary.length > 2 && (
                            <li className="text-[11px] text-[#5A604D] font-medium">
                              +{item.evidenceSummary.length - 2} more supporting report(s) — open Details &amp; Notes
                            </li>
                          )}
                        </ul>
                      ) : (
                        <p className="text-xs text-[#303329] line-clamp-2 leading-relaxed">
                          &ldquo;{item.description}&rdquo;
                        </p>
                      )}
                    </div>

                    {/* Department & Recommended Action */}
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] px-2 py-0.5 rounded-md bg-[#DCE2C4]/70 text-[#303329] border border-[#9CA764]/40">
                        Department: <strong>{item.department}</strong>
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded-md bg-[#FAF7EC] text-[#5A604D] border border-[#DCE2C4]">
                        Employee: <strong className="text-[#303329]">{item.assignedOwner}</strong>
                      </span>
                      {item.policyFlag && <PolicyFlagNote flag={item.policyFlag} />}
                    </div>

                    <div className="p-3 rounded-lg bg-[#2E6F40]/8 border border-[#2E6F40]/20 text-xs text-[#303329]">
                      <span className="font-semibold text-[#2E6F40]">Recommended Action: </span>
                      {item.recommendedAction}
                    </div>

                    {item.resolutionNotes && (
                      <div className="p-2.5 rounded-lg bg-[#DCE2C4]/40 border border-[#DCE2C4] text-xs text-[#303329]">
                        <span className="font-semibold text-[#343D25]">Resolution Note: </span>
                        {item.resolutionNotes}
                      </div>
                    )}
                  </div>

                  {/* Controls: Assign Employee + Status */}
                  <div className="pt-3 border-t border-[#DCE2C4] space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="block text-[11px] text-[#5A604D] mb-1">
                          Assign Employee
                        </label>
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            list={`assignees-${item.id}`}
                            value={draftOwner}
                            onChange={(e) =>
                              setAssigneeDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                            }
                            placeholder="Enter employee name..."
                            className="w-full px-2.5 py-1.5 text-xs text-[#303329] bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-md focus:outline-none focus:border-[#343D25]"
                          />
                          <datalist id={`assignees-${item.id}`}>
                            {knownAssignees.map((name) => (
                              <option key={name} value={name} />
                            ))}
                          </datalist>
                          <button
                            type="button"
                            onClick={() => onAssignOwner(item.id, draftOwner.trim() || 'Unassigned')}
                            className="px-2.5 py-1.5 text-xs font-semibold text-[#FAF7EC] bg-[#343D25] hover:bg-[#20251C] rounded-md shrink-0 cursor-pointer"
                          >
                            Assign
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] text-[#5A604D] mb-1">
                          Status
                        </label>
                        <select
                          aria-label={`Update status for ${item.id}`}
                          value={ALL_STATUSES.includes(item.status) ? item.status : 'Pending'}
                          onChange={(e) => onUpdateStatus(item.id, e.target.value as ActionStatus)}
                          className="w-full px-2.5 py-1.5 text-xs text-[#303329] bg-[#F1E8C7]/60 border border-[#DCE2C4] hover:border-[#9CA764] rounded-md focus:outline-none focus:border-[#343D25]"
                        >
                          {ALL_STATUSES.map((st) => (
                            <option key={st} value={st} className="bg-[#FAF7EC] text-[#303329]">
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <ActionStatusText status={item.status} />

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenDrawer(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#303329] bg-[#F1E8C7] hover:bg-[#DCE2C4] rounded-md transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Details &amp; Notes</span>
                        </button>

                        {item.status === 'Pending' && (
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(item.id, 'In Progress')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#343D25] bg-[#DCE2C4]/70 hover:bg-[#DCE2C4] rounded-md transition-colors cursor-pointer"
                          >
                            <span>Start Work</span>
                          </button>
                        )}

                        {item.status !== 'Resolved' && (
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(item.id, 'Resolved')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#20251C] bg-[#9CA764] hover:bg-[#8E9A57] rounded-md transition-colors cursor-pointer"
                          >
                            <span>Mark Resolved</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Routing Rules Footer */}
      <section className="surface-panel rounded-xl p-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="w-4 h-4 text-[#B83B33] shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold text-[#303329]">Safety Always Urgent</div>
            <p className="text-[#5A604D] mt-0.5">Safety, hygiene, and staff conduct issues are marked urgent right away.</p>
          </div>
        </div>
        <div className="flex items-start gap-2.5 md:border-l md:border-[#DCE2C4] md:pl-4">
          <AlertOctagon className="w-4 h-4 text-[#343D25] shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold text-[#303329]">Taxonomy Routing</div>
            <p className="text-[#5A604D] mt-0.5">Each actionable issue is automatically sent to its matching department inbox.</p>
          </div>
        </div>
        <div className="flex items-start gap-2.5 md:border-l md:border-[#DCE2C4] md:pl-4">
          <ShieldCheck className="w-4 h-4 text-[#2E6F40] shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold text-[#303329]">Saved to Supabase</div>
            <p className="text-[#5A604D] mt-0.5">Assignments, status updates, and resolution notes stay saved across refreshes.</p>
          </div>
        </div>
      </section>

      {/* E. Add Manual Store Task Drawer */}
      <SlideOverDrawer
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add Manual Store Task"
        subtitle="Create a task directly for a store issue not yet captured in feedback"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4 text-xs">
          <div className="p-3 rounded-lg bg-[#F1E8C7]/70 border border-[#DCE2C4] text-[#5A604D] leading-relaxed">
            <strong className="text-[#303329]">What is a manual store task?</strong> A task created directly by a staff lead or manager for an in-store problem — for example: <em>&ldquo;Inspect the freezer in Store HYD-024.&rdquo;</em>
          </div>

          <div>
            <label htmlFor="new-task-title" className="block font-semibold text-[#303329] mb-1">
              Task Title
            </label>
            <input
              id="new-task-title"
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g., Inspect the freezer in Store HYD-024"
              className="w-full px-3 py-2 text-sm text-[#303329] bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-lg focus:outline-none focus:border-[#343D25]"
            />
          </div>

          <div>
            <label htmlFor="new-task-desc" className="block font-semibold text-[#303329] mb-1">
              Description / Instructions
            </label>
            <textarea
              id="new-task-desc"
              rows={2}
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              placeholder="Explain what needs to be checked or repaired..."
              className="w-full px-3 py-2 text-xs text-[#303329] bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-lg focus:outline-none focus:border-[#343D25]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="new-task-store" className="block font-semibold text-[#303329] mb-1">
                Store ID
              </label>
              <input
                id="new-task-store"
                type="text"
                required
                value={newStoreId}
                onChange={(e) => setNewStoreId(e.target.value)}
                placeholder="e.g., HYD-024"
                className="w-full px-3 py-2 text-xs font-mono text-[#303329] bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-lg focus:outline-none focus:border-[#343D25]"
              />
            </div>
            <div>
              <label htmlFor="new-task-region" className="block font-semibold text-[#303329] mb-1">
                Region
              </label>
              <select
                id="new-task-region"
                value={newRegion}
                onChange={(e) => setNewRegion(e.target.value as Exclude<RegionId, 'all'>)}
                className="w-full px-3 py-2 text-xs text-[#303329] bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-lg focus:outline-none focus:border-[#343D25]"
              >
                <option value="south">South</option>
                <option value="west">West</option>
                <option value="north">North</option>
                <option value="east">East</option>
                <option value="central">Central</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="new-task-dept" className="block font-semibold text-[#303329] mb-1">
                Department
              </label>
              <select
                id="new-task-dept"
                value={newDepartment}
                onChange={(e) => setNewDepartment(e.target.value as Department)}
                className="w-full px-3 py-2 text-xs text-[#303329] bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-lg focus:outline-none focus:border-[#343D25]"
              >
                {DEPARTMENTS_ONLY.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="new-task-sev" className="block font-semibold text-[#303329] mb-1">
                Priority / Severity
              </label>
              <select
                id="new-task-sev"
                value={newSeverity}
                onChange={(e) => setNewSeverity(e.target.value as Severity)}
                className="w-full px-3 py-2 text-xs text-[#303329] bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-lg focus:outline-none focus:border-[#343D25]"
              >
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="new-task-assignee" className="block font-semibold text-[#303329] mb-1">
              Assign Employee (Optional)
            </label>
            <input
              id="new-task-assignee"
              type="text"
              value={newAssignee}
              onChange={(e) => setNewAssignee(e.target.value)}
              placeholder={`e.g., ${userName}`}
              className="w-full px-3 py-2 text-xs text-[#303329] bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-lg focus:outline-none focus:border-[#343D25]"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 text-xs font-medium text-[#5A604D] hover:text-[#303329]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold text-[#20251C] bg-[#9CA764] hover:bg-[#8E9A57] rounded-lg cursor-pointer"
            >
              Save Manual Task
            </button>
          </div>
        </form>
      </SlideOverDrawer>

      {/* Task Details, Resolution Notes & History Drawer */}
      <SlideOverDrawer
        open={Boolean(selectedItem)}
        onClose={() => setSelectedId(null)}
        title={selectedItem ? selectedItem.issueTitle : ''}
        subtitle={
          selectedItem
            ? `${selectedItem.storeId ? `${selectedItem.storeId} (${selectedItem.storeName})` : selectedItem.storeName || 'Store Unspecified'} · Routed to ${selectedItem.department}`
            : ''
        }
      >
        {selectedItem && (
          <div className="space-y-6">
            <div className="p-3.5 rounded-lg bg-[#F1E8C7]/60 border border-[#DCE2C4] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] font-medium text-[#5A604D]">
                  {selectedItem.isManual
                    ? 'Manager Task Description'
                    : `Supporting Customer & Employee Feedback (${selectedItem.supportingFeedback?.length || selectedItem.evidenceCount})`}
                </div>
                {!selectedItem.isManual && (
                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="px-2 py-0.5 rounded-full bg-[#9CA764]/20 border border-[#9CA764]/45 text-[#20251C] font-semibold">
                      Customer: {selectedItem.customerReportCount ?? 0}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#343D25] text-[#FAF7EC] font-semibold">
                      Employee: {selectedItem.employeeReportCount ?? 0}
                    </span>
                  </div>
                )}
              </div>

              {selectedItem.supportingFeedback && selectedItem.supportingFeedback.length > 0 ? (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {selectedItem.supportingFeedback.map((sf) => (
                    <div
                      key={sf.id}
                      className="p-2.5 rounded-lg bg-[#FAF7EC] border border-[#DCE2C4] space-y-1 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold ${
                              sf.sourceLabel === 'Employee'
                                ? 'bg-[#343D25] text-[#FAF7EC]'
                                : 'bg-[#9CA764]/25 text-[#20251C] border border-[#9CA764]/50'
                            }`}
                          >
                            {sf.sourceLabel}
                          </span>
                          <span className="text-[#5A604D] font-medium">{sf.sourceDetail}</span>
                        </div>
                        <span className="font-mono text-[#5A604D]">{sf.timestamp}</span>
                      </div>
                      <p className="text-[#303329] leading-relaxed">&ldquo;{sf.originalText}&rdquo;</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-[#303329] leading-relaxed">{selectedItem.description}</p>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 py-4 border-y border-[#DCE2C4] text-xs">
              <div>
                <div className="text-[#5A604D] text-[11px]">Severity</div>
                <div className="mt-1">
                  <SeverityText severity={selectedItem.severity} />
                </div>
              </div>
              <div>
                <div className="text-[#5A604D] text-[11px]">Combined Priority</div>
                <div className="mt-1 flex items-center gap-1.5">
                  <SeverityText severity={selectedItem.combinedPriority ?? selectedItem.severity} />
                  {typeof selectedItem.combinedPriorityScore === 'number' && (
                    <span className="font-mono text-[11px] text-[#5A604D]">
                      ({Math.round(selectedItem.combinedPriorityScore)}/100)
                    </span>
                  )}
                </div>
              </div>
              <div>
                <div className="text-[#5A604D] text-[11px]">Status</div>
                <div className="mt-1">
                  <ActionStatusText status={selectedItem.status} />
                </div>
              </div>
              <div>
                <div className="text-[#5A604D] text-[11px]">Assigned Employee</div>
                <div className="text-[#303329] font-medium mt-1">{selectedItem.assignedOwner}</div>
              </div>
              <div>
                <div className="text-[#5A604D] text-[11px]">Latest Reported</div>
                <div className="font-mono tabular-nums text-[#5A604D] mt-1">
                  {selectedItem.latestReportedAt || selectedItem.createdAt}
                </div>
              </div>
              <div>
                <div className="text-[#5A604D] text-[11px]">Last Updated</div>
                <div className="font-mono tabular-nums text-[#5A604D] mt-1">
                  {selectedItem.updatedAt}
                </div>
              </div>
            </div>

            {selectedItem.priorityRationale && (
              <div className="p-3 rounded-lg bg-[#F1E8C7]/55 border border-[#DCE2C4] text-xs text-[#303329]">
                <span className="font-semibold text-[#343D25]">Combined Priority Factors: </span>
                {selectedItem.priorityRationale}
              </div>
            )}

            {selectedItem.emailNotification && (
              <div className="p-3.5 rounded-lg bg-[#FAF7EC] border border-[#DCE2C4] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-medium text-[#303329]">
                    Department Email Alert ({selectedItem.department})
                  </div>
                  {selectedItem.feedbackId && (
                    <div className="text-[11px] font-mono text-[#5A604D] mt-0.5">
                      Feedback ID: {selectedItem.feedbackId}
                    </div>
                  )}
                </div>
                <EmailNotificationBadge
                  notification={
                    (selectedItem.feedbackId ? notifOverrides[selectedItem.feedbackId] : undefined) ??
                    selectedItem.emailNotification
                  }
                  showDepartment
                  onOpenSettings={
                    onOpenSettings
                      ? () => {
                          setSelectedId(null);
                          onOpenSettings();
                        }
                      : undefined
                  }
                  onUpdated={(updated) => {
                    if (selectedItem.feedbackId) {
                      setNotifOverrides((prev) => ({
                        ...prev,
                        [selectedItem.feedbackId as string]: updated,
                      }));
                    }
                  }}
                />
              </div>
            )}

            <div className="p-4 rounded-lg bg-[#DCE2C4]/45 border border-[#9CA764]/45">
              <div className="text-xs font-semibold text-[#343D25]">Recommended Action</div>
              <p className="text-xs text-[#303329] mt-1.5 leading-relaxed">
                {selectedItem.recommendedAction}
              </p>
            </div>

            {/* Resolution Notes */}
            {onSaveNotes && (
              <div className="space-y-2">
                <label htmlFor="drawer-res-notes" className="block text-xs font-semibold text-[#303329]">
                  Resolution Notes
                </label>
                <textarea
                  id="drawer-res-notes"
                  rows={3}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Write what was done to fix this issue..."
                  className="w-full px-3 py-2 text-xs text-[#303329] bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-lg focus:outline-none focus:border-[#343D25]"
                />
                <button
                  type="button"
                  onClick={() => onSaveNotes(selectedItem.id, notesDraft)}
                  className="px-4 py-2 text-xs font-semibold text-[#FAF7EC] bg-[#343D25] hover:bg-[#20251C] rounded-lg cursor-pointer"
                >
                  Save Resolution Note
                </button>
              </div>
            )}

            {/* Task History */}
            <div>
              <h3 className="text-xs font-semibold text-[#303329] mb-2">Task History</h3>
              <ul className="space-y-1.5 text-xs text-[#5A604D]">
                <li>• Created on {selectedItem.createdAt || 'submission'} ({selectedItem.isManual ? 'Manual manager task' : 'AI-routed from feedback'})</li>
                <li>• Routed to {selectedItem.department}</li>
                <li>• Assigned to: {selectedItem.assignedOwner}</li>
                <li>• Current status: {selectedItem.status} (updated {selectedItem.updatedAt})</li>
              </ul>
            </div>

            <div className="pt-4 border-t border-[#DCE2C4] flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onAssignOwner(selectedItem.id, userName)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#FAF7EC] bg-[#343D25] hover:bg-[#20251C] rounded-lg cursor-pointer"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Assign to Me ({userName})</span>
              </button>

              {selectedItem.severity !== 'Critical' && selectedItem.severity !== 'High' && (
                <button
                  type="button"
                  onClick={() => onEscalate(selectedItem.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#FAF7EC] bg-[#B83B33] hover:bg-[#A0312A] rounded-lg cursor-pointer"
                >
                  <AlertOctagon className="w-3.5 h-3.5" />
                  <span>Mark Urgent</span>
                </button>
              )}

              {selectedItem.status !== 'Resolved' && (
                <button
                  type="button"
                  onClick={() => onUpdateStatus(selectedItem.id, 'Resolved')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#20251C] bg-[#9CA764] hover:bg-[#8E9A57] rounded-lg cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Mark Resolved</span>
                </button>
              )}
            </div>
          </div>
        )}
      </SlideOverDrawer>
    </div>
  );
}
