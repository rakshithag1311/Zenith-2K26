import type { Session } from '@supabase/supabase-js';
import { CheckCircle2, Loader2, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { LoginPage } from './components/auth/LoginPage';
import { ProfileModal } from './components/auth/ProfileModal';
import { Header } from './components/layout/Header';
import { Sidebar } from './components/layout/Sidebar';
import {
  BusinessOnboardingData,
  WelcomeOnboardingPage,
} from './components/onboarding/WelcomeOnboardingPage';
import { supabase } from './lib/supabaseClient';
import { ActionCenterPage } from './pages/ActionCenterPage';
import { EmergingAlertsPage } from './pages/EmergingAlertsPage';
import { FeedbackIntelligencePage } from './pages/FeedbackIntelligencePage';
import { IssueExplorerPage } from './pages/IssueExplorerPage';
import { OverviewPage } from './pages/OverviewPage';
import { PerformanceAccuracyPage } from './pages/PerformanceAccuracyPage';
import { RegionalReportsPage } from './pages/RegionalReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import {
  clearIntelligenceCache,
  downloadTextFile,
  fetchOverviewMetrics,
  OverviewMetricsResponse,
  useUserDashboard,
} from './services/intelligenceService';
import { ensureUserProfile, updateSupabaseActionStatus } from './services/supabaseDataService';
import {
  ActionItem,
  ActionStatus,
  DateRangeId,
  EmergingAlert,
  IssueCategory,
  NavPageId,
  NotificationItem,
  RegionId,
} from './types/intelligence';

