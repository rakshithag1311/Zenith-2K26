import { ArrowRight, CheckCircle2, ChevronDown, ChevronUp, GitMerge, Layers } from 'lucide-react';
import { useState } from 'react';
import { DeduplicatedCluster } from '../../types/intelligence';
import { SeverityText } from './SeverityText';

interface DeduplicationVisualizerProps {
  clusters: DeduplicatedCluster[];
  compact?: boolean;
  onInspectIncident?: (cluster: DeduplicatedCluster) => void;
}

export function DeduplicationVisualizer({
  clusters,
  compact = false,
  onInspectIncident,
}: DeduplicationVisualizerProps) {
  const [selectedId, setSelectedId] = useState<string>(clusters[0]?.mergedIncidentId ?? '');
  const [expandedAll, setExpandedAll] = useState(!compact);

  const activeCluster = clusters.find((c) => c.mergedIncidentId === selectedId) ?? clusters[0];
  if (!activeCluster) return null;

  return (
    <section className="surface-panel rounded-xl overflow-hidden">
      <div className="px-6 py-4 border-b border-white/8 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <GitMerge className="w-4 h-4 text-[#42D9E8]" aria-hidden="true" />
            <h3 className="text-base font-semibold text-white tracking-tight">
              Cross-Channel Feedback De-duplication
            </h3>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Semantic entity matching merges multi-channel reports of the same store incident into a single canonical record.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {compact && (
            <button
              type="button"
              onClick={() => setExpandedAll((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 rounded-lg transition-colors whitespace-nowrap"
            >
              {expandedAll ? (
                <>
                  <span>Hide Source Trace</span>
                  <ChevronUp className="w-3.5 h-3.5" />
                </>
              ) : (
                <>
                  <span>Inspect Fusion Trace</span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Incident Selector Tabs */}
      <div className="px-6 py-3 border-b border-white/6 flex items-center gap-2 overflow-x-auto">
        {clusters.map((cluster) => {
          const isActive = cluster.mergedIncidentId === activeCluster.mergedIncidentId;
          return (
            <button
              key={cluster.mergedIncidentId}
              type="button"
              onClick={() => setSelectedId(cluster.mergedIncidentId)}
              className={`px-3 py-2 rounded-lg text-left transition-colors shrink-0 border ${
                isActive
                  ? 'bg-[#9275FF]/14 border-[#9275FF]/40 text-white'
                  : 'bg-transparent border-transparent hover:bg-white/5 text-slate-400 hover:text-slate-200'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
                <span className={isActive ? 'text-[#42D9E8] font-semibold' : 'text-slate-300'}>
                  {cluster.mergedIncidentId}
                </span>
                <span className="text-slate-500">·</span>
                <span>{cluster.storeId}</span>
                <span className="text-slate-500">·</span>
                <span>{cluster.matchedCount} channels</span>
              </div>
              <div className="text-xs mt-0.5 max-w-[220px] truncate">{cluster.canonicalIssue}</div>
            </button>
          );
        })}
      </div>

      {/* Canonical Summary Bar */}
      <div className="px-6 py-4 grid grid-cols-1 md:grid-cols-12 gap-5 items-center bg-[#0D1428]/60">
        <div className="md:col-span-5">
          <div className="text-xs text-slate-400">
            Merged Incident <span className="font-mono text-[#42D9E8]">{activeCluster.mergedIncidentId}</span>
            <span className="mx-1.5 text-slate-600">·</span>
            <span className="font-mono text-slate-300">{activeCluster.storeId}</span>
            <span className="mx-1.5 text-slate-600">·</span>
            <span>{activeCluster.storeName}</span>
          </div>
          <h4 className="text-sm font-semibold text-white mt-1">{activeCluster.canonicalIssue}</h4>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-xs text-slate-400">
            <SeverityText severity={activeCluster.severity} />
            <span aria-hidden="true">·</span>
            <span>{activeCluster.department}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-slate-300">
              {activeCluster.similarityConfidence.toFixed(1)}% similarity confidence
            </span>
          </div>
        </div>

        <div className="md:col-span-4 grid grid-cols-2 gap-4 border-t md:border-t-0 md:border-l border-white/8 pt-3 md:pt-0 md:pl-5">
          <div>
            <div className="text-xs text-slate-400">Matched Reports</div>
            <div className="text-xl font-semibold font-mono tabular-nums text-white mt-0.5">
              {activeCluster.matchedCount}{' '}
              <span className="text-xs font-sans font-normal text-slate-400">→ 1 incident</span>
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Related Channels</div>
            <div className="text-xs text-slate-200 mt-1 leading-relaxed">
              {activeCluster.channels.join(' · ')}
            </div>
          </div>
        </div>

        <div className="md:col-span-3 flex md:justify-end">
          {onInspectIncident ? (
            <button
              type="button"
              onClick={() => onInspectIncident(activeCluster)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#9275FF] hover:bg-[#8263FA] rounded-lg transition-colors whitespace-nowrap"
            >
              <span>Inspect Merged Record</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <div className="text-right">
              <div className="inline-flex items-center gap-1.5 text-xs text-[#34D399]">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Duplicate noise suppressed</span>
              </div>
              <div className="text-xs font-mono tabular-nums text-slate-400 mt-0.5">
                {activeCluster.matchedCount - 1} duplicate alerts prevented
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Fusion Trace Diagram */}
      {expandedAll && (
        <div className="px-6 py-5 border-t border-white/8">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
              <Layers className="w-3.5 h-3.5 text-[#9275FF]" aria-hidden="true" />
              <span>Source References Fused into {activeCluster.mergedIncidentId}</span>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-400">
              Window: {activeCluster.firstReportedAt} → {activeCluster.lastReportedAt}
            </span>
          </div>

          <div className="divide-y divide-white/6 border-t border-b border-white/6">
            {activeCluster.sources.map((src) => (
              <div
                key={src.id}
                className="py-3.5 grid grid-cols-1 lg:grid-cols-12 gap-3 items-start hover:bg-white/[0.02] transition-colors"
              >
                <div className="lg:col-span-3">
                  <div className="text-xs font-semibold text-white">{src.channel}</div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {src.reporterType} · <span className="font-mono">{src.id}</span>
                  </div>
                  <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                    {src.timestamp} · {src.language}
                  </div>
                </div>

                <div className="lg:col-span-7 space-y-1">
                  <p className="text-xs text-slate-300 leading-relaxed">
                    <span className="text-slate-500">Original: </span>"{src.originalText}"
                  </p>
                  <p className="text-xs text-[#42D9E8]/90 leading-relaxed">
                    <span className="text-slate-400">Normalized: </span>
                    {src.normalizedText}
                  </p>
                </div>

                <div className="lg:col-span-2 lg:text-right">
                  <div className="text-xs font-mono tabular-nums font-semibold text-[#9275FF]">
                    {src.similarityToCanonical}% match
                  </div>
                  <div className="w-full lg:w-24 lg:ml-auto h-1.5 bg-white/8 rounded-full mt-1.5 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#9275FF] to-[#42D9E8] rounded-full"
                      style={{ width: `${src.similarityToCanonical}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
