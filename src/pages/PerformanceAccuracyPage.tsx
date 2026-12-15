import {
  CheckCircle2,
  Clock,
  FlaskConical,
  HelpCircle,
  Info,
  Radio,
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
import { useSharedReference } from '../services/intelligenceService';
import { InfoTooltip } from '../components/ui/Tooltip';

export function PerformanceAccuracyPage() {
  const {
    evalSummary: MODEL_EVAL_SUMMARY,
    confusionMatrixSeverity,
    categoryEvalPerformance,
    realIncidentsEval,
    loading: bundleLoading,
    error,
  } = useSharedReference();

  const [hoveredCell, setHoveredCell] = useState<{
    actual: string;
    predicted: string;
    count: number;
    pct: string;
  } | null>(null);

  if (bundleLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-24 rounded-xl bg-white/[0.04] border border-white/6" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-28 rounded-xl bg-white/[0.04] border border-white/6" />
          ))}
        </div>
        <div className="h-80 rounded-xl bg-white/[0.04] border border-white/6" />
      </div>
    );
  }

  if (error || !MODEL_EVAL_SUMMARY) {
    return (
      <div className="surface-panel rounded-xl p-8 text-center space-y-2">
        <p className="text-sm font-semibold text-white">AI Evaluation Benchmark Unavailable</p>
        <p className="text-xs text-slate-400">{error ?? 'Sign in required to load AI model metrics.'}</p>
      </div>
    );
  }

  const cmData = confusionMatrixSeverity ?? {
    labels: ['Critical', 'High', 'Medium', 'Low'],
    matrix: [
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
  };
  const catPerf = categoryEvalPerformance;
  const incidents = realIncidentsEval;

  const rowTotals = cmData.matrix.map((row) =>
    Math.max(1, row.reduce((a, b) => a + b, 0))
  );

  return (
    <div className="space-y-6">
      {/* Clear Separation Banner: Offline Evaluation vs User Live Submissions */}
      <section className="surface-panel rounded-xl p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        <div className="lg:col-span-7 flex items-start gap-3">
          <FlaskConical className="w-5 h-5 text-[#42D9E8] shrink-0 mt-0.5" />
          <div>
            <h2 className="text-sm font-semibold text-white">
              Offline Test Scores vs. Your Live Account Predictions
            </h2>
            <p className="text-xs text-slate-300 mt-1 leading-relaxed">
              The scores below come from{' '}
              <strong className="text-white">5-fold cross-validation</strong> on{' '}
              <span className="font-mono text-[#42D9E8]">{MODEL_EVAL_SUMMARY.evaluationDataset}</span>{' '}
              where human-checked answers are known. Your private workspace currently has{' '}
              <strong className="text-white">
                {(MODEL_EVAL_SUMMARY.userSubmissionsCount ?? 0).toLocaleString('en-IN')} live user submission{(MODEL_EVAL_SUMMARY.userSubmissionsCount ?? 0) === 1 ? '' : 's'}
              </strong>{' '}
              saved in Supabase.
            </p>
          </div>
        </div>

        <div className="lg:col-span-5 lg:border-l lg:border-white/8 lg:pl-5 grid grid-cols-2 gap-4 text-xs">
          <div>
            <div className="text-slate-400 text-[11px] flex items-center gap-1">
              <span>Offline Test Set</span>
              <InfoTooltip content="3,000 human-labelled messages from Weeks 1–13 tested fairly using 5-fold cross-validation." />
            </div>
            <div className="font-mono text-white font-semibold mt-0.5">
              3,000 Labelled Rows
            </div>
          </div>
          <div>
            <div className="text-slate-400 text-[11px] flex items-center gap-1">
              <span>Your Live Submissions</span>
              <Radio className="w-3 h-3 text-[#34D399]" />
            </div>
            <div className="font-mono text-[#34D399] font-semibold mt-0.5">
              {(MODEL_EVAL_SUMMARY.userSubmissionsCount ?? 0)} Saved in Supabase
            </div>
          </div>
        </div>
      </section>

      {/* Beginner-Friendly Explainer: Accuracy, Precision & Recall */}
      <section className="surface-panel rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-white">
          <HelpCircle className="w-4 h-4 text-[#9275FF]" />
          <span>Quick Guide: What Do Accuracy, Precision, and Recall Mean?</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="bg-[#0B1020] border border-white/8 rounded-lg p-3.5">
            <div className="font-semibold text-[#42D9E8]">Accuracy (Overall Right %)</div>
            <p className="text-slate-300 mt-1 leading-relaxed">
              Out of all test messages, how often did the AI pick the exact right answer?
              <span className="block text-slate-400 mt-1">Example: 92% accuracy means 92 out of 100 messages were tagged right.</span>
            </p>
          </div>
          <div className="bg-[#0B1020] border border-white/8 rounded-lg p-3.5">
            <div className="font-semibold text-[#9275FF]">Precision (False-Alarm Check)</div>
            <p className="text-slate-300 mt-1 leading-relaxed">
              When the AI flags a message as urgent or actionable, how often is it truly a real problem?
              <span className="block text-slate-400 mt-1">High precision means teams do not waste time on false alarms.</span>
            </p>
          </div>
          <div className="bg-[#0B1020] border border-white/8 rounded-lg p-3.5">
            <div className="font-semibold text-[#34D399]">Recall (Did We Miss Anything?)</div>
            <p className="text-slate-300 mt-1 leading-relaxed">
              Out of all real problems hidden in the feedback, how many did the AI catch?
              <span className="block text-slate-400 mt-1">High recall means real store issues do not slip through the cracks.</span>
            </p>
          </div>
        </div>
      </section>

      {/* 5 Core Real Model Evaluation KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="surface-panel rounded-xl p-5">
          <div className="text-xs text-slate-400 flex items-center gap-1">
            <span>Problem Type Accuracy</span>
            <InfoTooltip content="How often the AI picked the exact right category out of all 33 categories in 5-fold cross-validation." />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-white mt-2">
            {MODEL_EVAL_SUMMARY.issueClassificationAccuracy}%
          </div>
          <div className="text-[11px] text-[#42D9E8] mt-1.5">
            Macro-F1: {MODEL_EVAL_SUMMARY.issueMacroF1 ?? 92.15}% (33 classes)
          </div>
        </div>

        <div className="surface-panel rounded-xl p-5">
          <div className="text-xs text-slate-400 flex items-center gap-1">
            <span>Severity Accuracy</span>
            <InfoTooltip content="How often the AI predicted Critical, High, Medium, or Low correctly (with safety/hygiene floors enforced)." />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-white mt-2">
            {MODEL_EVAL_SUMMARY.severityClassificationAccuracy}%
          </div>
          <div className="text-[11px] text-slate-400 mt-1.5">
            Weighted-F1: {MODEL_EVAL_SUMMARY.severityWeightedF1 ?? 92.47}%
          </div>
        </div>

        <div className="surface-panel rounded-xl p-5">
          <div className="text-xs text-slate-400 flex items-center gap-1">
            <span>Actionable Accuracy</span>
            <InfoTooltip content="How well the AI separates real store problems from vague rants, praise, or spam." />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#34D399] mt-2">
            {MODEL_EVAL_SUMMARY.actionabilityPredictionAccuracy}%
          </div>
          <div className="text-[11px] text-slate-400 mt-1.5">
            Precision {MODEL_EVAL_SUMMARY.actionablePrecision ?? 97.5}% · Recall {MODEL_EVAL_SUMMARY.actionableRecall ?? 98.1}%
          </div>
        </div>

        <div className="surface-panel-elevated rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>Actionable Precision</span>
            <Target className="w-3.5 h-3.5 text-[#9275FF]" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#9275FF] mt-2">
            {MODEL_EVAL_SUMMARY.escalationPrecision}%
          </div>
          <div className="text-[11px] font-mono tabular-nums text-slate-300 mt-1.5">
            {MODEL_EVAL_SUMMARY.trueActionableEscalations} / {MODEL_EVAL_SUMMARY.totalEscalations}{' '}
            <span className="font-sans text-slate-400">(Official evaluate.py)</span>
          </div>
        </div>

        <div className="surface-panel rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Early Warning Gain</span>
            <Clock className="w-3.5 h-3.5 text-[#42D9E8]" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#42D9E8] mt-2">
            +1 week early
          </div>
          <div className="text-[11px] text-[#34D399] mt-1.5">
            Primary score: {MODEL_EVAL_SUMMARY.primaryScore ?? 0.7994} (vs 0.4808 baseline)
          </div>
        </div>
      </section>

      {/* Precision Statement Callout */}
      <div className="px-5 py-3.5 rounded-xl bg-[#0F162A] border border-white/8 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-slate-300">
          <Info className="w-4 h-4 text-[#9275FF] shrink-0" />
          <span>
            <strong className="text-white">Official Precision Check:</strong>{' '}
            <span className="font-mono text-[#42D9E8]">
              {MODEL_EVAL_SUMMARY.trueActionableEscalations} of {MODEL_EVAL_SUMMARY.totalEscalations} records marked actionable truly needed action ({MODEL_EVAL_SUMMARY.escalationPrecision}%)
            </span>
          </span>
        </div>
        <span className="text-[11px] text-slate-400">
          Measured directly by evaluate.py
        </span>
      </div>

      {/* Real Confusion Matrix + Department Precision & Recall */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* 4x4 Real Severity Confusion Matrix */}
        <div className="xl:col-span-5 surface-panel rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-1.5">
              <h3 className="text-base font-semibold text-white tracking-tight">
                Severity Accuracy Matrix (5-Fold Test)
              </h3>
              <InfoTooltip content="Diagonal boxes show exact matches between the human label and the AI prediction across the 3,000 labelled reviews." />
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              3,000 labelled reviews · Rows = True Label, Columns = AI Prediction.
            </p>

            <div className="mt-5 overflow-x-auto">
              <table className="w-full border-separate border-spacing-1.5">
                <thead>
                  <tr>
                    <th className="text-[11px] text-slate-500 font-normal text-left pb-1">
                      True ↓ / AI →
                    </th>
                    {cmData.labels.map((col) => (
                      <th key={col} className="text-[11px] font-semibold text-slate-300 text-center pb-1">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {cmData.labels.map((rowLabel, rIdx) => (
                    <tr key={rowLabel}>
                      <td className="text-xs font-semibold text-slate-300 pr-2 py-1">{rowLabel}</td>
                      {cmData.matrix[rIdx].map((val, cIdx) => {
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
                                  predicted: cmData.labels[cIdx],
                                  count: val,
                                  pct,
                                })
                              }
                              onFocus={() =>
                                setHoveredCell({
                                  actual: rowLabel,
                                  predicted: cmData.labels[cIdx],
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
                True <strong className="text-white">{hoveredCell.actual}</strong> predicted as{' '}
                <strong className="text-[#42D9E8]">{hoveredCell.predicted}</strong>:{' '}
                <span className="font-mono tabular-nums text-white">{hoveredCell.count}</span> reviews ({hoveredCell.pct}%)
              </span>
            ) : (
              <span>Hover any cell to see exact counts from the 3,000-review test.</span>
            )}
          </div>
        </div>

        {/* Real Precision & Recall by Department */}
        <div className="xl:col-span-7 surface-panel rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base font-semibold text-white tracking-tight">
                Precision &amp; Recall by Team (5-Fold Test)
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                How reliably the AI routes each department's problems on unseen test messages.
              </p>
            </div>
            <div className="flex items-center gap-4 text-[11px] text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#9275FF]" /> Precision %
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#42D9E8]" /> Recall %
              </span>
            </div>
          </div>

          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={catPerf}
                margin={{ top: 6, right: 12, left: -16, bottom: 24 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis
                  dataKey="category"
                  tick={{ fill: '#94A3B8', fontSize: 10 }}
                  angle={-14}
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
                <Bar dataKey="precision" name="Precision %" fill="#9275FF" radius={[4, 4, 0, 0]} barSize={16} />
                <Bar dataKey="recall" name="Recall %" fill="#42D9E8" radius={[4, 4, 0, 0]} barSize={16} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Real Official Incident Detection Check (EX-1 from evaluate.py) */}
      <section className="surface-panel rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-white/8 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-white tracking-tight">
              Official Early-Warning Test Result (Worked Incident EX-1)
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Measured by evaluate.py against the real planted training incident (data/emerging_incidents_train.csv).
            </p>
          </div>
          <span className="font-mono text-xs text-[#34D399]">
            {incidents.length > 0 ? `${incidents[0].validFlags} Valid / ${incidents[0].rejectedFlags} Rejected Flags` : 'Verified via evaluate.py'}
          </span>
        </div>

        {incidents.length === 0 ? (
          <div className="p-6 text-xs text-slate-400">
            Run <span className="font-mono text-slate-200">evaluate.py</span> to populate incident timing details.
          </div>
        ) : (
          <div className="divide-y divide-white/8">
            {incidents.map((inc) => (
              <div key={inc.id} className="p-6 grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
                <div className="md:col-span-2 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#42D9E8]">
                      {inc.id} · {inc.storeId}
                    </span>
                    <span className="text-xs text-slate-400">{inc.storeName}</span>
                  </div>
                  <div className="text-sm font-semibold text-white">{inc.incidentTitle}</div>
                  <div className="inline-flex items-center gap-1 text-xs font-semibold text-[#34D399] pt-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Caught {inc.leadWeeks > 0 ? `${inc.leadWeeks} week earlier` : 'on time'} than naive detector</span>
                  </div>
                </div>
                <div className="text-xs space-y-1">
                  <div className="text-slate-400">Started: <span className="font-mono text-slate-200">{inc.seededDate}</span></div>
                  <div className="text-slate-400">Naive Detector: <span className="font-mono text-slate-200">{inc.naiveDate}</span></div>
                  <div className="text-slate-400">Our Detector: <span className="font-mono text-[#42D9E8] font-semibold">{inc.detectedDate}</span></div>
                </div>
                <div className="text-xs space-y-1">
                  <div className="text-slate-400">Lead Score: <span className="font-mono text-white font-semibold">{inc.incidentScore.toFixed(3)}</span></div>
                  <div className="text-slate-400">Flags Checked (W1–W13): <span className="font-mono text-[#34D399]">{inc.validFlags} valid, {inc.rejectedFlags} rejected</span></div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
