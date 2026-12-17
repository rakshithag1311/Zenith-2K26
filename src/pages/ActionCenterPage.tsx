import {
  AlertOctagon,
  CheckCircle2,
  Clock,
  Eye,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import {
  ActionItem,
  ActionStatus,
  Department,
  RegionId,
  Severity,
} from '../types/intelligence';
import { ActionStatusText, PolicyFlagNote, SeverityText } from '../components/ui/SeverityText';
import { SlideOverDrawer } from '../components/ui/SlideOverDrawer';

const OWNER_ROSTER: Record<Department, string[]> = {
  'Store Operations': ['Karthik Subramanian', 'Nikhil Verma', 'Divya Nair'],
  'Supply Chain': ['Siddharth Joshi', 'Rohan Kapoor'],
  Merchandising: ['Meera Kulkarni', 'Anjali Menon'],
  Digital: ['Vikramaditya Rao', 'Pooja Iyer'],
  HR: ['Priya Malhotra', 'Arjun Rao'],
};

const TEAM_DIRECTORY: {
  department: Department;
  lead: string;
  replyTarget: string;
  handles: string;
}[] = [
  {
    department: 'Store Operations',
    lead: 'Karthik Subramanian',
    replyTarget: '4 hrs',
    handles: 'Freezers, queues, store cleanliness',
  },
  {
    department: 'Supply Chain',
    lead: 'Siddharth Joshi',
    replyTarget: '12 hrs',
    handles: 'Stockouts, deliveries, expired items',
  },
  {
    department: 'Merchandising',
    lead: 'Meera Kulkarni',
    replyTarget: '8 hrs',
    handles: 'Pricing, shelf tags, product labels',
  },
  {
    department: 'Digital',
    lead: 'Vikramaditya Rao',
    replyTarget: '4 hrs',
    handles: 'POS billing, UPI, receipt printers',
  },
  {
    department: 'HR',
    lead: 'Priya Malhotra',
    replyTarget: '6 hrs',
    handles: 'Staff conduct, shift coverage',
  },
];

interface ActionCenterPageProps {
  globalRegion: RegionId;
  items: ActionItem[];
  loading?: boolean;
  onAssignOwner: (id: string, owner: string) => void;
  onEscalate: (id: string) => void;
  onMarkReviewed: (id: string) => void;
  onUpdateStatus: (id: string, status: ActionStatus) => void;
  onCreateTask?: (task: Omit<ActionItem, 'id' | 'createdAt' | 'updatedAt'>) => void;
  onNavigateOverview?: () => void;
}

const ALL_STATUSES: ActionStatus[] = ['Pending', 'In Progress', 'Resolved'];

const DEPARTMENTS_ONLY: Department[] = [
  'Store Operations',
  'Supply Chain',
  'Merchandising',
  'Digital',
  'HR',
];

const DEPARTMENTS: ('All' | Department)[] = [
  'All',
  'Store Operations',
  'Supply Chain',
  'Merchandising',
  'Digital',
  'HR',
];

const SEVERITIES: ('All' | Severity)[] = ['All', 'Critical', 'High', 'Medium', 'Low'];

export function ActionCenterPage({
  globalRegion,
  items,
  loading = false,
  onAssignOwner,
  onEscalate,
  onMarkReviewed,
  onUpdateStatus,
  onCreateTask,
  onNavigateOverview,
}: ActionCenterPageProps) {
  const [statusFilter, setStatusFilter] = useState<'All' | ActionStatus>('All');
  const [deptFilter, setDeptFilter] = useState<'All' | Department>('All');
  const [userRoleScope, setUserRoleScope] = useState<'manager' | Department>('manager');
  const [severityFilter, setSeverityFilter] = useState<'All' | Severity>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newStoreId, setNewStoreId] = useState('ST-BLR-01');
  const [newRegion, setNewRegion] = useState<Exclude<RegionId, 'all'>>('south');
  const [newDepartment, setNewDepartment] = useState<Department>('Store Operations');
  const [newSeverity, setNewSeverity] = useState<Severity>('High');
  const [newNextStep, setNewNextStep] = useState('');

  const effectiveDeptFilter: 'All' | Department =
    userRoleScope === 'manager' ? deptFilter : userRoleScope;
  const isAuthorisedManager = userRoleScope === 'manager';

  const selectedItem = items.find((i) => i.id === selectedId) ?? null;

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
    const resolved = regionItems.filter((i) => i.status === 'Resolved');
    const byDept: Record<string, number> = {};
    open.forEach((i) => {
      byDept[i.department] = (byDept[i.department] ?? 0) + 1;
    });
    return {
      openCount: open.length,
      urgentCount: urgent.length,
      unassignedCount: unassigned.length,
      resolvedCount: resolved.length,
      byDept,
    };
  }, [regionItems]);

  const handleCreateSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!onCreateTask || !newTitle.trim()) return;
    const defaultOwner = OWNER_ROSTER[newDepartment]?.[0] ?? 'Unassigned';
    onCreateTask({
      issueTitle: newTitle.trim(),
      description: `Created in Take Action for ${newStoreId}.`,
      storeId: newStoreId.trim() || 'ST-BLR-01',
      storeName: `Store ${newStoreId.trim() || 'ST-BLR-01'}`,
      region: newRegion,
      severity: newSeverity,
      department: newDepartment,
      assignedOwner: defaultOwner,
      escalationStatus:
        newSeverity === 'Critical' || newSeverity === 'High' ? 'Escalated' : 'Standard Queue',
      status: 'New',
      confidence: 100,
      verified: true,
      policyFlag: null,
      evidenceCount: 1,
      evidenceSummary: [`Manager task created for ${newStoreId}: "${newTitle.trim()}"`],
      recommendedAction:
        newNextStep.trim() || `Review and fix with the ${newDepartment} team within target reply time.`,
    });
    setNewTitle('');
    setNewNextStep('');
    setCreateOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* 1. Live Action Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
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
          <div className="text-[11px] text-[#5A604D] mt-1">Waiting to be finished</div>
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
          <div className="text-[11px] text-[#5A604D] mt-1">Critical or High priority</div>
        </button>

        <div className="surface-panel rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-[#5A604D]">
            <span>Needs an Owner</span>
            <Users className="w-4 h-4 text-[#B86A1B]" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#B86A1B] mt-2">
            {summary.unassignedCount}
          </div>
          <div className="text-[11px] text-[#5A604D] mt-1">Not assigned to anyone yet</div>
        </div>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'Resolved' ? 'All' : 'Resolved')}
          className="surface-panel rounded-xl p-4 text-left hover:border-[#9CA764] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#5A604D]">
            <span>Fixed Tasks</span>
            <CheckCircle2 className="w-4 h-4 text-[#2E6F40]" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#2E6F40] mt-2">
            {summary.resolvedCount}
          </div>
          <div className="text-[11px] text-[#5A604D] mt-1">Marked as resolved</div>
        </button>
      </section>

      {/* 2. Department Action Inbox & Role-Based Access Switcher */}
      <section className="surface-panel rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#303329]">Department Action Inbox</h2>
            <p className="text-xs text-[#5A604D]">
              {isAuthorisedManager
                ? 'Choose a department inbox below to view its routed issues and assign staff.'
                : `Scoped view: showing only issues assigned to ${userRoleScope}.`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="inline-flex items-center gap-2 text-xs text-[#5A604D]">
              <span>Access View:</span>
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
                    {d} Team Only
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
          {TEAM_DIRECTORY.filter((team) => isAuthorisedManager || team.department === userRoleScope).map((team) => {
            const isSelected = effectiveDeptFilter === team.department;
            const openForTeam = summary.byDept[team.department] ?? 0;
            return (
              <button
                key={team.department}
                type="button"
                disabled={!isAuthorisedManager}
                onClick={() => setDeptFilter(isSelected ? 'All' : team.department)}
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
                    <span className="text-xs font-bold text-[#303329]">{team.department}</span>
                    <span className="text-[10px] font-mono font-semibold text-[#343D25] bg-[#FAF7EC] border border-[#DCE2C4] px-1.5 py-0.5 rounded">
                      {team.replyTarget}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#5A604D] mt-1 leading-snug">{team.handles}</p>
                </div>
                <div className="pt-2 border-t border-[#DCE2C4] flex items-center justify-between text-[11px]">
                  <span className="text-[#5A604D] truncate">{team.lead}</span>
                  <span className="font-mono font-semibold text-[#303329] shrink-0">
                    {openForTeam} open
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Status Pipeline Tabs, Search & Filters */}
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
                placeholder="Search task, store ID, or owner..."
                className="w-full pl-8 pr-3 py-1.5 text-xs text-[#303329] placeholder:text-[#5A604D]/65 bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-lg focus:outline-none focus:border-[#343D25]"
              />
            </div>

            {isAuthorisedManager && (
              <select
                aria-label="Filter by owning function"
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

      {/* Action Cards (Clean, Responsive, Zero Horizontal Scroll) */}
      <section>
        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 animate-pulse">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="h-52 rounded-xl bg-[#FAF7EC] border border-[#DCE2C4]" />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="surface-panel rounded-xl py-16 text-center px-6 space-y-3">
            <p className="text-sm font-medium text-[#303329]">
              {items.length === 0 ? 'No tasks in your queue yet.' : 'No tasks match your filters.'}
            </p>
            <p className="text-xs text-[#5A604D] max-w-md mx-auto">
              {items.length === 0
                ? 'Add a task directly here for any store issue, or analyse customer feedback to create tasks automatically.'
                : 'Clear your search or filters to see your other tasks.'}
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
              const deptOwners = OWNER_ROSTER[item.department] ?? [];
              return (
                <div
                  key={item.id}
                  className="surface-panel rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-[#9CA764] transition-colors"
                >
                  {/* Card Top Header */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#5A604D]">
                        <span className="text-[#343D25] font-semibold">{item.id}</span>
                        <span>·</span>
                        <span className="text-[#303329] font-semibold">{item.storeId}</span>
                        <span>·</span>
                        <span className="font-sans capitalize">{item.region} Region</span>
                      </div>
                      <SeverityText severity={item.severity} />
                    </div>

                    <div className="space-y-1">
                      <div className="text-[11px] font-medium text-[#5A604D]">Issue Category</div>
                      <h3 className="text-sm font-semibold text-[#303329] leading-snug">
                        {item.issueTitle}
                      </h3>
                    </div>

                    <div className="p-2.5 rounded-lg bg-[#F1E8C7]/55 border border-[#DCE2C4]">
                      <div className="text-[11px] font-medium text-[#5A604D] mb-0.5">Original Feedback</div>
                      <p className="text-xs text-[#303329] line-clamp-2 leading-relaxed">
                        &ldquo;{item.description}&rdquo;
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <span className="text-[11px] px-2 py-0.5 rounded-md bg-[#DCE2C4]/70 text-[#303329] border border-[#9CA764]/40">
                        Department: <strong>{item.department}</strong>
                      </span>
                      <span
                        className={`text-[11px] px-2 py-0.5 rounded-md font-medium ${
                          item.escalationStatus === 'Mandatory Escalation'
                            ? 'bg-[#B83B33]/12 text-[#B83B33]'
                            : item.escalationStatus === 'Escalated'
                              ? 'bg-[#B86A1B]/12 text-[#B86A1B]'
                              : 'bg-[#DCE2C4]/50 text-[#5A604D]'
                        }`}
                      >
                        {item.escalationStatus}
                      </span>
                      {item.policyFlag && <PolicyFlagNote flag={item.policyFlag} />}
                    </div>

                    <div className="p-3 rounded-lg bg-[#2E6F40]/8 border border-[#2E6F40]/20 text-xs text-[#303329]">
                      <span className="font-semibold text-[#2E6F40]">Next Step: </span>
                      {item.recommendedAction}
                    </div>
                  </div>

                  {/* Controls & Action Buttons */}
                  <div className="pt-3 border-t border-[#DCE2C4] space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="block text-[11px] text-[#5A604D] mb-1">
                          Assigned Staff
                        </label>
                        <select
                          aria-label={`Assign staff for ${item.id}`}
                          value={item.assignedOwner}
                          onChange={(e) => onAssignOwner(item.id, e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs text-[#303329] bg-[#F1E8C7]/60 border border-[#DCE2C4] hover:border-[#9CA764] rounded-md focus:outline-none focus:border-[#343D25]"
                        >
                          <option value="Unassigned" className="bg-[#FAF7EC] text-[#5A604D]">
                            Not assigned yet
                          </option>
                          {deptOwners.map((owner) => (
                            <option key={owner} value={owner} className="bg-[#FAF7EC] text-[#303329]">
                              {owner}
                            </option>
                          ))}
                        </select>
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
                          onClick={() => setSelectedId(item.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#303329] bg-[#F1E8C7] hover:bg-[#DCE2C4] rounded-md transition-colors"
                          title="Read message and details"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Read Message</span>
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

      {/* Compact Routing Rules Footer */}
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
            <div className="font-semibold text-[#303329]">Most Urgent First</div>
            <p className="text-[#5A604D] mt-0.5">Tasks are ordered by severity and how often the problem happens.</p>
          </div>
        </div>
        <div className="flex items-start gap-2.5 md:border-l md:border-[#DCE2C4] md:pl-4">
          <ShieldCheck className="w-4 h-4 text-[#2E6F40] shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold text-[#303329]">Manager Check</div>
            <p className="text-[#5A604D] mt-0.5">Single unconfirmed posts can be reviewed before escalating further.</p>
          </div>
        </div>
      </section>

      {/* Add Store Task Drawer */}
      <SlideOverDrawer
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add Store Task"
        subtitle="Create a new task and assign it to a store team"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4 text-xs">
          <div>
            <label htmlFor="new-task-title" className="block font-semibold text-[#303329] mb-1">
              What needs to be fixed?
            </label>
            <input
              id="new-task-title"
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g., Restock milk in dairy aisle or fix counter 2 printer"
              className="w-full px-3 py-2 text-sm text-[#303329] bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-lg focus:outline-none focus:border-[#343D25]"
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
                value={newStoreId}
                onChange={(e) => setNewStoreId(e.target.value)}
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
                Responsible Team
              </label>
              <select
                id="new-task-dept"
                value={newDepartment}
                onChange={(e) => setNewDepartment(e.target.value as Department)}
                className="w-full px-3 py-2 text-xs text-[#303329] bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-lg focus:outline-none focus:border-[#343D25]"
              >
                {TEAM_DIRECTORY.map((t) => (
                  <option key={t.department} value={t.department}>
                    {t.department}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="new-task-sev" className="block font-semibold text-[#303329] mb-1">
                Severity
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
            <label htmlFor="new-task-step" className="block font-semibold text-[#303329] mb-1">
              Suggested Next Step (Optional)
            </label>
            <textarea
              id="new-task-step"
              rows={2}
              value={newNextStep}
              onChange={(e) => setNewNextStep(e.target.value)}
              placeholder="e.g., Check chiller temperature and move stock if needed."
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
              Create Task
            </button>
          </div>
        </form>
      </SlideOverDrawer>

      {/* Evidence & Workflow Control Drawer */}
      <SlideOverDrawer
        open={Boolean(selectedItem)}
        onClose={() => setSelectedId(null)}
        title={selectedItem ? `${selectedItem.id} · ${selectedItem.issueTitle}` : ''}
        subtitle={
          selectedItem
            ? `${selectedItem.storeId} (${selectedItem.storeName}) · Routed to ${selectedItem.department}`
            : ''
        }
      >
        {selectedItem && (
          <div className="space-y-6">
            <p className="text-sm text-[#5A604D] leading-relaxed">{selectedItem.description}</p>

            {/* Metadata Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 py-4 border-y border-[#DCE2C4] text-xs">
              <div>
                <div className="text-[#5A604D] text-[11px]">Severity</div>
                <div className="mt-1">
                  <SeverityText severity={selectedItem.severity} />
                </div>
              </div>
              <div>
                <div className="text-[#5A604D] text-[11px]">Current Status</div>
                <div className="mt-1">
                  <ActionStatusText status={selectedItem.status} />
                </div>
              </div>
              <div>
                <div className="text-[#5A604D] text-[11px]">Priority</div>
                <div className="text-[#303329] font-semibold mt-1">{selectedItem.escalationStatus}</div>
              </div>
              <div>
                <div className="text-[#5A604D] text-[11px]">Assigned Owner</div>
                <div className="text-[#303329] font-medium mt-1">
                  {selectedItem.assignedOwner === 'Unassigned' ? 'Not assigned yet' : selectedItem.assignedOwner}
                </div>
              </div>
              <div>
                <div className="text-[#5A604D] text-[11px]">Confirmed Status</div>
                <div className="text-[#303329] mt-1">
                  {selectedItem.verified ? 'Confirmed' : 'Held for review'}
                </div>
              </div>
              <div>
                <div className="text-[#5A604D] text-[11px]">Last Updated</div>
                <div className="font-mono tabular-nums text-[#5A604D] mt-1">
                  {selectedItem.updatedAt}
                </div>
              </div>
            </div>

            {selectedItem.policyFlag && (
              <div className="p-3.5 rounded-lg bg-[#B83B33]/10 border border-[#B83B33]/25 text-xs text-[#303329]">
                <PolicyFlagNote flag={selectedItem.policyFlag} />
                <p className="mt-1 text-[#5A604D]">
                  Safety rule active: this issue is marked urgent right away.
                </p>
              </div>
            )}

            {/* Recommended Next Action */}
            <div className="p-4 rounded-lg bg-[#DCE2C4]/45 border border-[#9CA764]/45">
              <div className="text-xs font-semibold text-[#343D25]">Suggested Next Step</div>
              <p className="text-xs text-[#303329] mt-1.5 leading-relaxed">
                {selectedItem.recommendedAction}
              </p>
            </div>

            {/* Linked Evidence Trail */}
            <div>
              <h3 className="text-xs font-semibold text-[#303329] mb-2.5">
                Sample Messages ({selectedItem.evidenceSummary.length})
              </h3>
              <ul className="space-y-2.5">
                {selectedItem.evidenceSummary.map((line, i) => (
                  <li
                    key={i}
                    className="p-3.5 rounded-lg bg-[#F1E8C7]/60 border border-[#DCE2C4] text-xs text-[#303329] leading-relaxed"
                  >
                    {line}
                  </li>
                ))}
              </ul>
            </div>

            {/* Interactive Drawer Workflow Controls */}
            <div className="pt-4 border-t border-[#DCE2C4] space-y-3">
              <div className="text-xs font-semibold text-[#303329]">Quick Actions</div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onMarkReviewed(selectedItem.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#303329] bg-[#F1E8C7] hover:bg-[#DCE2C4] border border-[#DCE2C4] rounded-lg transition-colors"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#343D25]" />
                  <span>{selectedItem.reviewedBy ? 'Marked Reviewed' : 'Mark as Reviewed'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const defaultOwner = OWNER_ROSTER[selectedItem.department]?.[0] ?? 'Rohan Nair';
                    onAssignOwner(selectedItem.id, defaultOwner);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#FAF7EC] bg-[#343D25] hover:bg-[#20251C] rounded-lg transition-colors"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Assign Team Lead</span>
                </button>

                {selectedItem.verified &&
                  selectedItem.escalationStatus !== 'Mandatory Escalation' &&
                  selectedItem.escalationStatus !== 'Escalated' && (
                    <button
                      type="button"
                      onClick={() => onEscalate(selectedItem.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#FAF7EC] bg-[#B83B33] hover:bg-[#A0312A] rounded-lg transition-colors"
                    >
                      <AlertOctagon className="w-3.5 h-3.5" />
                      <span>Mark Urgent</span>
                    </button>
                  )}

                {selectedItem.status !== 'Resolved' && (
                  <button
                    type="button"
                    onClick={() => onUpdateStatus(selectedItem.id, 'Resolved')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#20251C] bg-[#9CA764] hover:bg-[#8E9A57] rounded-lg transition-colors"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Mark Resolved</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </SlideOverDrawer>
    </div>
  );
}
