import { Calendar, Download, Globe, Menu } from 'lucide-react';
import { REGION_LABELS } from '../../data/mockIntelligenceData';
import { DateRangeId, NavPageId, RegionId } from '../../types/intelligence';

interface HeaderProps {
  activePage: NavPageId;
  region: RegionId;
  onRegionChange: (r: RegionId) => void;
  dateRange: DateRangeId;
  onDateRangeChange: (d: DateRangeId) => void;
  lastUpdated: string;
  onExportReport: () => void;
  onOpenMobileMenu: () => void;
}

const PAGE_TITLES: Record<NavPageId, { title: string; subtitle: string }> = {
  overview: {
    title: 'Good morning, Ananya',
    subtitle: 'Weekly Intelligence Overview · Head Office Command Center',
  },
  feedback: {
    title: 'Feedback Intelligence',
    subtitle: 'Multilingual ingestion across Online Reviews, App Ratings, Staff WhatsApp & Call Centre',
  },
  issues: {
    title: 'Issue Explorer',
    subtitle: '28 operational issue categories mapped to store spread, severity & owning departments',
  },
  emerging: {
    title: 'Emerging Alerts',
    subtitle: 'Early-warning velocity radar surfacing low-volume, high-acceleration store anomalies',
  },
  regional: {
    title: 'Regional Reports',
    subtitle: 'Weekly one-page executive intelligence briefs across Indian retail regions',
  },
  actions: {
    title: 'Action Center',
    subtitle: 'Policy-governed issue routing, mandatory escalations & department remediation tracking',
  },
  performance: {
    title: 'Performance & Accuracy',
    subtitle: 'Offline labeled evaluation benchmark vs. illustrative operational demo metrics',
  },
  settings: {
    title: 'Settings & Configuration',
    subtitle: 'Store master registry, taxonomy ownership, severity rules & multilingual normalization',
  },
};

export function Header({
  activePage,
  region,
  onRegionChange,
  dateRange,
  onDateRangeChange,
  lastUpdated,
  onExportReport,
  onOpenMobileMenu,
}: HeaderProps) {
  const { title, subtitle } = PAGE_TITLES[activePage];

  return (
    <header className="sticky top-0 z-20 glass-header border-b border-white/8 no-print">
      <div className="px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3.5">
        {/* Left: Mobile trigger + Editorial Page Heading */}
        <div className="flex items-start gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="lg:hidden mt-0.5 p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/8 shrink-0"
            aria-label="Open navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold text-white tracking-tight truncate">
              {title}
            </h1>
            <p className="text-xs text-slate-400 mt-0.5 truncate">{subtitle}</p>
          </div>
        </div>

        {/* Right: Context Controls & Primary Export Action */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {/* Region Selector */}
          <label className="relative inline-flex items-center">
            <Globe className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" aria-hidden="true" />
            <span className="sr-only">Filter by region</span>
            <select
              value={region}
              onChange={(e) => onRegionChange(e.target.value as RegionId)}
              className="pl-8 pr-7 py-2 text-xs font-medium text-slate-100 bg-[#121A30] border border-white/10 hover:border-white/20 rounded-lg focus:outline-none focus:border-[#9275FF] cursor-pointer appearance-none"
            >
              {(Object.keys(REGION_LABELS) as RegionId[]).map((key) => (
                <option key={key} value={key} className="bg-[#0F162A] text-slate-100">
                  {REGION_LABELS[key]}
                </option>
              ))}
            </select>
          </label>

          {/* Date Range Selector */}
          <label className="relative inline-flex items-center">
            <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" aria-hidden="true" />
            <span className="sr-only">Select date range</span>
            <select
              value={dateRange}
              onChange={(e) => onDateRangeChange(e.target.value as DateRangeId)}
              className="pl-8 pr-7 py-2 text-xs font-medium text-slate-100 bg-[#121A30] border border-white/10 hover:border-white/20 rounded-lg focus:outline-none focus:border-[#9275FF] cursor-pointer appearance-none"
            >
              <option value="7d" className="bg-[#0F162A]">Last 7 Days (W47)</option>
              <option value="14d" className="bg-[#0F162A]">Last 14 Days</option>
              <option value="30d" className="bg-[#0F162A]">Last 30 Days</option>
              <option value="qtr" className="bg-[#0F162A]">Q4 FY26 Quarter</option>
            </select>
          </label>

          {/* Timestamp */}
          <div className="hidden sm:block text-[11px] font-mono tabular-nums text-slate-400 px-2 whitespace-nowrap">
            Updated {lastUpdated}
          </div>

          {/* Primary Action: Export Report */}
          <button
            type="button"
            onClick={onExportReport}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#0B1020] bg-[#42D9E8] hover:bg-[#5BE3F0] rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-white"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export Report</span>
          </button>
        </div>
      </div>
    </header>
  );
}
