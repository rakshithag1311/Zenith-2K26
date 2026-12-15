import { ArrowUpRight, Flame, MapPin, TrendingUp } from 'lucide-react';
import { useState } from 'react';
import { useSharedRegionalReports } from '../../services/intelligenceService';
import { RegionId, StoreMapNode } from '../../types/intelligence';
import { SeverityText } from '../ui/SeverityText';

interface RegionalHeatmapMapProps {
  selectedRegion: RegionId;
  onSelectRegion: (r: RegionId) => void;
  onNavigateToEmerging: () => void;
}

type MatrixMetricMode = 'riskScore' | 'sentiment' | 'predDelta';

const REGIONS_ORDER: { id: Exclude<RegionId, 'all'>; label: string }[] = [
  { id: 'south', label: 'South' },
  { id: 'west', label: 'West' },
  { id: 'north', label: 'North' },
  { id: 'east', label: 'East' },
  { id: 'central', label: 'Central' },
];

export function RegionalHeatmapMap({
  selectedRegion,
  onSelectRegion,
  onNavigateToEmerging,
}: RegionalHeatmapMapProps) {
  const { storeMapNodes, regionalHeatmap, loading } = useSharedRegionalReports();
  const [viewMode, setViewMode] = useState<'heatmap' | 'map'>('heatmap');
  const [metricMode, setMetricMode] = useState<MatrixMetricMode>('riskScore');
  const [pickedStore, setSelectedStore] = useState<StoreMapNode | null>(null);
  const [hoveredCell, setHoveredCell] = useState<{
    theme: string;
    regionLabel: string;
    riskScore: number;
    sentiment: number;
    volume: number;
    predDelta: string;
  } | null>(null);

  if (loading || storeMapNodes.length === 0) {
    return (
      <section className="surface-panel rounded-xl p-6 text-xs text-slate-400">
        {loading ? 'Loading authorized store map & regional heatmap...' : 'Shared store heatmap unavailable.'}
      </section>
    );
  }

  const selectedStore =
    (pickedStore ? storeMapNodes.find((s) => s.storeId === pickedStore.storeId) : undefined) ??
    storeMapNodes[0];

  const visibleStores =
    selectedRegion === 'all'
      ? storeMapNodes
      : storeMapNodes.filter((s) => s.region === selectedRegion);

  const getCellStyle = (risk: number, sentiment: number, mode: MatrixMetricMode) => {
    if (mode === 'sentiment') {
      if (sentiment < 45) return 'bg-[#FF6B7A]/26 text-[#FFD3D8] border-[#FF6B7A]/35';
      if (sentiment < 58) return 'bg-[#F5A623]/20 text-[#FFE2B0] border-[#F5A623]/30';
      if (sentiment < 68) return 'bg-[#9275FF]/18 text-[#DDD3FF] border-[#9275FF]/30';
      return 'bg-[#34D399]/18 text-[#B9F6DE] border-[#34D399]/30';
    }
    // riskScore or predDelta
    if (risk >= 80) return 'bg-[#FF6B7A]/28 text-[#FFD6DB] border-[#FF6B7A]/40';
    if (risk >= 65) return 'bg-[#F5A623]/22 text-[#FFE3B4] border-[#F5A623]/30';
    if (risk >= 50) return 'bg-[#9275FF]/20 text-[#E0D6FF] border-[#9275FF]/30';
    return 'bg-[#42D9E8]/12 text-[#BCEFF5] border-[#42D9E8]/22';
  };

  return (
    <section className="surface-panel rounded-xl overflow-hidden">
      <div className="px-6 py-4 border-b border-white/8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-white tracking-tight">
            Market Sentiment &amp; Predictive Regional Risk Heatmap
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Dynamic cross-regional sentiment drift and 14-day predictive risk modeling across 248 retail stores.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Mode Switcher */}
          <div className="inline-flex items-center p-1 bg-[#0B1020] border border-white/8 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('heatmap')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'heatmap'
                  ? 'bg-[#9275FF] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Sentiment &amp; Risk Matrix
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'map'
                  ? 'bg-[#9275FF] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Interactive Store Map
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'heatmap' ? (
        <div className="p-6">
          {/* Metric Lens Selector */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'riskScore', label: 'Anomaly Risk Pressure' },
                  { id: 'sentiment', label: 'Market Sentiment Index' },
                  { id: 'predDelta', label: 'Predicted 14d Velocity' },
                ] as { id: MatrixMetricMode; label: string }[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMetricMode(m.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                    metricMode === m.id
                      ? 'bg-[#42D9E8]/14 border-[#42D9E8]/40 text-[#42D9E8]'
                      : 'bg-transparent border-white/8 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="text-xs text-slate-400">
              Click any regional column to filter dashboard scope
            </div>
          </div>

          {/* Interactive Heatmap Grid */}
          <div className="overflow-x-auto">
            <table className="w-full border-separate border-spacing-1.5 min-w-[640px]">
              <thead>
                <tr>
                  <th className="text-left text-xs font-medium text-slate-400 pb-2 pl-2 w-56">
                    Operational Theme
                  </th>
                  {REGIONS_ORDER.map((reg) => {
                    const active = selectedRegion === reg.id;
                    return (
                      <th key={reg.id} className="pb-2 text-center">
                        <button
                          type="button"
                          onClick={() => onSelectRegion(active ? 'all' : reg.id)}
                          className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-[#9275FF]/20 text-[#C4B5FD]'
                              : 'text-slate-300 hover:text-white hover:bg-white/6'
                          }`}
                        >
                          {reg.label}
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {regionalHeatmap.map((row) => (
                  <tr key={row.theme}>
                    <td className="py-1 pl-2 pr-3">
                      <div className="text-xs font-medium text-slate-100">{row.theme}</div>
                      <div className="text-[11px] text-slate-500">{row.department}</div>
                    </td>
                    {REGIONS_ORDER.map((reg) => {
                      const cell = row.cells[reg.id];
                      const isDimmed = selectedRegion !== 'all' && selectedRegion !== reg.id;
                      const primaryDisplay =
                        metricMode === 'riskScore'
                          ? `${cell.riskScore}`
                          : metricMode === 'sentiment'
                            ? `${cell.sentiment}/100`
                            : cell.predDelta;

                      return (
                        <td key={reg.id} className="p-0">
                          <button
                            type="button"
                            onMouseEnter={() =>
                              setHoveredCell({
                                theme: row.theme,
                                regionLabel: reg.label,
                                ...cell,
                              })
                            }
                            onFocus={() =>
                              setHoveredCell({
                                theme: row.theme,
                                regionLabel: reg.label,
                                ...cell,
                              })
                            }
                            onClick={() => onSelectRegion(selectedRegion === reg.id ? 'all' : reg.id)}
                            className={`w-full py-3 px-2 rounded-lg border text-center transition-all cursor-pointer ${getCellStyle(
                              cell.riskScore,
                              cell.sentiment,
                              metricMode
                            )} ${isDimmed ? 'opacity-35' : 'opacity-100 hover:scale-[1.02]'}`}
                          >
                            <div className="font-mono tabular-nums text-sm font-semibold leading-none">
                              {primaryDisplay}
                            </div>
                            <div className="font-mono tabular-nums text-[10px] opacity-80 mt-1">
                              {cell.volume} rpts · {cell.predDelta}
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

          {/* Live Inspection Strip below Matrix */}
          <div className="mt-4 pt-4 border-t border-white/8 flex flex-wrap items-center justify-between gap-4 text-xs">
            {hoveredCell ? (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-300">
                <span className="font-semibold text-white">
                  {hoveredCell.theme} · {hoveredCell.regionLabel} Region
                </span>
                <span className="text-slate-500">/</span>
                <span className="font-mono tabular-nums">
                  Risk Index <strong className="text-[#FF6B7A]">{hoveredCell.riskScore}</strong>
                </span>
                <span className="text-slate-500">·</span>
                <span className="font-mono tabular-nums">
                  Sentiment <strong className="text-[#42D9E8]">{hoveredCell.sentiment}/100</strong>
                </span>
                <span className="text-slate-500">·</span>
                <span className="font-mono tabular-nums">
                  14d Forecast <strong className="text-[#9275FF]">{hoveredCell.predDelta}</strong>
                </span>
              </div>
            ) : (
              <span className="text-slate-400">
                Hover or select any heatmap cell to inspect predictive trend delta and regional sentiment pressure.
              </span>
            )}
            <button
              type="button"
              onClick={onNavigateToEmerging}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#42D9E8] hover:text-white transition-colors whitespace-nowrap"
            >
              <span>Inspect store-level surges</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : (
        /* Interactive India Retail Footprint Store Map */
        <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 relative bg-[#0B1020] border border-white/8 rounded-xl p-4 min-h-[340px] flex items-center justify-center overflow-hidden">
            <svg
              viewBox="0 0 100 100"
              className="w-full max-w-[400px] h-[320px]"
              role="img"
              aria-label="Interactive regional store risk map across India"
            >
              {/* Stylized India Geospatial Silhouette */}
              <path
                d="M39,8 L47,10 L53,16 L51,23 L59,28 L68,31 L77,36 L85,35 L89,40 L82,47 L75,49 L71,56 L62,64 L57,74 L52,86 L46,93 L41,87 L36,75 L31,64 L25,55 L20,47 L23,41 L18,37 L24,31 L30,24 L33,15 Z"
                fill="rgba(146, 117, 255, 0.06)"
                stroke="rgba(146, 117, 255, 0.28)"
                strokeWidth="0.7"
              />
              {/* Subtle Coordinate Gridlines */}
              {[25, 50, 75].map((pos) => (
                <g key={pos}>
                  <line x1={pos} y1="6" x2={pos} y2="94" stroke="rgba(255,255,255,0.04)" strokeWidth="0.3" />
                  <line x1="12" y1={pos} x2="90" y2={pos} stroke="rgba(255,255,255,0.04)" strokeWidth="0.3" />
                </g>
              ))}

              {/* Store Nodes */}
              {visibleStores.map((store) => {
                const isSelected = selectedStore.storeId === store.storeId;
                const fill =
                  store.severity === 'Critical'
                    ? '#FF6B7A'
                    : store.severity === 'High'
                      ? '#F5A623'
                      : store.severity === 'Medium'
                        ? '#9275FF'
                        : '#42D9E8';
                const radius = store.emergingCount > 0 ? 3.2 : 2.3;

                return (
                  <g
                    key={store.storeId}
                    className="cursor-pointer"
                    onClick={() => setSelectedStore(store)}
                  >
                    {isSelected && (
                      <circle
                        cx={store.x}
                        cy={store.y}
                        r={radius + 2.4}
                        fill="none"
                        stroke={fill}
                        strokeWidth="0.6"
                        strokeOpacity="0.85"
                      />
                    )}
                    <circle
                      cx={store.x}
                      cy={store.y}
                      r={radius}
                      fill={fill}
                      fillOpacity={isSelected ? 1 : 0.85}
                      stroke="#0B1020"
                      strokeWidth="0.6"
                    />
                    <text
                      x={store.x + 4.2}
                      y={store.y + 1.2}
                      fill={isSelected ? '#FFFFFF' : '#94A3B8'}
                      fontSize="2.9"
                      fontFamily="JetBrains Mono, monospace"
                      fontWeight={isSelected ? '600' : '400'}
                    >
                      {store.storeId}
                    </text>
                  </g>
                );
              })}
            </svg>

            <div className="absolute bottom-3 left-4 flex flex-wrap items-center gap-4 text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#FF6B7A]" /> Critical
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#F5A623]" /> High
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#9275FF]" /> Medium
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#42D9E8]" /> Nominal
              </span>
            </div>
          </div>

          {/* Selected Store Telemetry Card */}
          <div className="lg:col-span-5 flex flex-col justify-between bg-[#0E1529] border border-white/8 rounded-xl p-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-mono text-[#42D9E8]">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{selectedStore.storeId}</span>
                </div>
                <SeverityText severity={selectedStore.severity} />
              </div>

              <h3 className="text-lg font-semibold text-white mt-2">{selectedStore.name}</h3>
              <p className="text-xs text-slate-400 mt-0.5 capitalize">
                {selectedStore.city} · {selectedStore.region} Region
              </p>

              <div className="grid grid-cols-3 gap-3 mt-5 pt-4 border-t border-white/8">
                <div>
                  <div className="text-[11px] text-slate-400">Feedback (7d)</div>
                  <div className="text-base font-semibold font-mono tabular-nums text-white mt-0.5">
                    {selectedStore.feedbackCount}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">Sentiment</div>
                  <div className="text-base font-semibold font-mono tabular-nums text-[#42D9E8] mt-0.5">
                    {selectedStore.sentimentScore}/100
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">14d Forecast</div>
                  <div
                    className={`text-base font-semibold font-mono tabular-nums mt-0.5 ${
                      selectedStore.predictedRiskDelta > 20 ? 'text-[#FF6B7A]' : 'text-[#34D399]'
                    }`}
                  >
                    {selectedStore.predictedRiskDelta > 0 ? '+' : ''}
                    {selectedStore.predictedRiskDelta}%
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-white/8 space-y-2">
                <div className="text-[11px] text-slate-400">Primary Operational Signal</div>
                <div className="text-sm font-medium text-white flex items-start gap-2">
                  <Flame className="w-4 h-4 text-[#FF6B7A] shrink-0 mt-0.5" />
                  <span>{selectedStore.topIssue}</span>
                </div>
                <div className="text-xs text-slate-400 flex items-center gap-1.5 pt-1">
                  <TrendingUp className="w-3.5 h-3.5 text-[#9275FF]" />
                  <span>
                    {selectedStore.emergingCount > 0
                      ? `${selectedStore.emergingCount} active emerging store-level anomaly`
                      : 'No anomalous store-level spike detected'}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-white/8 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onSelectRegion(selectedStore.region)}
                className="text-xs font-medium text-slate-300 hover:text-white transition-colors"
              >
                Filter to {selectedStore.region} region
              </button>
              <button
                type="button"
                onClick={onNavigateToEmerging}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#9275FF] hover:bg-[#8263FA] rounded-lg transition-colors whitespace-nowrap"
              >
                <span>Open Early Warning</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
