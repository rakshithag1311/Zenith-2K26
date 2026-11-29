import {
  ArrowDownRight,
  ArrowUpRight,
  Radar,
} from 'lucide-react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DEDUPLICATED_CLUSTERS, EMERGING_ALERTS } from '../data/mockIntelligenceData';
import { OverviewMetricsResponse } from '../services/intelligenceService';
import { NavPageId, RegionId } from '../types/intelligence';
import { AnimatedCounter } from '../components/ui/AnimatedCounter';
import { DeduplicationVisualizer } from '../components/ui/DeduplicationVisualizer';
import { SeverityText } from '../components/ui/SeverityText';
import { InfoTooltip } from '../components/ui/Tooltip';
import { RegionalHeatmapMap } from '../components/overview/RegionalHeatmapMap';

interface OverviewPageProps {
  metrics: OverviewMetricsResponse | null;
  loading: boolean;
  region: RegionId;
  onSelectRegion: (r: RegionId) => void;
  onNavigate: (page: NavPageId) => void;
}

export function OverviewPage({
  metrics,
  loading,
  region,
  onSelectRegion,
  onNavigate,
}: OverviewPageProps) {
  if (loading || !metrics) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-28 rounded-xl bg-white/[0.04] border border-white/6" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 h-80 rounded-xl bg-white/[0.04] border border-white/6" />
          <div className="lg:col-span-4 h-80 rounded-xl bg-white/[0.04] border border-white/6" />
        </div>
      </div>
    );
  }

  const kpis = [
    {
      label: 'Total Feedback Analyzed',
      value: metrics.totalFeedback,
      suffix: region === 'all' ? '+' : '',
      delta: `${metrics.totalFeedbackDeltaPct > 0 ? '+' : ''}${metrics.totalFeedbackDeltaPct}% vs last wk`,
      positiveGood: true,
      isUp: metrics.totalFeedbackDeltaPct >= 0,
      accent: 'text-white',
      tip: 'Combined multilingual feedback ingested across Google/Online Reviews, App Ratings, Staff WhatsApp Notes, and Call Centre transcripts.',
    },
    {
      label: 'Issues Detected',
      value: metrics.issuesDetected,
      suffix: '',
      delta: `${metrics.issuesDetectedDeltaPct > 0 ? '+' : ''}${metrics.issuesDetectedDeltaPct}% vs last wk`,
      positiveGood: false,
      isUp: metrics.issuesDetectedDeltaPct >= 0,
      accent: 'text-white',
      tip: 'De-duplicated operational issues mapped to the 28-category retail taxonomy.',
    },
    {
      label: 'High-Severity Issues',
      value: metrics.highSeverityIssues,
      suffix: '',
      delta: `${metrics.highSeverityDeltaPct > 0 ? '+' : ''}${metrics.highSeverityDeltaPct}% vs last wk`,
      positiveGood: false,
      isUp: metrics.highSeverityDeltaPct >= 0,
      accent: 'text-[#FF6B7A]',
      tip: 'Includes Critical & High severity incidents plus mandatory safety, allergen, hygiene, and staff misconduct flags.',
    },
    {
      label: 'Actionable Feedback',
      value: metrics.actionablePct,
      decimals: 1,
      suffix: '%',
      delta: `+${metrics.actionableDeltaPts} pts vs last wk`,
      positiveGood: true,
      isUp: true,
      accent: 'text-[#42D9E8]',
      tip: 'Percentage of ingested signals with sufficient store specificity and confidence to route to an owning function.',
    },
    {
      label: 'Emerging Issues',
      value: metrics.emergingIssues,
      suffix: '',
      delta: `+${metrics.emergingDeltaCount} new stores vs last wk`,
      positiveGood: false,
      isUp: metrics.emergingDeltaCount > 0,
      accent: 'text-[#9275FF]',
      tip: 'Low-volume, high-velocity anomalies surging at individual stores (ranked by acceleration, not total count).',
      onClick: () => onNavigate('emerging'),
    },
    {
      label: 'Escalations This Week',
      value: metrics.escalationsThisWeek,
      suffix: '',
      delta: `+${metrics.escalationsDeltaPct}% vs last wk`,
      positiveGood: false,
      isUp: true,
      accent: 'text-[#F5A623]',
      tip: 'Verified operational issues escalated to department leads in Action Center.',
      onClick: () => onNavigate('actions'),
    },
  ];

  const topEmerging =
    region === 'all'
      ? EMERGING_ALERTS.slice(0, 3)
      : EMERGING_ALERTS.filter((a) => a.region === region).slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Subtle Illustrative Data Transparency Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <span>
          Dataset mode: <strong className="text-slate-200 font-medium">Illustrative retail sample dataset</strong> · Architecture ready for live ingestion API
        </span>
        <button
          type="button"
          onClick={() => onNavigate('performance')}
          className="text-[#42D9E8] hover:text-white transition-colors whitespace-nowrap"
        >
          View offline model evaluation benchmark →
        </button>
      </div>

      {/* 6 Executive KPI Cards */}
      <section aria-label="Key Performance Indicators" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpis.map((kpi) => {
          const deltaColor = kpi.positiveGood
            ? kpi.isUp
              ? 'text-[#34D399]'
              : 'text-[#FF6B7A]'
            : kpi.isUp
              ? 'text-[#FF6B7A]'
              : 'text-[#34D399]';

          return (
            <div
              key={kpi.label}
              onClick={kpi.onClick}
              role={kpi.onClick ? 'button' : undefined}
              tabIndex={kpi.onClick ? 0 : undefined}
              onKeyDown={(e) => {
                if (kpi.onClick && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  kpi.onClick();
                }
              }}
              className={`surface-panel rounded-xl p-4 flex flex-col justify-between transition-colors ${
                kpi.onClick ? 'cursor-pointer hover:border-[#9275FF]/40' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-1.5">
                <span className="text-xs font-medium text-slate-400 leading-snug">{kpi.label}</span>
                <InfoTooltip content={kpi.tip} />
              </div>

              <div className={`text-2xl font-bold mt-3 tracking-tight ${kpi.accent}`}>
                <AnimatedCounter
                  value={kpi.value}
                  decimals={kpi.decimals ?? 0}
                  suffix={kpi.suffix}
                />
              </div>

              <div className={`flex items-center gap-1 mt-2 text-[11px] font-mono tabular-nums ${deltaColor}`}>
                {kpi.isUp ? (
                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <ArrowDownRight className="w-3.5 h-3.5 shrink-0" />
                )}
                <span className="truncate">{kpi.delta}</span>
              </div>
            </div>
          );
        })}
      </section>

      {/* Primary Visual Row: Weekly Issue Trend + Predictive Trajectory & Channel Distribution */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Weekly Trend & 14-Day Predictive Forecast */}
        <div className="xl:col-span-8 surface-panel rounded-xl p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base font-semibold text-white tracking-tight">
                Weekly Issue Trend &amp; Predictive Trajectory
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Historical issue volume, high-severity incidents, and 2-week predictive forecast (W48–W49).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-[#9275FF]" /> Total Issues
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-[#42D9E8] border-b border-dashed" /> Forecast
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-[#FF6B7A]" /> High Severity
              </span>
            </div>
          </div>

          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={metrics.weeklyTrend} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="issueAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#9275FF" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#9275FF" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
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
                <Area
                  type="monotone"
                  dataKey="issues"
                  name="Total Issues"
                  stroke="#9275FF"
                  strokeWidth={2.2}
                  fill="url(#issueAreaGrad)"
                  connectNulls={false}
                />
                <Line
                  type="monotone"
                  dataKey="forecast"
                  name="Predictive Forecast"
                  stroke="#42D9E8"
                  strokeWidth={2.2}
                  strokeDasharray="6 4"
                  dot={{ r: 3.5, fill: '#42D9E8' }}
                  connectNulls
                />
                <Line
                  type="monotone"
                  dataKey="highSeverity"
                  name="High Severity"
                  stroke="#FF6B7A"
                  strokeWidth={2}
                  dot={{ r: 3, fill: '#FF6B7A' }}
                  connectNulls={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Feedback Distribution by Channel */}
        <div className="xl:col-span-4 surface-panel rounded-xl p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-white tracking-tight">
              Feedback by Source Channel
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Share of volume and actionability yield per ingestion stream.
            </p>
          </div>

          <div className="h-[185px] w-full my-2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={metrics.channels}
                  dataKey="count"
                  nameKey="channel"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={78}
                  paddingAngle={3}
                  stroke="none"
                >
                  {metrics.channels.map((entry) => (
                    <Cell key={entry.channel} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(val) =>
                    typeof val === 'number' ? val.toLocaleString('en-IN') : String(val ?? '')
                  }
                  contentStyle={{
                    backgroundColor: '#121A30',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#E6ECF8',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-2.5 border-t border-white/8 pt-4">
            {metrics.channels.map((ch) => (
              <div key={ch.channel} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: ch.color }}
                  />
                  <span className="text-slate-200 truncate">{ch.channel}</span>
                </div>
                <div className="font-mono tabular-nums text-slate-300 shrink-0">
                  {ch.count.toLocaleString('en-IN')}{' '}
                  <span className="text-slate-500">({ch.share}%)</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Secondary Row: Department Distribution + Severity Breakdown + Emerging Spotlight */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Issue Distribution by Owning Department */}
        <div className="lg:col-span-5 surface-panel rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-white tracking-tight">
                Issues by Owning Department
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Total vs. high-severity operational load by function.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('issues')}
              className="text-xs font-medium text-[#9275FF] hover:text-white transition-colors whitespace-nowrap"
            >
              Explore 28 →
            </button>
          </div>

          <div className="h-[235px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={metrics.departments}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fill: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="department"
                  width={112}
                  tick={{ fill: '#CBD5E1', fontSize: 11 }}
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
                <Bar dataKey="issues" name="Total Issues" fill="#9275FF" radius={[0, 4, 4, 0]} barSize={14} />
                <Bar dataKey="highSeverity" name="High Severity" fill="#FF6B7A" radius={[0, 4, 4, 0]} barSize={14} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Severity Breakdown */}
        <div className="lg:col-span-3 surface-panel rounded-xl p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-white tracking-tight">Severity Breakdown</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Distribution across Critical, High, Medium, and Low tiers.
            </p>

            {/* Stacked Proportional Bar */}
            <div className="w-full h-3 rounded-md overflow-hidden flex mt-5 bg-white/5">
              {metrics.severityBreakdown.map((item) => (
                <div
                  key={item.severity}
                  style={{ width: `${item.share}%`, backgroundColor: item.color }}
                  title={`${item.severity}: ${item.count} (${item.share}%)`}
                />
              ))}
            </div>

            <div className="mt-5 space-y-3.5">
              {metrics.severityBreakdown.map((item) => (
                <div key={item.severity} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="font-medium text-slate-200">{item.severity}</span>
                  </div>
                  <div className="flex items-center gap-3 font-mono tabular-nums">
                    <span className="text-white font-semibold">{item.count.toLocaleString('en-IN')}</span>
                    <span className="text-slate-400 w-10 text-right">{item.share}%</span>
                    <span
                      className={`w-12 text-right ${
                        item.wowDelta > 0 ? 'text-[#FF6B7A]' : 'text-[#34D399]'
                      }`}
                    >
                      {item.wowDelta > 0 ? '+' : ''}
                      {item.wowDelta}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-white/8 text-[11px] text-slate-400 leading-relaxed">
            Safety, allergens, hygiene &amp; staff misconduct auto-elevate to High/Critical regardless of report count.
          </div>
        </div>

        {/* Emerging Anomaly Early-Warning Spotlight */}
        <div className="lg:col-span-4 surface-panel-elevated rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Radar className="w-4 h-4 text-[#FF6B7A]" aria-hidden="true" />
                <h2 className="text-base font-semibold text-white tracking-tight">
                  Early-Warning Surges
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('emerging')}
                className="text-xs font-medium text-[#42D9E8] hover:text-white transition-colors whitespace-nowrap"
              >
                Open Radar →
              </button>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Low-volume store spikes ranked by weekly acceleration.
            </p>

            {topEmerging.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                No emerging anomalies active in the selected region.
              </div>
            ) : (
              <div className="mt-4 divide-y divide-white/8">
                {topEmerging.map((alert) => (
                  <button
                    key={alert.id}
                    type="button"
                    onClick={() => onNavigate('emerging')}
                    className="w-full py-3 text-left hover:bg-white/[0.03] -mx-2 px-2 rounded-lg transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-[#42D9E8]">
                        {alert.storeId}
                      </span>
                      <span className="font-mono tabular-nums text-xs font-semibold text-[#FF6B7A]">
                        +{alert.increasePct}% WoW
                      </span>
                    </div>
                    <div className="text-xs font-medium text-white mt-1 truncate">
                      {alert.issueName}
                    </div>
                    <div className="flex items-center justify-between mt-1 text-[11px] text-slate-400">
                      <span className="font-mono tabular-nums">
                        {alert.previousWeekCount} → {alert.currentWeekCount} reports
                      </span>
                      <SeverityText severity={alert.severity} showIcon={false} />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('emerging')}
            className="mt-4 w-full py-2 px-4 text-xs font-semibold text-white bg-[#9275FF] hover:bg-[#8162F8] rounded-lg transition-colors"
          >
            Inspect All {EMERGING_ALERTS.length} Emerging Alerts
          </button>
        </div>
      </section>

      {/* Dynamic Market Sentiment & Predictive Regional Heatmap / Interactive Store Map */}
      <RegionalHeatmapMap
        selectedRegion={region}
        onSelectRegion={onSelectRegion}
        onNavigateToEmerging={() => onNavigate('emerging')}
      />

      {/* Compact Cross-Channel De-duplication Showcase */}
      <DeduplicationVisualizer clusters={DEDUPLICATED_CLUSTERS} compact />
    </div>
  );
}
