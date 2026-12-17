import { ClipboardList, MessageSquareWarning, Store, Wrench } from 'lucide-react';
import { useMemo, useState } from 'react';
import { TestMLPredictionPanel } from '../components/overview/TestMLPredictionPanel';
import { SeverityText } from '../components/ui/SeverityText';
import { useUserDashboard } from '../services/intelligenceService';
import { NavPageId, RegionId, UserRole } from '../types/intelligence';

interface EmployeeFeedbackPageProps {
  globalRegion: RegionId;
  userRole?: UserRole;
  onNavigate?: (page: NavPageId) => void;
}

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

  const actionByStoreIssue = useMemo(() => {
    const map = new Map<string, string>();
    actionItems.forEach((a) => {
      map.set(`${a.storeId}::${a.issueTitle}`, a.status);
    });
    return map;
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
        entry.department.toLowerCase().includes(q)
      );
    });
  }, [feedbackEntries, globalRegion, search]);

  const totalSubmitted = employeeNotes.length;
  const actionableSubmitted = employeeNotes.filter((n) => n.actionable).length;
  const resolvedCount = employeeNotes.filter(
    (n) => n.actionable && actionByStoreIssue.get(`${n.storeId}::${n.issueCategory}`) === 'Resolved'
  ).length;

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
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search shift notes or store..."
            className="px-3 py-1.5 text-xs bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-lg text-[#303329] placeholder:text-[#5A604D]/70 focus:outline-none focus:border-[#343D25]"
          />
        </div>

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
              const taskStatus = note.actionable
                ? actionByStoreIssue.get(`${note.storeId}::${note.issueCategory}`) ?? 'Routed'
                : 'Logged';
              return (
                <div
                  key={note.id}
                  className="p-3.5 rounded-xl bg-[#F1E8C7]/45 border border-[#DCE2C4] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#5A604D]">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#343D25]">
                        <Store className="w-3 h-3" aria-hidden="true" />
                        {note.storeId || 'Store Unspecified'}
                      </span>
                      <span>·</span>
                      <span>{note.date}</span>
                      <span>·</span>
                      <span className="px-2 py-0.5 rounded-full bg-[#DCE2C4]/70 text-[#303329] font-medium">
                        Staff Shift Note
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-[#303329] font-medium">{note.originalText}</p>
                    {userRole !== 'customer' && (
                      <div className="text-[11px] text-[#5A604D]">
                        Problem: <span className="font-semibold text-[#303329]">{note.issueCategory}</span> · Team:{' '}
                        <span className="font-semibold text-[#303329]">{note.department}</span>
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
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
