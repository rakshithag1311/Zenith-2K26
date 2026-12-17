import {
  Activity,
  BarChart3,
  Bell,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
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
import { NavPageId, NotificationItem, UserRole } from '../../types/intelligence';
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
  userRole?: UserRole;
  onOpenProfile: () => void;
  onLogout: () => void;
}

const NAV_ITEMS: { id: NavPageId; label: string; description: string; Icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', description: 'Store summary, quick AI analysis, and workflow', Icon: LayoutDashboard },
  { id: 'feedback', label: 'Customer Feedback', description: 'Submit and browse reviews, app ratings, and call transcripts', Icon: MessageSquareText },
  { id: 'employee-feedback', label: 'Employee Feedback', description: 'Report store shift notes and operational issues', Icon: ClipboardList },
  { id: 'issues', label: 'Problem Categories', description: 'Explore store issues grouped by category and team', Icon: Compass },
  { id: 'emerging', label: 'Rising Problems', description: 'Spot sudden store problem spikes early', Icon: Radar },
  { id: 'regional', label: 'Store Reports', description: 'View weekly summaries across store regions', Icon: FileBarChart2 },
  { id: 'actions', label: 'Take Action', description: 'Assign owners and track resolution tasks', Icon: GitPullRequest },
  { id: 'performance', label: 'AI Performance', description: 'Check AI accuracy and evaluation metrics', Icon: BarChart3 },
  { id: 'settings', label: 'Settings', description: 'Manage stores, routing rules, and languages', Icon: Settings },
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
  userRole = 'manager',
  onOpenProfile,
  onLogout,
}: SidebarProps) {
  const [notifOpen, setNotifOpen] = useState(false);

  const visibleNavItems = NAV_ITEMS.filter((item) => {
    if (userRole === 'customer') return item.id === 'feedback';
    if (userRole === 'employee') return item.id === 'employee-feedback' || item.id === 'actions';
    return true;
  });

  const initials = userName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('') || 'U';

  const unreadCount = notifications.filter((n) => n.unread).length;

  const sidebarContent = (isMobile: boolean) => (
    <div className="flex flex-col h-full bg-[#343D25] border-r border-[#20251C]/30 select-none text-[#FAF7EC]">
      {/* Brand Lockup */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-[#DCE2C4]/15 shrink-0">
        <button
          type="button"
          onClick={() => {
            onSelectPage('overview');
            if (isMobile) onCloseMobile();
          }}
          className="flex items-center gap-3 min-w-0 text-left focus-visible:outline-2 focus-visible:outline-[#9CA764] rounded-lg"
        >
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#F1E8C7] to-[#9CA764] flex items-center justify-center shrink-0 shadow-md shadow-black/20">
            <Activity className="w-4.5 h-4.5 text-[#20251C] stroke-[2.5]" aria-hidden="true" />
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <div className="font-display font-extrabold text-[15px] tracking-tight text-[#FAF7EC] leading-none whitespace-nowrap">
                PULSEIQ
              </div>
              <div className="text-[11px] text-[#DCE2C4] mt-1 truncate">Retail Intelligence</div>
            </div>
          )}
        </button>

        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            className="p-2 rounded-lg text-[#DCE2C4] hover:text-[#FAF7EC] hover:bg-[#FAF7EC]/10"
            aria-label="Close navigation menu"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="p-1.5 rounded-lg text-[#DCE2C4] hover:text-[#FAF7EC] hover:bg-[#FAF7EC]/10 transition-colors focus-visible:outline-2 focus-visible:outline-[#9CA764]"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto py-4 px-2.5 space-y-1" aria-label="Main navigation">
        {visibleNavItems.map(({ id, label, description, Icon }) => {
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
              title={collapsed && !isMobile ? `${label} — ${description}` : description}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] font-medium transition-all focus-visible:outline-2 focus-visible:outline-[#F1E8C7] ${
                isActive
                  ? 'bg-[#9CA764] text-[#20251C] font-semibold shadow-sm'
                  : 'text-[#DCE2C4] hover:text-[#FAF7EC] hover:bg-[#FAF7EC]/10'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  isActive
                    ? 'text-[#20251C]'
                    : id === 'emerging'
                      ? 'text-[#F1E8C7]'
                      : 'text-[#DCE2C4]'
                }`}
                aria-hidden="true"
              />
              {(!collapsed || isMobile) && (
                <>
                  <span className="truncate flex-1 text-left whitespace-nowrap">{label}</span>
                  {countHint !== null && countHint > 0 && (
                    <span
                      className={`font-mono tabular-nums text-[11px] font-semibold px-1.5 py-0.5 rounded-md ${
                        isActive
                          ? 'bg-[#20251C]/15 text-[#20251C]'
                          : id === 'emerging'
                            ? 'bg-[#B83B33]/35 text-[#FAF7EC]'
                            : 'bg-[#9CA764]/25 text-[#F1E8C7]'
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
      <div className="relative p-3 border-t border-[#DCE2C4]/15 bg-[#20251C]/45 shrink-0">
        {notifOpen && (
          <div className="absolute bottom-full left-3 right-3 mb-2 w-72 bg-[#FAF7EC] border border-[#DCE2C4] rounded-xl shadow-2xl z-50 overflow-hidden text-[#303329]">
            <div className="px-4 py-3 border-b border-[#DCE2C4] bg-[#F1E8C7]/60 flex items-center justify-between">
              <span className="text-xs font-semibold text-[#303329]">Recent Alerts</span>
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#343D25] hover:text-[#20251C] transition-colors"
              >
                <CheckCheck className="w-3 h-3" />
                <span>Mark all read</span>
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-[#DCE2C4]">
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
                  className={`w-full text-left px-4 py-3 hover:bg-[#F1E8C7]/60 transition-colors ${
                    n.unread ? 'bg-[#DCE2C4]/35' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <SeverityText severity={n.severity} showIcon={false} />
                    <span className="text-[11px] font-mono tabular-nums text-[#5A604D]">{n.time}</span>
                  </div>
                  <div className="text-xs font-medium text-[#303329] mt-1">{n.title}</div>
                  <p className="text-[11px] text-[#5A604D] mt-0.5 line-clamp-2">{n.detail}</p>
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
            className="flex items-center gap-2.5 min-w-0 text-left hover:bg-[#FAF7EC]/10 p-1 -m-1 rounded-lg transition-colors"
          >
            <div className="w-9 h-9 rounded-lg bg-[#9CA764] border border-[#F1E8C7]/30 flex items-center justify-center text-xs font-bold text-[#20251C] shrink-0">
              {initials}
            </div>
            {(!collapsed || isMobile) && (
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#FAF7EC] truncate">{userName}</div>
                <div className="text-[11px] text-[#DCE2C4] truncate">{userEmail}</div>
              </div>
            )}
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setNotifOpen((v) => !v)}
              className="relative p-2 rounded-lg text-[#DCE2C4] hover:text-[#FAF7EC] hover:bg-[#FAF7EC]/10 transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-[#9CA764]"
              aria-label={`Notifications (${unreadCount} unread)`}
              title="View recent alerts"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[14px] h-[14px] px-1 rounded-full bg-[#F1E8C7] text-[#20251C] font-mono text-[9px] font-bold flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="p-2 rounded-lg text-[#F1E8C7] hover:bg-[#B83B33]/30 transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-[#F1E8C7]"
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
            className="mt-2.5 w-full py-1.5 px-3 rounded-lg bg-[#FAF7EC]/10 hover:bg-[#B83B33]/35 border border-[#DCE2C4]/20 text-xs font-semibold text-[#F1E8C7] inline-flex items-center justify-center gap-1.5 transition-colors"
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
            className="fixed inset-0 bg-[#20251C]/70 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-68 max-w-[82vw] h-full">{sidebarContent(true)}</div>
        </div>
      )}
    </>
  );
}
