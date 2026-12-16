import { Calendar, ChevronDown, Download, Globe, LogOut, Menu, Settings, User } from 'lucide-react';
import { useState } from 'react';
import { DateRangeId, NavPageId, RegionId } from '../../types/intelligence';

const REGION_OPTIONS: Record<RegionId, string> = {
  all: 'All Regions (60 Stores)',
  south: 'South Region (14 Stores)',
  west: 'West Region (13 Stores)',
  north: 'North Region (13 Stores)',
  east: 'East Region (9 Stores)',
  central: 'Central Region (11 Stores)',
};

interface HeaderProps {
  activePage: NavPageId;
  region: RegionId;
  onRegionChange: (r: RegionId) => void;
  dateRange: DateRangeId;
  onDateRangeChange: (d: DateRangeId) => void;
  lastUpdated: string;
  onExportReport: () => void;
  onOpenMobileMenu: () => void;
  userName: string;
  userEmail: string;
  onOpenProfile: () => void;
  onOpenSettings: () => void;
  onLogout: () => void;
}

const PAGE_TITLES: Record<NavPageId, { title: string; subtitle: string }> = {
  overview: {
    title: 'Overview',
    subtitle: 'See what customers and staff are reporting across 60 stores, test the AI live, and track key trends.',
  },
  feedback: {
    title: 'Customer Feedback',
    subtitle: 'Read real reviews, app comments, staff notes, and call transcripts with AI-predicted labels.',
  },
  issues: {
    title: 'Problem Categories',
    subtitle: 'Browse all 30 problem types ranked by report count, affected stores, and responsible team.',
  },
  emerging: {
    title: 'Rising Problems',
    subtitle: 'Spot small store problems that are increasing quickly so teams can fix them early.',
  },
  regional: {
    title: 'Store Reports',
    subtitle: 'View simple weekly summaries, top problems, affected stores, and trend charts for each region.',
  },
  actions: {
    title: 'Take Action',
    subtitle: 'See problems that need fixing, which department owns each task, and what to do next.',
  },
  performance: {
    title: 'AI Performance',
    subtitle: 'Understand how accurate the AI is on offline tests compared to live predictions.',
  },
  settings: {
    title: 'Settings',
    subtitle: 'View all 60 stores, problem categories, safety rules, and team responsibilities.',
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
  userName,
  userEmail,
  onOpenProfile,
  onOpenSettings,
  onLogout,
}: HeaderProps) {
  const { title, subtitle } = PAGE_TITLES[activePage];
  const [profileOpen, setProfileOpen] = useState(false);

  const initials = userName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('') || 'U';

  return (
    <header className="sticky top-0 z-20 glass-header border-b border-[#DCE2C4] no-print">
      <div className="px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3.5">
        {/* Left: Mobile trigger + Editorial Page Heading */}
        <div className="flex items-start gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="lg:hidden mt-0.5 p-2 rounded-lg text-[#303329] hover:bg-[#DCE2C4]/70 shrink-0"
            aria-label="Open navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold text-[#303329] tracking-tight truncate">
              {title}
            </h1>
            <p className="text-xs text-[#5A604D] mt-0.5 truncate">{subtitle}</p>
          </div>
        </div>

        {/* Right: Context Controls & Primary Export Action */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {/* Region Selector */}
          <label className="relative inline-flex items-center">
            <Globe className="w-3.5 h-3.5 text-[#5A604D] absolute left-3 pointer-events-none" aria-hidden="true" />
            <span className="sr-only">Filter by region</span>
            <select
              value={region}
              onChange={(e) => onRegionChange(e.target.value as RegionId)}
              className="pl-8 pr-7 py-2 text-xs font-medium text-[#303329] bg-[#FAF7EC] border border-[#DCE2C4] hover:border-[#9CA764] rounded-lg focus:outline-none focus:border-[#343D25] cursor-pointer appearance-none shadow-2xs"
            >
              {(Object.keys(REGION_OPTIONS) as RegionId[]).map((key) => (
                <option key={key} value={key} className="bg-[#FAF7EC] text-[#303329]">
                  {REGION_OPTIONS[key]}
                </option>
              ))}
            </select>
          </label>

          {/* Date Range Selector */}
          <label className="relative inline-flex items-center">
            <Calendar className="w-3.5 h-3.5 text-[#5A604D] absolute left-3 pointer-events-none" aria-hidden="true" />
            <span className="sr-only">Select date range</span>
            <select
              value={dateRange}
              onChange={(e) => onDateRangeChange(e.target.value as DateRangeId)}
              className="pl-8 pr-7 py-2 text-xs font-medium text-[#303329] bg-[#FAF7EC] border border-[#DCE2C4] hover:border-[#9CA764] rounded-lg focus:outline-none focus:border-[#343D25] cursor-pointer appearance-none shadow-2xs"
            >
              <option value="7d" className="bg-[#FAF7EC] text-[#303329]">Last 7 Days</option>
              <option value="14d" className="bg-[#FAF7EC] text-[#303329]">Last 14 Days</option>
              <option value="30d" className="bg-[#FAF7EC] text-[#303329]">Last 30 Days</option>
              <option value="qtr" className="bg-[#FAF7EC] text-[#303329]">Last 13 Weeks (Quarter)</option>
            </select>
          </label>

          {/* Timestamp */}
          <div className="hidden sm:block text-[11px] font-mono tabular-nums text-[#5A604D] px-2 whitespace-nowrap">
            Updated {lastUpdated}
          </div>

          {/* Primary Action: Export Report */}
          <button
            type="button"
            onClick={onExportReport}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#20251C] bg-[#9CA764] hover:bg-[#8E9A57] rounded-lg transition-colors whitespace-nowrap shrink-0 shadow-xs focus-visible:outline-2 focus-visible:outline-[#343D25]"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export Report</span>
          </button>

          {/* Profile Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setProfileOpen((v) => !v)}
              aria-expanded={profileOpen}
              aria-label="Open profile menu"
              className="inline-flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-lg bg-[#FAF7EC] border border-[#DCE2C4] hover:border-[#9CA764] text-xs text-[#303329] transition-colors shadow-2xs"
            >
              <span className="w-6 h-6 rounded-md bg-[#343D25] text-[#FAF7EC] font-bold text-[11px] flex items-center justify-center shrink-0">
                {initials}
              </span>
              <span className="hidden md:inline max-w-[110px] truncate font-medium">{userName}</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#5A604D]" />
            </button>

            {profileOpen && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setProfileOpen(false)}
                  aria-hidden="true"
                />
                <div className="absolute right-0 mt-2 w-64 bg-[#FAF7EC] border border-[#DCE2C4] rounded-xl shadow-2xl z-40 overflow-hidden text-[#303329]">
                  <div className="px-4 py-3 border-b border-[#DCE2C4] bg-[#F1E8C7]/50">
                    <div className="text-xs font-semibold text-[#303329] truncate">{userName}</div>
                    <div className="text-[11px] text-[#5A604D] truncate mt-0.5">{userEmail}</div>
                  </div>
                  <div className="p-1.5 space-y-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        onOpenProfile();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[#303329] hover:bg-[#DCE2C4]/60 text-left transition-colors"
                    >
                      <User className="w-3.5 h-3.5 text-[#343D25]" />
                      <span>Profile</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        onOpenSettings();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[#303329] hover:bg-[#DCE2C4]/60 text-left transition-colors"
                    >
                      <Settings className="w-3.5 h-3.5 text-[#6C7838]" />
                      <span>Account Settings</span>
                    </button>
                    <div className="my-1 border-t border-[#DCE2C4]" />
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        onLogout();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[#B83B33] hover:bg-[#B83B33]/10 text-left transition-colors"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Logout</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
