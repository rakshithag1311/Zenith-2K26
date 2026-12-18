import {
  CheckCircle2,
  Languages,
  RotateCcw,
  Search,
  ShieldAlert,
  Sparkles,
  Unlink,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useUserDashboard } from '../services/intelligenceService';
import {
  FeedbackChannel,
  FeedbackEntry,
  LanguageCode,
  NavPageId,
  RegionId,
  Severity,
  UserRole,
} from '../types/intelligence';
import { DeduplicationVisualizer } from '../components/ui/DeduplicationVisualizer';
import { EmailNotificationBadge } from '../components/ui/EmailNotificationBadge';
import { PolicyFlagNote, SeverityText } from '../components/ui/SeverityText';
import { SlideOverDrawer } from '../components/ui/SlideOverDrawer';
import { TestMLPredictionPanel } from '../components/overview/TestMLPredictionPanel';

interface FeedbackIntelligencePageProps {
  globalRegion: RegionId;
  userRole?: UserRole;
  onNavigate?: (page: NavPageId) => void;
}

const CHANNELS: ('All' | FeedbackChannel)[] = [
  'All',
  'Online Reviews',
  'App Ratings',
  'Staff WhatsApp Notes',
  'Call Centre',
];

const LANGUAGES: ('All' | LanguageCode)[] = [
  'All',
  'English',
  'Hinglish',
  'Tamil (Transliterated)',
  'Marathi (Transliterated)',
];

const SEVERITIES: ('All' | Severity)[] = ['All', 'Critical', 'High', 'Medium', 'Low'];

