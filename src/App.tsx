/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import { Sun, Moon, Eye, CloudOff } from 'lucide-react';
import type { AppBootstrapData } from './types.ts';
import { api } from './services/api.ts';
import { firebaseCloudSync, type CloudSyncStatus } from './services/firebaseCloudSync.ts';
import { APP_VERSION } from './version.ts';
import { toPersianDigits } from './utils/jalali.ts';
import { safeGetItem, safeSetItem } from './utils/safeStorage.ts';
import { PlannerView } from './components/PlannerView.tsx';
import { HomeHubView } from './components/HomeHubView.tsx';
import { DesktopSidebar } from './components/DesktopSidebar.tsx';
import { MobileBottomNav } from './components/MobileBottomNav.tsx';
import {
  getActiveMenuTitle,
  type ActiveMenu,
  type CoreSectionMenu,
} from './config/navigation.ts';
import type { GuideExternalNavRequest } from './components/MetricsDefinitionsView.tsx';
import { PWAInstallButton } from './components/PWAInstallButton.tsx';
import type { AnalyticsCoefficientsConfig } from './utils/analyticsCoefficients.ts';

const DashboardView = lazy(() =>
  import('./components/DashboardView.tsx').then((m) => ({ default: m.DashboardView }))
);
const ReportsHubView = lazy(() =>
  import('./components/ReportsHubView.tsx').then((m) => ({ default: m.ReportsHubView }))
);
const SubjectsView = lazy(() =>
  import('./components/SubjectsView.tsx').then((m) => ({ default: m.SubjectsView }))
);
const SettingsView = lazy(() =>
  import('./components/SettingsView.tsx').then((m) => ({ default: m.SettingsView }))
);
const MetricsDefinitionsView = lazy(() =>
  import('./components/MetricsDefinitionsView.tsx').then((m) => ({
    default: m.MetricsDefinitionsView,
  }))
);
const UserProfileView = lazy(() =>
  import('./components/UserProfileView.tsx').then((m) => ({ default: m.UserProfileView }))
);

const COMPREHENSIVE_TABLE_ACCORDION_ID = 'metric-comprehensive-master-table';
const SIDEBAR_COLLAPSED_STORAGE_KEY = 'martia_desktop_sidebar_collapsed_v1';

