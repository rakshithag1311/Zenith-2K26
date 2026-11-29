import {
  ArrowDownRight,
  ArrowUpRight,
  Download,
  FileText,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import { REGIONAL_REPORTS } from '../data/mockIntelligenceData';
import { downloadTextFile } from '../services/intelligenceService';
import { RegionId } from '../types/intelligence';
import { SeverityText } from '../components/ui/SeverityText';

interface RegionalReportsPageProps {
  globalRegion: RegionId;
  onNotify: (msg: string) => void;
}

const REGION_TABS: Exclude<RegionId, 'all'>[] = ['south', 'west', 'north', 'east', 'central'];

export function RegionalReportsPage({ globalRegion, onNotify }: RegionalReportsPageProps) {
  const [selectedRegion, setSelectedRegion] = useState<Exclude<RegionId, 'all'>>(
    globalRegion === 'all' ? 'south' : globalRegion
  );

  const report = REGIONAL_REPORTS[selectedRegion];

  const handleDownloadBrief = () => {
    const lines = [
      `PULSEIQ – WEEKLY REGIONAL INTELLIGENCE BRIEF (W47 · 2026-11-29)`,
      `Region: ${report.regionName} | Director: ${report.regionalDirector} | Active Stores: ${report.activeStores}`,
      `Feedback Analyzed: ${report.feedbackVolume.toLocaleString('en-IN')} (${report.wowVolumePct > 0 ? '+' : ''}${report.wowVolumePct}% WoW)`,
      `Market Sentiment Index: ${report.sentimentIndex}/100 (${report.sentimentDelta > 0 ? '+' : ''}${report.sentimentDelta} pts WoW) | 7d Predictive Risk: ${report.predictedRiskNext7d}`,
      ``,
      `EXECUTIVE SUMMARY`,
      report.executiveSummary,
      ``,
      `TOP 5 OPERATIONAL ISSUES`,
      ...report.topIssues.flatMap((item) => [
        `${item.rank}. ${item.issueName} [${item.severity} | ${item.trendPct > 0 ? '+' : ''}${item.trendPct}% WoW | ${item.department}]`,
        `   Description: ${item.description}`,
        `   Evidence (${item.evidenceSource}): ${item.evidenceQuote}`,
        `   Affected Stores: ${item.affectedStoreIds.join(', ')}`,
        `   Recommended Next Action: ${item.recommendedNextAction}`,
        ``,
      ]),
      `Note: Generated from PULSEIQ illustrative retail dataset (v1).`,
    ];

    downloadTextFile(
      `PULSEIQ_${report.regionId}_W47_intelligence_brief.txt`,
      lines.join('\n')
    );
    onNotify(`Downloaded ${report.regionName} Weekly Intelligence Brief.`);
  };

  const handlePrintPdf = () => {
    window.print();
    onNotify(`Opened print-to-PDF view for ${report.regionName} Report.`);
  };

  return (
    <div className="space-y-6">
      {/* Region Selector & Export Bar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 no-print">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#10172B] border border-white/8 rounded-lg">
          {REGION_TABS.map((reg) => {
            const r = REGIONAL_REPORTS[reg];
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

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleDownloadBrief}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-200 bg-white/6 hover:bg-white/10 border border-white/10 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Brief</span>
          </button>
          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#0B1020] bg-[#42D9E8] hover:bg-[#5BE3F0] rounded-lg transition-colors whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Export PDF Report</span>
          </button>
        </div>
      </div>

      {/* One-Page Executive Intelligence Brief Document */}
      <article className="surface-panel print-report rounded-xl overflow-hidden">
        {/* Report Masthead */}
        <div className="px-6 sm:px-8 py-6 border-b border-white/8 bg-[#0E1529]/80">
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#42D9E8] font-medium">
                <FileText className="w-3.5 h-3.5" />
                <span>Weekly Executive Regional Brief · Week 47 (Nov 23 – Nov 29, 2026)</span>
              </div>
              <h2 className="text-2xl font-bold text-white tracking-tight mt-2">
                {report.regionName} Operational Intelligence Report
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Regional Director: <strong className="text-slate-200">{report.regionalDirector}</strong> ·{' '}
                <span className="font-mono tabular-nums">{report.activeStores}</span> Active Stores · Head Office Distribution
              </p>
            </div>

            {/* Regional KPI Strip */}
            <div className="grid grid-cols-3 gap-6 pt-3 lg:pt-0 border-t lg:border-t-0 border-white/8">
              <div>
                <div className="text-[11px] text-slate-400">Feedback Volume</div>
                <div className="text-lg font-bold font-mono tabular-nums text-white mt-0.5">
                  {report.feedbackVolume.toLocaleString('en-IN')}
                </div>
                <div
                  className={`text-[11px] font-mono tabular-nums ${
                    report.wowVolumePct >= 0 ? 'text-[#42D9E8]' : 'text-slate-400'
                  }`}
                >
                  {report.wowVolumePct > 0 ? '+' : ''}
                  {report.wowVolumePct}% WoW
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Sentiment Index</div>
                <div className="text-lg font-bold font-mono tabular-nums text-white mt-0.5">
                  {report.sentimentIndex}/100
                </div>
                <div
                  className={`text-[11px] font-mono tabular-nums ${
                    report.sentimentDelta >= 0 ? 'text-[#34D399]' : 'text-[#FF6B7A]'
                  }`}
                >
                  {report.sentimentDelta > 0 ? '+' : ''}
                  {report.sentimentDelta} pts WoW
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">7-Day Risk Outlook</div>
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
                <div className="text-[11px] text-slate-400">Predictive trajectory</div>
              </div>
            </div>
          </div>

          <p className="mt-5 pt-5 border-t border-white/8 text-sm text-slate-200 leading-relaxed max-w-4xl">
            {report.executiveSummary}
          </p>
        </div>

        {/* Top 5 Operational Issues Structured Brief */}
        <div className="px-6 sm:px-8 py-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-white">
              Top 5 Operational Issues — {report.regionName}
            </h3>
            <span className="text-xs text-slate-400">
              Evidence-backed priorities with store scope &amp; next actions
            </span>
          </div>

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
                      Actual Feedback Evidence · {item.evidenceSource}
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

                  {/* Recommended Next Action */}
                  <div className="lg:col-span-3 lg:border-l lg:border-white/8 lg:pl-5 flex flex-col justify-between">
                    <div>
                      <div className="text-[11px] font-medium text-[#34D399] mb-1">
                        Recommended Next Action
                      </div>
                      <p className="text-xs text-slate-200 leading-relaxed">
                        {item.recommendedNextAction}
                      </p>
                    </div>
                    <div className="mt-3 text-[11px] text-slate-400">
                      Owner: <strong className="text-slate-200">{item.department}</strong>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Report Governance Footer */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#9275FF]" />
              Prepared by PULSEIQ Retail Intelligence · Illustrative executive brief for demonstration
            </span>
            <span className="font-mono tabular-nums">Ref: RPT-W47-{report.regionId.toUpperCase()}</span>
          </div>
        </div>
      </article>
    </div>
  );
}
