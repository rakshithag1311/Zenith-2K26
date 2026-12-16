import {
  AlertOctagon,
  CheckCircle2,
  Eye,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useMemo, useState } from 'react';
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

interface ActionCenterPageProps {
  globalRegion: RegionId;
  items: ActionItem[];
  loading?: boolean;
  onAssignOwner: (id: string, owner: string) => void;
  onEscalate: (id: string) => void;
  onMarkReviewed: (id: string) => void;
  onUpdateStatus: (id: string, status: ActionStatus) => void;
  onNavigateOverview?: () => void;
}

const ALL_STATUSES: ActionStatus[] = [
  'New',
  'Under Review',
  'Assigned',
  'In Progress',
  'Resolved',
  'Rejected',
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
  onNavigateOverview,
}: ActionCenterPageProps) {
  const [statusFilter, setStatusFilter] = useState<'All' | ActionStatus>('All');
  const [deptFilter, setDeptFilter] = useState<'All' | Department>('All');
  const [severityFilter, setSeverityFilter] = useState<'All' | Severity>('All');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selectedItem = items.find((i) => i.id === selectedId) ?? null;

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (globalRegion !== 'all' && item.region !== globalRegion) return false;
      if (statusFilter !== 'All' && item.status !== statusFilter) return false;
      if (deptFilter !== 'All' && item.department !== deptFilter) return false;
      if (severityFilter !== 'All' && item.severity !== severityFilter) return false;
      return true;
    });
  }, [items, globalRegion, statusFilter, deptFilter, severityFilter]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { All: 0 };
    ALL_STATUSES.forEach((s) => {
      counts[s] = 0;
    });
    items.forEach((item) => {
      if (globalRegion !== 'all' && item.region !== globalRegion) return;
      counts.All += 1;
      counts[item.status] += 1;
    });
    return counts;
  }, [items, globalRegion]);

  return (
    <div className="space-y-6">
      {/* Simple Routing Rules */}
      <section className="surface-panel rounded-xl p-5 grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="flex items-start gap-3">
          <ShieldAlert className="w-4 h-4 text-[#B83B33] shrink-0 mt-0.5" />
          <div>
            <div className="text-xs font-semibold text-[#303329]">Safety &amp; Hygiene Always Urgent</div>
            <p className="text-xs text-[#5A604D] mt-1 leading-relaxed">
              Safety, allergy, hygiene, and staff misconduct reports are always marked High or Critical, even from a single report.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3 lg:border-l lg:border-[#DCE2C4] lg:pl-5">
          <AlertOctagon className="w-4 h-4 text-[#343D25] shrink-0 mt-0.5" />
          <div>
            <div className="text-xs font-semibold text-[#303329]">Smart Priority Order</div>
            <p className="text-xs text-[#5A604D] mt-1 leading-relaxed">
              Other store issues are sorted by severity and how often they happen, so the most urgent fixes appear at the top.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3 lg:border-l lg:border-[#DCE2C4] lg:pl-5">
          <ShieldCheck className="w-4 h-4 text-[#2E6F40] shrink-0 mt-0.5" />
          <div>
            <div className="text-xs font-semibold text-[#303329]">Double-Check Single Messages</div>
            <p className="text-xs text-[#5A604D] mt-1 leading-relaxed">
              Unverified single customer posts are reviewed by a manager before being escalated further.
            </p>
          </div>
        </div>
      </section>

      {/* Status Pipeline Tabs & Department/Severity Filters */}
      <section className="surface-panel rounded-xl p-4 space-y-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['All', ...ALL_STATUSES] as ('All' | ActionStatus)[]).map((st) => {
            const active = statusFilter === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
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
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by owning function"
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value as 'All' | Department)}
              className="px-3 py-1.5 text-xs text-[#303329] bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-lg focus:outline-none focus:border-[#343D25]"
            >
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d} className="bg-[#FAF7EC] text-[#303329]">
                  {d === 'All' ? 'All Teams' : d}
                </option>
              ))}
            </select>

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
            Showing {filteredItems.length} tasks to review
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
              {items.length === 0 ? 'No action items in your workspace yet.' : 'No tasks match the active filters.'}
            </p>
            <p className="text-xs text-[#5A604D]">
              {items.length === 0
                ? 'Analyze actionable or urgent feedback on Overview to automatically create tasks saved in Supabase.'
                : 'Clear your filters to inspect your other saved tasks.'}
            </p>
            {items.length === 0 && onNavigateOverview ? (
              <button
                type="button"
                onClick={onNavigateOverview}
                className="px-4 py-2 text-xs font-semibold text-[#20251C] bg-[#9CA764] hover:bg-[#8E9A57] rounded-lg"
              >
                Submit Feedback on Overview
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('All');
                  setDeptFilter('All');
                  setSeverityFilter('All');
                }}
                className="px-4 py-2 text-xs font-semibold text-[#20251C] bg-[#9CA764] hover:bg-[#8E9A57] rounded-lg"
              >
                Clear Filters
              </button>
            )}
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

                    <h3 className="text-sm font-semibold text-[#303329] leading-snug">
                      {item.issueTitle}
                    </h3>

                    <p className="text-xs text-[#5A604D] line-clamp-2 leading-relaxed">
                      {item.description}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className="text-[11px] px-2 py-0.5 rounded-md bg-[#F1E8C7] text-[#303329] border border-[#DCE2C4]">
                        Team: <strong>{item.department}</strong>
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
                          Assigned Owner
                        </label>
                        <select
                          aria-label={`Assign owner for ${item.id}`}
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
                          Task Status
                        </label>
                        <select
                          aria-label={`Update status for ${item.id}`}
                          value={item.status}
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

                        {!item.reviewedBy && (
                          <button
                            type="button"
                            onClick={() => onMarkReviewed(item.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#343D25] bg-[#DCE2C4]/70 hover:bg-[#DCE2C4] rounded-md transition-colors"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Mark Reviewed</span>
                          </button>
                        )}

                        {item.status !== 'Resolved' && (
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(item.id, 'Resolved')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#20251C] bg-[#9CA764] hover:bg-[#8E9A57] rounded-md transition-colors"
                          >
                            <span>Mark Fixed</span>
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