export default function App() {
  const [activeMenu, setActiveMenu] = useState<ActiveMenu>('planner');
  const [lastDesktopMenu, setLastDesktopMenu] = useState<CoreSectionMenu>('planner');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(
    () => safeGetItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === '1'
  );
  const [initialReportSubjectId, setInitialReportSubjectId] = useState<string | null>(null);
  const [guideNavRequest, setGuideNavRequest] = useState<GuideExternalNavRequest | null>(null);
  const [highlightedCoeffKey, setHighlightedCoeffKey] = useState<
    keyof AnalyticsCoefficientsConfig | null
  >(null);
  const [settingsInitialSubTab, setSettingsInitialSubTab] = useState<
    'backup' | 'coefficients'
  >('backup');
  const [isMorePopoverOpen, setIsMorePopoverOpen] = useState<boolean>(false);

  const [bootstrapData, setBootstrapData] = useState<AppBootstrapData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isDark, setIsDark] = useState<boolean>(false);
  const [dataMutationTick, setDataMutationTick] = useState<number>(0);
  const [visitedMenus, setVisitedMenus] = useState<Set<ActiveMenu>>(
    () => new Set(['planner', 'home'])
  );
  const [cloudStatus, setCloudStatus] = useState<CloudSyncStatus>(() =>
    firebaseCloudSync.getStatus()
  );

  useEffect(() => {
    const unsub = firebaseCloudSync.subscribeStatus(setCloudStatus);
    return unsub;
  }, []);

  useEffect(() => {
    setVisitedMenus((prev) => {
      if (prev.has(activeMenu)) return prev;
      const next = new Set(prev);
      next.add(activeMenu);
      return next;
    });
    if (activeMenu !== 'home') {
      setLastDesktopMenu(activeMenu);
    }
  }, [activeMenu]);

  // If viewport transitions from mobile to desktop while on mobile-only 'home', switch smoothly to last active desktop section
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mql = window.matchMedia('(min-width: 768px)');
    const handleMediaChange = (e: MediaQueryListEvent | MediaQueryList) => {
      if (e.matches && activeMenu === 'home') {
        setActiveMenu(lastDesktopMenu);
      }
    };
    handleMediaChange(mql);
    mql.addEventListener('change', handleMediaChange);
    return () => mql.removeEventListener('change', handleMediaChange);
  }, [activeMenu, lastDesktopMenu]);

  const handleToggleSidebarCollapse = useCallback(() => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      safeSetItem(SIDEBAR_COLLAPSED_STORAGE_KEY, next ? '1' : '0');
      return next;
    });
  }, []);

  const handleSelectMenu = useCallback((target: ActiveMenu) => {
    if (target === 'reports') {
      setInitialReportSubjectId(null);
    }
    setActiveMenu(target);
    setIsMorePopoverOpen(false);
  }, []);

  const handleSelectCoreSection = useCallback((target: CoreSectionMenu) => {
    if (target === 'reports') {
      setInitialReportSubjectId(null);
    }
    setActiveMenu(target);
    setIsMorePopoverOpen(false);
  }, []);

  const handleNavigateToCoefficient = useCallback(
    (coeffKey: keyof AnalyticsCoefficientsConfig) => {
      setSettingsInitialSubTab('coefficients');
      setHighlightedCoeffKey(coeffKey);
      setActiveMenu('settings');
      setIsMorePopoverOpen(false);
    },
    []
  );

  const handleNavigateToDefinitionFromSettings = useCallback((definitionId: string) => {
    setGuideNavRequest({
      targetAccordionId: definitionId,
      highlightedTableRowId: null,
      timestamp: Date.now(),
    });
    setActiveMenu('guide');
    setIsMorePopoverOpen(false);
  }, []);

  const handleNavigateToTableRowFromSettings = useCallback((rowId: string) => {
    setGuideNavRequest({
      targetAccordionId: COMPREHENSIVE_TABLE_ACCORDION_ID,
      highlightedTableRowId: rowId,
      timestamp: Date.now(),
    });
    setActiveMenu('guide');
    setIsMorePopoverOpen(false);
  }, []);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  const loadBootstrap = useCallback(async (fromCloudSync = false) => {
    try {
      setError(null);
      api.invalidateCache('bootstrap', fromCloudSync);
      const data = await api.getBootstrap();
      setBootstrapData(data);
      setDataMutationTick((prev) => prev + 1);
    } catch (err: any) {
      setError(err.message || 'خطا در برقراری ارتباط با پایگاه داده SQLite');
    } finally {
      setLoading(false);
    }
  }, []);

  const handlePlanMutated = useCallback(() => {
    api.invalidateCache('plans');
    setDataMutationTick((prev) => prev + 1);
  }, []);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  useEffect(() => {
    const onCloudUpdated = () => {
      setDataMutationTick((prev) => prev + 1);
      loadBootstrap(true);
    };
    window.addEventListener('martia:cloud-sync-updated', onCloudUpdated);
    return () => window.removeEventListener('martia:cloud-sync-updated', onCloudUpdated);
  }, [loadBootstrap]);

  const handleInspectSubjectFromPlanner = useCallback((subjectId: string) => {
    setInitialReportSubjectId(subjectId);
    setActiveMenu('reports');
    setIsMorePopoverOpen(false);
  }, []);

  const activeSectionTitle = getActiveMenuTitle(activeMenu);

  return (
    <div
      dir="rtl"
      className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 bg-student-canvas text-slate-900 dark:text-slate-100"
    >
      {/* =====================================================================
          MODERN SLIM HEADER (Desktop & Mobile)
          - Brand wordmark "Martia Planner" with subtle version subtitle directly beneath
          - Visually harmonized with the right-hand desktop sidebar
          - Clean active section breadcrumb on desktop, zero redundant nav clutter
      ===================================================================== */}
      <header className="mobile-safe-header sticky top-0 z-30 flex items-center justify-between gap-4 px-4 md:px-5 h-14 bg-white/92 dark:bg-slate-900/92 backdrop-blur-md border-b border-slate-200/90 dark:border-slate-800/90">
        {/* Right Zone: Brand Wordmark + Subtle Version Beneath + Active Section Context */}
        <div className="flex items-center gap-3 min-w-0">
          <a
            href="#planner"
            onClick={(e) => {
              e.preventDefault();
              handleSelectCoreSection('planner');
            }}
            className="flex flex-col justify-center leading-none cursor-pointer select-none shrink-0 group"
          >
            <span className="text-base sm:text-[17px] font-black tracking-tight bg-gradient-to-l from-indigo-700 via-indigo-600 to-violet-600 dark:from-indigo-300 dark:via-indigo-200 dark:to-violet-300 bg-clip-text text-transparent whitespace-nowrap">
              Martia Planner
            </span>
            <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 mt-1 tabular-nums whitespace-nowrap">
              نسخه {toPersianDigits(APP_VERSION)}
            </span>
          </a>

          <span
            aria-hidden="true"
            className="hidden sm:inline-block h-5 w-px bg-slate-200 dark:bg-slate-800 mx-1 shrink-0"
          />

          <span className="hidden sm:inline-block text-xs font-extrabold text-slate-600 dark:text-slate-300 truncate">
            {activeSectionTitle}
          </span>
        </div>

        {/* Left Zone: Essential Actions (PWA Install + Theme Switch) */}
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton />
          <button
            type="button"
            onClick={() => setIsDark(!isDark)}
            aria-label="تغییر پوسته روز و شب"
            className="p-2 rounded-xl border border-slate-200/90 dark:border-slate-700/90 bg-slate-50/90 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer min-h-[38px] min-w-[38px] flex items-center justify-center"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* =====================================================================
          WORKSPACE SHELL:
          - Desktop/Laptop (md+): Right-hand Collapsible Sidebar + Left Fluid Main Content
          - Mobile (<md): Single-column viewport with 5-item Bottom Navigation Bar
      ===================================================================== */}
      <div className="flex-1 flex min-h-0 w-full">
        {/* Right-Hand Desktop Sidebar (in RTL flex row, first child sits on the RIGHT) */}
        <DesktopSidebar
          activeMenu={activeMenu}
          collapsed={isSidebarCollapsed}
          onToggleCollapse={handleToggleSidebarCollapse}
          onSelectMenu={handleSelectCoreSection}
        />

        {/* Left Main Content Viewport — Maximizes workspace width with compact, balanced margins */}
        <main
          className={`flex-1 min-w-0 w-full mx-auto ${
            activeMenu === 'home'
              ? 'px-3.5 py-2 pb-22 md:px-6 md:py-5 md:pb-8 overflow-hidden'
              : 'px-3.5 sm:px-5 lg:px-7 py-4 sm:py-5 pb-28 md:pb-10'
          }`}
        >
          <div className="w-full max-w-[1600px] mx-auto">
            {loading && (
              <div className="space-y-4 py-6">
                <div className="h-8 w-64 bg-slate-200 dark:bg-slate-800 rounded-lg animate-pulse" />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="h-44 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 animate-pulse" />
                  <div className="h-44 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 animate-pulse" />
                </div>
              </div>
            )}

            {error && !loading && (
              <div className="rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 p-6 text-center space-y-3">
                <p className="text-sm font-bold text-rose-700 dark:text-rose-300">{error}</p>
                <button
                  type="button"
                  onClick={() => loadBootstrap(false)}
                  className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
                >
                  تلاش مجدد
                </button>
              </div>
            )}

            {/* Quiet operational banner strictly in Cloud mode when offline-queued, disconnected, or read-only observer */}
            {cloudStatus.connectionMode === 'cloud' &&
              activeMenu !== 'home' &&
              (cloudStatus.workspaceRole === 'observer' ||
                cloudStatus.hasPendingOfflineChanges ||
                !cloudStatus.isNetworkOnline) && (
                <div className="mb-4 rounded-2xl border border-indigo-200/80 dark:border-indigo-800/70 bg-white/90 dark:bg-slate-900/90 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-bold shadow-2xs">
                  <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
                    {cloudStatus.workspaceRole === 'observer' ? (
                      <Eye className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                    ) : (
                      <CloudOff className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    )}
                    <span>
                      {cloudStatus.workspaceRole === 'observer'
                        ? 'حالت مشترک: ناظر فقط‌خواندنی (والدین / مشاور)'
                        : !cloudStatus.isNetworkOnline
                        ? 'حالت مشترک (آفلاین موقت) — تغییرات در صف همگام‌سازی ذخیره می‌شوند'
                        : 'تغییرات آفلاین در انتظار همگام‌سازی خودکار با فضای ابری است'}
                    </span>
                  </div>
                  {cloudStatus.hasPendingOfflineChanges && cloudStatus.isNetworkOnline && (
                    <button
                      type="button"
                      onClick={() => firebaseCloudSync.pushToCloudNow()}
                      className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-extrabold cursor-pointer"
                    >
                      ارسال صف تغییرات
                    </button>
                  )}
                </div>
              )}

            {!loading && bootstrapData && (
              <Suspense
                fallback={
                  <div className="space-y-4 py-6">
                    <div className="h-8 w-56 bg-slate-200 dark:bg-slate-800 rounded-lg animate-pulse" />
                    <div className="h-48 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 animate-pulse" />
                  </div>
                }
              >
                {/* Mobile Home Hub (Zero-scroll 3-column circular icon grid for all 7 sections) */}
                {visitedMenus.has('home') && (
                  <div className={activeMenu === 'home' ? 'block' : 'hidden'}>
                    <HomeHubView onSelectMenu={handleSelectCoreSection} />
                  </div>
                )}

                {visitedMenus.has('dashboard') && (
                  <div className={activeMenu === 'dashboard' ? 'block' : 'hidden'}>
                    <DashboardView refreshTrigger={dataMutationTick} />
                  </div>
                )}

                {visitedMenus.has('planner') && (
                  <div className={activeMenu === 'planner' ? 'block' : 'hidden'}>
                    <PlannerView
                      categories={bootstrapData.categories}
                      studyTypes={bootstrapData.studyTypes}
                      priorities={bootstrapData.priorities}
                      subjects={bootstrapData.subjects}
                      onDataMutated={handlePlanMutated}
                      onNavigateToDefinitions={() => handleSelectCoreSection('guide')}
                      onInspectSubject={handleInspectSubjectFromPlanner}
                      refreshTrigger={dataMutationTick}
                    />
                  </div>
                )}

                {visitedMenus.has('reports') && (
                  <div className={activeMenu === 'reports' ? 'block' : 'hidden'}>
                    <ReportsHubView
                      subjects={bootstrapData.subjects}
                      categories={bootstrapData.categories}
                      onNavigateToPlanner={() => handleSelectCoreSection('planner')}
                      initialSubjectId={initialReportSubjectId}
                      refreshTrigger={dataMutationTick}
                    />
                  </div>
                )}

                {visitedMenus.has('guide') && (
                  <div className={activeMenu === 'guide' ? 'block' : 'hidden'}>
                    <MetricsDefinitionsView
                      externalNavRequest={guideNavRequest}
                      onNavigateToCoefficient={handleNavigateToCoefficient}
                    />
                  </div>
                )}

                {visitedMenus.has('subjects') && (
                  <div className={activeMenu === 'subjects' ? 'block' : 'hidden'}>
                    <SubjectsView
                      subjects={bootstrapData.subjects}
                      onRefreshBootstrap={loadBootstrap}
                    />
                  </div>
                )}

                {visitedMenus.has('settings') && (
                  <div className={activeMenu === 'settings' ? 'block' : 'hidden'}>
                    <SettingsView
                      categories={bootstrapData.categories}
                      studyTypes={bootstrapData.studyTypes}
                      priorities={bootstrapData.priorities}
                      onRefreshBootstrap={loadBootstrap}
                      initialSubTab={settingsInitialSubTab}
                      highlightedCoeffKey={highlightedCoeffKey}
                      onNavigateToDefinition={handleNavigateToDefinitionFromSettings}
                      onNavigateToTableRow={handleNavigateToTableRowFromSettings}
                    />
                  </div>
                )}

                {visitedMenus.has('profile') && (
                  <div className={activeMenu === 'profile' ? 'block' : 'hidden'}>
                    <UserProfileView
                      subjects={bootstrapData.subjects}
                      refreshTrigger={dataMutationTick}
                    />
                  </div>
                )}
              </Suspense>
            )}
          </div>
        </main>
      </div>

      {/* =====================================================================
          MOBILE 5-ITEM BOTTOM NAVIGATION BAR + 4-ITEM "سایر" SUBMENU
          ۱. خانه | ۲. عملکرد | ۳. برنامه‌ریزی (مرکز - برجسته) | ۴. دروس | ۵. سایر
      ===================================================================== */}
      <MobileBottomNav
        activeMenu={activeMenu}
        isMorePopoverOpen={isMorePopoverOpen}
        onToggleMorePopover={() => setIsMorePopoverOpen((prev) => !prev)}
        onCloseMorePopover={() => setIsMorePopoverOpen(false)}
        onSelectMenu={handleSelectMenu}
        onSelectMoreItem={handleSelectCoreSection}
      />
    </div>
  );
}
