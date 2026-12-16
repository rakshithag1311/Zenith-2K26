import {
  ArrowDownRight,
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Radar,
} from 'lucide-react';
import { useState } from 'react';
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
import { OverviewMetricsResponse, useUserDashboard } from '../services/intelligenceService';
import { NavPageId, RegionId } from '../types/intelligence';
import { AnimatedCounter } from '../components/ui/AnimatedCounter';
import { DeduplicationVisualizer } from '../components/ui/DeduplicationVisualizer';
import { SeverityText } from '../components/ui/SeverityText';
import { InfoTooltip } from '../components/ui/Tooltip';
import { RegionalHeatmapMap } from '../components/overview/RegionalHeatmapMap';
import { TestMLPredictionPanel } from '../components/overview/TestMLPredictionPanel';

interface OverviewPageProps {
  metrics: OverviewMetricsResponse | null;
  loading: boolean;
  region: RegionId;
  userName?: string;
  businessSummary?: string;
  onSelectRegion: (r: RegionId) => void;
  onNavigate: (page: NavPageId) => void;
}

export function OverviewPage({
  metrics,
  loading,
  region,
  userName = 'there',
  businessSummary,
  onSelectRegion,
  onNavigate,
}: OverviewPageProps) {
  const { emergingAlerts, deduplicatedClusters } = useUserDashboard();
  const [showGuide, setShowGuide] = useState(true);

  if (!metrics && loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-28 rounded-xl bg-[#FAF7EC] border border-[#DCE2C4]" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 h-80 rounded-xl bg-[#FAF7EC] border border-[#DCE2C4]" />
          <div className="lg:col-span-4 h-80 rounded-xl bg-[#FAF7EC] border border-[#DCE2C4]" />
        </div>
      </div>
    );
  }

  if (!metrics) {
    return (
      <div className="space-y-6">
        <TestMLPredictionPanel />
      </div>
    );
  }

  const kpis = [
    {
      label: 'Total Feedback Read',
      value: metrics.totalFeedback,
      suffix: region === 'all' ? '+' : '',
      delta: `${metrics.totalFeedbackDeltaPct > 0 ? '+' : ''}${metrics.totalFeedbackDeltaPct}% vs last wk`,
      positiveGood: true,
      isUp: metrics.totalFeedbackDeltaPct >= 0,
      accent: 'text-[#303329]',
      tip: 'All customer reviews, app comments, staff notes, and call transcripts collected in this period.',
    },
    {
      label: 'Problems Found',
      value: metrics.issuesDetected,
      suffix: '',
      delta: `${metrics.issuesDetectedDeltaPct > 0 ? '+' : ''}${metrics.issuesDetectedDeltaPct}% vs last wk`,
      positiveGood: false,
      isUp: metrics.issuesDetectedDeltaPct >= 0,
      accent: 'text-[#303329]',
      tip: 'Feedback messages that describe a real store or app problem (excluding general praise or spam).',
    },
    {
      label: 'Urgent Problems',
      value: metrics.highSeverityIssues,
      suffix: '',
      delta: `${metrics.highSeverityDeltaPct > 0 ? '+' : ''}${metrics.highSeverityDeltaPct}% vs last wk`,
      positiveGood: false,
      isUp: metrics.highSeverityDeltaPct >= 0,
      accent: 'text-[#B83B33]',
      tip: 'High and Critical problems, including any safety, hygiene, allergy, or staff misconduct reports.',
    },
    {
      label: 'Needs Action',
      value: metrics.actionablePct,
      decimals: 1,
      suffix: '%',
      delta: `${metrics.actionableDeltaPts >= 0 ? '+' : ''}${metrics.actionableDeltaPts} pts vs last wk`,
      positiveGood: true,
      isUp: metrics.actionableDeltaPts >= 0,
      accent: 'text-[#343D25]',
      tip: 'Share of messages with enough detail and store info for a team to take action right away.',
    },
    {
      label: 'Rising Problems',
      value: metrics.emergingIssues,
      suffix: '',
      delta: `+${metrics.emergingDeltaCount} new stores vs last wk`,
      positiveGood: false,
      isUp: metrics.emergingDeltaCount > 0,
      accent: 'text-[#6C7838]',
      tip: 'Small store problems that suddenly jumped this week compared to their usual weekly average.',
      onClick: () => onNavigate('emerging'),
    },
    {
      label: 'Tasks to Review',
      value: metrics.escalationsThisWeek,
      suffix: '',
      delta: `${metrics.escalationsDeltaPct >= 0 ? '+' : ''}${metrics.escalationsDeltaPct}% vs last wk`,
      positiveGood: false,
      isUp: metrics.escalationsDeltaPct >= 0,
      accent: 'text-[#B86A1B]',
      tip: 'High-priority issues sent to responsible teams in the Take Action tab.',
      onClick: () => onNavigate('actions'),
    },
  ];

  const topEmerging =
    region === 'all'
      ? emergingAlerts.slice(0, 3)
      : emergingAlerts.filter((a) => a.region === region).slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Status & Business Context Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5A604D]">
        <span>
          Workspace:{' '}
          <strong className="text-[#303329] font-semibold">
            {businessSummary || 'Private Supabase Account'} ({metrics.totalFeedback} saved message{metrics.totalFeedback === 1 ? '' : 's'})
          </strong>
        </span>
        <button
          type="button"
          onClick={() => onNavigate('performance')}
          className="font-medium text-[#343D25] hover:text-[#20251C] transition-colors whitespace-nowrap"
        >
          Check AI Performance &amp; Accuracy →
        </button>
      </div>

      {/* Empty State Welcome Banner for New Users (Zero Demo Data Mixed In) */}
      {metrics.totalFeedback === 0 ? (
        <section className="surface-panel-elevated rounded-xl p-6 space-y-3">
          <div className="text-xs font-semibold text-[#343D25]">
            Welcome to PULSEIQ, {userName}!
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-[#303329]">
            Your workspace is clean and private — submit your first feedback to get started.
          </h2>
          <p className="text-xs sm:text-sm text-[#5A604D] leading-relaxed max-w-3xl">
            No fake or shared demo records are mixed into your personal dashboard. Enter feedback or upload a CSV in <strong className="text-[#303329]">Test ML Prediction</strong> below, or click a sample button and press <strong className="text-[#303329]">Analyze Feedback</strong>.
          </p>
        </section>
      ) : (
        <section className="surface-panel rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-[#343D25]">Your Workspace Summary</div>
            <p className="text-xs sm:text-sm text-[#5A604D] leading-relaxed">
              In this period, the AI analyzed{' '}
              <strong className="text-[#303329]">{metrics.totalFeedback.toLocaleString('en-IN')}</strong>{' '}
              of your submitted messages, found{' '}
              <strong className="text-[#303329]">{metrics.issuesDetected.toLocaleString('en-IN')}</strong>{' '}
              store problems (including{' '}
              <strong className="text-[#B83B33]">{metrics.highSeverityIssues.toLocaleString('en-IN')} urgent</strong>{' '}
              items), and flagged{' '}
              <strong className="text-[#343D25]">{metrics.emergingIssues} rising store problem{metrics.emergingIssues === 1 ? '' : 's'}</strong>.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('actions')}
            className="px-4 py-2 text-xs font-semibold text-[#20251C] bg-[#9CA764] hover:bg-[#8E9A57] rounded-lg transition-colors whitespace-nowrap self-start sm:self-center shrink-0"
          >
            Go to Take Action →
          </button>
        </section>
      )}

      {/* Beginner-Friendly How to Use This Dashboard Guide */}
      <section className="surface-panel rounded-xl p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-4 h-4 text-[#343D25] shrink-0" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-semibold text-[#303329]">How to Use This Dashboard</h2>
              <p className="text-xs text-[#5A604D]">
                Main workflow: Enter Feedback → Analyze with AI → View Results → Take Action.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowGuide((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#303329] hover:bg-[#DCE2C4]/70 px-2.5 py-1.5 rounded-lg bg-[#F1E8C7]/70 border border-[#DCE2C4] shrink-0"
          >
            <span>{showGuide ? 'Hide Guide' : 'Show Guide'}</span>
            {showGuide ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        {showGuide && (
          <div className="mt-4 pt-4 border-t border-[#DCE2C4] grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 text-xs">
            <div className="bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-lg p-3.5">
              <div className="font-mono text-[11px] font-bold text-[#343D25]">1. ENTER FEEDBACK</div>
              <div className="font-semibold text-[#303329] mt-1">Try Test ML Prediction</div>
              <p className="text-[#5A604D] mt-1 leading-relaxed">
                Click any sample button below or type your own review, then click <strong className="text-[#303329]">Analyze Feedback</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('emerging')}
              className="text-left bg-[#F1E8C7]/60 hover:border-[#9CA764] border border-[#DCE2C4] rounded-lg p-3.5 transition-colors"
            >
              <div className="font-mono text-[11px] font-bold text-[#B83B33]">2. ANALYZE &amp; SPOT</div>
              <div className="font-semibold text-[#303329] mt-1">Check Rising Problems →</div>
              <p className="text-[#5A604D] mt-1 leading-relaxed">
                See which store problems jumped fastest this week before they spread.
              </p>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('regional')}
              className="text-left bg-[#F1E8C7]/60 hover:border-[#9CA764] border border-[#DCE2C4] rounded-lg p-3.5 transition-colors"
            >
              <div className="font-mono text-[11px] font-bold text-[#2E6F40]">3. VIEW RESULTS</div>
              <div className="font-semibold text-[#303329] mt-1">Open Store Reports →</div>
              <p className="text-[#5A604D] mt-1 leading-relaxed">
                Compare regions and view easy weekly charts and sample quotes.
              </p>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('actions')}
              className="text-left bg-[#F1E8C7]/60 hover:border-[#9CA764] border border-[#DCE2C4] rounded-lg p-3.5 transition-colors"
            >
              <div className="font-mono text-[11px] font-bold text-[#B86A1B]">4. TAKE ACTION</div>
              <div className="font-semibold text-[#303329] mt-1">Assign &amp; Fix Tasks →</div>
              <p className="text-[#5A604D] mt-1 leading-relaxed">
                Follow suggested next steps, assign an owner, and mark fixed tasks done.
              </p>
            </button>
          </div>
        )}
      </section>

      {/* 6 Executive KPI Cards */}
      <section aria-label="Key Performance Indicators" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpis.map((kpi) => {
          const deltaColor = kpi.positiveGood
            ? kpi.isUp
              ? 'text-[#2E6F40]'
              : 'text-[#B83B33]'
            : kpi.isUp
              ? 'text-[#B83B33]'
              : 'text-[#2E6F40]';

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
              className={`surface-panel rounded-xl p-4 flex flex-col justify-between transition-all ${
                kpi.onClick ? 'cursor-pointer hover:border-[#9CA764] hover:-translate-y-0.5' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-1.5">
                <span className="text-xs font-medium text-[#5A604D] leading-snug">{kpi.label}</span>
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

      {/* Interactive Live ML Prediction Tester */}
      <TestMLPredictionPanel />

      {/* Primary Visual Row: Weekly Issue Trend + Predictive Trajectory & Channel Distribution */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Weekly Trend & 14-Day Predictive Forecast */}
        <div className="xl:col-span-8 surface-panel rounded-xl p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base font-semibold text-[#303329] tracking-tight">
                Weekly Problem Trend &amp; Forecast
              </h2>
              <p className="text-xs text-[#5A604D] mt-0.5">
                Weekly problems, urgent issues, and a simple 2-week forecast based on recent weeks.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#303329]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-[#343D25]" /> Total Issues
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-[#9CA764] border-b border-dashed" /> Forecast
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-[#B83B33]" /> High Severity
              </span>
            </div>
          </div>

          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={metrics.weeklyTrend} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="issueAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#9CA764" stopOpacity={0.38} />
                    <stop offset="95%" stopColor="#9CA764" stopOpacity={0.04} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(48,51,41,0.10)" vertical={false} />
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
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="issues"
                  name="Total Issues"
                  stroke="#343D25"
                  strokeWidth={2.2}
                  fill="url(#issueAreaGrad)"
                  connectNulls={false}
                />
                <Line
                  type="monotone"
                  dataKey="forecast"
                  name="Predictive Forecast"
                  stroke="#9CA764"
                  strokeWidth={2.2}
                  strokeDasharray="6 4"
                  dot={{ r: 3.5, fill: '#9CA764' }}
                  connectNulls
                />
                <Line
                  type="monotone"
                  dataKey="highSeverity"
                  name="High Severity"
                  stroke="#B83B33"
                  strokeWidth={2}
                  dot={{ r: 3, fill: '#B83B33' }}
                  connectNulls={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Feedback Distribution by Channel */}
        <div className="xl:col-span-4 surface-panel rounded-xl p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#303329] tracking-tight">
              Where Feedback Comes From
            </h2>
            <p className="text-xs text-[#5A604D] mt-0.5">
              Message count and share across all 4 feedback channels.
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
                    backgroundColor: '#FAF7EC',
                    border: '1px solid #DCE2C4',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#303329',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-2.5 border-t border-[#DCE2C4] pt-4">
            {metrics.channels.map((ch) => (
              <div key={ch.channel} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: ch.color }}
                  />
                  <span className="text-[#303329] truncate">{ch.channel}</span>
                </div>
                <div className="font-mono tabular-nums text-[#303329] shrink-0">
                  {ch.count.toLocaleString('en-IN')}{' '}
                  <span className="text-[#5A604D]">({ch.share}%)</span>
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
              <h2 className="text-base font-semibold text-[#303329] tracking-tight">
                Problems by Responsible Team
              </h2>
              <p className="text-xs text-[#5A604D] mt-0.5">
                Total vs. urgent problems assigned to each department.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('issues')}
              className="text-xs font-semibold text-[#343D25] hover:text-[#20251C] transition-colors whitespace-nowrap"
            >
              See All 30 →
            </button>
          </div>

          <div className="h-[235px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={metrics.departments}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(48,51,41,0.08)" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fill: '#5A604D', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="department"
                  width={112}
                  tick={{ fill: '#303329', fontSize: 11 }}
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
                  }}
                />
                <Bar dataKey="issues" name="Total Issues" fill="#9CA764" radius={[0, 4, 4, 0]} barSize={14} />
                <Bar dataKey="highSeverity" name="High Severity" fill="#B83B33" radius={[0, 4, 4, 0]} barSize={14} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Severity Breakdown */}
        <div className="lg:col-span-3 surface-panel rounded-xl p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#303329] tracking-tight">Urgency Breakdown</h2>
            <p className="text-xs text-[#5A604D] mt-0.5">
              Split across Critical, High, Medium, and Low severity levels.
            </p>

            {/* Stacked Proportional Bar */}
            <div className="w-full h-3 rounded-md overflow-hidden flex mt-5 bg-[#DCE2C4]/60">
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
                    <span className="font-medium text-[#303329]">{item.severity}</span>
                  </div>
                  <div className="flex items-center gap-3 font-mono tabular-nums">
                    <span className="text-[#303329] font-semibold">{item.count.toLocaleString('en-IN')}</span>
                    <span className="text-[#5A604D] w-10 text-right">{item.share}%</span>
                    <span
                      className={`w-12 text-right ${
                        item.wowDelta > 0 ? 'text-[#B83B33]' : 'text-[#2E6F40]'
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

          <div className="pt-4 mt-4 border-t border-[#DCE2C4] text-[11px] text-[#5A604D] leading-relaxed">
            Safety, allergens, hygiene &amp; staff misconduct auto-elevate to High/Critical regardless of report count.
          </div>
        </div>

        {/* Emerging Anomaly Early-Warning Spotlight */}
        <div className="lg:col-span-4 surface-panel-elevated rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Radar className="w-4 h-4 text-[#B83B33]" aria-hidden="true" />
                <h2 className="text-base font-semibold text-[#303329] tracking-tight">
                  Fast-Rising Store Problems
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('emerging')}
                className="text-xs font-semibold text-[#343D25] hover:text-[#20251C] transition-colors whitespace-nowrap"
              >
                See All →
              </button>
            </div>
            <p className="text-xs text-[#5A604D] mt-0.5">
              Store problems jumping fastest compared to prior weeks.
            </p>

            {topEmerging.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#5A604D]">
                No emerging anomalies active in the selected region.
              </div>
            ) : (
              <div className="mt-4 divide-y divide-[#DCE2C4]">
                {topEmerging.map((alert) => (
                  <button
                    key={alert.id}
                    type="button"
                    onClick={() => onNavigate('emerging')}
                    className="w-full py-3 text-left hover:bg-[#F1E8C7]/60 -mx-2 px-2 rounded-lg transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-[#343D25]">
                        {alert.storeId}
                      </span>
                      <span className="font-mono tabular-nums text-xs font-semibold text-[#B83B33]">
                        +{alert.increasePct}% WoW
                      </span>
                    </div>
                    <div className="text-xs font-medium text-[#303329] mt-1 truncate">
                      {alert.issueName}
                    </div>
                    <div className="flex items-center justify-between mt-1 text-[11px] text-[#5A604D]">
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
            className="mt-4 w-full py-2 px-4 text-xs font-semibold text-[#20251C] bg-[#9CA764] hover:bg-[#8E9A57] rounded-lg transition-colors"
          >
            View All {emergingAlerts.length} Rising Problems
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
      <DeduplicationVisualizer clusters={deduplicatedClusters} compact />
    </div>
  );
}
