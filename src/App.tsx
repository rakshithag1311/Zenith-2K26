import type { Session } from '@supabase/supabase-js';
import { CheckCircle2, Loader2, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CustomerPublicFeedbackPage } from './components/auth/CustomerPublicFeedbackPage';
import { EntryPortalPage } from './components/auth/EntryPortalPage';
import { LoginPage } from './components/auth/LoginPage';
import { ProfileModal } from './components/auth/ProfileModal';
import { LandingPage } from './components/landing/LandingPage';
import { Header } from './components/layout/Header';
import { Sidebar } from './components/layout/Sidebar';
import {
  BusinessOnboardingData,
  WelcomeOnboardingPage,
} from './components/onboarding/WelcomeOnboardingPage';
import { supabase } from './lib/supabaseClient';
import { ActionCenterPage } from './pages/ActionCenterPage';
import { EmergingAlertsPage } from './pages/EmergingAlertsPage';
import { EmployeeFeedbackPage } from './pages/EmployeeFeedbackPage';
import { IssueExplorerPage } from './pages/IssueExplorerPage';
import { OverviewPage } from './pages/OverviewPage';
import { PerformanceAccuracyPage } from './pages/PerformanceAccuracyPage';
import { RegionalReportsPage } from './pages/RegionalReportsPage';
import { SettingsPage, SettingsTab } from './pages/SettingsPage';
import { TestMLPredictionPanel } from './components/overview/TestMLPredictionPanel';
import {
  clearIntelligenceCache,
  downloadTextFile,
  fetchAuthRole,
  fetchOverviewMetrics,
  OverviewMetricsResponse,
  useUserDashboard,
} from './services/intelligenceService';
import {
  createManualTaskInSupabase,
  ensureUserProfile,
  hasLocalOnboardingFlag,
  markOnboardingComplete,
  updateSupabaseActionStatus,
} from './services/supabaseDataService';
import {
  ActionItem,
  ActionStatus,
  DateRangeId,
  Department,
  EmergingAlert,
  IssueCategory,
  NavPageId,
  NotificationItem,
  RegionId,
  Severity,
  UserRole,
} from './types/intelligence';

const REGION_NAMES: Record<RegionId, string> = {
  all: 'All Regions (60 Stores)',
  south: 'South Region',
  west: 'West Region',
  north: 'North Region',
  east: 'East Region',
  central: 'Central Region',
};

type UnauthRoute =
  | 'landing'
  | 'portal'
  | 'customer-feedback'
  | 'employee-login'
  | 'login'
  | 'signup';

