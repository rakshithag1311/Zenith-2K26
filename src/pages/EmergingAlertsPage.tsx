import {
  AlertOctagon,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  GitMerge,
  Radar,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  ReferenceArea,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { useUserDashboard } from '../services/intelligenceService';
import { EmergingAlert, RegionId } from '../types/intelligence';
import { DeduplicationVisualizer } from '../components/ui/DeduplicationVisualizer';
import { PolicyFlagNote, SeverityText } from '../components/ui/SeverityText';
import { InfoTooltip } from '../components/ui/Tooltip';

interface EmergingAlertsPageProps {
  globalRegion: RegionId;
  escalatedAlertIds: string[];
  onEscalateAlert: (alert: EmergingAlert) => void;
  onNavigateOverview?: () => void;
}

export function EmergingAlertsPage({
  globalRegion,
  escalatedAlertIds,
  onEscalateAlert,
  onNavigateOverview,
}: EmergingAlertsPageProps) {
  const { emergingAlerts, deduplicatedClusters, bundleLoading } = useUserDashboard();

  const alerts = useMemo(() => {
    const filtered =
      globalRegion === 'all'
        ? emergingAlerts
        : emergingAlerts.filter((a) => a.region === globalRegion);
    // Explicitly rank by anomaly acceleration & anomaly score — NEVER by raw total volume!
    return [...filtered].sort((a, b) => b.anomalyScore - a.anomalyScore);
  }, [emergingAlerts, globalRegion]);

  const [selectedId, setSelectedId] = useState<string>(alerts[0]?.id ?? emergingAlerts[0]?.id ?? '');

  const selectedAlert = alerts.find((a) => a.id === selectedId) ?? alerts[0] ?? null;

  const isEscalated = (alert: EmergingAlert) =>
    alert.status === 'Escalated' || escalatedAlertIds.includes(alert.id);

  // Scatter radar data: X = Absolute Current Volume (low!), Y = Weekly % Acceleration (high!)
  const scatterData = useMemo(() => {
    const emergingPoints = alerts.map((a) => ({
      id: a.id,
      label: `${a.storeId} · ${a.issueName}`,
      storeId: a.storeId,
      volume: a.currentWeekCount,
      increasePct: a.increasePct,
      anomalyScore: a.anomalyScore,
      severity: a.severity,
      type: 'emerging',
    }));
    // Contrast with high-volume routine issues that are NOT anomalies
    const routineBaseline = [
      { id: 'R1', label: 'Routine: Weekend parking queues (Chain)', storeId: 'MULTI', volume: 88, increasePct: 9, anomalyScore: 32, severity: 'Low', type: 'routine' },
      { id: 'R2', label: 'Routine: Checkout queue wait (Chain)', storeId: 'MULTI', volume: 74, increasePct: 8, anomalyScore: 41, severity: 'Medium', type: 'routine' },
      { id: 'R3', label: 'Routine: Loyalty points delay (Chain)', storeId: 'MULTI', volume: 52, increasePct: -9, anomalyScore: 22, severity: 'Low', type: 'routine' },
      { id: 'R4', label: 'Routine: Produce wilting baseline', storeId: 'MULTI', volume: 63, increasePct: 6, anomalyScore: 36, severity: 'Medium', type: 'routine' },
    ];
    return [...emergingPoints, ...routineBaseline];
  }, [alerts]);

  const linkedCluster = selectedAlert?.mergedIncidentId
    ? deduplicatedClusters.filter((c) => c.mergedIncidentId === selectedAlert.mergedIncidentId)
    : [];

  if (bundleLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-56 rounded-xl bg-white/[0.04] border border-white/6" />
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-5 h-96 rounded-xl bg-white/[0.04] border border-white/6" />
          <div className="xl:col-span-7 h-96 rounded-xl bg-white/[0.04] border border-white/6" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Early Warning Banner */}
      <section className="surface-panel-elevated emerging-radar-bg rounded-xl p-6">
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-center">
          <div className="xl:col-span-5 space-y-3">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#FF6B7A]">
              <Radar className="w-4 h-4" />
              <span>Rising Problems Detector</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight leading-snug">
              Catching Store Problems Early Before They Spread
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Instead of waiting for huge total counts, this page ranks problems by{' '}
              <strong className="text-white">how fast complaints jumped this week</strong> at each store —
              so a sudden jump (like <span className="font-mono text-[#42D9E8]">1 → 5 reports</span>) is caught days earlier.
            </p>

            <div className="grid grid-cols-3 gap-4 pt-3 border-t border-white/10">
              <div>
                <div className="text-[11px] text-slate-400">Rising Problems</div>
                <div className="text-xl font-bold font-mono tabular-nums text-[#FF6B7A] mt-0.5">
                  {alerts.length}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400 flex items-center gap-1">
                  <span>Biggest Weekly Jump</span>
                  <InfoTooltip content="Largest percentage increase from last week to this week at a single store." />
                </div>
                <div className="text-xl font-bold font-mono tabular-nums text-[#42D9E8] mt-0.5">
                  +{Math.max(0, ...alerts.map((a) => a.increasePct))}%
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400 flex items-center gap-1">
                  <span>Caught Early</span>
                  <InfoTooltip content="On the official EX-1 test incident, our detector caught the issue 1 week (7 days) earlier than a standard chain-wide alert." />
                </div>
                <div className="text-xl font-bold font-mono tabular-nums text-[#9275FF] mt-0.5">
                  +1 wk
                </div>
              </div>
            </div>
          </div>

          {/* Weekly Jump vs Report Count Chart */}
          <div className="xl:col-span-7 bg-[#090E1C]/80 border border-white/8 rounded-xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="text-xs font-semibold text-white">
                Small Report Count vs. Fast Weekly Jump (Red = Needs Early Attention)
              </div>
              <div className="flex items-center gap-3 text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#FF6B7A]" /> Rising Store Problem
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-slate-500" /> Normal High-Volume Issue
                </span>
              </div>
            </div>
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 12, right: 16, bottom: 16, left: -8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <ReferenceArea
                    x1={0}
                    x2={20}
                    y1={200}
                    y2={560}
                    fill="rgba(255, 107, 122, 0.09)"
                    stroke="rgba(255, 107, 122, 0.35)"
                    strokeDasharray="4 4"
                  />
                  <XAxis
                    type="number"
                    dataKey="volume"
                    name="Reports This Week"
                    domain={[0, 100]}
                    tick={{ fill: '#94A3B8', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                    label={{
                      value: 'Reports This Week (Fewer reports can still be urgent!)',
                      position: 'insideBottom',
                      offset: -8,
                      fill: '#64748B',
                      fontSize: 10,
                    }}
                  />
                  <YAxis
                    type="number"
                    dataKey="increasePct"
                    name="Weekly Jump"
                    unit="%"
                    domain={[-50, 560]}
                    tick={{ fill: '#94A3B8', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                  />
                  <ZAxis type="number" dataKey="anomalyScore" range={[55, 220]} />
                  <Tooltip
                    cursor={{ strokeDasharray: '3 3', stroke: '#42D9E8' }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const pt = payload[0].payload;
                      return (
                        <div className="bg-[#121A30] border border-white/15 rounded-lg px-3 py-2 text-xs shadow-xl">
                          <div className="font-semibold text-white">{pt.label}</div>
                          <div className="font-mono tabular-nums text-slate-300 mt-1">
                            Volume: {pt.volume} reports · Velocity:{' '}
                            <span className={pt.increasePct > 100 ? 'text-[#FF6B7A]' : 'text-slate-400'}>
                              {pt.increasePct > 0 ? '+' : ''}
                              {pt.increasePct}%
                            </span>
                          </div>
                          <div className="font-mono tabular-nums text-[#42D9E8] text-[11px]">
                            Anomaly Score: {pt.anomalyScore}/100
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Scatter
                    data={scatterData}
                    onClick={(point) => {
                      const datum = (point as { payload?: { type?: string; id?: string } })?.payload;
                      if (datum?.type === 'emerging' && datum?.id) {
                        setSelectedId(datum.id);
                      }
                    }}
                  >
                    {scatterData.map((entry) => {
                      const isSel = selectedAlert?.id === entry.id;
                      const fill =
                        entry.type === 'routine'
                          ? '#475569'
                          : entry.severity === 'Critical'
                            ? '#FF6B7A'
                            : entry.severity === 'High'
                              ? '#F5A623'
                              : '#9275FF';
                      return (
                        <Cell
                          key={entry.id}
                          fill={fill}
                          stroke={isSel ? '#FFFFFF' : 'transparent'}
                          strokeWidth={isSel ? 2 : 0}
                          className={entry.type === 'emerging' ? 'cursor-pointer' : ''}
                        />
                      );
                    })}
                  </Scatter>
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </section>

      {alerts.length === 0 ? (
        <div className="surface-panel rounded-xl py-16 px-6 text-center space-y-3">
          <p className="text-sm font-medium text-white">No rising store problems detected in your workspace yet.</p>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Rising Problems appear automatically when 2 or more feedback messages mention the same issue at the same store.
          </p>
          {onNavigateOverview && (
            <button
              type="button"
              onClick={onNavigateOverview}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#9275FF] hover:bg-[#8263FA] rounded-lg"
            >
              Submit Feedback to Test
            </button>
          )}
        </div>
      ) : (
        /* Split Alert Timeline + Selected Anomaly Command Inspector */
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left: Ranked Alert Timeline (Ordered by Velocity/Anomaly Score) */}
          <div className="xl:col-span-5 surface-panel rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-white/8 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-white">Stores Ranked by Weekly Jump</h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Click any store below to see why it needs attention
                </p>
              </div>
              <span className="font-mono text-[11px] text-[#42D9E8] tabular-nums">
                {alerts.length} detected
              </span>
            </div>

            <div className="divide-y divide-white/8">
              {alerts.map((alert) => {
                const active = selectedAlert?.id === alert.id;
                const escalated = isEscalated(alert);
                return (
                  <button
                    key={alert.id}
                    type="button"
                    onClick={() => setSelectedId(alert.id)}
                    className={`w-full text-left p-5 transition-colors ${
                      active ? 'bg-[#9275FF]/12' : 'hover:bg-white/[0.025]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-mono text-xs">
                        <span className="font-bold text-[#42D9E8]">{alert.storeId}</span>
                        <span className="text-slate-600">·</span>
                        <span className="text-slate-300 font-sans">{alert.city}</span>
                      </div>
                      <span className="inline-flex items-center gap-0.5 font-mono tabular-nums text-xs font-bold text-[#FF6B7A]">
                        <ArrowUpRight className="w-3.5 h-3.5" />+{alert.increasePct}%
                      </span>
                    </div>

                    <div className="text-sm font-semibold text-white mt-1.5 leading-snug">
                      {alert.issueName}
                    </div>

                    {/* Low-volume surge proof line */}
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="font-mono tabular-nums text-slate-300">
                        Prev wk <span className="text-slate-400">{alert.previousWeekCount}</span>
                        <span className="mx-1.5 text-slate-600">→</span>
                        Current <strong className="text-white">{alert.currentWeekCount}</strong>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <SeverityText severity={alert.severity} />
                        <span className="text-slate-600">·</span>
                        <span
                          className={`text-xs font-medium ${
                            escalated ? 'text-[#34D399]' : 'text-[#9275FF]'
                          }`}
                        >
                          {escalated ? 'Escalated' : alert.status}
                        </span>
                      </div>
                    </div>

                    {/* Anomaly Score Bar */}
                    <div className="mt-3 flex items-center gap-3">
                      <div className="flex-1 h-1.5 bg-white/8 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#9275FF] via-[#F5A623] to-[#FF6B7A]"
                          style={{ width: `${alert.anomalyScore}%` }}
                        />
                      </div>
                      <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
                        Urgency {alert.anomalyScore.toFixed(0)}/100
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Selected Store Anomaly Deep-Dive */}
          {selectedAlert && (
            <div className="xl:col-span-7 space-y-5">
              <div className="surface-panel rounded-xl p-6 space-y-6">
                {/* Top Header */}
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-5 border-b border-white/8">
                  <div>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                      <span className="font-mono font-bold text-[#42D9E8]">
                        {selectedAlert.storeId}
                      </span>
                      <span className="text-slate-600">·</span>
                      <span className="text-slate-300">{selectedAlert.storeName}</span>
                      <span className="text-slate-600">·</span>
                      <SeverityText severity={selectedAlert.severity} />
                      {selectedAlert.policyFlag && (
                        <>
                          <span className="text-slate-600">·</span>
                          <PolicyFlagNote flag={selectedAlert.policyFlag} />
                        </>
                      )}
                    </div>
                    <h3 className="text-xl font-bold text-white mt-2 tracking-tight">
                      {selectedAlert.issueName}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-xs text-slate-400">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarClock className="w-3.5 h-3.5 text-[#9275FF]" />
                        First detected{' '}
                        <strong className="font-mono text-slate-200">
                          {selectedAlert.firstDetectedDate}
                        </strong>
                      </span>
                      <span className="text-slate-600">·</span>
                      <span>
                        Risk:{' '}
                        <strong className="text-[#FF6B7A]">{selectedAlert.estimatedRisk}</strong>
                      </span>
                      <span className="text-slate-600">·</span>
                      <span>
                        Dept:{' '}
                        <strong className="text-white">{selectedAlert.suggestedDepartment}</strong>
                      </span>
                    </div>
                  </div>

                  {/* Escalation Action */}
                  <div className="shrink-0">
                    {isEscalated(selectedAlert) ? (
                      <div className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#34D399] bg-[#34D399]/10 border border-[#34D399]/30 rounded-lg whitespace-nowrap">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Sent to Take Action</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onEscalateAlert(selectedAlert)}
                        className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#0B1020] bg-[#FF6B7A] hover:bg-[#FF808D] rounded-lg transition-colors whitespace-nowrap"
                      >
                        <AlertOctagon className="w-4 h-4" />
                        <span>Send to {selectedAlert.suggestedDepartment}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* 4 Acceleration KPI Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="p-3.5 rounded-lg bg-[#0B1020] border border-white/6">
                    <div className="text-[11px] text-slate-400">Previous Week</div>
                    <div className="text-lg font-bold font-mono tabular-nums text-slate-300 mt-1">
                      {selectedAlert.previousWeekCount} reports
                    </div>
                  </div>
                  <div className="p-3.5 rounded-lg bg-[#0B1020] border border-white/6">
                    <div className="text-[11px] text-slate-400">Current Week</div>
                    <div className="text-lg font-bold font-mono tabular-nums text-white mt-1">
                      {selectedAlert.currentWeekCount} reports
                    </div>
                  </div>
                  <div className="p-3.5 rounded-lg bg-[#FF6B7A]/10 border border-[#FF6B7A]/25">
                    <div className="text-[11px] text-[#FFD3D8]">Weekly Jump</div>
                    <div className="text-lg font-bold font-mono tabular-nums text-[#FF6B7A] mt-1">
                      +{selectedAlert.increasePct}%
                    </div>
                  </div>
                  <div className="p-3.5 rounded-lg bg-[#0B1020] border border-white/6">
                    <div className="text-[11px] text-slate-400 flex items-center gap-1">
                      <span>Urgency Score</span>
                      <InfoTooltip content="0–100 score showing how unusual this week's jump is compared to the store's normal history." />
                    </div>
                    <div className="text-lg font-bold font-mono tabular-nums text-[#42D9E8] mt-1">
                      {selectedAlert.anomalyScore.toFixed(0)} / 100
                    </div>
                  </div>
                </div>

                {/* Store-Level Daily Surge Trend Chart */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2 text-xs font-semibold text-white">
                      <TrendingUp className="w-4 h-4 text-[#FF6B7A]" />
                      <span>7-Day Store-Level Daily Spike vs. Expected Baseline ({selectedAlert.storeId})</span>
                    </div>
                    <span className="text-[11px] text-slate-400 font-mono">
                      Baseline ~{selectedAlert.dailySeries[0]?.baseline}/day
                    </span>
                  </div>
                  <div className="h-[190px] w-full bg-[#0B1020] border border-white/6 rounded-xl p-3">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={selectedAlert.dailySeries} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                        <defs>
                          <linearGradient id="surgeGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#FF6B7A" stopOpacity={0.45} />
                            <stop offset="95%" stopColor="#FF6B7A" stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                        <XAxis
                          dataKey="day"
                          tick={{ fill: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          allowDecimals={false}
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
                          dataKey="reports"
                          name="Daily Store Reports"
                          stroke="#FF6B7A"
                          strokeWidth={2.4}
                          fill="url(#surgeGrad)"
                        />
                        <Area
                          type="monotone"
                          dataKey="baseline"
                          name="Historical Store Baseline"
                          stroke="#42D9E8"
                          strokeWidth={1.6}
                          strokeDasharray="4 4"
                          fill="transparent"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Why This Needs Attention */}
                <div className="p-4 rounded-xl bg-[#9275FF]/10 border border-[#9275FF]/25 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#C4B5FD]">
                    <ShieldAlert className="w-4 h-4" />
                    <span>Why This Needs Attention · {selectedAlert.suggestedDepartment}</span>
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    Reports jumped from <strong>{selectedAlert.previousWeekCount}</strong> to{' '}
                    <strong>{selectedAlert.currentWeekCount}</strong> (+{selectedAlert.increasePct}%) at{' '}
                    <strong>{selectedAlert.storeName}</strong> ({selectedAlert.estimatedRisk}).{' '}
                    {selectedAlert.escalationRecommendation}
                  </p>
                </div>

                {/* Evidence Snippets */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-xs font-semibold text-white">
                      Supporting Customer &amp; Staff Messages ({selectedAlert.evidenceSnippets.length})
                    </h4>
                    {selectedAlert.mergedIncidentId && (
                      <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[#42D9E8]">
                        <GitMerge className="w-3.5 h-3.5" />
                        Fused Incident {selectedAlert.mergedIncidentId}
                      </span>
                    )}
                  </div>
                  <div className="divide-y divide-white/8 border-t border-b border-white/8">
                    {selectedAlert.evidenceSnippets.map((ev, i) => (
                      <div key={i} className="py-3.5 space-y-1">
                        <div className="flex items-center justify-between text-[11px] text-slate-400">
                          <span>
                            <strong className="text-slate-200">{ev.channel}</strong> · {ev.language}
                          </span>
                          <span className="font-mono tabular-nums">{ev.timestamp}</span>
                        </div>
                        <p className="text-xs text-slate-100 leading-relaxed">"{ev.original}"</p>
                        <p className="text-xs text-[#42D9E8]/90">Normalized: {ev.normalized}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Linked Cross-Channel De-duplication Cluster */}
              {linkedCluster.length > 0 && (
                <DeduplicationVisualizer clusters={linkedCluster} compact />
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
