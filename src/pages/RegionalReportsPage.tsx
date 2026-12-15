import {
  ArrowDownRight,
  ArrowUpRight,
  Download,
  FileText,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { downloadTextFile, useSharedRegionalReports } from '../services/intelligenceService';
import { RegionId } from '../types/intelligence';
import { SeverityText } from '../components/ui/SeverityText';
import { InfoTooltip } from '../components/ui/Tooltip';

interface RegionalReportsPageProps {
  globalRegion: RegionId;
  onNotify: (msg: string) => void;
}

const REGION_TABS: Exclude<RegionId, 'all'>[] = ['south', 'west', 'north', 'east', 'central'];

export function RegionalReportsPage({ globalRegion, onNotify }: RegionalReportsPageProps) {
  const { regionalReports, loading, error } = useSharedRegionalReports();
  const [selectedRegion, setSelectedRegion] = useState<Exclude<RegionId, 'all'>>(
    globalRegion === 'all' ? 'south' : globalRegion
  );

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-12 rounded-xl bg-white/[0.04] border border-white/6" />
        <div className="h-80 rounded-xl bg-white/[0.04] border border-white/6" />
      </div>
    );
  }

  const report = regionalReports[selectedRegion];
  if (error || !report) {
    return (
      <div className="surface-panel rounded-xl p-8 text-center space-y-2">
        <p className="text-sm font-semibold text-white">Shared Store Reports Unavailable</p>
        <p className="text-xs text-slate-400">{error ?? 'Sign in to access authorized store reports.'}</p>
      </div>
    );
  }

  const weeklyTrend = report.weeklyTrend ?? [];
  const regionComparisonData = REGION_TABS.filter((reg) => Boolean(regionalReports[reg])).map((reg) => ({
    region: regionalReports[reg]!.regionName.replace(' Region', ''),
    messages: regionalReports[reg]!.feedbackVolume,
    mood: regionalReports[reg]!.sentimentIndex,
    stores: regionalReports[reg]!.activeStores,
  }));

  const handleDownloadBrief = () => {
    const lines = [
      `PULSEIQ – WEEKLY STORE REPORT`,
      `Region: ${report.regionName} | Lead: ${report.regionalDirector} | Active Stores: ${report.activeStores}`,
      `Total Messages: ${report.feedbackVolume.toLocaleString('en-IN')} (${report.wowVolumePct > 0 ? '+' : ''}${report.wowVolumePct}% vs last week)`,
      `Customer Mood Score: ${report.sentimentIndex}/100 (${report.sentimentDelta > 0 ? '+' : ''}${report.sentimentDelta} pts vs last week) | Risk Level: ${report.predictedRiskNext7d}`,
      ``,
      `SUMMARY`,
      report.executiveSummary,
      ``,
      `TOP 5 PROBLEMS`,
      ...report.topIssues.flatMap((item) => [
        `${item.rank}. ${item.issueName} [${item.severity} | ${item.trendPct > 0 ? '+' : ''}${item.trendPct}% vs last week | ${item.department}]`,
        `   Description: ${item.description}`,
        `   Sample Message (${item.evidenceSource}): ${item.evidenceQuote}`,
        `   Affected Stores: ${item.affectedStoreIds.join(', ')}`,
        `   Suggested Next Step: ${item.recommendedNextAction}`,
        ``,
      ]),
      `Generated from real ML-classified store feedback.`,
    ];

    downloadTextFile(
      `PULSEIQ_${report.regionId}_store_report.txt`,
      lines.join('\n')
    );
    onNotify(`Downloaded ${report.regionName} Store Report.`);
  };

  const handlePrintPdf = () => {
    window.print();
    onNotify(`Opened print-to-PDF view for ${report.regionName} Report.`);
  };

  return (
    <div className="space-y-6">
      {/* Clear Separation Banner: Shared Chain Reports */}
      <div className="px-4 py-3 rounded-xl bg-[#0F162A] border border-[#9275FF]/25 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 no-print">
        <span>
          <strong className="text-white">Shared Store Reports (Authorized Access):</strong>{' '}
          Chain-wide regional briefs across the 60 Saffron Retail stores—kept separate from your private feedback records.
        </span>
        <span className="font-mono text-[11px] text-[#42D9E8]">JWT Verified</span>
      </div>

      {/* Region Selector & Export Bar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 no-print">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#10172B] border border-white/8 rounded-lg">
          {REGION_TABS.map((reg) => {
            const r = regionalReports[reg];
            if (!r) return null;
            const active = selectedRegion === reg;
            return (
              <button
                key={reg}
                type="button"
                onClick={() => setSelectedRegion(reg)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#9275FF] text-white'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                {r.regionName}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleDownloadBrief}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-200 bg-white/6 hover:bg-white/10 border border-white/10 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Report</span>
          </button>
          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#0B1020] bg-[#42D9E8] hover:bg-[#5BE3F0] rounded-lg transition-colors whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print / Save PDF</span>
          </button>
        </div>
      </div>

      {/* All-Region Comparison Chart */}
      <section className="surface-panel rounded-xl p-5 space-y-3 no-print">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-white">Compare All 5 Regions (Latest Week)</h2>
            <p className="text-xs text-slate-400">
              See which regions received the most feedback and compare Customer Mood side by side.
            </p>
          </div>
          <div className="flex items-center gap-4 text-[11px] text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#9275FF]" /> Total Messages
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#34D399]" /> Customer Mood (0–100)
            </span>
          </div>
        </div>
        <div className="h-[190px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={regionComparisonData} margin={{ top: 6, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis
                dataKey="region"
                tick={{ fill: '#CBD5E1', fontSize: 11 }}
                axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#121A30',
                  border: '1px solid rgba(255,255,255,0.12)',
                  borderRadius: '10px',
                  fontSize: '12px',
                  color: '#E6ECF8',
                }}
              />
              <Bar dataKey="messages" name="Total Messages" fill="#9275FF" radius={[4, 4, 0, 0]} barSize={22} />
              <Bar dataKey="mood" name="Customer Mood" fill="#34D399" radius={[4, 4, 0, 0]} barSize={22} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Store Report Card */}
      <article className="surface-panel print-report rounded-xl overflow-hidden">
        {/* Masthead */}
        <div className="px-6 sm:px-8 py-6 border-b border-white/8 bg-[#0E1529]/80">
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#42D9E8] font-medium">
                <FileText className="w-3.5 h-3.5" />
                <span>Weekly Store Report</span>
              </div>
              <h2 className="text-2xl font-bold text-white tracking-tight mt-2">
                {report.regionName} Summary
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Regional Lead: <strong className="text-slate-200">{report.regionalDirector}</strong> ·{' '}
                <span className="font-mono tabular-nums">{report.activeStores}</span> Active Stores
              </p>
            </div>

            {/* Regional KPI Strip */}
            <div className="grid grid-cols-3 gap-6 pt-3 lg:pt-0 border-t lg:border-t-0 border-white/8">
              <div>
                <div className="text-[11px] text-slate-400">Total Messages</div>
                <div className="text-lg font-bold font-mono tabular-nums text-white mt-0.5">
                  {report.feedbackVolume.toLocaleString('en-IN')}
                </div>
                <div
                  className={`text-[11px] font-mono tabular-nums ${
                    report.wowVolumePct >= 0 ? 'text-[#42D9E8]' : 'text-slate-400'
                  }`}
                >
                  {report.wowVolumePct > 0 ? '+' : ''}
                  {report.wowVolumePct}% vs last wk
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400 flex items-center gap-1">
                  <span>Customer Mood</span>
                  <InfoTooltip content="0–100 score based on customer ratings and problem severity. Higher means happier shoppers." />
                </div>
                <div className="text-lg font-bold font-mono tabular-nums text-white mt-0.5">
                  {report.sentimentIndex}/100
                </div>
                <div
                  className={`text-[11px] font-mono tabular-nums ${
                    report.sentimentDelta >= 0 ? 'text-[#34D399]' : 'text-[#FF6B7A]'
                  }`}
                >
                  {report.sentimentDelta > 0 ? '+' : ''}
                  {report.sentimentDelta} pts vs last wk
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Risk Level</div>
                <div
                  className={`text-lg font-bold mt-0.5 ${
                    report.predictedRiskNext7d === 'Elevated'
                      ? 'text-[#FF6B7A]'
                      : report.predictedRiskNext7d === 'Moderate'
                        ? 'text-[#F5A623]'
                        : 'text-[#34D399]'
                  }`}
                >
                  {report.predictedRiskNext7d}
                </div>
                <div className="text-[11px] text-slate-400">Based on urgent share</div>
              </div>
            </div>
          </div>

          <p className="mt-5 pt-5 border-t border-white/8 text-sm text-slate-200 leading-relaxed max-w-4xl">
            {report.executiveSummary}
          </p>
        </div>

        {/* Easy Weekly Trend Chart for Selected Region */}
        {weeklyTrend.length > 0 && (
          <div className="px-6 sm:px-8 py-5 border-b border-white/8 bg-[#0B1020]/60">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  6-Week Trend — {report.regionName}
                </h3>
                <p className="text-xs text-slate-400">
                  Total customer/staff messages vs. problems found and urgent issues each week.
                </p>
              </div>
              <div className="flex items-center gap-4 text-[11px] text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#42D9E8]" /> Total Messages
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#9275FF]" /> Problems Found
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#FF6B7A]" /> Urgent
                </span>
              </div>
            </div>
            <div className="h-[200px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyTrend} margin={{ top: 6, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis
                    dataKey="week"
                    tick={{ fill: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#121A30',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '10px',
                      fontSize: '12px',
                      color: '#E6ECF8',
                    }}
                  />
                  <Bar dataKey="feedback" name="Total Messages" fill="#42D9E8" radius={[4, 4, 0, 0]} barSize={16} />
                  <Bar dataKey="problems" name="Problems Found" fill="#9275FF" radius={[4, 4, 0, 0]} barSize={16} />
                  <Bar dataKey="urgent" name="Urgent" fill="#FF6B7A" radius={[4, 4, 0, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Top 5 Problems */}
        <div className="px-6 sm:px-8 py-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h3 className="text-sm font-semibold text-white">
              Top 5 Store Problems — {report.regionName}
            </h3>
            <span className="text-xs text-slate-400">
              Real customer/staff quotes, affected stores, and next steps
            </span>
          </div>

          {report.topIssues.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400 border-t border-b border-white/8">
              No store-level problems recorded for {report.regionName} in the latest week.
            </div>
          ) : (
            <div className="divide-y divide-white/8 border-t border-b border-white/8">
              {report.topIssues.map((item) => {
                const isUp = item.trendPct > 0;
                return (
                  <div key={item.rank} className="py-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
                    {/* Rank & Issue Summary */}
                    <div className="lg:col-span-5 space-y-2">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-xs font-bold text-[#9275FF]">
                          0{item.rank}.
                        </span>
                        <h4 className="text-sm font-semibold text-white">{item.issueName}</h4>
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed pl-7">
                        {item.description}
                      </p>
                      <div className="pl-7 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs pt-1">
                        <SeverityText severity={item.severity} />
                        <span className="text-slate-600">·</span>
                        <span
                          className={`inline-flex items-center gap-0.5 font-mono tabular-nums font-semibold ${
                            isUp ? 'text-[#FF6B7A]' : 'text-[#34D399]'
                          }`}
                        >
                          {isUp ? (
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          ) : (
                            <ArrowDownRight className="w-3.5 h-3.5" />
                          )}
                          {isUp ? '+' : ''}
                          {item.trendPct}% vs last wk
                        </span>
                        <span className="text-slate-600">·</span>
                        <span className="text-slate-300">{item.department}</span>
                      </div>
                    </div>

                    {/* Evidence Quote & Affected Stores */}
                    <div className="lg:col-span-4 lg:border-l lg:border-white/8 lg:pl-5 space-y-2">
                      <div className="text-[11px] font-medium text-slate-400">
                        Sample Message · {item.evidenceSource}
                      </div>
                      <blockquote className="text-xs text-slate-100 italic leading-relaxed">
                        {item.evidenceQuote}
                      </blockquote>
                      <div className="text-[11px] text-slate-400 pt-1">
                        Affected Stores:{' '}
                        <span className="font-mono text-[#42D9E8]">
                          {item.affectedStoreIds.join(', ')}
                        </span>
                      </div>
                    </div>

                    {/* Suggested Next Action */}
                    <div className="lg:col-span-3 lg:border-l lg:border-white/8 lg:pl-5 flex flex-col justify-between">
                      <div>
                        <div className="text-[11px] font-medium text-[#34D399] mb-1">
                          Suggested Next Step
                        </div>
                        <p className="text-xs text-slate-200 leading-relaxed">
                          {item.recommendedNextAction}
                        </p>
                      </div>
                      <div className="mt-3 text-[11px] text-slate-400">
                        Team: <strong className="text-slate-200">{item.department}</strong>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Footer */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#9275FF]" />
              Prepared by PULSEIQ · Built from live ML-classified store feedback
            </span>
            <span className="font-mono tabular-nums">Report: {report.regionId.toUpperCase()}</span>
          </div>
        </div>
      </article>
    </div>
  );
}
