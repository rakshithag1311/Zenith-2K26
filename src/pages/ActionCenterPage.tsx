import {
  AlertOctagon,
  CheckCircle2,
  Eye,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { OWNER_ROSTER } from '../data/mockIntelligenceData';
import {
  ActionItem,
  ActionStatus,
  Department,
  RegionId,
  Severity,
} from '../types/intelligence';
import { ActionStatusText, PolicyFlagNote, SeverityText } from '../components/ui/SeverityText';
import { SlideOverDrawer } from '../components/ui/SlideOverDrawer';

interface ActionCenterPageProps {
  globalRegion: RegionId;
  items: ActionItem[];
  onAssignOwner: (id: string, owner: string) => void;
  onEscalate: (id: string) => void;
  onMarkReviewed: (id: string) => void;
  onUpdateStatus: (id: string, status: ActionStatus) => void;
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
  onAssignOwner,
  onEscalate,
  onMarkReviewed,
  onUpdateStatus,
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
      {/* Escalation Policy Governance Strip */}
      <section className="surface-panel rounded-xl p-5 grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="flex items-start gap-3">
          <ShieldAlert className="w-4 h-4 text-[#FF6B7A] shrink-0 mt-0.5" />
          <div>
            <div className="text-xs font-semibold text-white">Mandatory High-Severity Policy</div>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              Safety, allergens, hygiene, and staff misconduct always trigger High/Critical routing regardless of report volume.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3 lg:border-l lg:border-white/8 lg:pl-5">
          <AlertOctagon className="w-4 h-4 text-[#9275FF] shrink-0 mt-0.5" />
          <div>
            <div className="text-xs font-semibold text-white">Normalized Store-Trend Ranking</div>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              Standard operational issues are prioritized by severity, model confidence, recurrence, and store-level acceleration.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3 lg:border-l lg:border-white/8 lg:pl-5">
          <ShieldCheck className="w-4 h-4 text-[#42D9E8] shrink-0 mt-0.5" />
          <div>
            <div className="text-xs font-semibold text-white">Unverified Signal Quarantine</div>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              Single-source unverified feedback is held in Verification Hold and is never auto-confirmed without review.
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
                    ? 'bg-[#9275FF] text-white'
                    : 'bg-white/[0.03] text-slate-400 hover:text-white hover:bg-white/[0.07]'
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

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/8">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by owning function"
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value as 'All' | Department)}
              className="px-3 py-1.5 text-xs text-slate-100 bg-[#0B1020] border border-white/10 rounded-lg focus:outline-none focus:border-[#9275FF]"
            >
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d} className="bg-[#0F162A]">
                  {d === 'All' ? 'All Functions' : d}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by severity"
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value as 'All' | Severity)}
              className="px-3 py-1.5 text-xs text-slate-100 bg-[#0B1020] border border-white/10 rounded-lg focus:outline-none focus:border-[#9275FF]"
            >
              {SEVERITIES.map((s) => (
                <option key={s} value={s} className="bg-[#0F162A]">
                  {s === 'All' ? 'All Severities' : s}
                </option>
              ))}
            </select>
          </div>

          <div className="text-xs text-slate-400 font-mono tabular-nums">
            Showing {filteredItems.length} routed operational issues
          </div>
        </div>
      </section>

      {/* Routed Issues Table */}
      <section className="surface-panel rounded-xl overflow-hidden">
        {filteredItems.length === 0 ? (
          <div className="py-16 text-center px-6">
            <p className="text-sm font-medium text-white">No routed issues match the active filters.</p>
            <button
              type="button"
              onClick={() => {
                setStatusFilter('All');
                setDeptFilter('All');
                setSeverityFilter('All');
              }}
              className="mt-3 px-4 py-2 text-xs font-semibold text-white bg-[#9275FF] hover:bg-[#8263FA] rounded-lg"
            >
              Clear Filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[1060px]">
              <thead>
                <tr className="border-b border-white/8 text-[11px] font-medium text-slate-400 bg-[#0E1529]/70">
                  <th className="py-3 px-4">Issue &amp; Policy</th>
                  <th className="py-3 px-3">Store / Region</th>
                  <th className="py-3 px-3">Severity</th>
                  <th className="py-3 px-3">Owning Function</th>
                  <th className="py-3 px-3">Assigned Owner</th>
                  <th className="py-3 px-3">Escalation</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/6 text-xs">
                {filteredItems.map((item) => {
                  const deptOwners = OWNER_ROSTER[item.department] ?? [];
                  return (
                    <tr key={item.id} className="hover:bg-white/[0.025] transition-colors align-top">
                      <td className="py-4 px-4 max-w-xs">
                        <div className="flex items-center gap-2 font-mono text-[11px] text-slate-400">
                          <span className="text-[#42D9E8] font-semibold">{item.id}</span>
                          {item.mergedIncidentId && (
                            <>
                              <span>·</span>
                              <span>{item.mergedIncidentId}</span>
                            </>
                          )}
                          <span>·</span>
                          <span>{item.evidenceCount} ev.</span>
                        </div>
                        <div className="font-semibold text-white mt-1 leading-snug">
                          {item.issueTitle}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 mt-1.5">
                          {item.policyFlag && <PolicyFlagNote flag={item.policyFlag} />}
                          {!item.verified && (
                            <span className="text-[11px] text-[#F5A623] font-medium">
                              Unverified signal — requires corroboration
                            </span>
                          )}
                          {item.reviewedBy && (
                            <span className="text-[11px] text-slate-500">
                              Reviewed by {item.reviewedBy}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-4 px-3 whitespace-nowrap">
                        <div className="font-mono font-semibold text-slate-200">{item.storeId}</div>
                        <div className="text-[11px] text-slate-400 capitalize mt-0.5">
                          {item.region} Region
                        </div>
                      </td>

                      <td className="py-4 px-3 whitespace-nowrap">
                        <SeverityText severity={item.severity} />
                        <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-1">
                          {item.confidence}% conf.
                        </div>
                      </td>

                      <td className="py-4 px-3 text-slate-200 whitespace-nowrap">
                        {item.department}
                      </td>

                      {/* Inline Functional Assign Owner Select */}
                      <td className="py-4 px-3">
                        <select
                          aria-label={`Assign owner for ${item.id}`}
                          value={item.assignedOwner}
                          onChange={(e) => onAssignOwner(item.id, e.target.value)}
                          className="w-40 px-2.5 py-1.5 text-xs text-slate-100 bg-[#0B1020] border border-white/10 hover:border-white/25 rounded-md focus:outline-none focus:border-[#9275FF]"
                        >
                          <option value="Unassigned" className="bg-[#0F162A] text-slate-400">
                            Unassigned
                          </option>
                          {deptOwners.map((owner) => (
                            <option key={owner} value={owner} className="bg-[#0F162A]">
                              {owner}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="py-4 px-3 whitespace-nowrap">
                        <span
                          className={`text-xs font-medium ${
                            item.escalationStatus === 'Mandatory Escalation'
                              ? 'text-[#FF6B7A]'
                              : item.escalationStatus === 'Escalated'
                                ? 'text-[#F5A623]'
                                : item.escalationStatus === 'Verification Hold'
                                  ? 'text-[#42D9E8]'
                                  : 'text-slate-400'
                          }`}
                        >
                          {item.escalationStatus}
                        </span>
                      </td>

                      {/* Inline Functional Status Updater */}
                      <td className="py-4 px-3">
                        <select
                          aria-label={`Update status for ${item.id}`}
                          value={item.status}
                          onChange={(e) => onUpdateStatus(item.id, e.target.value as ActionStatus)}
                          className="w-32 px-2 py-1.5 text-xs text-slate-100 bg-[#0B1020] border border-white/10 hover:border-white/25 rounded-md focus:outline-none focus:border-[#9275FF]"
                        >
                          {ALL_STATUSES.map((st) => (
                            <option key={st} value={st} className="bg-[#0F162A]">
                              {st}
                            </option>
                          ))}
                        </select>
                        <div className="mt-1">
                          <ActionStatusText status={item.status} />
                        </div>
                      </td>

                      {/* Action Buttons */}
                      <td className="py-4 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedId(item.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-200 bg-white/6 hover:bg-white/12 rounded-md transition-colors"
                            title="View evidence & full details"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Evidence</span>
                          </button>

                          {!item.reviewedBy && (
                            <button
                              type="button"
                              onClick={() => onMarkReviewed(item.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#42D9E8] bg-[#42D9E8]/10 hover:bg-[#42D9E8]/20 rounded-md transition-colors"
                              title="Mark as reviewed"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Review</span>
                            </button>
                          )}

                          {item.escalationStatus !== 'Mandatory Escalation' &&
                            item.escalationStatus !== 'Escalated' && (
                              <button
                                type="button"
                                onClick={() => onEscalate(item.id)}
                                disabled={!item.verified}
                                title={
                                  item.verified
                                    ? 'Escalate to department leadership'
                                    : 'Unverified feedback must be reviewed/corroborated before escalation'
                                }
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                                  item.verified
                                    ? 'text-[#0B1020] bg-[#FF6B7A] hover:bg-[#FF808D]'
                                    : 'text-slate-500 bg-white/5 cursor-not-allowed'
                                }`}
                              >
                                <span>Escalate</span>
                              </button>
                            )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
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
            <p className="text-sm text-slate-300 leading-relaxed">{selectedItem.description}</p>

            {/* Metadata Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 py-4 border-y border-white/8 text-xs">
              <div>
                <div className="text-slate-400 text-[11px]">Severity</div>
                <div className="mt-1">
                  <SeverityText severity={selectedItem.severity} />
                </div>
              </div>
              <div>
                <div className="text-slate-400 text-[11px]">Current Status</div>
                <div className="mt-1">
                  <ActionStatusText status={selectedItem.status} />
                </div>
              </div>
              <div>
                <div className="text-slate-400 text-[11px]">Escalation Tier</div>
                <div className="text-white font-semibold mt-1">{selectedItem.escalationStatus}</div>
              </div>
              <div>
                <div className="text-slate-400 text-[11px]">Assigned Owner</div>
                <div className="text-white font-medium mt-1">{selectedItem.assignedOwner}</div>
              </div>
              <div>
                <div className="text-slate-400 text-[11px]">Verification</div>
                <div className="text-slate-200 mt-1">
                  {selectedItem.verified ? 'Verified Corroborated' : 'Unverified (Quarantined)'}
                </div>
              </div>
              <div>
                <div className="text-slate-400 text-[11px]">Last Updated</div>
                <div className="font-mono tabular-nums text-slate-300 mt-1">
                  {selectedItem.updatedAt}
                </div>
              </div>
            </div>

            {selectedItem.policyFlag && (
              <div className="p-3.5 rounded-lg bg-[#FF6B7A]/10 border border-[#FF6B7A]/25 text-xs text-[#FFD3D8]">
                <PolicyFlagNote flag={selectedItem.policyFlag} />
                <p className="mt-1 text-slate-300">
                  Policy enforced automatically: mandatory high-severity routing active regardless of report volume.
                </p>
              </div>
            )}

            {/* Recommended Next Action */}
            <div className="p-4 rounded-lg bg-[#9275FF]/10 border border-[#9275FF]/25">
              <div className="text-xs font-semibold text-[#C4B5FD]">Recommended Operational Action</div>
              <p className="text-xs text-slate-200 mt-1.5 leading-relaxed">
                {selectedItem.recommendedAction}
              </p>
            </div>

            {/* Linked Evidence Trail */}
            <div>
              <h3 className="text-xs font-semibold text-white mb-2.5">
                Evidence Snippets ({selectedItem.evidenceSummary.length})
              </h3>
              <ul className="space-y-2.5">
                {selectedItem.evidenceSummary.map((line, i) => (
                  <li
                    key={i}
                    className="p-3.5 rounded-lg bg-[#0B1020] border border-white/8 text-xs text-slate-200 leading-relaxed"
                  >
                    {line}
                  </li>
                ))}
              </ul>
            </div>

            {/* Interactive Drawer Workflow Controls */}
            <div className="pt-4 border-t border-white/8 space-y-3">
              <div className="text-xs font-semibold text-white">Workflow Actions</div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onMarkReviewed(selectedItem.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-white/8 hover:bg-white/14 rounded-lg transition-colors"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#42D9E8]" />
                  <span>{selectedItem.reviewedBy ? 'Marked Reviewed' : 'Mark as Reviewed'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const defaultOwner = OWNER_ROSTER[selectedItem.department]?.[0] ?? 'Rohan Nair';
                    onAssignOwner(selectedItem.id, defaultOwner);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#9275FF] hover:bg-[#8263FA] rounded-lg transition-colors"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Auto-Assign Dept Lead</span>
                </button>

                {selectedItem.verified &&
                  selectedItem.escalationStatus !== 'Mandatory Escalation' &&
                  selectedItem.escalationStatus !== 'Escalated' && (
                    <button
                      type="button"
                      onClick={() => onEscalate(selectedItem.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0B1020] bg-[#FF6B7A] hover:bg-[#FF808D] rounded-lg transition-colors"
                    >
                      <AlertOctagon className="w-3.5 h-3.5" />
                      <span>Escalate Issue</span>
                    </button>
                  )}

                {selectedItem.status !== 'Resolved' && (
                  <button
                    type="button"
                    onClick={() => onUpdateStatus(selectedItem.id, 'Resolved')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0B1020] bg-[#34D399] hover:bg-[#4ADEAA] rounded-lg transition-colors"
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