function readUnauthRouteFromLocation(): UnauthRoute {
  if (typeof window === 'undefined') return 'landing';
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  if (path === '/customer-feedback' || hash === '#/customer-feedback') return 'customer-feedback';
  if (path === '/portal' || hash === '#/portal') return 'portal';
  if (path === '/signup' || hash === '#/signup') return 'signup';
  if (path === '/login' || hash === '#/login') return 'portal';
  return 'landing';
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authChecking, setAuthChecking] = useState(Boolean(supabase));
  const [unauthRoute, setUnauthRoute] = useState<UnauthRoute>(() => readUnauthRouteFromLocation());
  const [profileOpen, setProfileOpen] = useState(false);
  const [onboardingJustCompleted, setOnboardingJustCompleted] = useState<BusinessOnboardingData | null>(null);
  const [profileCheckedUserId, setProfileCheckedUserId] = useState<string | null>(null);
  const [isReturningProfile, setIsReturningProfile] = useState(false);
  const backfilledUsersRef = useRef<Set<string>>(new Set());

  const [activePage, setActivePage] = useState<NavPageId>('overview');
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('departments');
  const [userRole, setUserRole] = useState<UserRole>('manager');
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

  const openSettings = (tab: SettingsTab = 'departments') => {
    setSettingsTab(tab);
    setActivePage('settings');
  };

  const showToast = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    const syncRoute = () => setUnauthRoute(readUnauthRouteFromLocation());
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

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
      if (initialSession && (window.location.pathname === '/login' || window.location.pathname === '/signup')) {
        window.history.replaceState({}, '', '/');
      }
      setSession(initialSession);
      setAuthChecking(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      const nextUid = nextSession?.user?.id ?? null;
      const userChanged = nextUid !== activeUserIdRef.current;
      activeUserIdRef.current = nextUid;

      if (nextSession && (window.location.pathname === '/login' || window.location.pathname === '/signup')) {
        window.history.replaceState({}, '', '/');
      }

      if (userChanged) {
        clearIntelligenceCache();
        setOnboardingJustCompleted(null);
        setProfileCheckedUserId(null);
        setIsReturningProfile(false);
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
    fetchAuthRole().then(({ role }) => {
      if (!active) return;
      setUserRole(role);
      if (role === 'employee') {
        setActivePage('employee-feedback');
      }
    });
    ensureUserProfile(session).then((prof) => {
      if (!active) return;
      setIsReturningProfile(prof.isReturningUser);
      setProfileCheckedUserId(session.user.id);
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

  const currentSessionUserId = session?.user?.id ?? null;
  const currentMeta = session?.user?.user_metadata ?? {};
  const hasExistingWorkspaceData =
    Boolean(currentSessionUserId) &&
    ((userDashboard.userId === currentSessionUserId &&
      (!userDashboard.isNewUser ||
        userDashboard.feedbackEntries.length > 0 ||
        userDashboard.actionItems.length > 0)) ||
      (metrics !== null && !metrics.isNewUser && metrics.totalFeedback > 0));
  const isAlreadyOnboarded =
    Boolean(currentSessionUserId) &&
    (Boolean(currentMeta.onboarding_completed) ||
      Boolean(currentMeta.business_name) ||
      Boolean(onboardingJustCompleted) ||
      hasLocalOnboardingFlag(currentSessionUserId!) ||
      hasExistingWorkspaceData ||
      (profileCheckedUserId === currentSessionUserId && isReturningProfile));

  // Silently persist onboarding_completed for returning users so future logins skip checks immediately
  useEffect(() => {
    if (!currentSessionUserId || !isAlreadyOnboarded || currentMeta.onboarding_completed) {
      return;
    }
    if (backfilledUsersRef.current.has(currentSessionUserId)) {
      return;
    }
    backfilledUsersRef.current.add(currentSessionUserId);
    void markOnboardingComplete(currentSessionUserId);
  }, [currentSessionUserId, isAlreadyOnboarded, currentMeta.onboarding_completed]);

  const navigateUnauth = (next: UnauthRoute) => {
    const pathMap: Record<UnauthRoute, string> = {
      landing: '/',
      portal: '/portal',
      'customer-feedback': '/customer-feedback',
      'employee-login': '/login',
      login: '/login',
      signup: '/signup',
    };
    window.history.pushState({}, '', pathMap[next]);
    setUnauthRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToAuth = (mode: 'login' | 'signup' = 'login') => {
    navigateUnauth(mode === 'signup' ? 'signup' : 'portal');
  };

  const navigateToLanding = () => {
    navigateUnauth('landing');
  };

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
    window.history.replaceState({}, '', '/');
    setUnauthRoute('landing');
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
      <div className="min-h-screen bg-[#20251C] text-[#FAF7EC] flex items-center justify-center gap-2.5 text-sm">
        <Loader2 className="w-4 h-4 animate-spin text-[#9CA764]" />
        <span>Checking authentication session...</span>
      </div>
    );
  }

  if (!session) {
    if (unauthRoute === 'landing') {
      return <LandingPage onNavigateAuth={navigateToAuth} />;
    }
    if (unauthRoute === 'portal') {
      return (
        <EntryPortalPage
          onSelectCustomer={() => navigateUnauth('customer-feedback')}
          onSelectEmployee={() => navigateUnauth('employee-login')}
          onBackToLanding={navigateToLanding}
        />
      );
    }
    if (unauthRoute === 'customer-feedback') {
      return <CustomerPublicFeedbackPage onBackToPortal={() => navigateUnauth('portal')} />;
    }
    return (
      <LoginPage
        initialMode={unauthRoute === 'signup' ? 'signup' : 'login'}
        portalRole={unauthRoute === 'employee-login' ? 'employee' : undefined}
        onBackToLanding={() => navigateUnauth('portal')}
      />
    );
  }

  const userEmail = session.user.email ?? 'user@pulseiq.app';
  const meta = session.user.user_metadata ?? {};
  const userName =
    (meta.full_name as string | undefined)?.trim() ||
    (meta.name as string | undefined)?.trim() ||
    userEmail.split('@')[0];
  const authProvider = (session.user.app_metadata?.provider as string | undefined) ?? 'email';

  const isCheckingWorkspace =
    !isAlreadyOnboarded &&
    (profileCheckedUserId !== session.user.id || userDashboard.userId !== session.user.id);

  if (isCheckingWorkspace) {
    return (
      <div className="min-h-screen bg-[#F1E8C7] text-[#303329] flex items-center justify-center gap-2.5 text-sm">
        <Loader2 className="w-4 h-4 animate-spin text-[#343D25]" />
        <span>Loading your workspace...</span>
      </div>
    );
  }

  if (!isAlreadyOnboarded) {
    return (
      <WelcomeOnboardingPage
        userId={session.user.id}
        userName={userName}
        userEmail={userEmail}
        onComplete={(data, goToFeedback) => {
          setOnboardingJustCompleted(data);
          setRegion(data.primaryRegion);
          if (goToFeedback) {
            setActivePage('employee-feedback');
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
    const existingOpen = actionItems.find(
      (a) =>
        a.status !== 'Resolved' &&
        a.status !== 'Rejected' &&
        a.storeId.toUpperCase() === alert.storeId.toUpperCase() &&
        a.issueTitle.toLowerCase().includes(alert.issueName.split(':').pop()?.trim().toLowerCase() ?? alert.issueName.toLowerCase())
    );
    if (existingOpen) {
      setEscalatedAlertIds((prev) => [...prev, alert.id]);
      showToast(`Linked ${alert.storeId} (${alert.issueName}) to existing Take Action task.`);
      return;
    }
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
      combinedPriority: alert.combinedPriority ?? alert.severity,
      combinedPriorityScore: alert.combinedPriorityScore,
      customerReportCount: alert.customerReportCount ?? 0,
      employeeReportCount: alert.employeeReportCount ?? 0,
      department: alert.suggestedDepartment,
      assignedOwner: `${alert.suggestedDepartment} Lead`,
      escalationStatus: alert.policyFlag ? 'Mandatory Escalation' : 'Escalated',
      status: 'Pending',
      createdAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
      updatedAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
      latestReportedAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
      confidence: Math.round(alert.anomalyScore),
      verified: true,
      policyFlag: alert.policyFlag,
      evidenceCount: alert.evidenceSnippets.length,
      evidenceSummary: alert.evidenceSnippets.map((e) => `${e.sourceLabel ?? e.channel}: ${e.normalized}`),
      recommendedAction: alert.escalationRecommendation,
    };
    setExtraActions((prev) => [newAction, ...prev]);
    showToast(`Added ${alert.storeId} (${alert.issueName}) to Take Action.`);
  };

  const handleRouteIssueCategory = (issue: IssueCategory) => {
    const leadStore = issue.sampleStoreIds[0] ?? '';
    const existingOpen = actionItems.find(
      (a) =>
        a.status !== 'Resolved' &&
        a.status !== 'Rejected' &&
        (!leadStore || a.storeId.toUpperCase() === leadStore.toUpperCase()) &&
        (a.issueTitle.toUpperCase().startsWith(issue.id.toUpperCase()) ||
          a.issueTitle.toLowerCase().includes(issue.name.toLowerCase()))
    );
    if (existingOpen) {
      showToast(`An open Take Action task already tracks ${issue.name}.`);
      setActivePage('actions');
      return;
    }

    const newId = `LOCAL-${Date.now()}`;
    const newAction: ActionItem = {
      id: newId,
      issueTitle: `${issue.id}: ${issue.name}`,
      description: `Routed from Problem Categories (${issue.reports} report(s) in your workspace).`,
      storeId: leadStore,
      storeName: leadStore ? `Store ${leadStore}` : 'Store Unspecified',
      region: leadStore ? 'south' : 'unassigned',
      severity: issue.severity,
      combinedPriority: issue.combinedPriority ?? issue.severity,
      customerReportCount: issue.customerReports ?? 0,
      employeeReportCount: issue.employeeReports ?? 0,
      department: issue.department,
      assignedOwner: `${issue.department} Lead`,
      escalationStatus: issue.policyMandatoryHigh ? 'Mandatory Escalation' : 'Standard Queue',
      status: 'Pending',
      createdAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
      updatedAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
      confidence: issue.actionabilityPct,
      verified: true,
      policyFlag: issue.policyMandatoryHigh ? 'Hygiene' : null,
      evidenceCount: issue.evidenceQuotes.length,
      evidenceSummary: issue.evidenceQuotes.map((q) => `${q.storeId} · ${q.sourceLabel ?? q.channel}: "${q.quote}"`),
      recommendedAction: `Review with ${issue.department} team.`,
    };
    setExtraActions((prev) => [newAction, ...prev]);
    showToast(`Added ${issue.name} to Take Action.`);
    setActivePage('actions');
  };

  const isSupabaseBacked = (id: string) => userDashboard.actionItems.some((a) => a.id === id);

  const handleAssignOwner = (id: string, owner: string) => {
    const item = actionItems.find((a) => a.id === id);
    const nextStatus: ActionStatus = item?.status ?? 'Pending';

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
      void updateSupabaseActionStatus(id, {
        status: nextStatus,
        assigned_to: owner,
        grouped_action_ids: item?.groupedActionIds,
      }).then((res) => {
        if (res.ok) {
          window.dispatchEvent(new CustomEvent('pulseiq:supabase-updated'));
        } else if (res.error) {
          showToast(res.error);
        }
      });
    }
    showToast(`Assigned to ${owner}.`);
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
    const targetStatus: ActionStatus = item?.status === 'Pending' || item?.status === 'New' ? 'In Progress' : item?.status ?? 'In Progress';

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
      void updateSupabaseActionStatus(id, {
        status: targetStatus,
        grouped_action_ids: item?.groupedActionIds,
      }).then((res) => {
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

  const handleCreateTask = (task: {
    title: string;
    description: string;
    storeId: string;
    region: Exclude<RegionId, 'all'>;
    department: Department;
    severity: Severity;
    assignedOwner: string;
  }) => {
    void createManualTaskInSupabase(task).then((res) => {
      if (res.ok) {
        showToast(`Saved manual task "${task.title}" to ${task.department}.`);
        window.dispatchEvent(new CustomEvent('pulseiq:supabase-updated'));
      } else {
        showToast(res.error ?? 'Could not save manual task to Supabase.');
      }
    });
  };

  const handleSaveNotes = (id: string, notes: string) => {
    const item = actionItems.find((a) => a.id === id);
    setLocalActionOverrides((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        resolutionNotes: notes,
        updatedAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
      },
    }));

    if (isSupabaseBacked(id)) {
      void updateSupabaseActionStatus(id, {
        resolution_notes: notes,
        grouped_action_ids: item?.groupedActionIds,
      }).then((res) => {
        if (res.ok) {
          showToast('Saved resolution note to Supabase.');
          window.dispatchEvent(new CustomEvent('pulseiq:supabase-updated'));
        } else if (res.error) {
          showToast(res.error);
        }
      });
    } else {
      showToast('Saved resolution note.');
    }
  };

  const handleUpdateStatus = (id: string, status: ActionStatus) => {
    const item = actionItems.find((a) => a.id === id);
    setLocalActionOverrides((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        status,
        updatedAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
      },
    }));

    if (isSupabaseBacked(id)) {
      void updateSupabaseActionStatus(id, {
        status,
        grouped_action_ids: item?.groupedActionIds,
      }).then((res) => {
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
    <div className="min-h-screen bg-[#F1E8C7] text-[#303329]">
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
        userRole={userRole}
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
          onOpenSettings={() => openSettings('departments')}
          onLogout={() => void handleLogout()}
        />

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1600px] w-full mx-auto">
          {userRole === 'customer' ? (
            <TestMLPredictionPanel mode="customer" userRole="customer" />
          ) : (
            <>
              {activePage === 'overview' && (
                <OverviewPage
                  metrics={metrics}
                  loading={metricsLoading}
                  region={region}
                  userName={userName}
                  businessSummary={businessSummary}
                  onSelectRegion={setRegion}
                  onNavigate={(p) => (p === 'settings' ? openSettings('departments') : setActivePage(p))}
                />
              )}

              {activePage === 'employee-feedback' && (
                <EmployeeFeedbackPage
                  globalRegion={region}
                  userRole={userRole}
                  onNavigate={(p) => (p === 'settings' ? openSettings('departments') : setActivePage(p))}
                />
              )}

              {activePage === 'issues' && (
                <IssueExplorerPage
                  globalRegion={region}
                  dateRange={dateRange}
                  onRouteIssueToAction={handleRouteIssueCategory}
                  onNavigateOverview={() => setActivePage('overview')}
                />
              )}

              {activePage === 'emerging' && (
                <EmergingAlertsPage
                  globalRegion={region}
                  escalatedAlertIds={escalatedAlertIds}
                  onEscalateAlert={handleEscalateEmergingAlert}
                  onNavigateIssues={() => setActivePage('issues')}
                  onNavigateActions={() => setActivePage('actions')}
                />
              )}

              {activePage === 'regional' && (
                <RegionalReportsPage globalRegion={region} dateRange={dateRange} onNotify={showToast} />
              )}

              {activePage === 'actions' && (
                <ActionCenterPage
                  globalRegion={region}
                  items={actionItems}
                  loading={userDashboard.bundleLoading}
                  userName={userName}
                  onAssignOwner={handleAssignOwner}
                  onEscalate={handleEscalateAction}
                  onUpdateStatus={handleUpdateStatus}
                  onSaveNotes={handleSaveNotes}
                  onCreateTask={handleCreateTask}
                  onNavigateOverview={() => setActivePage('overview')}
                  onOpenSettings={userRole === 'manager' ? () => openSettings('departments') : undefined}
                />
              )}

              {activePage === 'performance' && (
                <PerformanceAccuracyPage globalRegion={region} dateRange={dateRange} />
              )}

              {activePage === 'settings' && (
                <SettingsPage onNotify={showToast} initialTab={settingsTab} />
              )}
            </>
          )}
        </main>
      </div>

      {/* Profile Details Modal */}
      <ProfileModal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        userName={userName}
        userEmail={userEmail}
        provider={authProvider}
        onOpenSettings={() => openSettings('departments')}
        onLogout={() => void handleLogout()}
      />

      {/* Action Confirmation Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-md bg-[#343D25] border border-[#9CA764]/60 text-[#FAF7EC] px-4 py-3 rounded-xl shadow-2xl flex items-center gap-3 text-xs no-print"
        >
          <CheckCircle2 className="w-4 h-4 text-[#9CA764] shrink-0" />
          <span className="leading-snug">{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-[#DCE2C4] hover:text-[#FAF7EC] ml-1 shrink-0"
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
