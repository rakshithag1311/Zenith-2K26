import { ArrowRight, ArrowUpRight, CheckCircle2, Flame, MapPin, ShieldAlert, TrendingUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useSharedRegionalReports } from '../../services/intelligenceService';
import { RegionId, StoreMapNode } from '../../types/intelligence';
import { SeverityText } from '../ui/SeverityText';

interface RegionalHeatmapMapProps {
  selectedRegion: RegionId;
  onSelectRegion: (r: RegionId) => void;
  onNavigateToEmerging: () => void;
}

const REGIONS_ORDER: { id: Exclude<RegionId, 'all'>; label: string }[] = [
  { id: 'south', label: 'South' },
  { id: 'west', label: 'West' },
  { id: 'north', label: 'North' },
  { id: 'east', label: 'East' },
  { id: 'central', label: 'Central' },
];

function RegionalMiniDiagram() {
  return (
    <svg viewBox="0 0 260 66" className="w-full max-w-[260px] h-auto select-none" aria-hidden="true">
      {/* Step 1: Store */}
      <rect x="4" y="14" width="60" height="38" rx="8" fill="#FAF7EC" stroke="#343D25" strokeWidth="1.8" />
      <rect x="14" y="22" width="16" height="12" rx="2" fill="#9CA764" />
      <line x1="35" y1="26" x2="54" y2="26" stroke="#343D25" strokeWidth="2" strokeLinecap="round" />
      <line x1="35" y1="32" x2="50" y2="32" stroke="#5A604D" strokeWidth="1.8" strokeLinecap="round" />
      <text x="34" y="45" textAnchor="middle" fill="#303329" fontSize="7.5" fontWeight="700">Stores</text>

      {/* Arrow 1 */}
      <line x1="68" y1="33" x2="92" y2="33" stroke="#343D25" strokeWidth="1.8" strokeDasharray="3 2" />
      <polygon points="91,29 98,33 91,37" fill="#343D25" />

      {/* Step 2: AI Group */}
      <rect x="100" y="14" width="60" height="38" rx="8" fill="#343D25" />
      <circle cx="130" cy="28" r="7" fill="#9CA764" />
      <circle cx="130" cy="28" r="3" fill="#FAF7EC" />
      <text x="130" y="45" textAnchor="middle" fill="#FAF7EC" fontSize="7.5" fontWeight="700">AI Sorts</text>

      {/* Arrow 2 */}
      <line x1="164" y1="33" x2="188" y2="33" stroke="#343D25" strokeWidth="1.8" strokeDasharray="3 2" />
      <polygon points="187,29 194,33 187,37" fill="#343D25" />

      {/* Step 3: Team Fix */}
      <rect x="196" y="14" width="60" height="38" rx="8" fill="#DCE2C4" stroke="#343D25" strokeWidth="1.8" />
      <circle cx="226" cy="28" r="7" fill="#2E6F40" />
      <path d="M222.5 28 L225 30.5 L229.5 25.5" fill="none" stroke="#FAF7EC" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <text x="226" y="45" textAnchor="middle" fill="#303329" fontSize="7.5" fontWeight="700">Team Fixes</text>
    </svg>
  );
}