const REGION_NAMES: Record<RegionId, string> = {
  all: 'All Regions (60 Stores)',
  south: 'South Region',
  west: 'West Region',
  north: 'North Region',
  east: 'East Region',
  central: 'Central Region',
};

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authChecking, setAuthChecking] = useState(Boolean(supabase));
  const [profileOpen, setProfileOpen] = useState(false);
  const [onboardingJustCompleted, setOnboardingJustCompleted] = useState<BusinessOnboardingData | null>(null);

  const [activePage, setActivePage] = useState<NavPageId>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [region, setRegion] = useState<RegionId>('all');
  const [dateRange, setDateRange] = useState<DateRangeId>('7d');

  const [metrics, setMetrics] = useState<OverviewMetricsResponse | null>(null);
  const [metricsLoading, setMetricsLoading] = useState(true);
  const activeUserIdRef = useRef<string | null>(null);
  const metricsRef = useRef<OverviewMetricsResponse | null>(null);
  metricsRef.current = metrics;

  const userDashboard = useUserDashboard();
  const [localActionOverrides, setLocalActionOverrides] = useState<Record<string, Partial<ActionItem>>>({});
  const [extraActions, setExtraActions] = useState<ActionItem[]>([]);
  const [escalatedAlertIds, setEscalatedAlertIds] = useState<string[]>([]);
  const [readNotifIds, setReadNotifIds] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!supabase) {
      setAuthChecking(false);
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const initialSession = data.session ?? null;
      activeUserIdRef.current = initialSession?.user?.id ?? null;
      setSession(initialSession);
      setAuthChecking(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      const nextUid = nextSession?.user?.id ?? null;
      const userChanged = nextUid !== activeUserIdRef.current;
      activeUserIdRef.current = nextUid;

      if (userChanged) {
        clearIntelligenceCache();
        setOnboardingJustCompleted(null);
        setLocalActionOverrides({});
        setExtraActions([]);
        setEscalatedAlertIds([]);
        setReadNotifIds(new Set());
        setMetrics(null);
      }

      setSession(nextSession);
      setAuthChecking(false);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3800);
    return () => clearTimeout(t);
  }, [toast]);

  // Sync Supabase profile row cleanly when user signs in and load their initial isolated bundle once
  useEffect(() => {
    let active = true;
    if (!session) {
      clearIntelligenceCache();
      return;
    }

    window.dispatchEvent(new CustomEvent('pulseiq:supabase-updated'));
    ensureUserProfile(session).then((prof) => {
      if (!active) return;
      if (!prof.ok && prof.error) {
        showToast(prof.error);
      }
    });

    return () => {
      active = false;
    };
  }, [session?.user?.id]);

  // Fetch strictly user-isolated overview metrics whenever session, region, dateRange, or user records change
  useEffect(() => {
    let active = true;
    if (!session) return;

    const loadOverview = (showSkeleton: boolean) => {
      if (showSkeleton && !metricsRef.current) {
        setMetricsLoading(true);
      }
      fetchOverviewMetrics(region, dateRange)
        .then((res) => {
          if (!active) return;
          setMetrics(res);
          setMetricsLoading(false);
        })
        .catch((err) => {
          if (!active) return;
          setMetricsLoading(false);
          showToast(err instanceof Error ? err.message : 'Unable to load your overview metrics.');
        });
    };

    loadOverview(true);
    const onBackgroundRefresh = () => loadOverview(false);
    window.addEventListener('pulseiq:supabase-updated', onBackgroundRefresh);
    return () => {
      active = false;
      window.removeEventListener('pulseiq:supabase-updated', onBackgroundRefresh);
    };
  }, [session?.user?.id, region, dateRange]);

  const handleLogout = async () => {
    activeUserIdRef.current = null;
    clearIntelligenceCache();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setProfileOpen(false);
    setOnboardingJustCompleted(null);
    setSession(null);
    setMetrics(null);
    setLocalActionOverrides({});
    setExtraActions([]);
    setActivePage('overview');
  };

  const actionItems = useMemo(() => {
    const merged = [...extraActions, ...userDashboard.actionItems];
    return merged.map((item) =>
      localActionOverrides[item.id] ? { ...item, ...localActionOverrides[item.id] } : item
    );
  }, [extraActions, userDashboard.actionItems, localActionOverrides]);

  const notifications: NotificationItem[] = useMemo(() => {
    return userDashboard.emergingAlerts.slice(0, 5).map((a) => ({
      id: `NOTIF-${a.id}`,
      title: `${a.storeId}: ${a.issueName}`,
      detail: a.escalationRecommendation,
      time: a.firstDetectedDate,
      severity: a.severity,
      targetPage: 'emerging',
      unread: !readNotifIds.has(`NOTIF-${a.id}`),
    }));
  }, [userDashboard.emergingAlerts, readNotifIds]);

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#0B1020] text-slate-200 flex items-center justify-center gap-2.5 text-sm">
        <Loader2 className="w-4 h-4 animate-spin text-[#42D9E8]" />
        <span>Checking authentication session...</span>
      </div>
    );
  }

  if (!session) {
    return <LoginPage />;
  }

  const userEmail = session.user.email ?? 'user@pulseiq.app';
  const meta = session.user.user_metadata ?? {};
  const userName =
    (meta.full_name as string | undefined)?.trim() ||
    (meta.name as string | undefined)?.trim() ||
    userEmail.split('@')[0];
  const authProvider = (session.user.app_metadata?.provider as string | undefined) ?? 'email';

  const isOnboardingComplete = Boolean(meta.onboarding_completed) || Boolean(onboardingJustCompleted);
  if (!isOnboardingComplete) {
    return (
      <WelcomeOnboardingPage
        userName={userName}
        userEmail={userEmail}
        onComplete={(data, goToFeedback) => {
          setOnboardingJustCompleted(data);
          setRegion(data.primaryRegion);
          if (goToFeedback) {
            setActivePage('feedback');
          } else {
            setActivePage('overview');
          }
        }}
      />
    );
  }

  const savedBusinessName = onboardingJustCompleted?.businessName || (meta.business_name as string | undefined);
  const savedBusinessType = onboardingJustCompleted?.businessType || (meta.business_type as string | undefined);
  const savedStoreCount = onboardingJustCompleted?.storeCount || (meta.store_count as string | undefined);
  const businessSummary = savedBusinessName
    ? [savedBusinessName, savedBusinessType, savedStoreCount].filter(Boolean).join(' · ')
    : undefined;

  const handleExportOverviewReport = () => {
    const csvRows = [
      ['PULSEIQ User Workspace Export', userEmail, REGION_NAMES[region], `Range: ${dateRange}`],
      ['Metric', 'Value'],
      ['Total Feedback Read', String(metrics?.totalFeedback ?? 0)],
      ['Problems Found', String(metrics?.issuesDetected ?? 0)],
      ['Urgent Problems', String(metrics?.highSeverityIssues ?? 0)],
      ['Needs Action %', `${metrics?.actionablePct ?? 0}%`],
      ['Rising Problems', String(metrics?.emergingIssues ?? 0)],
      ['Open Tasks', String(metrics?.escalationsThisWeek ?? 0)],
    ];
    const csv = csvRows.map((r) => r.map((v) => `"${v}"`).join(',')).join('\n');
    downloadTextFile(`PULSEIQ_my_workspace_${region}_${dateRange}.csv`, csv, 'text/csv;charset=utf-8');
    showToast(`Exported your workspace report (${REGION_NAMES[region]}).`);
  };

  const handleEscalateEmergingAlert = (alert: EmergingAlert) => {
    if (escalatedAlertIds.includes(alert.id)) return;
    setEscalatedAlertIds((prev) => [...prev, alert.id]);

    const newId = `LOCAL-${Date.now()}`;
    const newAction: ActionItem = {
      id: newId,
      issueTitle: alert.issueName,
      description: alert.escalationRecommendation,
      storeId: alert.storeId,
      storeName: alert.storeName,
      region: alert.region,
      severity: alert.severity,
      department: alert.suggestedDepartment,
      assignedOwner: `${alert.suggestedDepartment} Lead`,
      escalationStatus: alert.policyFlag ? 'Mandatory Escalation' : 'Escalated',
      status: 'New',
      createdAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
      updatedAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
      confidence: Math.round(alert.anomalyScore),
      verified: true,
      policyFlag: alert.policyFlag,
      evidenceCount: alert.evidenceSnippets.length,
      evidenceSummary: alert.evidenceSnippets.map((e) => `${e.channel}: ${e.normalized}`),
      recommendedAction: alert.escalationRecommendation,
    };
    setExtraActions((prev) => [newAction, ...prev]);
    showToast(`Added ${alert.storeId} (${alert.issueName}) to Take Action.`);
  };

  const handleRouteIssueCategory = (issue: IssueCategory) => {
    const newId = `LOCAL-${Date.now()}`;
    const leadStore = issue.sampleStoreIds[0] ?? 'STORE';
    const newAction: ActionItem = {
      id: newId,
      issueTitle: issue.name,
      description: `Routed from Problem Categories (${issue.reports} report(s) in your workspace).`,
      storeId: leadStore,
      storeName: `Store ${leadStore}`,
      region: 'south',
      severity: issue.severity,
      department: issue.department,
      assignedOwner: `${issue.department} Lead`,
      escalationStatus: issue.policyMandatoryHigh ? 'Mandatory Escalation' : 'Standard Queue',
      status: 'New',
      createdAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
      updatedAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
      confidence: issue.actionabilityPct,
      verified: true,
      policyFlag: issue.policyMandatoryHigh ? 'Hygiene' : null,
      evidenceCount: issue.evidenceQuotes.length,
      evidenceSummary: issue.evidenceQuotes.map((q) => `${q.storeId} · ${q.channel}: "${q.quote}"`),
      recommendedAction: `Review with ${issue.department} team.`,
    };
    setExtraActions((prev) => [newAction, ...prev]);
    showToast(`Added ${issue.name} to Take Action.`);
    setActivePage('actions');
  };

  const isSupabaseBacked = (id: string) => userDashboard.actionItems.some((a) => a.id === id);

  const handleAssignOwner = (id: string, owner: string) => {
    const item = actionItems.find((a) => a.id === id);
    const nextStatus: ActionStatus =
      owner !== 'Unassigned' && item?.status === 'New' ? 'Assigned' : item?.status ?? 'New';

    setLocalActionOverrides((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        assignedOwner: owner,
        status: nextStatus,
        updatedAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
      },
    }));

    if (isSupabaseBacked(id)) {
      void updateSupabaseActionStatus(id, nextStatus).then((res) => {
        if (!res.ok && res.error) showToast(res.error);
      });
    }
    showToast(`Updated owner to ${owner}.`);
  };

  const handleEscalateAction = (id: string) => {
    const item = actionItems.find((a) => a.id === id);
    if (!item || !item.verified) return;
    setLocalActionOverrides((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        escalationStatus: 'Escalated',
        severity: item.severity === 'Low' || item.severity === 'Medium' ? 'High' : item.severity,
        updatedAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
      },
    }));
    showToast(`Escalated task to department leadership.`);
  };

  const handleMarkReviewed = (id: string) => {
    const item = actionItems.find((a) => a.id === id);
    const targetStatus: ActionStatus = item?.status === 'New' ? 'Under Review' : item?.status ?? 'Under Review';

    setLocalActionOverrides((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        reviewedBy: userName,
        status: targetStatus,
        updatedAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
      },
    }));

    if (isSupabaseBacked(id)) {
      void updateSupabaseActionStatus(id, targetStatus).then((res) => {
        if (res.ok) {
          showToast('Saved review status to Supabase.');
          window.dispatchEvent(new CustomEvent('pulseiq:supabase-updated'));
        } else if (res.error) {
          showToast(res.error);
        }
      });
    } else {
      showToast(`Marked as reviewed by ${userName}.`);
    }
  };

  const handleUpdateStatus = (id: string, status: ActionStatus) => {
    setLocalActionOverrides((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        status,
        updatedAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
      },
    }));

    if (isSupabaseBacked(id)) {
      void updateSupabaseActionStatus(id, status).then((res) => {
        if (res.ok) {
          showToast(`Saved status "${status}" to Supabase.`);
          window.dispatchEvent(new CustomEvent('pulseiq:supabase-updated'));
        } else if (res.error) {
          showToast(res.error);
        }
      });
    } else {
      showToast(`Updated task status to ${status}.`);
    }
  };

  const openActionCount = actionItems.filter(
    (a) => a.status !== 'Resolved' && a.status !== 'Rejected'
  ).length;

  return (
    <div className="min-h-screen bg-[#0B1020] text-[#E6ECF8]">
      <Sidebar
        activePage={activePage}
        onSelectPage={setActivePage}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        emergingCount={userDashboard.emergingAlerts.length}
        openActionCount={openActionCount}
        notifications={notifications}
        userName={userName}
        userEmail={userEmail}
        onOpenProfile={() => setProfileOpen(true)}
        onLogout={() => void handleLogout()}
        onMarkNotificationRead={(id) =>
          setReadNotifIds((prev) => new Set(prev).add(id))
        }
        onMarkAllRead={() =>
          setReadNotifIds(new Set(notifications.map((n) => n.id)))
        }
      />

      {/* Main Content Area */}
      <div
        className={`transition-[margin] duration-200 min-h-screen flex flex-col ${
          sidebarCollapsed ? 'lg:ml-[74px]' : 'lg:ml-[256px]'
        }`}
      >
        <Header
          activePage={activePage}
          region={region}
          onRegionChange={setRegion}
          dateRange={dateRange}
          onDateRangeChange={setDateRange}
          lastUpdated="Live Supabase"
          onExportReport={handleExportOverviewReport}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          userName={userName}
          userEmail={userEmail}
          onOpenProfile={() => setProfileOpen(true)}
          onOpenSettings={() => setActivePage('settings')}
          onLogout={() => void handleLogout()}
        />

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1600px] w-full mx-auto">
          {activePage === 'overview' && (
            <OverviewPage
              metrics={metrics}
              loading={metricsLoading}
              region={region}
              userName={userName}
              businessSummary={businessSummary}
              onSelectRegion={setRegion}
              onNavigate={setActivePage}
            />
          )}

          {activePage === 'feedback' && (
            <FeedbackIntelligencePage globalRegion={region} />
          )}

          {activePage === 'issues' && (
            <IssueExplorerPage
              onRouteIssueToAction={handleRouteIssueCategory}
              onNavigateOverview={() => setActivePage('overview')}
            />
          )}

          {activePage === 'emerging' && (
            <EmergingAlertsPage
              globalRegion={region}
              escalatedAlertIds={escalatedAlertIds}
              onEscalateAlert={handleEscalateEmergingAlert}
              onNavigateOverview={() => setActivePage('overview')}
            />
          )}

          {activePage === 'regional' && (
            <RegionalReportsPage globalRegion={region} onNotify={showToast} />
          )}

          {activePage === 'actions' && (
            <ActionCenterPage
              globalRegion={region}
              items={actionItems}
              loading={userDashboard.bundleLoading}
              onAssignOwner={handleAssignOwner}
              onEscalate={handleEscalateAction}
              onMarkReviewed={handleMarkReviewed}
              onUpdateStatus={handleUpdateStatus}
              onNavigateOverview={() => setActivePage('overview')}
            />
          )}

          {activePage === 'performance' && <PerformanceAccuracyPage />}

          {activePage === 'settings' && <SettingsPage onNotify={showToast} />}
        </main>
      </div>

      {/* Profile Details Modal */}
      <ProfileModal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        userName={userName}
        userEmail={userEmail}
        provider={authProvider}
        onOpenSettings={() => setActivePage('settings')}
        onLogout={() => void handleLogout()}
      />

      {/* Action Confirmation Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-md bg-[#141D35] border border-[#42D9E8]/35 text-slate-100 px-4 py-3 rounded-xl shadow-2xl flex items-center gap-3 text-xs no-print"
        >
          <CheckCircle2 className="w-4 h-4 text-[#42D9E8] shrink-0" />
          <span className="leading-snug">{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-slate-400 hover:text-white ml-1 shrink-0"
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
