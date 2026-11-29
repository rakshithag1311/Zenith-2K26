import {
  CheckCircle2,
  Clock,
  FlaskConical,
  Info,
  Target,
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
import {
  CATEGORY_EVAL_PERFORMANCE,
  CONFUSION_MATRIX_SEVERITY,
  MODEL_EVAL_SUMMARY,
  SEEDED_INCIDENTS_EVAL,
} from '../data/mockIntelligenceData';
import { SeverityText } from '../components/ui/SeverityText';

export function PerformanceAccuracyPage() {
  const [hoveredCell, setHoveredCell] = useState<{
    actual: string;
    predicted: string;
    count: number;
    pct: string;
  } | null>(null);

  const rowTotals = CONFUSION_MATRIX_SEVERITY.matrix.map((row) =>
    row.reduce((a, b) => a + b, 0)
  );

  return (
    <div className="space-y-6">
      {/* Explicit Separation Notice: Offline Evaluation Benchmark vs Illustrative Demo Data */}
      <section className="surface-panel rounded-xl p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        <div className="lg:col-span-7 flex items-start gap-3">
          <FlaskConical className="w-5 h-5 text-[#42D9E8] shrink-0 mt-0.5" />
          <div>
            <h2 className="text-sm font-semibold text-white">
              Offline Evaluation Benchmark vs. Illustrative Demo Environment
            </h2>
            <p className="text-xs text-slate-300 mt-1 leading-relaxed">
              The accuracy metrics, confusion matrix, and three seeded incident audits below represent{' '}
              <strong className="text-white">structured offline evaluation outputs</strong> against the{' '}
              <span className="font-mono text-[#42D9E8]">{MODEL_EVAL_SUMMARY.evaluationDataset}</span>.
              Live operational dashboards in this v1 workspace run on{' '}
              <strong className="text-white">illustrative sample retail data</strong>—not live production model inference.
            </p>
          </div>
        </div>

        <div className="lg:col-span-5 lg:border-l lg:border-white/8 lg:pl-5 grid grid-cols-2 gap-4 text-xs">
          <div>
            <div className="text-slate-400 text-[11px]">Evaluation Snapshot</div>
            <div className="font-mono text-white font-semibold mt-0.5">
              {MODEL_EVAL_SUMMARY.evaluatedAt}
            </div>
          </div>
          <div>
            <div className="text-slate-400 text-[11px]">Dashboard Stream Mode</div>
            <div className="font-mono text-[#F5A623] font-semibold mt-0.5">
              Illustrative Demo Data
            </div>
          </div>
        </div>
      </section>

      {/* 5 Core Model Evaluation KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="surface-panel rounded-xl p-5">
          <div className="text-xs text-slate-400">Issue Classification Accuracy</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-white mt-2">
            {MODEL_EVAL_SUMMARY.issueClassificationAccuracy}%
          </div>
          <div className="text-[11px] text-[#42D9E8] mt-1.5">
            28-category taxonomy · Eval set
          </div>
        </div>

        <div className="surface-panel rounded-xl p-5">
          <div className="text-xs text-slate-400">Severity Classification Accuracy</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-white mt-2">
            {MODEL_EVAL_SUMMARY.severityClassificationAccuracy}%
          </div>
          <div className="text-[11px] text-slate-400 mt-1.5">
            Macro F1: 0.89 · Policy overrides active
          </div>
        </div>

        <div className="surface-panel rounded-xl p-5">
          <div className="text-xs text-slate-400">Actionability Prediction</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#34D399] mt-2">
            {MODEL_EVAL_SUMMARY.actionabilityPredictionAccuracy}%
          </div>
          <div className="text-[11px] text-slate-400 mt-1.5">
            Noise &amp; rumor suppression filter
          </div>
        </div>

        <div className="surface-panel-elevated rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>Precision of Escalated Issues</span>
            <Target className="w-3.5 h-3.5 text-[#9275FF]" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#9275FF] mt-2">
            {MODEL_EVAL_SUMMARY.escalationPrecision}%
          </div>
          <div className="text-[11px] font-mono tabular-nums text-slate-300 mt-1.5">
            {MODEL_EVAL_SUMMARY.trueActionableEscalations} / {MODEL_EVAL_SUMMARY.totalEscalations}{' '}
            <span className="font-sans text-slate-400">(True actionable / Total)</span>
          </div>
        </div>

        <div className="surface-panel rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Emerging Detection Lead Time</span>
            <Clock className="w-3.5 h-3.5 text-[#42D9E8]" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#42D9E8] mt-2">
            {MODEL_EVAL_SUMMARY.emergingDetectionLeadTimeDays} days
          </div>
          <div className="text-[11px] text-[#34D399] mt-1.5">
            vs. {MODEL_EVAL_SUMMARY.baselineManualLeadTimeDays}d manual audit avg
          </div>
        </div>
      </section>

      {/* Precision Formula Explicit Callout */}
      <div className="px-5 py-3.5 rounded-xl bg-[#0F162A] border border-white/8 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-slate-300">
          <Info className="w-4 h-4 text-[#9275FF] shrink-0" />
          <span>
            <strong className="text-white">Escalation Precision Definition:</strong>{' '}
            <span className="font-mono text-[#42D9E8]">
              True Actionable Escalations ({MODEL_EVAL_SUMMARY.trueActionableEscalations}) ÷ Total Escalations ({MODEL_EVAL_SUMMARY.totalEscalations}) = {MODEL_EVAL_SUMMARY.escalationPrecision}%
            </span>
          </span>
        </div>
        <span className="text-[11px] text-slate-400">
          12 false-positive escalations audited &amp; logged in holdout error review
        </span>
      </div>

      {/* Confusion Matrix + Category Performance Visualization */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* 4x4 Severity Confusion Matrix */}
        <div className="xl:col-span-5 surface-panel rounded-xl p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-semibold text-white tracking-tight">
              Severity Classification Confusion Matrix
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Offline holdout evaluation (N = 3,200) · Rows = Actual Label, Columns = Predicted Label.
            </p>

            <div className="mt-5 overflow-x-auto">
              <table className="w-full border-separate border-spacing-1.5">
                <thead>
                  <tr>
                    <th className="text-[11px] text-slate-500 font-normal text-left pb-1">
                      Actual ↓ / Pred →
                    </th>
                    {CONFUSION_MATRIX_SEVERITY.labels.map((col) => (
                      <th key={col} className="text-[11px] font-semibold text-slate-300 text-center pb-1">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {CONFUSION_MATRIX_SEVERITY.labels.map((rowLabel, rIdx) => (
                    <tr key={rowLabel}>
                      <td className="text-xs font-semibold text-slate-300 pr-2 py-1">{rowLabel}</td>
                      {CONFUSION_MATRIX_SEVERITY.matrix[rIdx].map((val, cIdx) => {
                        const isDiag = rIdx === cIdx;
                        const pct = ((val / rowTotals[rIdx]) * 100).toFixed(1);
                        const intensity = val / rowTotals[rIdx];
                        const bgStyle = isDiag
                          ? { backgroundColor: `rgba(66, 217, 232, ${0.15 + intensity * 0.35})` }
                          : val > 0
                            ? { backgroundColor: `rgba(255, 107, 122, ${0.08 + intensity * 0.65})` }
                            : { backgroundColor: 'rgba(255,255,255,0.02)' };

                        return (
                          <td key={cIdx} className="p-0">
                            <button
                              type="button"
                              style={bgStyle}
                              onMouseEnter={() =>
                                setHoveredCell({
                                  actual: rowLabel,
                                  predicted: CONFUSION_MATRIX_SEVERITY.labels[cIdx],
                                  count: val,
                                  pct,
                                })
                              }
                              onFocus={() =>
                                setHoveredCell({
                                  actual: rowLabel,
                                  predicted: CONFUSION_MATRIX_SEVERITY.labels[cIdx],
                                  count: val,
                                  pct,
                                })
                              }
                              className={`w-full py-3 px-2 rounded-lg border text-center transition-transform hover:scale-[1.03] ${
                                isDiag
                                  ? 'border-[#42D9E8]/35 text-white'
                                  : 'border-white/8 text-slate-300'
                              }`}
                            >
                              <div className="font-mono tabular-nums text-sm font-bold">{val}</div>
                              <div className="font-mono tabular-nums text-[10px] opacity-75 mt-0.5">
                                {pct}%
                              </div>
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-white/8 text-xs text-slate-400 min-h-[28px]">
            {hoveredCell ? (
              <span>
                Actual <strong className="text-white">{hoveredCell.actual}</strong> predicted as{' '}
                <strong className="text-[#42D9E8]">{hoveredCell.predicted}</strong>:{' '}
                <span className="font-mono tabular-nums text-white">{hoveredCell.count}</span> samples ({hoveredCell.pct}%)
              </span>
            ) : (
              <span>Hover any matrix cell to inspect misclassification rates.</span>
            )}
          </div>
        </div>

        {/* Performance by Issue Category */}
        <div className="xl:col-span-7 surface-panel rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base font-semibold text-white tracking-tight">
                Precision, Recall &amp; F1 by Issue Category
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Offline holdout benchmark across high-impact operational groupings.
              </p>
            </div>
            <div className="flex items-center gap-4 text-[11px] text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#9275FF]" /> Precision
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#42D9E8]" /> Recall
              </span>
            </div>
          </div>

          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={CATEGORY_EVAL_PERFORMANCE}
                margin={{ top: 6, right: 12, left: -16, bottom: 24 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis
                  dataKey="category"
                  tick={{ fill: '#94A3B8', fontSize: 10 }}
                  angle={-16}
                  textAnchor="end"
                  interval={0}
                  axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[75, 100]}
                  tick={{ fill: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                  unit="%"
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
                <Bar dataKey="precision" name="Precision %" fill="#9275FF" radius={[4, 4, 0, 0]} barSize={14} />
                <Bar dataKey="recall" name="Recall %" fill="#42D9E8" radius={[4, 4, 0, 0]} barSize={14} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Detection Results for Three Seeded Incidents */}
      <section className="surface-panel rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-white/8 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-white tracking-tight">
              Controlled Evaluation: Detection Results for Three Seeded Incidents
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Blind stress-test verifying early detection lead time, cross-channel de-duplication, and policy escalation overrides.
            </p>
          </div>
          <span className="font-mono text-xs text-[#34D399]">3 / 3 Seeded Incidents Caught</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-white/8">
          {SEEDED_INCIDENTS_EVAL.map((seed) => (
            <div key={seed.id} className="p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-[#42D9E8]">
                  {seed.id} · {seed.storeId}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#34D399]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{seed.outcome}</span>
                </span>
              </div>

              <h4 className="text-sm font-semibold text-white leading-snug">
                {seed.incidentTitle}
              </h4>

              <dl className="grid grid-cols-2 gap-y-3 gap-x-4 text-xs pt-2 border-t border-white/8">
                <div>
                  <dt className="text-[11px] text-slate-400">Seeded → Detected</dt>
                  <dd className="font-mono tabular-nums text-slate-200 mt-0.5">
                    {seed.seededDate.slice(5)} → {seed.detectedDate.slice(5)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-slate-400">Lead Time Gained</dt>
                  <dd className="font-mono tabular-nums text-[#42D9E8] font-semibold mt-0.5">
                    +{seed.leadTimeDays} days early
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-slate-400">Channel Fusion</dt>
                  <dd className="font-mono tabular-nums text-slate-200 mt-0.5">
                    {seed.dedupAccuracy}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-slate-400">Severity Match</dt>
                  <dd className="mt-0.5">
                    <SeverityText severity={seed.assignedSeverity} />
                  </dd>
                </div>
              </dl>

              <div className="pt-3 border-t border-white/8 text-[11px] text-slate-400">
                Rule Triggered: <span className="text-slate-200">{seed.policyTriggered}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
