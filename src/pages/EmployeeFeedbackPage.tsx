import { ClipboardList, MessageSquareWarning, RefreshCw, Store, Wrench } from 'lucide-react';
import { useMemo, useState } from 'react';
import { TestMLPredictionPanel } from '../components/overview/TestMLPredictionPanel';
import { EmailNotificationBadge } from '../components/ui/EmailNotificationBadge';
import { SeverityText } from '../components/ui/SeverityText';
import { retryAllFailedEmailNotifications, useUserDashboard } from '../services/intelligenceService';
import { ActionItem, EmailNotificationInfo, NavPageId, RegionId, UserRole } from '../types/intelligence';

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

export function EmployeeFeedbackPage({
  globalRegion,
  userRole = 'manager',
  onNavigate,
}: EmployeeFeedbackPageProps) {
  const { feedbackEntries, actionItems, bundleLoading } = useUserDashboard();
  const [search, setSearch] = useState('');
  const [notifOverrides, setNotifOverrides] = useState<Record<string, EmailNotificationInfo>>({});
  const [retryingAll, setRetryingAll] = useState(false);
  const [retryAllNote, setRetryAllNote] = useState<string | null>(null);

  const { actionByFeedbackId, actionByStoreIssue } = useMemo(() => {
    const byFb = new Map<string, ActionItem>();
    const byStoreIssue = new Map<string, ActionItem>();
    actionItems.forEach((a) => {
      if (a.feedbackId && !byFb.has(a.feedbackId)) {
        byFb.set(a.feedbackId, a);
      }
      const key = `${a.storeId || ''}::${a.issueTitle}`;
      if (!byStoreIssue.has(key)) {
        byStoreIssue.set(key, a);
      }
    });
    return { actionByFeedbackId: byFb, actionByStoreIssue: byStoreIssue };
  }, [actionItems]);

  const employeeNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return feedbackEntries.filter((entry) => {
      const isEmployee =
        entry.submitterRole === 'employee' || entry.channel === 'Staff WhatsApp Notes';
      if (!isEmployee) return false;
      if (globalRegion !== 'all' && entry.region !== globalRegion) return false;
      if (!q) return true;
      return (
        entry.originalText.toLowerCase().includes(q) ||
        entry.storeId.toLowerCase().includes(q) ||
        entry.issueCategory.toLowerCase().includes(q) ||
        entry.department.toLowerCase().includes(q) ||
        (entry.assignedOwner ?? '').toLowerCase().includes(q)
      );
    });
  }, [feedbackEntries, globalRegion, search]);

  const resolveLinkedAction = (entry: (typeof employeeNotes)[number]): ActionItem | undefined => {
    return (
      actionByFeedbackId.get(entry.id) ??
      actionByStoreIssue.get(`${entry.storeId || ''}::${entry.issueCategory}`)
    );
  };

  const totalSubmitted = employeeNotes.length;
  const actionableSubmitted = employeeNotes.filter((n) => n.actionable).length;
  const resolvedCount = employeeNotes.filter((n) => {
    const linked = resolveLinkedAction(n);
    const st = n.actionStatus ?? linked?.status;
    return n.actionable && st === 'Resolved';
  }).length;
  const failedEmailCount = employeeNotes.filter((n) => {
    const notif = notifOverrides[n.id] ?? n.emailNotification;
    return notif && notif.status !== 'sent';
  }).length;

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
      {/* Employee Dashboard Summary */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="surface-panel rounded-xl p-4">
          <div className="text-xs text-[#5A604D]">Shift Notes Submitted</div>
          <div className="text-2xl font-bold font-mono text-[#303329] mt-1">{totalSubmitted}</div>
        </div>
        <div className="surface-panel rounded-xl p-4">
          <div className="text-xs text-[#5A604D]">Routed Actionable Issues</div>
          <div className="text-2xl font-bold font-mono text-[#343D25] mt-1">{actionableSubmitted}</div>
        </div>
        <div className="surface-panel rounded-xl p-4">
          <div className="text-xs text-[#5A604D]">Resolved Store Tasks</div>
          <div className="text-2xl font-bold font-mono text-[#2E6F40] mt-1">{resolvedCount}</div>
        </div>
      </section>

      {/* Simple Employee Topic Guide */}
      <section className="surface-panel rounded-2xl p-5 space-y-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#9CA764]/20 border border-[#9CA764]/35 flex items-center justify-center shrink-0">
            <Wrench className="w-4.5 h-4.5 text-[#343D25]" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-[#303329]">
              What Store Staff Can Report Here
            </h2>
            <p className="text-xs text-[#5A604D] mt-0.5">
              Submit shift notes in plain English. AI identifies the issue and routes urgent fixes to the right team.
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

      {/* Shared AI Submission Pipeline in Employee Shift Note Mode */}
      <TestMLPredictionPanel mode="employee" userRole={userRole} onNavigate={onNavigate} />

      {/* Recent Staff Shift Notes */}
      <section className="surface-panel rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[#303329]">
              Submitted Staff Shift Notes ({employeeNotes.length})
            </h3>
            <p className="text-xs text-[#5A604D]">
              Recent operational issues reported by store employees.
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
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search shift notes or store..."
              className="px-3 py-1.5 text-xs bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-lg text-[#303329] placeholder:text-[#5A604D]/70 focus:outline-none focus:border-[#343D25]"
            />
          </div>
        </div>
        {retryAllNote && (
          <div className="text-xs px-3 py-2 rounded-lg bg-[#FAF7EC] border border-[#DCE2C4] text-[#303329]">
            {retryAllNote}
          </div>
        )}

        {bundleLoading && employeeNotes.length === 0 ? (
          <div className="text-xs text-[#5A604D] py-6 text-center">Loading staff shift notes...</div>
        ) : employeeNotes.length === 0 ? (
          <div className="py-8 text-center space-y-2 bg-[#F1E8C7]/35 rounded-xl border border-[#DCE2C4]">
            <MessageSquareWarning className="w-6 h-6 text-[#5A604D] mx-auto" aria-hidden="true" />
            <p className="text-xs font-medium text-[#303329]">No staff shift notes yet.</p>
            <p className="text-xs text-[#5A604D]">
              Submit an operational report above to log it and notify the responsible department.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {employeeNotes.slice(0, 20).map((note) => {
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

              const taskStatus = isManualReview
                ? 'Needs Review'
                : note.actionStatus ?? linkedAction?.status ?? (note.actionable ? 'Routed' : 'Logged');

              const storeLabel =
                note.storeId && note.storeId.toUpperCase() !== 'UNASSIGNED' && note.storeId.toUpperCase() !== 'STORE'
                  ? note.storeId
                  : note.storeName || 'Store Unspecified';

              return (
                <div
                  key={note.id}
                  className="p-3.5 rounded-xl bg-[#F1E8C7]/45 border border-[#DCE2C4] flex flex-col gap-2.5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#5A604D]">
                        <span className="inline-flex items-center gap-1 font-semibold text-[#343D25]">
                          <Store className="w-3 h-3" aria-hidden="true" />
                          {storeLabel}
                        </span>
                        <span>·</span>
                        <span>{note.date}</span>
                        <span>·</span>
                        <span className="px-2 py-0.5 rounded-full bg-[#DCE2C4]/70 text-[#303329] font-medium">
                          Staff Shift Note
                        </span>
                        {userRole !== 'customer' && (
                          <span
                            className={`px-2 py-0.5 rounded-full font-medium border ${
                              hasValidDept
                                ? 'bg-[#2E6F40]/10 border-[#2E6F40]/25 text-[#2E6F40]'
                                : isManualReview
                                  ? 'bg-[#B86A1B]/10 border-[#B86A1B]/25 text-[#8D4F12]'
                                  : 'bg-[#FAF7EC] border-[#DCE2C4] text-[#5A604D]'
                            }`}
                          >
                            {hasValidDept
                              ? `Assigned: ${assignedOwner}`
                              : isManualReview
                                ? 'Unassigned · Manual Review'
                                : 'No Department Required'}
                          </span>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm text-[#303329] font-medium">{note.originalText}</p>
                      {userRole !== 'customer' && (
                        <div className="text-[11px] text-[#5A604D]">
                          Problem: <span className="font-semibold text-[#303329]">{note.issueCategory}</span> · Team:{' '}
                          <span className="font-semibold text-[#303329]">
                            {assignedDept || 'Needs Manual Review'}
                          </span>
                          {' · '}
                          <span className="font-mono text-[10px] text-[#5A604D]">ID: {note.id}</span>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      {userRole !== 'customer' && <SeverityText severity={note.severity} />}
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#FAF7EC] border border-[#DCE2C4] text-[#303329]">
                        {taskStatus}
                      </span>
                    </div>
                  </div>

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
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
