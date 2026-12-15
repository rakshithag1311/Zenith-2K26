import {
  Activity,
  BarChart3,
  Bell,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Compass,
  FileBarChart2,
  GitPullRequest,
  LayoutDashboard,
  LogOut,
  MessageSquareText,
  Radar,
  Settings,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { NavPageId, NotificationItem } from '../../types/intelligence';
import { SeverityText } from '../ui/SeverityText';

interface SidebarProps {
  activePage: NavPageId;
  onSelectPage: (page: NavPageId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  emergingCount: number;
  openActionCount: number;
  notifications: NotificationItem[];
  onMarkNotificationRead: (id: string) => void;
  onMarkAllRead: () => void;
  userName: string;
  userEmail: string;
  onOpenProfile: () => void;
  onLogout: () => void;
}

const NAV_ITEMS: { id: NavPageId; label: string; Icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', Icon: LayoutDashboard },
  { id: 'feedback', label: 'Customer Feedback', Icon: MessageSquareText },
  { id: 'issues', label: 'Problem Categories', Icon: Compass },
  { id: 'emerging', label: 'Rising Problems', Icon: Radar },
  { id: 'regional', label: 'Store Reports', Icon: FileBarChart2 },
  { id: 'actions', label: 'Take Action', Icon: GitPullRequest },
  { id: 'performance', label: 'AI Performance', Icon: BarChart3 },
  { id: 'settings', label: 'Settings', Icon: Settings },
];

export function Sidebar({
  activePage,
  onSelectPage,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  emergingCount,
  openActionCount,
  notifications,
  onMarkNotificationRead,
  onMarkAllRead,
  userName,
  userEmail,
  onOpenProfile,
  onLogout,
}: SidebarProps) {
  const [notifOpen, setNotifOpen] = useState(false);

  const initials = userName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('') || 'U';

  const unreadCount = notifications.filter((n) => n.unread).length;

  const sidebarContent = (isMobile: boolean) => (
    <div className="flex flex-col h-full bg-[#090E1C] border-r border-white/8 select-none">
      {/* Brand Lockup */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-white/8 shrink-0">
        <button
          type="button"
          onClick={() => {
            onSelectPage('overview');
            if (isMobile) onCloseMobile();
          }}
          className="flex items-center gap-3 min-w-0 text-left focus-visible:outline-2 focus-visible:outline-[#9275FF] rounded-lg"
        >
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#9275FF] to-[#42D9E8] flex items-center justify-center shrink-0 shadow-md shadow-[#9275FF]/20">
            <Activity className="w-4.5 h-4.5 text-[#0B1020] stroke-[2.5]" aria-hidden="true" />
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <div className="font-display font-extrabold text-[15px] tracking-tight text-white leading-none whitespace-nowrap">
                PULSEIQ
              </div>
              <div className="text-[11px] text-slate-400 mt-1 truncate">Retail Intelligence</div>
            </div>
          )}
        </button>

        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/6"
            aria-label="Close navigation menu"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/6 transition-colors focus-visible:outline-2 focus-visible:outline-[#9275FF]"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto py-4 px-2.5 space-y-1" aria-label="Main navigation">
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const isActive = activePage === id;
          const countHint =
            id === 'emerging'
              ? emergingCount
              : id === 'actions'
                ? openActionCount
                : null;

          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                onSelectPage(id);
                if (isMobile) onCloseMobile();
              }}
              title={collapsed && !isMobile ? label : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#9275FF] ${
                isActive
                  ? 'bg-[#9275FF]/15 text-white'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04]'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  isActive
                    ? id === 'emerging'
                      ? 'text-[#FF6B7A]'
                      : 'text-[#9275FF]'
                    : 'text-slate-400'
                }`}
                aria-hidden="true"
              />
              {(!collapsed || isMobile) && (
                <>
                  <span className="truncate flex-1 text-left whitespace-nowrap">{label}</span>
                  {countHint !== null && countHint > 0 && (
                    <span
                      className={`font-mono tabular-nums text-[11px] font-semibold ${
                        id === 'emerging' ? 'text-[#FF6B7A]' : 'text-[#42D9E8]'
                      }`}
                    >
                      {countHint}
                    </span>
                  )}
                </>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Executive Profile & Notifications */}
      <div className="relative p-3 border-t border-white/8 shrink-0">
        {notifOpen && (
          <div className="absolute bottom-full left-3 right-3 mb-2 w-72 bg-[#121A30] border border-white/12 rounded-xl shadow-2xl z-50 overflow-hidden">
            <div className="px-4 py-3 border-b border-white/8 flex items-center justify-between">
              <span className="text-xs font-semibold text-white">Recent Alerts</span>
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1 text-[11px] text-[#42D9E8] hover:text-white transition-colors"
              >
                <CheckCheck className="w-3 h-3" />
                <span>Mark all read</span>
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-white/6">
              {notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    onMarkNotificationRead(n.id);
                    onSelectPage(n.targetPage);
                    setNotifOpen(false);
                    if (isMobile) onCloseMobile();
                  }}
                  className={`w-full text-left px-4 py-3 hover:bg-white/[0.04] transition-colors ${
                    n.unread ? 'bg-[#9275FF]/[0.06]' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <SeverityText severity={n.severity} showIcon={false} />
                    <span className="text-[11px] font-mono tabular-nums text-slate-500">{n.time}</span>
                  </div>
                  <div className="text-xs font-medium text-white mt-1">{n.title}</div>
                  <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">{n.detail}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className={`flex items-center ${collapsed && !isMobile ? 'flex-col gap-2.5' : 'justify-between gap-2'}`}>
          <button
            type="button"
            onClick={() => {
              onOpenProfile();
              if (isMobile) onCloseMobile();
            }}
            title="View profile"
            className="flex items-center gap-2.5 min-w-0 text-left hover:bg-white/[0.04] p-1 -m-1 rounded-lg transition-colors"
          >
            <div className="w-9 h-9 rounded-lg bg-[#1D2847] border border-white/12 flex items-center justify-center text-xs font-semibold text-[#42D9E8] shrink-0">
              {initials}
            </div>
            {(!collapsed || isMobile) && (
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate">{userName}</div>
                <div className="text-[11px] text-slate-400 truncate">{userEmail}</div>
              </div>
            )}
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setNotifOpen((v) => !v)}
              className="relative p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/6 transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-[#9275FF]"
              aria-label={`Notifications (${unreadCount} unread)`}
              title="View recent alerts"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[14px] h-[14px] px-1 rounded-full bg-[#FF6B7A] text-[#0B1020] font-mono text-[9px] font-bold flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="p-2 rounded-lg text-[#FF6B7A] hover:bg-[#FF6B7A]/12 transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-[#FF6B7A]"
              aria-label="Logout"
              title="Logout"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {(!collapsed || isMobile) && (
          <button
            type="button"
            onClick={onLogout}
            className="mt-2.5 w-full py-1.5 px-3 rounded-lg bg-[#FF6B7A]/10 hover:bg-[#FF6B7A]/20 border border-[#FF6B7A]/25 text-xs font-semibold text-[#FF6B7A] inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside
        className={`hidden lg:block fixed inset-y-0 left-0 z-30 transition-[width] duration-200 no-print ${
          collapsed ? 'w-[74px]' : 'w-[256px]'
        }`}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex no-print" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-[#050814]/75 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-68 max-w-[82vw] h-full">{sidebarContent(true)}</div>
        </div>
      )}
    </>
  );
}
