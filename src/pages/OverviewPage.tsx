import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CheckSquare,
  ClipboardCheck,
  Clock,
  MessageSquarePlus,
  MessageSquareText,
  Plus,
  Radar,
  Repeat,
} from 'lucide-react';
import { motion } from 'motion/react';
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
import {
  EmptyWorkspaceCartoon,
  WelcomeRetailCartoon,
  WorkflowAIRobotCartoon,
  WorkflowCollectCartoon,
  WorkflowFindProblemsCartoon,
  WorkflowTakeActionCartoon,
} from '../components/overview/OverviewIllustrations';
import { RegionalHeatmapMap } from '../components/overview/RegionalHeatmapMap';
import { TestMLPredictionPanel } from '../components/overview/TestMLPredictionPanel';
import { AnimatedCounter } from '../components/ui/AnimatedCounter';
import { DeduplicationVisualizer } from '../components/ui/DeduplicationVisualizer';
import { SeverityText } from '../components/ui/SeverityText';
import { InfoTooltip } from '../components/ui/Tooltip';
import { OverviewMetricsResponse, useUserDashboard } from '../services/intelligenceService';
import { NavPageId, RegionId } from '../types/intelligence';

interface OverviewPageProps {
  metrics: OverviewMetricsResponse | null;
  loading: boolean;
  region: RegionId;
  userName?: string;
  businessSummary?: string;
  onSelectRegion: (r: RegionId) => void;
  onNavigate: (page: NavPageId) => void;
}

const WORKFLOW_STEPS = [
  {
    step: '1',
    title: 'Unified Store Feedback',
    description: 'Combine customer reviews and staff shift notes by store.',
    Illustration: WorkflowCollectCartoon,
    targetPage: 'employee-feedback' as NavPageId,
  },
  {
    step: '2',
    title: 'AI Analysis',
    description: 'AI understands and categorizes every report consistently.',
    Illustration: WorkflowAIRobotCartoon,
    targetPage: 'performance' as NavPageId,
  },
  {
    step: '3',
    title: 'Find Problems',
    description: 'Discover common and rising store issues early.',
    Illustration: WorkflowFindProblemsCartoon,
    targetPage: 'issues' as NavPageId,
  },
  {
    step: '4',
    title: 'Take Action',
    description: 'Prioritize combined issues and track resolution.',
    Illustration: WorkflowTakeActionCartoon,
    targetPage: 'actions' as NavPageId,
  },
];

