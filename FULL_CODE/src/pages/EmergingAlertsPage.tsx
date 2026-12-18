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
  onNavigateIssues?: () => void;
  onNavigateActions?: () => void;
}

export function EmergingAlertsPage({
  globalRegion,
  escalatedAlertIds,
  onEscalateAlert,
  onNavigateIssues,
  onNavigateActions,
}: EmergingAlertsPageProps) {
  const { emergingAlerts, issueCategories, deduplicatedClusters, bundleLoading } = useUserDashboard();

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

  // Scatter data built strictly from the user's real workspace records (zero hardcoded demo points)
  const scatterData = useMemo(() => {
    const emergingPoints = alerts.map((a) => ({
      id: a.id,
      label: `${a.storeId} · ${a.issueName}`,
      storeId: a.storeId,
      volume: a.currentWeekCount,
      increasePct: a.increasePct,
      anomalyScore: a.anomalyScore,
      severity: a.severity,
      type: 'emerging' as const,
    }));

    const alertIssueNames = new Set(alerts.map((a) => a.issueName.toLowerCase()));
    const normalIssuePoints = issueCategories
      .filter((c) => !alertIssueNames.has(c.name.toLowerCase()))
      .map((c) => ({
        id: c.id,
        label: c.name,
        storeId: c.sampleStoreIds[0] ?? 'STORE',
        volume: c.reports,
        increasePct: Math.round(c.weeklyTrendPct),
        anomalyScore: c.actionabilityPct,
        severity: c.severity,
        type: 'routine' as const,
      }));

    return [...emergingPoints, ...normalIssuePoints];
  }, [alerts, issueCategories]);

  const maxScatterX = Math.max(5, ...scatterData.map((d) => d.volume));
  const maxScatterY = Math.max(50, ...scatterData.map((d) => d.increasePct));
  const minScatterY = Math.min(0, ...scatterData.map((d) => d.increasePct));

  const linkedCluster = selectedAlert?.mergedIncidentId
    ? deduplicatedClusters.filter((c) => c.mergedIncidentId === selectedAlert.mergedIncidentId)
    : [];

  if (bundleLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-56 rounded-xl bg-[#FAF7EC] border border-[#DCE2C4]" />
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-5 h-96 rounded-xl bg-[#FAF7EC] border border-[#DCE2C4]" />
          <div className="xl:col-span-7 h-96 rounded-xl bg-[#FAF7EC] border border-[#DCE2C4]" />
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
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#B83B33]">
              <Radar className="w-4 h-4" />
              <span>Problems Getting Worse</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#303329] tracking-tight leading-snug">
              Find Store Problems Early Before They Spread
            </h2>
            <p className="text-xs sm:text-sm text-[#5A604D] leading-relaxed">
              This page ranks problems by{' '}
              <strong className="text-[#303329]">how fast complaints grew this week</strong> at each store.
              Even a small jump like <span className="font-mono font-semibold text-[#343D25]">1 → 5 reports</span> is shown early.
            </p>

            <div className="grid grid-cols-3 gap-4 pt-3 border-t border-[#DCE2C4]">
              <div>
                <div className="text-[11px] text-[#5A604D]">Rising Problems</div>
                <div className="text-xl font-bold font-mono tabular-nums text-[#B83B33] mt-0.5">
                  {alerts.length}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#5A604D] flex items-center gap-1">
                  <span>Biggest Increase This Week</span>
                  <InfoTooltip content="Largest increase from last week to this week at one store." />
                </div>
                <div className="text-xl font-bold font-mono tabular-nums text-[#343D25] mt-0.5">
                  +{Math.max(0, ...alerts.map((a) => a.increasePct))}%
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#5A604D] flex items-center gap-1">
                  <span>Found Early</span>
                  <InfoTooltip content="In our test check, AI spotted the problem 1 week earlier than normal." />
                </div>
                <div className="text-xl font-bold font-mono tabular-nums text-[#6C7838] mt-0.5">
                  +1 wk
                </div>
              </div>
            </div>
          </div>

          {/* Weekly Jump vs Report Count Chart */}
          <div className="xl:col-span-7 bg-[#FAF7EC] border border-[#DCE2C4] rounded-xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="text-xs font-semibold text-[#303329]">
                Problems That Are Growing Fast
              </div>
              <div className="flex items-center gap-3 text-[11px] text-[#5A604D]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#B83B33]" /> Growing Fast
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#8D947E]" /> Normal Issue
                </span>
              </div>
            </div>
            <div className="h-[220px] w-full">
              {scatterData.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center px-4">
                  <p className="text-xs font-medium text-[#303329]">
                    No chart data yet for this account.
                  </p>
                  <p className="text-[11px] text-[#5A604D] mt-1 max-w-sm">
                    Once store issues are recorded in your workspace, this chart plots report count vs. weekly growth.
                  </p>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 12, right: 16, bottom: 16, left: -8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(48,51,41,0.10)" />
                    {alerts.length > 0 && (
                      <ReferenceArea
                        x1={0}
                        x2={Math.max(4, Math.ceil(maxScatterX * 0.6))}
                        y1={Math.min(100, Math.round(maxScatterY * 0.4))}
                        y2={Math.ceil(maxScatterY * 1.15)}
                        fill="rgba(184, 59, 51, 0.08)"
                        stroke="rgba(184, 59, 51, 0.35)"
                        strokeDasharray="4 4"
                      />
                    )}
                    <XAxis
                      type="number"
                      dataKey="volume"
                      name="Reports This Week"
                      allowDecimals={false}
                      domain={[0, Math.ceil(maxScatterX * 1.15)]}
                      tick={{ fill: '#5A604D', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                      label={{
                        value: 'Reports This Week',
                        position: 'insideBottom',
                        offset: -8,
                        fill: '#5A604D',
                        fontSize: 10,
                      }}
                    />
                    <YAxis
                      type="number"
                      dataKey="increasePct"
                      name="Weekly Jump"
                      unit="%"
                      domain={[Math.min(-10, Math.floor(minScatterY * 1.1)), Math.ceil(maxScatterY * 1.15)]}
                      tick={{ fill: '#5A604D', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                    />
                    <ZAxis type="number" dataKey="anomalyScore" range={[65, 220]} />
                    <Tooltip
                      cursor={{ strokeDasharray: '3 3', stroke: '#343D25' }}
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const pt = payload[0].payload;
                        return (
                          <div className="bg-[#FAF7EC] border border-[#DCE2C4] rounded-lg px-3 py-2 text-xs shadow-xl text-[#303329]">
                            <div className="font-semibold text-[#303329]">{pt.label}</div>
                            <div className="font-mono tabular-nums text-[#5A604D] mt-1">
                              Reports: {pt.volume} · Change:{' '}
                              <span className={pt.increasePct > 100 ? 'text-[#B83B33] font-semibold' : 'text-[#5A604D]'}>
                                {pt.increasePct > 0 ? '+' : ''}
                                {pt.increasePct}%
                              </span>
                            </div>
                            <div className="font-mono tabular-nums text-[#343D25] text-[11px] font-semibold">
                              {pt.type === 'emerging' ? 'Urgency Score' : 'Needs Action'}: {pt.anomalyScore}{pt.type === 'emerging' ? '/100' : '%'}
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
                            ? '#8D947E'
                            : entry.severity === 'Critical'
                              ? '#B83B33'
                              : entry.severity === 'High'
                                ? '#B86A1B'
                                : '#6C7838';
                        return (
                          <Cell
                            key={entry.id}
                            fill={fill}
                            stroke={isSel ? '#20251C' : 'transparent'}
                            strokeWidth={isSel ? 2 : 0}
                            className={entry.type === 'emerging' ? 'cursor-pointer' : ''}
                          />
                        );
                      })}
                    </Scatter>
                  </ScatterChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>
      </section>

      {alerts.length === 0 ? (
        <div className="surface-panel rounded-xl py-16 px-6 text-center space-y-3">
          <p className="text-sm font-medium text-[#303329]">
            No growing problems yet. They appear when 2 or more reports mention the same issue at the same store.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {onNavigateIssues && (
              <button
                type="button"
                onClick={onNavigateIssues}
                className="px-4 py-2 text-xs font-semibold text-[#20251C] bg-[#9CA764] hover:bg-[#8E9A57] rounded-lg cursor-pointer"
              >
                Explore Problem Categories
              </button>
            )}
            {onNavigateActions && (
              <button
                type="button"
                onClick={onNavigateActions}
                className="px-4 py-2 text-xs font-medium text-[#303329] bg-[#F1E8C7] hover:bg-[#DCE2C4] border border-[#DCE2C4] rounded-lg cursor-pointer"
              >
                View Take Action
              </button>
            )}
          </div>
        </div>
      ) : (
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left: Ranked Alert Timeline */}
          <div className="xl:col-span-5 surface-panel rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#DCE2C4] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[#303329]">Stores With Fast-Growing Problems</h3>
                <p className="text-[11px] text-[#5A604D] mt-0.5">
                  Click any store below to see details
                </p>
              </div>
              <span className="font-mono text-[11px] font-semibold text-[#343D25] tabular-nums">
                {alerts.length} detected
              </span>
            </div>

            <div className="divide-y divide-[#DCE2C4]">
              {alerts.map((alert) => {
                const active = selectedAlert?.id === alert.id;
                const escalated = isEscalated(alert);
                return (
                  <button
                    key={alert.id}
                    type="button"
                    onClick={() => setSelectedId(alert.id)}
                    className={`w-full text-left p-5 transition-colors ${
                      active ? 'bg-[#DCE2C4]/65' : 'hover:bg-[#F1E8C7]/45'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-mono text-xs">
                        <span className="font-bold text-[#343D25]">{alert.storeId}</span>
                        <span className="text-[#DCE2C4]">·</span>
                        <span className="text-[#5A604D] font-sans">{alert.city}</span>
                      </div>
                      <span className="inline-flex items-center gap-0.5 font-mono tabular-nums text-xs font-bold text-[#B83B33]">
                        {alert.hasHistoricalBaseline ? (
                          <>
                            <ArrowUpRight className="w-3.5 h-3.5" />+{alert.increasePct}%
                          </>
                        ) : (
                          <span>Repeated ({alert.currentWeekCount})</span>
                        )}
                      </span>
                    </div>

                    <div className="text-sm font-semibold text-[#303329] mt-1.5 leading-snug">
                      {alert.issueName}
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="font-mono tabular-nums text-[#5A604D]">
                        Prev wk <span>{alert.previousWeekCount}</span>
                        <span className="mx-1.5 opacity-60">→</span>
                        Current <strong className="text-[#303329]">{alert.currentWeekCount}</strong>
                        {(typeof alert.customerReportCount === 'number' || typeof alert.employeeReportCount === 'number') && (
                          <span className="ml-2 font-sans text-[11px]">
                            ({alert.customerReportCount ?? 0}C + {alert.employeeReportCount ?? 0}E)
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2.5">
                        <SeverityText severity={alert.combinedPriority ?? alert.severity} />
                        <span className="text-[#DCE2C4]">·</span>
                        <span
                          className={`text-xs font-semibold ${
                            escalated ? 'text-[#2E6F40]' : 'text-[#343D25]'
                          }`}
                        >
                          {escalated ? 'Sent to Team' : alert.status}
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center gap-3">
                      <div className="flex-1 h-1.5 bg-[#DCE2C4] rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#9CA764] via-[#B86A1B] to-[#B83B33]"
                          style={{ width: `${alert.anomalyScore}%` }}
                        />
                      </div>
                      <span className="font-mono tabular-nums text-[11px] text-[#5A604D] shrink-0">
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
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-5 border-b border-[#DCE2C4]">
                  <div>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                      <span className="font-mono font-bold text-[#343D25]">
                        {selectedAlert.storeId}
                      </span>
                      <span className="text-[#DCE2C4]">·</span>
                      <span className="text-[#5A604D]">{selectedAlert.storeName}</span>
                      <span className="text-[#DCE2C4]">·</span>
                      <SeverityText severity={selectedAlert.severity} />
                      {selectedAlert.policyFlag && (
                        <>
                          <span className="text-[#DCE2C4]">·</span>
                          <PolicyFlagNote flag={selectedAlert.policyFlag} />
                        </>
                      )}
                    </div>
                    <h3 className="text-xl font-bold text-[#303329] mt-2 tracking-tight">
                      {selectedAlert.issueName}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-xs text-[#5A604D]">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarClock className="w-3.5 h-3.5 text-[#343D25]" />
                        First detected{' '}
                        <strong className="font-mono text-[#303329]">
                          {selectedAlert.firstDetectedDate}
                        </strong>
                      </span>
                      <span className="text-[#DCE2C4]">·</span>
                      <span>
                        Risk:{' '}
                        <strong className="text-[#B83B33]">{selectedAlert.estimatedRisk}</strong>
                      </span>
                      <span className="text-[#DCE2C4]">·</span>
                      <span>
                        Dept:{' '}
                        <strong className="text-[#303329]">{selectedAlert.suggestedDepartment}</strong>
                      </span>
                    </div>
                  </div>

                  <div className="shrink-0">
                    {isEscalated(selectedAlert) ? (
                      <div className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#2E6F40] bg-[#2E6F40]/10 border border-[#2E6F40]/30 rounded-lg whitespace-nowrap">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Sent to Take Action</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onEscalateAlert(selectedAlert)}
                        className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#FAF7EC] bg-[#B83B33] hover:bg-[#9E2F28] rounded-lg transition-colors whitespace-nowrap"
                      >
                        <AlertOctagon className="w-4 h-4" />
                        <span>Send to {selectedAlert.suggestedDepartment}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* 4 Acceleration KPI Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="p-3.5 rounded-lg bg-[#F1E8C7]/60 border border-[#DCE2C4]">
                    <div className="text-[11px] text-[#5A604D]">Previous Week</div>
                    <div className="text-lg font-bold font-mono tabular-nums text-[#5A604D] mt-1">
                      {selectedAlert.previousWeekCount} reports
                    </div>
                  </div>
                  <div className="p-3.5 rounded-lg bg-[#F1E8C7]/60 border border-[#DCE2C4]">
                    <div className="text-[11px] text-[#5A604D]">Current Week</div>
                    <div className="text-lg font-bold font-mono tabular-nums text-[#303329] mt-1">
                      {selectedAlert.currentWeekCount} reports
                    </div>
                  </div>
                  <div className="p-3.5 rounded-lg bg-[#B83B33]/10 border border-[#B83B33]/30">
                    <div className="text-[11px] text-[#7F231D]">Period Change</div>
                    <div className="text-lg font-bold font-mono tabular-nums text-[#B83B33] mt-1">
                      {selectedAlert.hasHistoricalBaseline ? `+${selectedAlert.increasePct}%` : 'No prior data'}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-lg bg-[#F1E8C7]/60 border border-[#DCE2C4]">
                    <div className="text-[11px] text-[#5A604D] flex items-center gap-1">
                      <span>Urgency Score</span>
                      <InfoTooltip content="0–100 score showing how unusual this week's jump is compared to the store's normal history." />
                    </div>
                    <div className="text-lg font-bold font-mono tabular-nums text-[#343D25] mt-1">
                      {selectedAlert.anomalyScore.toFixed(0)} / 100
                    </div>
                  </div>
                </div>

                {/* Store-Level Daily Surge Trend Chart */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#303329]">
                      <TrendingUp className="w-4 h-4 text-[#B83B33]" />
                      <span>Daily Reports This Week vs. Usual Store Level ({selectedAlert.storeId})</span>
                    </div>
                    <span className="text-[11px] text-[#5A604D] font-mono">
                      Usual ~{selectedAlert.dailySeries[0]?.baseline}/day
                    </span>
                  </div>
                  <div className="h-[190px] w-full bg-[#F1E8C7]/45 border border-[#DCE2C4] rounded-xl p-3">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={selectedAlert.dailySeries} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                        <defs>
                          <linearGradient id="surgeGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#B83B33" stopOpacity={0.35} />
                            <stop offset="95%" stopColor="#B83B33" stopOpacity={0.03} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(48,51,41,0.10)" vertical={false} />
                        <XAxis
                          dataKey="day"
                          tick={{ fill: '#5A604D', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          allowDecimals={false}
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
                          dataKey="reports"
                          name="Daily Store Reports"
                          stroke="#B83B33"
                          strokeWidth={2.4}
                          fill="url(#surgeGrad)"
                        />
                        <Area
                          type="monotone"
                          dataKey="baseline"
                          name="Usual Store Level"
                          stroke="#343D25"
                          strokeWidth={1.6}
                          strokeDasharray="4 4"
                          fill="transparent"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Why This Needs Attention */}
                <div className="p-4 rounded-xl bg-[#DCE2C4]/50 border border-[#9CA764]/45 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#343D25]">
                    <ShieldAlert className="w-4 h-4" />
                    <span>Why This Needs Attention · {selectedAlert.suggestedDepartment}</span>
                  </div>
                  <p className="text-xs text-[#303329] leading-relaxed">
                    {selectedAlert.escalationRecommendation}
                  </p>
                </div>

                {/* Evidence Snippets */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-xs font-semibold text-[#303329]">
                      Supporting Customer &amp; Staff Messages ({selectedAlert.evidenceSnippets.length})
                    </h4>
                    {selectedAlert.mergedIncidentId && (
                      <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[#343D25] font-semibold">
                        <GitMerge className="w-3.5 h-3.5" />
                        Grouped Issue {selectedAlert.mergedIncidentId}
                      </span>
                    )}
                  </div>
                  <div className="divide-y divide-[#DCE2C4] border-t border-b border-[#DCE2C4]">
                    {selectedAlert.evidenceSnippets.map((ev, i) => (
                      <div key={i} className="py-3.5 space-y-1">
                        <div className="flex items-center justify-between text-[11px] text-[#5A604D]">
                          <span className="flex items-center gap-1.5">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                ev.sourceLabel === 'Employee'
                                  ? 'bg-[#343D25] text-[#FAF7EC]'
                                  : 'bg-[#9CA764]/25 text-[#20251C]'
                              }`}
                            >
                              {ev.sourceLabel || (ev.channel === 'Staff WhatsApp Notes' ? 'Employee' : 'Customer')}
                            </span>
                            <strong className="text-[#303329]">{ev.channel}</strong> · {ev.language}
                          </span>
                          <span className="font-mono tabular-nums">{ev.timestamp}</span>
                        </div>
                        <p className="text-xs text-[#303329] leading-relaxed">"{ev.original}"</p>
                        <p className="text-xs text-[#343D25]">Text Read by AI: {ev.normalized}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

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