export function RegionalHeatmapMap({
  selectedRegion,
  onSelectRegion,
  onNavigateToEmerging,
}: RegionalHeatmapMapProps) {
  const { storeMapNodes, regionalHeatmap, loading } = useSharedRegionalReports();
  const [viewMode, setViewMode] = useState<'summary' | 'map'>('summary');
  const [pickedStore, setSelectedStore] = useState<StoreMapNode | null>(null);

  const regionCards = useMemo(() => {
    return REGIONS_ORDER.map((reg) => {
      let totalReports = 0;
      let moodSum = 0;
      let riskSum = 0;
      let topProblem = 'General Feedback';
      let topDepartment = 'Store Operations';
      let maxRisk = -1;

      regionalHeatmap.forEach((row) => {
        const cell = row.cells[reg.id];
        if (!cell) return;
        totalReports += cell.volume;
        moodSum += cell.sentiment;
        riskSum += cell.riskScore;
        if (cell.riskScore > maxRisk) {
          maxRisk = cell.riskScore;
          topProblem = row.theme;
          topDepartment = row.department;
        }
      });

      const count = Math.max(1, regionalHeatmap.length);
      const avgMood = Math.round(moodSum / count);
      const avgRisk = Math.round(riskSum / count);
      const status =
        maxRisk >= 80
          ? { label: 'Needs Attention', badgeClass: 'bg-[#B83B33]/12 text-[#B83B33] border-[#B83B33]/30', barColor: '#B83B33' }
          : maxRisk >= 65
            ? { label: 'Watch Closely', badgeClass: 'bg-[#B86A1B]/12 text-[#B86A1B] border-[#B86A1B]/30', barColor: '#B86A1B' }
            : { label: 'Doing Well', badgeClass: 'bg-[#2E6F40]/12 text-[#2E6F40] border-[#2E6F40]/30', barColor: '#2E6F40' };

      const storeCount = storeMapNodes.filter((s) => s.region === reg.id).length;

      return {
        id: reg.id,
        label: reg.label,
        totalReports,
        avgMood,
        avgRisk,
        maxRisk,
        topProblem,
        topDepartment,
        storeCount,
        status,
      };
    });
  }, [regionalHeatmap, storeMapNodes]);

  if (loading || storeMapNodes.length === 0) {
    return (
      <section className="surface-panel rounded-xl p-6 text-xs text-[#5A604D]">
        {loading ? 'Loading regional store summary...' : 'Regional store summary unavailable.'}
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

  const spotlightRegion =
    (selectedRegion !== 'all'
      ? regionCards.find((r) => r.id === selectedRegion)
      : [...regionCards].sort((a, b) => b.maxRisk - a.maxRisk)[0]) ?? regionCards[0];

  return (
    <section className="surface-panel rounded-xl overflow-hidden">
      {/* Header */}
      <div className="px-6 py-4 border-b border-[#DCE2C4] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#303329] tracking-tight">
            Which Regions Need Help Most?
          </h2>
          <p className="text-xs text-[#5A604D] mt-0.5">
            Click a region card to filter your view, or switch to the Store Map to inspect individual stores.
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-[#F1E8C7] border border-[#DCE2C4] rounded-lg self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setViewMode('summary')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              viewMode === 'summary'
                ? 'bg-[#343D25] text-[#FAF7EC]'
                : 'text-[#5A604D] hover:text-[#303329]'
            }`}
          >
            Region Summary
          </button>
          <button
            type="button"
            onClick={() => setViewMode('map')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              viewMode === 'map'
                ? 'bg-[#343D25] text-[#FAF7EC]'
                : 'text-[#5A604D] hover:text-[#303329]'
            }`}
          >
            Store Map
          </button>
        </div>
      </div>

      {viewMode === 'summary' ? (
        <div className="p-6 space-y-6">
          {/* 5 Simple Regional Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            {regionCards.map((reg) => {
              const isSelected = selectedRegion === reg.id;
              const isDimmed = selectedRegion !== 'all' && !isSelected;

              return (
                <button
                  key={reg.id}
                  type="button"
                  onClick={() => onSelectRegion(isSelected ? 'all' : reg.id)}
                  className={`text-left rounded-xl p-4 border transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                    isSelected
                      ? 'bg-[#DCE2C4]/65 border-[#343D25] shadow-sm'
                      : 'bg-[#F1E8C7]/55 border-[#DCE2C4] hover:border-[#9CA764]'
                  } ${isDimmed ? 'opacity-55 hover:opacity-100' : ''}`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#303329]">{reg.label}</span>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${reg.status.badgeClass}`}
                      >
                        {reg.status.label}
                      </span>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-[11px] text-[#5A604D] mb-1">
                        <span>Customer Mood</span>
                        <span className="font-mono font-semibold text-[#303329]">{reg.avgMood}/100</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-[#DCE2C4] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${reg.avgMood}%`,
                            backgroundColor: reg.avgMood >= 60 ? '#2E6F40' : reg.avgMood >= 50 ? '#9CA764' : '#B86A1B',
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-[#DCE2C4] space-y-1">
                    <div className="text-[11px] text-[#5A604D]">Top Problem</div>
                    <div className="text-xs font-semibold text-[#303329] line-clamp-1">
                      {reg.topProblem}
                    </div>
                    <div className="text-[11px] font-mono text-[#5A604D] pt-0.5">
                      {reg.totalReports.toLocaleString('en-IN')} reports · {reg.topDepartment}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Simple Visual Chart + Easy Action Spotlight */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Clean Bar Chart: Reports per Region */}
            <div className="lg:col-span-7 bg-[#F1E8C7]/45 border border-[#DCE2C4] rounded-xl p-5 flex flex-col justify-between">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h3 className="text-sm font-semibold text-[#303329]">
                    Total Feedback Reports by Region
                  </h3>
                  <p className="text-xs text-[#5A604D]">
                    Taller bars show regions receiving more customer and staff reports.
                  </p>
                </div>
                {selectedRegion !== 'all' && (
                  <button
                    type="button"
                    onClick={() => onSelectRegion('all')}
                    className="text-xs font-semibold text-[#343D25] hover:text-[#20251C] cursor-pointer"
                  >
                    Show All Regions
                  </button>
                )}
              </div>

              <div className="h-[190px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={regionCards} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(48,51,41,0.10)" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: '#303329', fontSize: 11, fontWeight: 600 }}
                      axisLine={{ stroke: '#DCE2C4' }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: '#5A604D', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(val) => [`${val} reports`, 'Total Reports']}
                      contentStyle={{
                        backgroundColor: '#FAF7EC',
                        border: '1px solid #DCE2C4',
                        borderRadius: '10px',
                        fontSize: '12px',
                        color: '#303329',
                      }}
                    />
                    <Bar dataKey="totalReports" radius={[6, 6, 0, 0]} barSize={32}>
                      {regionCards.map((entry) => (
                        <Cell
                          key={entry.id}
                          fill={
                            selectedRegion === entry.id
                              ? '#343D25'
                              : entry.maxRisk >= 80
                                ? '#B83B33'
                                : '#9CA764'
                          }
                          className="cursor-pointer"
                          onClick={() => onSelectRegion(selectedRegion === entry.id ? 'all' : entry.id)}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Region Spotlight + Simple Visual Flow Diagram */}
            <div className="lg:col-span-5 bg-[#FAF7EC] border border-[#DCE2C4] rounded-xl p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#343D25]">
                    {spotlightRegion.maxRisk >= 80 ? (
                      <ShieldAlert className="w-4 h-4 text-[#B83B33]" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-[#2E6F40]" />
                    )}
                    <span>{spotlightRegion.label} Region Focus</span>
                  </div>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${spotlightRegion.status.badgeClass}`}
                  >
                    {spotlightRegion.status.label}
                  </span>
                </div>

                <div>
                  <div className="text-xs text-[#5A604D]">Main Issue to Watch</div>
                  <div className="text-base font-bold text-[#303329] mt-0.5">
                    {spotlightRegion.topProblem}
                  </div>
                  <p className="text-xs text-[#5A604D] mt-1 leading-relaxed">
                    Handled by <strong className="text-[#303329]">{spotlightRegion.topDepartment}</strong> across{' '}
                    <strong className="text-[#303329]">{spotlightRegion.totalReports.toLocaleString('en-IN')}</strong>{' '}
                    recent reports.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-[#F1E8C7]/60 border border-[#DCE2C4] flex flex-col items-center gap-1.5">
                  <RegionalMiniDiagram />
                  <span className="text-[11px] text-[#5A604D]">
                    Store feedback is grouped and routed to the right team automatically.
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={onNavigateToEmerging}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#20251C] bg-[#9CA764] hover:bg-[#8E9A57] rounded-lg transition-colors cursor-pointer"
              >
                <span>See Rising Problems</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Interactive India Retail Footprint Store Map */
        <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 relative bg-[#20251C] border border-[#343D25] rounded-xl p-4 min-h-[340px] flex items-center justify-center overflow-hidden">
            <svg
              viewBox="0 0 100 100"
              className="w-full max-w-[400px] h-[320px]"
              role="img"
              aria-label="Interactive regional store risk map across India"
            >
              <path
                d="M39,8 L47,10 L53,16 L51,23 L59,28 L68,31 L77,36 L85,35 L89,40 L82,47 L75,49 L71,56 L62,64 L57,74 L52,86 L46,93 L41,87 L36,75 L31,64 L25,55 L20,47 L23,41 L18,37 L24,31 L30,24 L33,15 Z"
                fill="rgba(156, 167, 100, 0.14)"
                stroke="rgba(241, 232, 199, 0.42)"
                strokeWidth="0.7"
              />
              {[25, 50, 75].map((pos) => (
                <g key={pos}>
                  <line x1={pos} y1="6" x2={pos} y2="94" stroke="rgba(220,226,196,0.08)" strokeWidth="0.3" />
                  <line x1="12" y1={pos} x2="90" y2={pos} stroke="rgba(220,226,196,0.08)" strokeWidth="0.3" />
                </g>
              ))}

              {visibleStores.map((store) => {
                const isSelected = selectedStore.storeId === store.storeId;
                const fill =
                  store.severity === 'Critical'
                    ? '#D96B5C'
                    : store.severity === 'High'
                      ? '#D99B4E'
                      : store.severity === 'Medium'
                        ? '#9CA764'
                        : '#F1E8C7';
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
                        strokeOpacity="0.9"
                      />
                    )}
                    <circle
                      cx={store.x}
                      cy={store.y}
                      r={radius}
                      fill={fill}
                      fillOpacity={isSelected ? 1 : 0.88}
                      stroke="#20251C"
                      strokeWidth="0.6"
                    />
                    <text
                      x={store.x + 4.2}
                      y={store.y + 1.2}
                      fill={isSelected ? '#FAF7EC' : '#DCE2C4'}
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

            <div className="absolute bottom-3 left-4 flex flex-wrap items-center gap-4 text-[11px] text-[#DCE2C4]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#D96B5C]" /> Critical
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#D99B4E]" /> High
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#9CA764]" /> Medium
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#F1E8C7]" /> Low
              </span>
            </div>
          </div>

          {/* Selected Store Card */}
          <div className="lg:col-span-5 flex flex-col justify-between bg-[#F1E8C7]/65 border border-[#DCE2C4] rounded-xl p-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-[#343D25]">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{selectedStore.storeId}</span>
                </div>
                <SeverityText severity={selectedStore.severity} />
              </div>

              <h3 className="text-lg font-semibold text-[#303329] mt-2">{selectedStore.name}</h3>
              <p className="text-xs text-[#5A604D] mt-0.5 capitalize">
                {selectedStore.city} · {selectedStore.region} Region
              </p>

              <div className="grid grid-cols-3 gap-3 mt-5 pt-4 border-t border-[#DCE2C4]">
                <div>
                  <div className="text-[11px] text-[#5A604D]">Messages (7d)</div>
                  <div className="text-base font-semibold font-mono tabular-nums text-[#303329] mt-0.5">
                    {selectedStore.feedbackCount}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#5A604D]">Customer Mood</div>
                  <div className="text-base font-semibold font-mono tabular-nums text-[#343D25] mt-0.5">
                    {selectedStore.sentimentScore}/100
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#5A604D]">2-Week Outlook</div>
                  <div
                    className={`text-base font-semibold font-mono tabular-nums mt-0.5 ${
                      selectedStore.predictedRiskDelta > 20 ? 'text-[#B83B33]' : 'text-[#2E6F40]'
                    }`}
                  >
                    {selectedStore.predictedRiskDelta > 0 ? '+' : ''}
                    {selectedStore.predictedRiskDelta}%
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-[#DCE2C4] space-y-2">
                <div className="text-[11px] text-[#5A604D]">Main Store Problem</div>
                <div className="text-sm font-medium text-[#303329] flex items-start gap-2">
                  <Flame className="w-4 h-4 text-[#B83B33] shrink-0 mt-0.5" />
                  <span>{selectedStore.topIssue}</span>
                </div>
                <div className="text-xs text-[#5A604D] flex items-center gap-1.5 pt-1">
                  <TrendingUp className="w-3.5 h-3.5 text-[#343D25]" />
                  <span>
                    {selectedStore.emergingCount > 0
                      ? `${selectedStore.emergingCount} problem growing fast at this store`
                      : 'No fast-growing problem at this store'}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-[#DCE2C4] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onSelectRegion(selectedStore.region)}
                className="text-xs font-medium text-[#5A604D] hover:text-[#303329] transition-colors cursor-pointer"
              >
                Show only {selectedStore.region} region
              </button>
              <button
                type="button"
                onClick={onNavigateToEmerging}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#20251C] bg-[#9CA764] hover:bg-[#8E9A57] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>View Rising Problems</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