export function OverviewPage({
  metrics,
  loading,
  region,
  userName = 'there',
  businessSummary,
  onSelectRegion,
  onNavigate,
}: OverviewPageProps) {
  const { emergingAlerts, deduplicatedClusters, actionItems } = useUserDashboard();

  if (!metrics && loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-36 rounded-2xl bg-[#FAF7EC] border border-[#DCE2C4]" />
        <div className="h-36 rounded-2xl bg-[#FAF7EC] border border-[#DCE2C4]" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-28 rounded-xl bg-[#FAF7EC] border border-[#DCE2C4]" />
          ))}
        </div>
      </div>
    );
  }

  const totalFeedback = metrics?.totalFeedback ?? 0;
  const hasFeedback = totalFeedback > 0;

  const pendingActionsCount = actionItems.filter(
    (a) => a.status !== 'Resolved' && a.status !== 'Rejected'
  ).length;

  const kpis = metrics
    ? [
        {
          label: 'Feedback Received',
          subtitle:
            typeof metrics.customerFeedbackCount === 'number' && typeof metrics.employeeFeedbackCount === 'number'
              ? `${metrics.customerFeedbackCount} customer · ${metrics.employeeFeedbackCount} employee`
              : 'Customer + employee reports.',
          value: metrics.totalFeedback,
          Icon: MessageSquareText,
          delta: `${metrics.totalFeedbackDeltaPct > 0 ? '+' : ''}${metrics.totalFeedbackDeltaPct}% vs last wk`,
          positiveGood: true,
          isUp: metrics.totalFeedbackDeltaPct >= 0,
          accent: 'text-[#303329]',
          tip: 'All customer reviews, app comments, staff notes, and call tickets analysed in your workspace.',
          onClick: () => onNavigate('employee-feedback'),
        },
        {
          label: 'Problems Identified',
          subtitle: 'Unique store-level issues (grouped).',
          value: metrics.issuesDetected,
          Icon: AlertTriangle,
          delta: `${metrics.issuesDetectedDeltaPct > 0 ? '+' : ''}${metrics.issuesDetectedDeltaPct}% vs last wk`,
          positiveGood: false,
          isUp: metrics.issuesDetectedDeltaPct >= 0,
          accent: 'text-[#303329]',
          tip: 'Unique store-level operational issues after grouping duplicate customer and employee complaints.',
          onClick: () => onNavigate('issues'),
        },
        {
          label: 'Urgent Issues',
          subtitle: 'Problems requiring immediate attention.',
          value: metrics.highSeverityIssues,
          Icon: Radar,
          delta: `${metrics.highSeverityDeltaPct > 0 ? '+' : ''}${metrics.highSeverityDeltaPct}% vs last wk`,
          positiveGood: false,
          isUp: metrics.highSeverityDeltaPct >= 0,
          accent: 'text-[#B83B33]',
          tip: 'High and Critical problems, including safety, hygiene, or staff misconduct reports.',
          onClick: () => onNavigate('emerging'),
        },
        {
          label: 'Pending Actions',
          subtitle: 'Issues waiting to be resolved.',
          value: pendingActionsCount,
          Icon: Clock,
          delta: `${pendingActionsCount} open in queue`,
          positiveGood: false,
          isUp: pendingActionsCount > 0,
          accent: 'text-[#343D25]',
          tip: 'Actionable tasks that are still open and waiting for resolution.',
          onClick: () => onNavigate('actions'),
        },
        {
          label: 'Recurring Issues',
          subtitle: 'Problems reported repeatedly.',
          value: metrics.emergingIssues,
          Icon: Repeat,
          delta: `+${metrics.emergingDeltaCount} new stores vs last wk`,
          positiveGood: false,
          isUp: metrics.emergingDeltaCount > 0,
          accent: 'text-[#6C7838]',
          tip: 'Store problems appearing repeatedly or spiking across recent feedback.',
          onClick: () => onNavigate('emerging'),
        },
        {
          label: 'Tasks to Review',
          subtitle: 'Tasks requiring human attention.',
          value: metrics.escalationsThisWeek,
          Icon: ClipboardCheck,
          delta: `${metrics.escalationsDeltaPct >= 0 ? '+' : ''}${metrics.escalationsDeltaPct}% vs last wk`,
          positiveGood: false,
          isUp: metrics.escalationsDeltaPct >= 0,
          accent: 'text-[#B86A1B]',
          tip: 'Tasks routed to store teams that need manager review or assignment.',
          onClick: () => onNavigate('actions'),
        },
      ]
    : [];

  const topEmerging =
    region === 'all'
      ? emergingAlerts.slice(0, 3)
      : emergingAlerts.filter((a) => a.region === region).slice(0, 3);

  return (
    <div className="space-y-6">
      {/* 1. Simple, Friendly Welcome Section */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="surface-panel-elevated rounded-2xl p-5 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-6"
      >
        <div className="space-y-3 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#343D25] bg-[#DCE2C4]/70 px-3 py-1 rounded-full">
            <span>Hi {userName}</span>
            {businessSummary && (
              <>
                <span>·</span>
                <span>{businessSummary}</span>
              </>
            )}
          </div>

          <h2 className="text-xl sm:text-2xl font-extrabold text-[#20251C] tracking-tight">
            Welcome to your Store Intelligence Dashboard!
          </h2>

          <p className="text-sm text-[#5A604D] leading-relaxed">
            Understand what customers and staff are saying. Identify store problems and take action with AI.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onNavigate('employee-feedback')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#9CA764] hover:bg-[#8E9A57] text-[#20251C] text-xs sm:text-sm font-bold transition-colors shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
              <span>Open Employee Feedback</span>
            </button>

            {hasFeedback && (
              <button
                type="button"
                onClick={() => onNavigate('actions')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F1E8C7] hover:bg-[#DCE2C4] border border-[#DCE2C4] text-[#303329] text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
              >
                <CheckSquare className="w-4 h-4 text-[#343D25]" aria-hidden="true" />
                <span>View Pending Actions ({pendingActionsCount})</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center justify-center md:justify-end">
          <WelcomeRetailCartoon />
        </div>
      </motion.section>

      {/* 2. Simple Visual Horizontal 4-Step Workflow */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.05 }}
        aria-label="Store intelligence workflow"
        className="surface-panel rounded-2xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#303329]">
            How it works: Submit Feedback → AI Analyses It → View Problems → Take Action
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4 items-stretch">
          {WORKFLOW_STEPS.map((item, idx) => {
            const StepIllustration = item.Illustration;
            return (
              <div key={item.step} className="relative flex items-stretch">
                <button
                  type="button"
                  onClick={() => onNavigate(item.targetPage)}
                  className="w-full text-left rounded-xl bg-[#F1E8C7]/60 hover:bg-[#DCE2C4]/55 border border-[#DCE2C4] hover:border-[#9CA764] p-4 transition-all flex items-center gap-3.5 cursor-pointer group"
                >
                  <StepIllustration />
                  <div className="min-w-0">
                    <div className="text-[11px] font-mono font-bold text-[#5D7041]">
                      STEP {item.step}
                    </div>
                    <div className="text-sm font-bold text-[#303329] group-hover:text-[#20251C]">
                      {item.title}
                    </div>
                    <p className="text-xs text-[#5A604D] mt-0.5 leading-snug">
                      {item.description}
                    </p>
                  </div>
                </button>

                {idx < WORKFLOW_STEPS.length - 1 && (
                  <div
                    aria-hidden="true"
                    className="hidden lg:flex items-center justify-center -right-3.5 top-1/2 -translate-y-1/2 absolute z-10 w-6 h-6 rounded-full bg-[#FAF7EC] border border-[#DCE2C4] text-[#343D25] shadow-xs pointer-events-none"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </motion.section>

      {/* 3. First-Time Empty State OR Real Dashboard Statistics */}
      {!hasFeedback ? (
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          className="surface-panel rounded-2xl p-6 sm:p-8 text-center space-y-4"
        >
          <EmptyWorkspaceCartoon />
          <div className="max-w-lg mx-auto space-y-2">
            <h3 className="text-lg font-bold text-[#303329]">
              No feedback analysed yet
            </h3>
            <p className="text-xs sm:text-sm text-[#5A604D] leading-relaxed">
              Your store statistics and charts will appear automatically as soon as you submit your first customer review or staff report. Try an example below or open Employee Feedback.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onNavigate('employee-feedback')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#9CA764] hover:bg-[#8E9A57] text-[#20251C] text-xs font-bold transition-colors cursor-pointer"
            >
              <MessageSquarePlus className="w-4 h-4" />
              <span>Open Unified Feedback Workspace</span>
            </button>
          </div>
        </motion.section>
      ) : (
        <section
          aria-label="Store statistics"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4"
        >
          {kpis.map((kpi) => {
            const Icon = kpi.Icon;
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
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    kpi.onClick();
                  }
                }}
                className="surface-panel rounded-xl p-4 flex flex-col justify-between transition-all cursor-pointer hover:border-[#9CA764] hover:-translate-y-0.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-7 h-7 rounded-lg bg-[#DCE2C4]/70 flex items-center justify-center shrink-0">
                      <Icon className="w-3.5 h-3.5 text-[#343D25]" aria-hidden="true" />
                    </div>
                    <span className="text-xs font-semibold text-[#303329] leading-tight">
                      {kpi.label}
                    </span>
                  </div>
                  <InfoTooltip content={kpi.tip} />
                </div>

                <div className={`text-2xl font-bold mt-3 tracking-tight ${kpi.accent}`}>
                  <AnimatedCounter value={kpi.value} />
                </div>

                <div className="mt-1.5 space-y-1">
                  <p className="text-[11px] text-[#5A604D] leading-snug">{kpi.subtitle}</p>
                  <div className={`flex items-center gap-1 text-[11px] font-mono tabular-nums ${deltaColor}`}>
                    {kpi.isUp ? (
                      <ArrowUpRight className="w-3 h-3 shrink-0" />
                    ) : (
                      <ArrowDownRight className="w-3 h-3 shrink-0" />
                    )}
                    <span className="truncate">{kpi.delta}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* 4. Try AI Feedback Analysis */}
      <TestMLPredictionPanel onNavigate={onNavigate} />

      {/* 5. Charts & Insights (Shown when real data exists) */}
      {hasFeedback && metrics && (
        <>
          <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* Weekly Problem Trend & Forecast */}
            <div className="xl:col-span-8 surface-panel rounded-xl p-6">
              <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
                <div>
                  <h2 className="text-base font-semibold text-[#303329] tracking-tight">
                    Weekly Problem Trend
                  </h2>
                  <p className="text-xs text-[#5A604D] mt-0.5">
                    Weekly problems, urgent issues, and a 2-week forecast from your submitted feedback.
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
                    <span className="w-2.5 h-0.5 bg-[#B83B33]" /> Urgent
                  </span>
                </div>
              </div>

              <div className="h-[280px] w-full">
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
                      name="Forecast"
                      stroke="#9CA764"
                      strokeWidth={2.2}
                      strokeDasharray="6 4"
                      dot={{ r: 3.5, fill: '#9CA764' }}
                      connectNulls
                    />
                    <Line
                      type="monotone"
                      dataKey="highSeverity"
                      name="Urgent"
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
                  Feedback count across your active channels.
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

          {/* Secondary Row: Department Distribution + Urgency Breakdown + Rising Problems */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Problems by Department */}
            <div className="lg:col-span-5 surface-panel rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-semibold text-[#303329] tracking-tight">
                    Problems by Team
                  </h2>
                  <p className="text-xs text-[#5A604D] mt-0.5">
                    Issues assigned to each store department.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('issues')}
                  className="text-xs font-semibold text-[#343D25] hover:text-[#20251C] transition-colors whitespace-nowrap cursor-pointer"
                >
                  View Categories →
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
                    <Bar dataKey="highSeverity" name="Urgent" fill="#B83B33" radius={[0, 4, 4, 0]} barSize={14} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Urgency Breakdown */}
            <div className="lg:col-span-3 surface-panel rounded-xl p-6 flex flex-col justify-between">
              <div>
                <h2 className="text-base font-semibold text-[#303329] tracking-tight">Urgency Breakdown</h2>
                <p className="text-xs text-[#5A604D] mt-0.5">
                  Split across Critical, High, Medium, and Low levels.
                </p>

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
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 mt-4 border-t border-[#DCE2C4] text-[11px] text-[#5A604D] leading-relaxed">
                Safety, hygiene, and misconduct reports are automatically treated as urgent.
              </div>
            </div>

            {/* Rising Problems Spotlight */}
            <div className="lg:col-span-4 surface-panel-elevated rounded-xl p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Radar className="w-4 h-4 text-[#B83B33]" aria-hidden="true" />
                    <h2 className="text-base font-semibold text-[#303329] tracking-tight">
                      Rising Store Problems
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('emerging')}
                    className="text-xs font-semibold text-[#343D25] hover:text-[#20251C] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    See All →
                  </button>
                </div>
                <p className="text-xs text-[#5A604D] mt-0.5">
                  Problems increasing fastest across your stores.
                </p>

                {topEmerging.length === 0 ? (
                  <div className="py-10 text-center text-xs text-[#5A604D]">
                    No rising problems flagged in the selected region.
                  </div>
                ) : (
                  <div className="mt-4 divide-y divide-[#DCE2C4]">
                    {topEmerging.map((alert) => (
                      <button
                        key={alert.id}
                        type="button"
                        onClick={() => onNavigate('emerging')}
                        className="w-full py-3 text-left hover:bg-[#F1E8C7]/60 -mx-2 px-2 rounded-lg transition-colors cursor-pointer"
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
                className="mt-4 w-full py-2 px-4 text-xs font-semibold text-[#20251C] bg-[#9CA764] hover:bg-[#8E9A57] rounded-lg transition-colors cursor-pointer"
              >
                View All Rising Problems
              </button>
            </div>
          </section>

          <RegionalHeatmapMap
            selectedRegion={region}
            onSelectRegion={onSelectRegion}
            onNavigateToEmerging={() => onNavigate('emerging')}
          />

          <DeduplicationVisualizer clusters={deduplicatedClusters} compact />
        </>
      )}
    </div>
  );
}
