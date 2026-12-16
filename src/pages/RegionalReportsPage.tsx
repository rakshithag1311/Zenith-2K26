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
        <div className="h-12 rounded-xl bg-[#FAF7EC] border border-[#DCE2C4]" />
        <div className="h-80 rounded-xl bg-[#FAF7EC] border border-[#DCE2C4]" />
      </div>
    );
  }

  const report = regionalReports[selectedRegion];
  if (error || !report) {
    return (
      <div className="surface-panel rounded-xl p-8 text-center space-y-2">
        <p className="text-sm font-semibold text-[#303329]">Shared Store Reports Unavailable</p>
        <p className="text-xs text-[#5A604D]">{error ?? 'Sign in to access authorized store reports.'}</p>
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
      <div className="px-4 py-3 rounded-xl bg-[#FAF7EC] border border-[#DCE2C4] flex flex-wrap items-center justify-between gap-2 text-xs text-[#5A604D] shadow-sm no-print">
        <span>
          <strong className="text-[#303329]">Shared Store Reports (Authorized Access):</strong>{' '}
          Chain-wide regional briefs across the 60 Saffron Retail stores—kept separate from your private feedback records.
        </span>
        <span className="font-mono text-[11px] font-semibold text-[#343D25] bg-[#DCE2C4]/60 px-2 py-0.5 rounded-md">
          JWT Verified
        </span>
      </div>

      {/* Region Selector & Export Bar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 no-print">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#FAF7EC] border border-[#DCE2C4] rounded-lg shadow-sm">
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
                    ? 'bg-[#343D25] text-[#FAF7EC] shadow-xs'
                    : 'text-[#5A604D] hover:text-[#303329] hover:bg-[#F1E8C7]/60'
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
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#303329] bg-[#FAF7EC] hover:bg-[#DCE2C4]/60 border border-[#DCE2C4] rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-[#343D25]" />
            <span>Download Report</span>
          </button>
          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#20251C] bg-[#9CA764] hover:bg-[#8E9A57] rounded-lg transition-colors whitespace-nowrap shadow-xs"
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
            <h2 className="text-sm font-semibold text-[#303329]">Compare All 5 Regions (Latest Week)</h2>
            <p className="text-xs text-[#5A604D]">
              See which regions received the most feedback and compare Customer Mood side by side.
            </p>
          </div>
          <div className="flex items-center gap-4 text-[11px] text-[#5A604D] font-medium">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#343D25]" /> Total Messages
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#9CA764]" /> Customer Mood (0–100)
            </span>
          </div>
        </div>
        <div className="h-[190px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={regionComparisonData} margin={{ top: 6, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#DCE2C4" vertical={false} />
              <XAxis
                dataKey="region"
                tick={{ fill: '#303329', fontSize: 11 }}
                axisLine={{ stroke: '#DCE2C4' }}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: '#5A604D', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#FAF7EC',
                  border: '1px solid #DCE2C4',
                  borderRadius: '10px',
                  fontSize: '12px',
                  color: '#303329',
                  boxShadow: '0 8px 20px -4px rgba(52,61,37,0.14)',
                }}
              />
              <Bar dataKey="messages" name="Total Messages" fill="#343D25" radius={[4, 4, 0, 0]} barSize={22} />
              <Bar dataKey="mood" name="Customer Mood" fill="#9CA764" radius={[4, 4, 0, 0]} barSize={22} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Store Report Card */}
      <article className="surface-panel print-report rounded-xl overflow-hidden">
        {/* Masthead */}
        <div className="px-6 sm:px-8 py-6 border-b border-[#DCE2C4] bg-[#F1E8C7]/55">
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#343D25] font-semibold">
                <FileText className="w-3.5 h-3.5 text-[#5D7041]" />
                <span>Weekly Store Report</span>
              </div>
              <h2 className="text-2xl font-bold text-[#303329] tracking-tight mt-2">
                {report.regionName} Summary
              </h2>
              <p className="text-xs text-[#5A604D] mt-1">
                Regional Lead: <strong className="text-[#303329]">{report.regionalDirector}</strong> ·{' '}
                <span className="font-mono tabular-nums">{report.activeStores}</span> Active Stores
              </p>
            </div>

            {/* Regional KPI Strip */}
            <div className="grid grid-cols-3 gap-6 pt-3 lg:pt-0 border-t lg:border-t-0 border-[#DCE2C4]">
              <div>
                <div className="text-[11px] text-[#5A604D]">Total Messages</div>
                <div className="text-lg font-bold font-mono tabular-nums text-[#303329] mt-0.5">
                  {report.feedbackVolume.toLocaleString('en-IN')}
                </div>
                <div
                  className={`text-[11px] font-mono tabular-nums font-medium ${
                    report.wowVolumePct >= 0 ? 'text-[#343D25]' : 'text-[#5A604D]'
                  }`}
                >
                  {report.wowVolumePct > 0 ? '+' : ''}
                  {report.wowVolumePct}% vs last wk
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#5A604D] flex items-center gap-1">
                  <span>Customer Mood</span>
                  <InfoTooltip content="0–100 score based on customer ratings and problem severity. Higher means happier shoppers." />
                </div>
                <div className="text-lg font-bold font-mono tabular-nums text-[#303329] mt-0.5">
                  {report.sentimentIndex}/100
                </div>
                <div
                  className={`text-[11px] font-mono tabular-nums font-semibold ${
                    report.sentimentDelta >= 0 ? 'text-[#2E6F40]' : 'text-[#B83B33]'
                  }`}
                >
                  {report.sentimentDelta > 0 ? '+' : ''}
                  {report.sentimentDelta} pts vs last wk
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#5A604D]">Risk Level</div>
                <div
                  className={`text-lg font-bold mt-0.5 ${
                    report.predictedRiskNext7d === 'Elevated'
                      ? 'text-[#B83B33]'
                      : report.predictedRiskNext7d === 'Moderate'
                        ? 'text-[#B86A1B]'
                        : 'text-[#2E6F40]'
                  }`}
                >
                  {report.predictedRiskNext7d}
                </div>
                <div className="text-[11px] text-[#5A604D]">Based on urgent share</div>
              </div>
            </div>
          </div>

          <p className="mt-5 pt-5 border-t border-[#DCE2C4] text-sm text-[#303329] leading-relaxed max-w-4xl">
            {report.executiveSummary}
          </p>
        </div>

        {/* Easy Weekly Trend Chart for Selected Region */}
        {weeklyTrend.length > 0 && (
          <div className="px-6 sm:px-8 py-5 border-b border-[#DCE2C4] bg-[#FAF7EC]">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="text-sm font-semibold text-[#303329]">
                  6-Week Trend — {report.regionName}
                </h3>
                <p className="text-xs text-[#5A604D]">
                  Total customer/staff messages vs. problems found and urgent issues each week.
                </p>
              </div>
              <div className="flex items-center gap-4 text-[11px] text-[#5A604D] font-medium">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#343D25]" /> Total Messages
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#9CA764]" /> Problems Found
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#B83B33]" /> Urgent
                </span>
              </div>
            </div>
            <div className="h-[200px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyTrend} margin={{ top: 6, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DCE2C4" vertical={false} />
                  <XAxis
                    dataKey="week"
                    tick={{ fill: '#5A604D', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    axisLine={{ stroke: '#DCE2C4' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#5A604D', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FAF7EC',
                      border: '1px solid #DCE2C4',
                      borderRadius: '10px',
                      fontSize: '12px',
                      color: '#303329',
                      boxShadow: '0 8px 20px -4px rgba(52,61,37,0.14)',
                    }}
                  />
                  <Bar dataKey="feedback" name="Total Messages" fill="#343D25" radius={[4, 4, 0, 0]} barSize={16} />
                  <Bar dataKey="problems" name="Problems Found" fill="#9CA764" radius={[4, 4, 0, 0]} barSize={16} />
                  <Bar dataKey="urgent" name="Urgent" fill="#B83B33" radius={[4, 4, 0, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Top 5 Problems */}
        <div className="px-6 sm:px-8 py-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h3 className="text-sm font-semibold text-[#303329]">
              Top 5 Store Problems — {report.regionName}
            </h3>
            <span className="text-xs text-[#5A604D]">
              Real customer/staff quotes, affected stores, and next steps
            </span>
          </div>

          {report.topIssues.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#5A604D] border-t border-b border-[#DCE2C4]">
              No store-level problems recorded for {report.regionName} in the latest week.
            </div>
          ) : (
            <div className="divide-y divide-[#DCE2C4] border-t border-b border-[#DCE2C4]">
              {report.topIssues.map((item) => {
                const isUp = item.trendPct > 0;
                return (
                  <div key={item.rank} className="py-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
                    {/* Rank & Issue Summary */}
                    <div className="lg:col-span-5 space-y-2">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-xs font-bold text-[#343D25]">
                          0{item.rank}.
                        </span>
                        <h4 className="text-sm font-semibold text-[#303329]">{item.issueName}</h4>
                      </div>
                      <p className="text-xs text-[#5A604D] leading-relaxed pl-7">
                        {item.description}
                      </p>
                      <div className="pl-7 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs pt-1">
                        <SeverityText severity={item.severity} />
                        <span className="text-[#DCE2C4]">·</span>
                        <span
                          className={`inline-flex items-center gap-0.5 font-mono tabular-nums font-semibold ${
                            isUp ? 'text-[#B83B33]' : 'text-[#2E6F40]'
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
                        <span className="text-[#DCE2C4]">·</span>
                        <span className="text-[#5A604D]">{item.department}</span>
                      </div>
                    </div>

                    {/* Evidence Quote & Affected Stores */}
                    <div className="lg:col-span-4 lg:border-l lg:border-[#DCE2C4] lg:pl-5 space-y-2">
                      <div className="text-[11px] font-medium text-[#5A604D]">
                        Sample Message · {item.evidenceSource}
                      </div>
                      <blockquote className="text-xs text-[#303329] italic leading-relaxed">
                        {item.evidenceQuote}
                      </blockquote>
                      <div className="text-[11px] text-[#5A604D] pt-1">
                        Affected Stores:{' '}
                        <span className="font-mono font-semibold text-[#343D25]">
                          {item.affectedStoreIds.join(', ')}
                        </span>
                      </div>
                    </div>

                    {/* Suggested Next Action */}
                    <div className="lg:col-span-3 lg:border-l lg:border-[#DCE2C4] lg:pl-5 flex flex-col justify-between">
                      <div>
                        <div className="text-[11px] font-semibold text-[#2E6F40] mb-1">
                          Suggested Next Step
                        </div>
                        <p className="text-xs text-[#303329] leading-relaxed">
                          {item.recommendedNextAction}
                        </p>
                      </div>
                      <div className="mt-3 text-[11px] text-[#5A604D]">
                        Team: <strong className="text-[#303329]">{item.department}</strong>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Footer */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-[11px] text-[#5A604D]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#343D25]" />
              Prepared by PULSEIQ · Built from live ML-classified store feedback
            </span>
            <span className="font-mono tabular-nums">Report: {report.regionId.toUpperCase()}</span>
          </div>
        </div>
      </article>
    </div>
  );
}
