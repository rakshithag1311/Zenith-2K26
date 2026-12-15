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
  RegionId,
  Severity,
} from '../types/intelligence';
import { DeduplicationVisualizer } from '../components/ui/DeduplicationVisualizer';
import { PolicyFlagNote, SeverityText } from '../components/ui/SeverityText';
import { SlideOverDrawer } from '../components/ui/SlideOverDrawer';
import { TestMLPredictionPanel } from '../components/overview/TestMLPredictionPanel';

interface FeedbackIntelligencePageProps {
  globalRegion: RegionId;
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
}: FeedbackIntelligencePageProps) {
  const { feedbackEntries: allEntries, deduplicatedClusters, bundleLoading } = useUserDashboard();
  const [search, setSearch] = useState('');
  const [channelFilter, setChannelFilter] = useState<'All' | FeedbackChannel>('All');
  const [languageFilter, setLanguageFilter] = useState<'All' | LanguageCode>('All');
  const [severityFilter, setSeverityFilter] = useState<'All' | Severity>('All');
  const [dateFilter, setDateFilter] = useState<'all' | '2026-11-29' | '2026-11-28' | 'earlier'>('all');
  const [selectedEntry, setSelectedEntry] = useState<FeedbackEntry | null>(null);
  const [activeTab, setActiveTab] = useState<'stream' | 'dedup'>('stream');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allEntries.filter((entry) => {
      if (globalRegion !== 'all' && entry.region !== globalRegion) return false;
      if (channelFilter !== 'All' && entry.channel !== channelFilter) return false;
      if (languageFilter !== 'All' && entry.language !== languageFilter) return false;
      if (severityFilter !== 'All' && entry.severity !== severityFilter) return false;
      if (dateFilter === '2026-11-29' && entry.date !== '2026-11-29') return false;
      if (dateFilter === '2026-11-28' && entry.date !== '2026-11-28') return false;
      if (dateFilter === 'earlier' && entry.date >= '2026-11-28') return false;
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

  return (
    <div className="space-y-6">
      {/* Live AI Feedback Analyzer */}
      <TestMLPredictionPanel />

      {/* Mode Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/8 pb-4">
        <div className="inline-flex flex-wrap items-center p-1 bg-[#10172B] border border-white/8 rounded-lg max-w-full">
          <button
            type="button"
            onClick={() => setActiveTab('stream')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'stream'
                ? 'bg-[#9275FF] text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Customer &amp; Staff Messages ({filtered.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('dedup')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'dedup'
                ? 'bg-[#9275FF] text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Grouped Duplicate Reports ({deduplicatedClusters.length} Groups)
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <Languages className="w-3.5 h-3.5 text-[#42D9E8]" />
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
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search original text, normalized text, store ID (e.g. HYD-024), or issue..."
                  className="w-full pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-500 bg-[#0B1020] border border-white/10 rounded-lg focus:outline-none focus:border-[#9275FF]"
                />
              </div>

              {/* Channel Select */}
              <div className="md:col-span-2">
                <select
                  aria-label="Filter by source channel"
                  value={channelFilter}
                  onChange={(e) => setChannelFilter(e.target.value as 'All' | FeedbackChannel)}
                  className="w-full px-3 py-2 text-xs text-slate-100 bg-[#0B1020] border border-white/10 rounded-lg focus:outline-none focus:border-[#9275FF]"
                >
                  {CHANNELS.map((c) => (
                    <option key={c} value={c} className="bg-[#0F162A]">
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
                  className="w-full px-3 py-2 text-xs text-slate-100 bg-[#0B1020] border border-white/10 rounded-lg focus:outline-none focus:border-[#9275FF]"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l} value={l} className="bg-[#0F162A]">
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
                  className="w-full px-2.5 py-2 text-xs text-slate-100 bg-[#0B1020] border border-white/10 rounded-lg focus:outline-none focus:border-[#9275FF]"
                >
                  {SEVERITIES.map((s) => (
                    <option key={s} value={s} className="bg-[#0F162A]">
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
                    setDateFilter(e.target.value as 'all' | '2026-11-29' | '2026-11-28' | 'earlier')
                  }
                  className="w-full px-3 py-2 text-xs text-slate-100 bg-[#0B1020] border border-white/10 rounded-lg focus:outline-none focus:border-[#9275FF]"
                >
                  <option value="all" className="bg-[#0F162A]">All Dates</option>
                  <option value="2026-11-29" className="bg-[#0F162A]">Today (Nov 29)</option>
                  <option value="2026-11-28" className="bg-[#0F162A]">Yesterday (Nov 28)</option>
                  <option value="earlier" className="bg-[#0F162A]">Nov 26 – Nov 27</option>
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
                          ? 'bg-[#42D9E8]/16 text-[#42D9E8] font-semibold'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                      }`}
                    >
                      {lang}
                      {lang !== 'All' && (
                        <span className="ml-1 font-mono tabular-nums text-[11px] opacity-75">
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
                  className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white transition-colors"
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
              <p className="text-sm font-medium text-white">No feedback records match the current filters.</p>
              <p className="text-xs text-slate-400 mt-1">
                Try clearing the language, date, or region filter to inspect incoming customer and staff signals.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-[#9275FF] hover:bg-[#8263FA] rounded-lg transition-colors"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <section className="surface-panel rounded-xl divide-y divide-white/8">
              {filtered.map((entry) => (
                <article
                  key={entry.id}
                  onClick={() => setSelectedEntry(entry)}
                  className="p-5 hover:bg-white/[0.025] transition-colors cursor-pointer"
                >
                  {/* Top Metadata Line (Zero-Pill Editorial Discipline) */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-slate-400">
                      <span className="font-mono font-semibold text-[#42D9E8]">{entry.storeId}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-slate-200 font-medium">{entry.storeName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{entry.region}</span>
                      <span aria-hidden="true">/</span>
                      <span className="text-slate-300">{entry.channel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#B59EFF]">{entry.language}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums text-[11px] text-slate-400">
                      {entry.mergedIncidentId && (
                        <span className="text-[#42D9E8]">Merged {entry.mergedIncidentId}</span>
                      )}
                      <span>{entry.timestamp}</span>
                    </div>
                  </div>

                  {/* Original vs Normalized Dual Column */}
                  <div className="mt-3 grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div>
                      <div className="text-[11px] font-medium text-slate-500 mb-1">
                        Original Message ({entry.language})
                      </div>
                      <p className="text-[13px] text-slate-100 leading-relaxed">
                        "{entry.originalText}"
                      </p>
                    </div>
                    <div className="lg:border-l lg:border-white/8 lg:pl-4">
                      <div className="text-[11px] font-medium text-[#42D9E8]/80 mb-1">
                        Cleaned Text Sent to AI
                      </div>
                      <p className="text-[13px] text-slate-300 leading-relaxed">
                        {entry.normalizedText}
                      </p>
                    </div>
                  </div>

                  {/* Bottom Classification & Confidence Footer */}
                  <div className="mt-3.5 pt-3 border-t border-white/6 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="font-semibold text-white">{entry.issueCategory}</span>
                      <span className="text-slate-600">·</span>
                      <span className="text-slate-400">{entry.department}</span>
                      <span className="text-slate-600">·</span>
                      <SeverityText severity={entry.severity} />
                      {entry.policyFlag && (
                        <>
                          <span className="text-slate-600">·</span>
                          <PolicyFlagNote flag={entry.policyFlag} />
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-4 text-xs">
                      <span
                        className={`inline-flex items-center gap-1 ${
                          entry.actionable ? 'text-[#34D399]' : 'text-slate-400'
                        }`}
                      >
                        {entry.actionable ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <Unlink className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {entry.actionable ? 'Needs Action' : 'Info Only / Hold'}
                        </span>
                      </span>

                      {!entry.verified && (
                        <span className="inline-flex items-center gap-1 text-[#F5A623]">
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span>Unverified</span>
                        </span>
                      )}

                      <span className="font-mono tabular-nums text-slate-300">
                        {entry.confidence}% confidence
                      </span>
                    </div>
                  </div>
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
            ? `${selectedEntry.storeId} (${selectedEntry.storeName}) · ${selectedEntry.channel} · ${selectedEntry.timestamp}`
            : ''
        }
      >
        {selectedEntry && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-4 border-b border-white/8">
              <div>
                <div className="text-[11px] text-slate-400">Detected Language</div>
                <div className="text-xs font-semibold text-white mt-1">{selectedEntry.language}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Severity</div>
                <div className="mt-1">
                  <SeverityText severity={selectedEntry.severity} />
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Model Confidence</div>
                <div className="text-xs font-mono tabular-nums font-semibold text-[#9275FF] mt-1">
                  {selectedEntry.confidence}% (Sample)
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Verification</div>
                <div className="text-xs font-medium text-slate-200 mt-1">
                  {selectedEntry.verified ? 'Corroborated' : 'Unverified — Held'}
                </div>
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-slate-400 mb-1.5">Original Source Text</div>
              <div className="p-4 rounded-lg bg-[#0B1020] border border-white/8 text-sm text-slate-100 leading-relaxed">
                "{selectedEntry.originalText}"
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-[#42D9E8] mb-1.5 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Normalized English Representation</span>
              </div>
              <div className="p-4 rounded-lg bg-[#141D35] border border-[#42D9E8]/20 text-sm text-slate-200 leading-relaxed">
                {selectedEntry.normalizedText}
              </div>
            </div>

            {selectedEntry.mergedIncidentId && (
              <div className="pt-3 border-t border-white/8 flex items-center justify-between">
                <div className="text-xs text-slate-300">
                  Linked to de-duplicated cluster{' '}
                  <span className="font-mono font-semibold text-[#42D9E8]">
                    {selectedEntry.mergedIncidentId}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedEntry(null);
                    setActiveTab('dedup');
                  }}
                  className="text-xs font-medium text-[#9275FF] hover:text-white transition-colors"
                >
                  View Cluster Fusion →
                </button>
              </div>
            )}
          </div>
        )}
      </SlideOverDrawer>
    </div>
  );
}
