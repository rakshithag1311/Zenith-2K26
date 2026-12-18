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
      <div className="px-6 py-4 border-b border-[#DCE2C4] flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <GitMerge className="w-4 h-4 text-[#343D25]" aria-hidden="true" />
            <h3 className="text-base font-semibold text-[#303329] tracking-tight">
              Similar Reports Grouped Together
            </h3>
          </div>
          <p className="text-xs text-[#5A604D] mt-0.5">
            AI groups matching reports about the same store issue into one clear item.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {compact && (
            <button
              type="button"
              onClick={() => setExpandedAll((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#303329] bg-[#F1E8C7] hover:bg-[#DCE2C4] border border-[#DCE2C4] rounded-lg transition-colors whitespace-nowrap"
            >
              {expandedAll ? (
                <>
                  <span>Hide Matching Reports</span>
                  <ChevronUp className="w-3.5 h-3.5" />
                </>
              ) : (
                <>
                  <span>View Matching Reports</span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Incident Selector Tabs */}
      <div className="px-6 py-3 border-b border-[#DCE2C4] flex items-center gap-2 overflow-x-auto bg-[#F1E8C7]/45">
        {clusters.map((cluster) => {
          const isActive = cluster.mergedIncidentId === activeCluster.mergedIncidentId;
          return (
            <button
              key={cluster.mergedIncidentId}
              type="button"
              onClick={() => setSelectedId(cluster.mergedIncidentId)}
              className={`px-3 py-2 rounded-lg text-left transition-colors shrink-0 border ${
                isActive
                  ? 'bg-[#343D25] border-[#343D25] text-[#FAF7EC]'
                  : 'bg-[#FAF7EC] border-[#DCE2C4] hover:border-[#9CA764] text-[#5A604D] hover:text-[#303329]'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
                <span className={isActive ? 'text-[#DCE2C4] font-semibold' : 'text-[#343D25] font-semibold'}>
                  {cluster.mergedIncidentId}
                </span>
                <span className="opacity-60">·</span>
                <span>{cluster.storeId}</span>
                <span className="opacity-60">·</span>
                <span>{cluster.matchedCount} channels</span>
              </div>
              <div className="text-xs mt-0.5 max-w-[220px] truncate">{cluster.canonicalIssue}</div>
            </button>
          );
        })}
      </div>

      {/* Canonical Summary Bar */}
      <div className="px-6 py-4 grid grid-cols-1 md:grid-cols-12 gap-5 items-center bg-[#F1E8C7]/55">
        <div className="md:col-span-5">
          <div className="text-xs text-[#5A604D]">
            Grouped Issue <span className="font-mono font-semibold text-[#343D25]">{activeCluster.mergedIncidentId}</span>
            <span className="mx-1.5 opacity-50">·</span>
            <span className="font-mono text-[#303329]">{activeCluster.storeId}</span>
            <span className="mx-1.5 opacity-50">·</span>
            <span>{activeCluster.storeName}</span>
          </div>
          <h4 className="text-sm font-semibold text-[#303329] mt-1">{activeCluster.canonicalIssue}</h4>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-xs text-[#5A604D]">
            <SeverityText severity={activeCluster.severity} />
            {activeCluster.combinedPriority && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <span>Priority:</span>
                  <SeverityText severity={activeCluster.combinedPriority} showIcon={false} />
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>{activeCluster.department}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-[#303329]">
              {activeCluster.similarityConfidence.toFixed(1)}% AI certainty
            </span>
          </div>
        </div>

        <div className="md:col-span-4 grid grid-cols-2 gap-4 border-t md:border-t-0 md:border-l border-[#DCE2C4] pt-3 md:pt-0 md:pl-5">
          <div>
            <div className="text-xs text-[#5A604D]">Reports Grouped</div>
            <div className="text-xl font-semibold font-mono tabular-nums text-[#303329] mt-0.5">
              {activeCluster.matchedCount}{' '}
              <span className="text-xs font-sans font-normal text-[#5A604D]">→ 1 issue</span>
            </div>
          </div>
          <div>
            <div className="text-xs text-[#5A604D]">Sources</div>
            <div className="text-xs text-[#303329] mt-1 leading-relaxed">
              {typeof activeCluster.customerReportCount === 'number' &&
              typeof activeCluster.employeeReportCount === 'number'
                ? `${activeCluster.customerReportCount} Customer · ${activeCluster.employeeReportCount} Employee`
                : activeCluster.channels.join(' · ')}
            </div>
          </div>
        </div>

        <div className="md:col-span-3 flex md:justify-end">
          {onInspectIncident ? (
            <button
              type="button"
              onClick={() => onInspectIncident(activeCluster)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#20251C] bg-[#9CA764] hover:bg-[#8E9A57] rounded-lg transition-colors whitespace-nowrap"
            >
              <span>View Full Details</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <div className="text-right">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2E6F40]">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Duplicate alerts avoided</span>
              </div>
              <div className="text-xs font-mono tabular-nums text-[#5A604D] mt-0.5">
                {activeCluster.matchedCount - 1} extra alerts removed
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Fusion Trace Diagram */}
      {expandedAll && (
        <div className="px-6 py-5 border-t border-[#DCE2C4]">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 text-xs font-medium text-[#303329]">
              <Layers className="w-3.5 h-3.5 text-[#343D25]" aria-hidden="true" />
              <span>Reports Grouped Into {activeCluster.mergedIncidentId}</span>
            </div>
            <span className="text-xs font-mono tabular-nums text-[#5A604D]">
              Window: {activeCluster.firstReportedAt} → {activeCluster.lastReportedAt}
            </span>
          </div>

          <div className="divide-y divide-[#DCE2C4] border-t border-b border-[#DCE2C4]">
            {activeCluster.sources.map((src) => (
              <div
                key={src.id}
                className="py-3.5 grid grid-cols-1 lg:grid-cols-12 gap-3 items-start hover:bg-[#F1E8C7]/45 transition-colors"
              >
                <div className="lg:col-span-3">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        src.reporterType === 'Employee' || src.reporterType === 'Store Staff'
                          ? 'bg-[#343D25] text-[#FAF7EC]'
                          : 'bg-[#9CA764]/25 text-[#20251C]'
                      }`}
                    >
                      {src.reporterType === 'Store Staff' ? 'Employee' : src.reporterType}
                    </span>
                    <span className="text-xs font-semibold text-[#303329]">{src.sourceDetail || src.channel}</span>
                  </div>
                  <div className="text-xs text-[#5A604D] mt-0.5">
                    <span className="font-mono">{src.id}</span>
                  </div>
                  <div className="text-xs text-[#5A604D] font-mono tabular-nums mt-0.5">
                    {src.timestamp} · {src.language}
                  </div>
                </div>

                <div className="lg:col-span-7 space-y-1">
                  <p className="text-xs text-[#303329] leading-relaxed">
                    <span className="text-[#5A604D]">Original: </span>"{src.originalText}"
                  </p>
                  <p className="text-xs text-[#343D25] leading-relaxed">
                    <span className="text-[#5A604D]">Text Read by AI: </span>
                    {src.normalizedText}
                  </p>
                </div>

                <div className="lg:col-span-2 lg:text-right">
                  <div className="text-xs font-mono tabular-nums font-semibold text-[#343D25]">
                    {src.similarityToCanonical}% match
                  </div>
                  <div className="w-full lg:w-24 lg:ml-auto h-1.5 bg-[#DCE2C4] rounded-full mt-1.5 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#343D25] to-[#9CA764] rounded-full"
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
