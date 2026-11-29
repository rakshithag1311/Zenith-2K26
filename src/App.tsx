import { CheckCircle2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Header } from './components/layout/Header';
import { Sidebar } from './components/layout/Sidebar';
import {
  EMERGING_ALERTS,
  INITIAL_ACTION_ITEMS,
  INITIAL_NOTIFICATIONS,
  REGION_LABELS,
} from './data/mockIntelligenceData';
import { ActionCenterPage } from './pages/ActionCenterPage';
import { EmergingAlertsPage } from './pages/EmergingAlertsPage';
import { FeedbackIntelligencePage } from './pages/FeedbackIntelligencePage';
import { IssueExplorerPage } from './pages/IssueExplorerPage';
import { OverviewPage } from './pages/OverviewPage';
import { PerformanceAccuracyPage } from './pages/PerformanceAccuracyPage';
import { RegionalReportsPage } from './pages/RegionalReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import {
  downloadTextFile,
  fetchOverviewMetrics,
  OverviewMetricsResponse,
} from './services/intelligenceService';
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

export default function App() {
  const [activePage, setActivePage] = useState<NavPageId>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [region, setRegion] = useState<RegionId>('all');
  const [dateRange, setDateRange] = useState<DateRangeId>('7d');

  const [metrics, setMetrics] = useState<OverviewMetricsResponse | null>(null);
  const [metricsLoading, setMetricsLoading] = useState(true);

  const [actionItems, setActionItems] = useState<ActionItem[]>(INITIAL_ACTION_ITEMS);
  const [escalatedAlertIds, setEscalatedAlertIds] = useState<string[]>(['EMG-005']);
  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3800);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    let active = true;
    setMetricsLoading(true);
    fetchOverviewMetrics(region, dateRange).then((res) => {
      if (!active) return;
      setMetrics(res);
      setMetricsLoading(false);
    });
    return () => {
      active = false;
    };
  }, [region, dateRange]);

  const handleExportOverviewReport = () => {
    const csvRows = [
      ['PULSEIQ Retail Intelligence Executive Export', REGION_LABELS[region], `Range: ${dateRange}`],
      ['Metric', 'Value', 'WoW Comparison'],
      ['Total Feedback Analyzed', String(metrics?.totalFeedback ?? 42860), `${metrics?.totalFeedbackDeltaPct ?? 7.8}%`],
      ['Issues Detected', String(metrics?.issuesDetected ?? 2118), `${metrics?.issuesDetectedDeltaPct ?? 4.2}%`],
      ['High-Severity Issues', String(metrics?.highSeverityIssues ?? 356), `${metrics?.highSeverityDeltaPct ?? 9.4}%`],
      ['Actionable Feedback %', `${metrics?.actionablePct ?? 78.6}%`, `+${metrics?.actionableDeltaPts ?? 2.3} pts`],
      ['Emerging Store Anomalies', String(metrics?.emergingIssues ?? 7), `+${metrics?.emergingDeltaCount ?? 3} stores`],
      ['Escalations This Week', String(metrics?.escalationsThisWeek ?? 48), `+${metrics?.escalationsDeltaPct ?? 11.6}%`],
      [],
      ['Notice', 'Generated from PULSEIQ illustrative sample dataset (v1)'],
    ];
    const csv = csvRows.map((r) => r.map((v) => `"${v}"`).join(',')).join('\n');
    downloadTextFile(`PULSEIQ_intelligence_summary_${region}_${dateRange}.csv`, csv, 'text/csv;charset=utf-8');
    showToast(`Exported PULSEIQ report for ${REGION_LABELS[region]}.`);
  };

  const handleEscalateEmergingAlert = (alert: EmergingAlert) => {
    if (escalatedAlertIds.includes(alert.id)) return;
    setEscalatedAlertIds((prev) => [...prev, alert.id]);

    const newId = `ACT-${3019 + actionItems.length}`;
    const newAction: ActionItem = {
      id: newId,
      issueTitle: alert.issueName,
      description: `Escalated from Emerging Alerts: +${alert.increasePct}% WoW surge (${alert.previousWeekCount} → ${alert.currentWeekCount} reports) at ${alert.storeId}.`,
      storeId: alert.storeId,
      storeName: alert.storeName,
      region: alert.region,
      severity: alert.severity,
      department: alert.suggestedDepartment,
      assignedOwner: 'Unassigned',
      escalationStatus: alert.policyFlag ? 'Mandatory Escalation' : 'Escalated',
      status: 'New',
      createdAt: '2026-11-29 04:15',
      updatedAt: '2026-11-29 04:15',
      confidence: Math.round(alert.anomalyScore),
      verified: true,
      policyFlag: alert.policyFlag,
      mergedIncidentId: alert.mergedIncidentId,
      evidenceCount: alert.evidenceSnippets.length,
      evidenceSummary: alert.evidenceSnippets.map((e) => `${e.channel} (${e.language}): ${e.normalized}`),
      recommendedAction: alert.escalationRecommendation,
    };

    setActionItems((prev) => [newAction, ...prev]);
    showToast(`Escalated ${alert.storeId} (${alert.issueName}) to ${alert.suggestedDepartment} as ${newId}.`);
  };

  const handleRouteIssueCategory = (issue: IssueCategory) => {
    const newId = `ACT-${3019 + actionItems.length}`;
    const leadStore = issue.sampleStoreIds[0] ?? 'HYD-024';
    const newAction: ActionItem = {
      id: newId,
      issueTitle: issue.name,
      description: `Routed from Issue Explorer (${issue.reports} weekly reports across ${issue.affectedStores} stores).`,
      storeId: leadStore,
      storeName: `${leadStore} Regional Cluster`,
      region: 'south',
      severity: issue.severity,
      department: issue.department,
      assignedOwner: 'Unassigned',
      escalationStatus: issue.policyMandatoryHigh ? 'Mandatory Escalation' : 'Standard Queue',
      status: 'New',
      createdAt: '2026-11-29 04:15',
      updatedAt: '2026-11-29 04:15',
      confidence: issue.actionabilityPct,
      verified: true,
      policyFlag: issue.policyMandatoryHigh ? 'Hygiene' : null,
      evidenceCount: issue.evidenceQuotes.length,
      evidenceSummary: issue.evidenceQuotes.map((q) => `${q.storeId} · ${q.channel}: "${q.quote}"`),
      recommendedAction: `Audit root cause across ${issue.affectedStores} affected stores with ${issue.department} lead.`,
    };
    setActionItems((prev) => [newAction, ...prev]);
    showToast(`Created Action Center item ${newId} routed to ${issue.department}.`);
    setActivePage('actions');
  };

  const handleAssignOwner = (id: string, owner: string) => {
    setActionItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              assignedOwner: owner,
              status: owner !== 'Unassigned' && item.status === 'New' ? 'Assigned' : item.status,
              updatedAt: '2026-11-29 04:16',
            }
          : item
      )
    );
    showToast(`Updated owner for ${id} to ${owner}.`);
  };

  const handleEscalateAction = (id: string) => {
    setActionItems((prev) =>
      prev.map((item) =>
        item.id === id && item.verified
          ? {
              ...item,
              escalationStatus: 'Escalated',
              severity: item.severity === 'Low' || item.severity === 'Medium' ? 'High' : item.severity,
              updatedAt: '2026-11-29 04:16',
            }
          : item
      )
    );
    showToast(`Escalated ${id} to department leadership.`);
  };

  const handleMarkReviewed = (id: string) => {
    setActionItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              reviewedBy: 'Ananya Deshmukh',
              status: item.status === 'New' ? 'Under Review' : item.status,
              updatedAt: '2026-11-29 04:16',
            }
          : item
      )
    );
    showToast(`Marked ${id} as reviewed by Ananya Deshmukh.`);
  };

  const handleUpdateStatus = (id: string, status: ActionStatus) => {
    setActionItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, status, updatedAt: '2026-11-29 04:16' } : item
      )
    );
    showToast(`Updated ${id} status to ${status}.`);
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
        emergingCount={EMERGING_ALERTS.length}
        openActionCount={openActionCount}
        notifications={notifications}
        onMarkNotificationRead={(id) =>
          setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, unread: false } : n)))
        }
        onMarkAllRead={() =>
          setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })))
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
          lastUpdated="Nov 29, 04:14 IST"
          onExportReport={handleExportOverviewReport}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1600px] w-full mx-auto">
          {activePage === 'overview' && (
            <OverviewPage
              metrics={metrics}
              loading={metricsLoading}
              region={region}
              onSelectRegion={setRegion}
              onNavigate={setActivePage}
            />
          )}

          {activePage === 'feedback' && <FeedbackIntelligencePage globalRegion={region} />}

          {activePage === 'issues' && (
            <IssueExplorerPage onRouteIssueToAction={handleRouteIssueCategory} />
          )}

          {activePage === 'emerging' && (
            <EmergingAlertsPage
              globalRegion={region}
              escalatedAlertIds={escalatedAlertIds}
              onEscalateAlert={handleEscalateEmergingAlert}
            />
          )}

          {activePage === 'regional' && (
            <RegionalReportsPage globalRegion={region} onNotify={showToast} />
          )}

          {activePage === 'actions' && (
            <ActionCenterPage
              globalRegion={region}
              items={actionItems}
              onAssignOwner={handleAssignOwner}
              onEscalate={handleEscalateAction}
              onMarkReviewed={handleMarkReviewed}
              onUpdateStatus={handleUpdateStatus}
            />
          )}

          {activePage === 'performance' && <PerformanceAccuracyPage />}

          {activePage === 'settings' && <SettingsPage onNotify={showToast} />}
        </main>
      </div>

      {/* Subtle Action Confirmation Toast */}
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