export function FeedbackIntelligencePage({
  globalRegion,
  userRole = 'manager',
  onNavigate,
}: FeedbackIntelligencePageProps) {
  const { feedbackEntries: allEntries, deduplicatedClusters, bundleLoading } = useUserDashboard();
  const [search, setSearch] = useState('');
  const [channelFilter, setChannelFilter] = useState<'All' | FeedbackChannel>('All');
  const [languageFilter, setLanguageFilter] = useState<'All' | LanguageCode>('All');
  const [severityFilter, setSeverityFilter] = useState<'All' | Severity>('All');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | '7d' | '30d'>('all');
  const [selectedEntry, setSelectedEntry] = useState<FeedbackEntry | null>(null);
  const [activeTab, setActiveTab] = useState<'stream' | 'dedup'>('stream');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const nowMs = Date.now();
    const todayStr = new Date().toISOString().slice(0, 10);
    return allEntries.filter((entry) => {
      if (globalRegion !== 'all' && entry.region !== globalRegion) return false;
      if (channelFilter !== 'All' && entry.channel !== channelFilter) return false;
      if (languageFilter !== 'All' && entry.language !== languageFilter) return false;
      if (severityFilter !== 'All' && entry.severity !== severityFilter) return false;
      if (dateFilter === 'today' && entry.date !== todayStr) return false;
      if (dateFilter === '7d' && nowMs - Date.parse(entry.timestamp || entry.date) > 7 * 86_400_000) return false;
      if (dateFilter === '30d' && nowMs - Date.parse(entry.timestamp || entry.date) > 30 * 86_400_000) return false;
      if (!q) return true;
      return (
        entry.originalText.toLowerCase().includes(q) ||
        entry.normalizedText.toLowerCase().includes(q) ||
        entry.storeId.toLowerCase().includes(q) ||
        entry.storeName.toLowerCase().includes(q) ||
        entry.issueCategory.toLowerCase().includes(q) ||
        entry.language.toLowerCase().includes(q)
      );
    });
  }, [allEntries, globalRegion, channelFilter, languageFilter, severityFilter, dateFilter, search]);

  const resetFilters = () => {
    setSearch('');
    setChannelFilter('All');
    setLanguageFilter('All');
    setSeverityFilter('All');
    setDateFilter('all');
  };

  const langCounts = useMemo(() => {
    const map: Record<string, number> = {};
    allEntries.forEach((f) => {
      map[f.language] = (map[f.language] ?? 0) + 1;
    });
    return map;
  }, [allEntries]);

  if (userRole === 'customer') {
    return (
      <div className="space-y-6">
        <TestMLPredictionPanel mode="customer" userRole="customer" onNavigate={onNavigate} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Live AI Feedback Analyzer */}
      <TestMLPredictionPanel mode="default" userRole={userRole} onNavigate={onNavigate} />

      {/* Mode Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DCE2C4] pb-4">
        <div className="inline-flex flex-wrap items-center p-1 bg-[#FAF7EC] border border-[#DCE2C4] rounded-lg max-w-full">
          <button
            type="button"
            onClick={() => setActiveTab('stream')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'stream'
                ? 'bg-[#343D25] text-[#FAF7EC]'
                : 'text-[#5A604D] hover:text-[#303329]'
            }`}
          >
            Customer &amp; Staff Messages ({filtered.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('dedup')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'dedup'
                ? 'bg-[#343D25] text-[#FAF7EC]'
                : 'text-[#5A604D] hover:text-[#303329]'
            }`}
          >
            Similar Reports Grouped Together ({deduplicatedClusters.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-[#5A604D]">
          <span className="inline-flex items-center gap-1.5">
            <Languages className="w-3.5 h-3.5 text-[#343D25]" />
            <span>Supports English, Hinglish, Tamil &amp; Marathi messages</span>
          </span>
        </div>
      </div>

      {activeTab === 'dedup' ? (
        <DeduplicationVisualizer clusters={deduplicatedClusters} />
      ) : (
        <>
          {/* Filter & Search Bar */}
          <section className="surface-panel rounded-xl p-4 space-y-3.5">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              {/* Search */}
              <div className="md:col-span-5 relative">
                <Search className="w-4 h-4 text-[#5A604D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search messages, store ID (e.g. HYD-024), or problem..."
                  className="w-full pl-9 pr-3 py-2 text-xs text-[#303329] placeholder:text-[#5A604D]/65 bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-lg focus:outline-none focus:border-[#343D25]"
                />
              </div>

              {/* Channel Select */}
              <div className="md:col-span-2">
                <select
                  aria-label="Filter by source channel"
                  value={channelFilter}
                  onChange={(e) => setChannelFilter(e.target.value as 'All' | FeedbackChannel)}
                  className="w-full px-3 py-2 text-xs text-[#303329] bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-lg focus:outline-none focus:border-[#343D25]"
                >
                  {CHANNELS.map((c) => (
                    <option key={c} value={c} className="bg-[#FAF7EC] text-[#303329]">
                      {c === 'All' ? 'All 4 Sources' : c}
                    </option>
                  ))}
                </select>
              </div>

              {/* Language Select */}
              <div className="md:col-span-2">
                <select
                  aria-label="Filter by detected language"
                  value={languageFilter}
                  onChange={(e) => setLanguageFilter(e.target.value as 'All' | LanguageCode)}
                  className="w-full px-3 py-2 text-xs text-[#303329] bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-lg focus:outline-none focus:border-[#343D25]"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l} value={l} className="bg-[#FAF7EC] text-[#303329]">
                      {l === 'All' ? 'All Languages' : l}
                    </option>
                  ))}
                </select>
              </div>

              {/* Severity Select */}
              <div className="md:col-span-1">
                <select
                  aria-label="Filter by severity"
                  value={severityFilter}
                  onChange={(e) => setSeverityFilter(e.target.value as 'All' | Severity)}
                  className="w-full px-2.5 py-2 text-xs text-[#303329] bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-lg focus:outline-none focus:border-[#343D25]"
                >
                  {SEVERITIES.map((s) => (
                    <option key={s} value={s} className="bg-[#FAF7EC] text-[#303329]">
                      {s === 'All' ? 'Severity' : s}
                    </option>
                  ))}
                </select>
              </div>

              {/* Date Select */}
              <div className="md:col-span-2">
                <select
                  aria-label="Filter by date"
                  value={dateFilter}
                  onChange={(e) =>
                    setDateFilter(e.target.value as 'all' | 'today' | '7d' | '30d')
                  }
                  className="w-full px-3 py-2 text-xs text-[#303329] bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-lg focus:outline-none focus:border-[#343D25]"
                >
                  <option value="all" className="bg-[#FAF7EC]">All Dates</option>
                  <option value="today" className="bg-[#FAF7EC]">Today</option>
                  <option value="7d" className="bg-[#FAF7EC]">Last 7 Days</option>
                  <option value="30d" className="bg-[#FAF7EC]">Last 30 Days</option>
                </select>
              </div>
            </div>

            {/* Quick Language Interactive Filter Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                {LANGUAGES.map((lang) => {
                  const active = languageFilter === lang;
                  return (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => setLanguageFilter(lang)}
                      className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#9CA764]/35 text-[#20251C] font-semibold'
                          : 'text-[#5A604D] hover:text-[#303329] hover:bg-[#DCE2C4]/60'
                      }`}
                    >
                      {lang}
                      {lang !== 'All' && (
                        <span className="ml-1 font-mono tabular-nums text-[11px] opacity-80">
                          ({langCounts[lang] ?? 0})
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {(search || channelFilter !== 'All' || languageFilter !== 'All' || severityFilter !== 'All' || dateFilter !== 'all') && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1 text-xs text-[#5A604D] hover:text-[#303329] transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset filters</span>
                </button>
              )}
            </div>
          </section>

          {/* Feedback Stream Cards */}
          {filtered.length === 0 ? (
            <div className="surface-panel rounded-xl py-16 px-6 text-center">
              <p className="text-sm font-medium text-[#303329]">
                {allEntries.length === 0
                  ? 'No customer or staff feedback saved yet.'
                  : 'No messages match your selected filters.'}
              </p>
              <p className="text-xs text-[#5A604D] mt-1">
                {allEntries.length === 0
                  ? 'Go to Overview and use Try AI Feedback Analysis to add your first message.'
                  : 'Clear your filters to see all customer and staff messages.'}
              </p>
              {allEntries.length > 0 && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-4 px-4 py-2 text-xs font-semibold text-[#20251C] bg-[#9CA764] hover:bg-[#8E9A57] rounded-lg transition-colors"
                >
                  Reset All Filters
                </button>
              )}
            </div>
          ) : (
            <section className="surface-panel rounded-xl divide-y divide-[#DCE2C4]">
              {filtered.map((entry) => (
                <article
                  key={entry.id}
                  onClick={() => setSelectedEntry(entry)}
                  className="p-5 hover:bg-[#F1E8C7]/45 transition-colors cursor-pointer"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[#5A604D]">
                      {entry.storeId ? (
                        <>
                          <span className="font-mono font-semibold text-[#343D25]">{entry.storeId}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#303329] font-medium">{entry.storeName}</span>
                        </>
                      ) : (
                        <span className="text-[#303329] font-medium">{entry.storeName || 'Store Unspecified'}</span>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{entry.region}</span>
                      <span aria-hidden="true">/</span>
                      <span className="text-[#303329]">{entry.channel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#6C7838] font-medium">{entry.language}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums text-[11px] text-[#5A604D]">
                      <span className="px-2 py-0.5 rounded-full bg-[#DCE2C4]/70 text-[#303329] font-sans font-semibold">
                        {entry.submitterRole === 'employee'
                          ? 'Employee'
                          : entry.submitterRole === 'imported'
                            ? 'Imported'
                            : 'Customer'}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#F1E8C7] border border-[#DCE2C4] text-[#343D25] font-sans font-semibold">
                        {entry.issueCategory.toUpperCase().startsWith('UNCERTAIN')
                          ? 'Needs Review'
                          : entry.actionable
                            ? 'Routed to Team'
                            : 'Logged'}
                      </span>
                      {entry.mergedIncidentId && (
                        <span className="text-[#343D25] font-semibold">Merged {entry.mergedIncidentId}</span>
                      )}
                      <span>{entry.timestamp}</span>
                    </div>
                  </div>

                  {/* Original vs Normalized Dual Column */}
                  <div className="mt-3 grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div>
                      <div className="text-[11px] font-medium text-[#5A604D] mb-1">
                        Original Message ({entry.language})
                      </div>
                      <p className="text-[13px] text-[#303329] leading-relaxed">
                        "{entry.originalText}"
                      </p>
                    </div>
                    <div className="lg:border-l lg:border-[#DCE2C4] lg:pl-4">
                      <div className="text-[11px] font-medium text-[#343D25] mb-1">
                        Cleaned Text Sent to AI
                      </div>
                      <p className="text-[13px] text-[#5A604D] leading-relaxed">
                        {entry.normalizedText}
                      </p>
                    </div>
                  </div>

                  {/* Bottom Classification & Confidence Footer */}
                  <div className="mt-3.5 pt-3 border-t border-[#DCE2C4] flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="font-semibold text-[#303329]">{entry.issueCategory}</span>
                      <span className="text-[#DCE2C4]">·</span>
                      <span className="text-[#5A604D]">{entry.department}</span>
                      {entry.assignedOwner && entry.assignedOwner !== 'Unassigned' && (
                        <>
                          <span className="text-[#DCE2C4]">·</span>
                          <span className="text-[#2E6F40] font-medium">Assigned: {entry.assignedOwner}</span>
                        </>
                      )}
                      <span className="text-[#DCE2C4]">·</span>
                      <SeverityText severity={entry.severity} />
                      {entry.policyFlag && (
                        <>
                          <span className="text-[#DCE2C4]">·</span>
                          <PolicyFlagNote flag={entry.policyFlag} />
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-4 text-xs">
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          entry.actionable ? 'text-[#2E6F40]' : 'text-[#5A604D]'
                        }`}
                      >
                        {entry.actionable ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <Unlink className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {entry.actionable ? 'Needs Action' : 'No action needed yet'}
                        </span>
                      </span>

                      {!entry.verified && (
                        <span className="inline-flex items-center gap-1 text-[#B86A1B]">
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span>Not confirmed yet</span>
                        </span>
                      )}

                      <span className="font-mono tabular-nums text-[#303329] font-medium">
                        {entry.confidence}% AI certainty
                      </span>
                    </div>
                  </div>
                  {entry.emailNotification && (
                    <div className="mt-2 pt-2 border-t border-[#DCE2C4]/70 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-[#5A604D]">
                        Department Email Alert ({entry.department})
                      </span>
                      <div onClick={(e) => e.stopPropagation()}>
                        <EmailNotificationBadge
                          notification={entry.emailNotification}
                          compact
                          onOpenSettings={
                            userRole === 'manager' && onNavigate
                              ? () => onNavigate('settings')
                              : undefined
                          }
                        />
                      </div>
                    </div>
                  )}
                </article>
              ))}
            </section>
          )}
        </>
      )}

      {/* Detail Inspection Drawer */}
      <SlideOverDrawer
        open={Boolean(selectedEntry)}
        onClose={() => setSelectedEntry(null)}
        title={selectedEntry ? `${selectedEntry.id} · ${selectedEntry.issueCategory}` : ''}
        subtitle={
          selectedEntry
            ? `${selectedEntry.storeId ? `${selectedEntry.storeId} (${selectedEntry.storeName})` : selectedEntry.storeName || 'Store Unspecified'} · ${selectedEntry.channel} · ${selectedEntry.timestamp}`
            : ''
        }
      >
        {selectedEntry && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-4 border-b border-[#DCE2C4]">
              <div>
                <div className="text-[11px] text-[#5A604D]">Detected Language</div>
                <div className="text-xs font-semibold text-[#303329] mt-1">{selectedEntry.language}</div>
              </div>
              <div>
                <div className="text-[11px] text-[#5A604D]">Severity</div>
                <div className="mt-1">
                  <SeverityText severity={selectedEntry.severity} />
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#5A604D]">AI Certainty</div>
                <div className="text-xs font-mono tabular-nums font-semibold text-[#343D25] mt-1">
                  {selectedEntry.confidence}%
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#5A604D]">Confirmed Status</div>
                <div className="text-xs font-medium text-[#303329] mt-1">
                  {selectedEntry.verified ? 'Confirmed by more reports' : 'Held for review'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-4 border-b border-[#DCE2C4]">
              <div>
                <div className="text-[11px] text-[#5A604D]">Feedback ID</div>
                <div className="text-xs font-mono text-[#303329] mt-1 break-all">
                  {selectedEntry.id}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#5A604D]">Assigned Department &amp; Owner</div>
                <div className="text-xs font-semibold text-[#343D25] mt-1">
                  {selectedEntry.department}
                  {selectedEntry.assignedOwner && selectedEntry.assignedOwner !== 'Unassigned'
                    ? ` · ${selectedEntry.assignedOwner}`
                    : selectedEntry.assignmentStatus === 'Manual Review'
                      ? ' · Unassigned'
                      : ''}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#5A604D]">Urgent Email Notification</div>
                <div className="mt-1">
                  <EmailNotificationBadge
                    notification={selectedEntry.emailNotification}
                    onOpenSettings={
                      userRole === 'manager' && onNavigate
                        ? () => {
                            setSelectedEntry(null);
                            onNavigate('settings');
                          }
                        : undefined
                    }
                    onUpdated={(updated) =>
                      setSelectedEntry((prev) =>
                        prev ? { ...prev, emailNotification: updated } : prev
                      )
                    }
                  />
                </div>
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-[#5A604D] mb-1.5">Original Message</div>
              <div className="p-4 rounded-lg bg-[#F1E8C7]/60 border border-[#DCE2C4] text-sm text-[#303329] leading-relaxed">
                "{selectedEntry.originalText}"
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-[#343D25] mb-1.5 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Text Read by AI</span>
              </div>
              <div className="p-4 rounded-lg bg-[#DCE2C4]/45 border border-[#9CA764]/45 text-sm text-[#303329] leading-relaxed">
                {selectedEntry.normalizedText}
              </div>
            </div>

            {selectedEntry.mergedIncidentId && (
              <div className="pt-3 border-t border-[#DCE2C4] flex items-center justify-between">
                <div className="text-xs text-[#5A604D]">
                  Part of grouped issue{' '}
                  <span className="font-mono font-semibold text-[#343D25]">
                    {selectedEntry.mergedIncidentId}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedEntry(null);
                    setActiveTab('dedup');
                  }}
                  className="text-xs font-semibold text-[#343D25] hover:text-[#20251C] transition-colors"
                >
                  View Grouped Reports →
                </button>
              </div>
            )}
          </div>
        )}
      </SlideOverDrawer>
    </div>
  );
}
