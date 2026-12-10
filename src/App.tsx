/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import { Sun, Moon, Eye, CloudOff, Bell, BellOff, ChevronDown } from 'lucide-react';
import type { AppBootstrapData } from './types.ts';
import { api } from './services/api.ts';
import { firebaseCloudSync, type CloudSyncStatus } from './services/firebaseCloudSync.ts';
import { APP_VERSION } from './version.ts';
import { toPersianDigits } from './utils/jalali.ts';
import { safeGetItem, safeSetItem } from './utils/safeStorage.ts';
import {
  loadStudentProfile,
  STUDENT_PROFILE_EVENT_NAME,
  type StudentProfile,
} from './utils/studentProfile.ts';
import {
  getSmartReminderEnabled,
  setSmartReminderEnabled,
  SMART_REMINDER_EVENT_NAME,
} from './components/StudyReminderManager.tsx';
import { PlannerView } from './components/PlannerView.tsx';
import { HomeHubView } from './components/HomeHubView.tsx';
import { DesktopSidebar } from './components/DesktopSidebar.tsx';
import { MobileBottomNav } from './components/MobileBottomNav.tsx';
import { StudentAvatar } from './components/StudentAvatar.tsx';
import {
  getActiveMenuTitle,
  type ActiveMenu,
  type CoreSectionMenu,
} from './config/navigation.ts';
import type { GuideExternalNavRequest } from './components/MetricsDefinitionsView.tsx';
import { PWAInstallButton } from './components/PWAInstallButton.tsx';
import { SectionPageSkeleton } from './components/SectionSkeleton.tsx';
import type { AnalyticsCoefficientsConfig } from './utils/analyticsCoefficients.ts';
import martiaIconUrl from './assets/martia-icon.png?inline';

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
  const [studentProfile, setStudentProfile] = useState<StudentProfile>(() =>
    loadStudentProfile()
  );
  const [reminderEnabled, setReminderEnabled] = useState<boolean>(() =>
    getSmartReminderEnabled()
  );

  useEffect(() => {
    const unsub = firebaseCloudSync.subscribeStatus(setCloudStatus);
    return unsub;
  }, []);

  useEffect(() => {
    const onProfileChange = (e: Event) => {
      const detail = (e as CustomEvent<StudentProfile>).detail;
      setStudentProfile(detail || loadStudentProfile());
    };
    const onReminderChange = () => {
      setReminderEnabled(getSmartReminderEnabled());
    };
    window.addEventListener(STUDENT_PROFILE_EVENT_NAME, onProfileChange);
    window.addEventListener(SMART_REMINDER_EVENT_NAME, onReminderChange);
    return () => {
      window.removeEventListener(STUDENT_PROFILE_EVENT_NAME, onProfileChange);
      window.removeEventListener(SMART_REMINDER_EVENT_NAME, onReminderChange);
    };
  }, []);

  useEffect(() => {
    setVisitedMenus((prev) => {
      if (prev.has(activeMenu)) return prev;
      const next = new Set(prev);
      next.add(activeMenu);
      return next;
    });
  }, [activeMenu]);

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

  const handleToggleHeaderReminder = useCallback(() => {
    const next = !getSmartReminderEnabled();
    setSmartReminderEnabled(next);
    setReminderEnabled(next);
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
      className="min-h-screen flex flex-col bg-student-canvas text-[#1E1B4B] dark:text-slate-100"
    >
      {/* =====================================================================
          UNIFIED TOP BAR (Desktop & Mobile — Faithful to Reference Headers)
          - Right Zone: Martia Planner monogram icon + bold brand + subtle version + active section
          - Left Zone: Reminder bell toggle, clickable Student Avatar + Name (desktop), PWA Install & Theme Switch
      ===================================================================== */}
      <header className="mobile-safe-header sticky top-0 z-30 flex items-center justify-between gap-3 px-4 md:px-6 h-16 bg-white/92 dark:bg-[#131029]/94 backdrop-blur-xl border-b border-[#EAE6FE] dark:border-[#26214A] shadow-[0_4px_20px_-10px_rgba(91,33,182,0.12)]">
        {/* Right Zone: Brand Lockup + Active Context */}
        <div className="flex items-center gap-3 min-w-0">
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              handleSelectMenu('home');
            }}
            className="flex items-center gap-2.5 leading-none cursor-pointer select-none shrink-0 group"
          >
            <img
              src={martiaIconUrl}
              alt="آیکون Martia Planner"
              className="w-9 h-9 rounded-xl shadow-xs shrink-0 object-contain ring-1 ring-violet-900/10 dark:ring-white/15 group-hover:scale-105 transition-transform"
            />
            <div className="flex flex-col justify-center">
              <span className="text-base sm:text-[18px] font-black tracking-tight bg-gradient-to-l from-[#4F46E5] via-[#6D28D9] to-[#7C3AED] dark:from-violet-200 dark:via-violet-300 dark:to-indigo-300 bg-clip-text text-transparent whitespace-nowrap">
                Martia Planner
              </span>
              <span className="text-[10px] font-bold text-[#7C779E] dark:text-slate-400 mt-1 tabular-nums whitespace-nowrap">
                نسخه {toPersianDigits(APP_VERSION)}
              </span>
            </div>
          </a>

          <span
            aria-hidden="true"
            className="hidden sm:inline-block h-5 w-px bg-[#E5DFFE] dark:bg-[#2E2859] mx-1 shrink-0"
          />

          <span className="hidden sm:inline-block text-xs font-extrabold text-[#5B5682] dark:text-slate-300 truncate">
            {activeSectionTitle}
          </span>
        </div>

        {/* Left Zone: Interactive Actions (Reminder Bell + Theme + PWA + Student Profile Chip) */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <PWAInstallButton />

          {/* Functional Smart Study Reminder Toggle */}
          <button
            type="button"
            onClick={handleToggleHeaderReminder}
            aria-label={reminderEnabled ? 'غیرفعال کردن یادآور مطالعه' : 'فعال کردن یادآور مطالعه'}
            title={
              reminderEnabled
                ? 'یادآور هوشمند مطالعه فعال است (کلیک برای تغییر وضعیت)'
                : 'یادآور هوشمند مطالعه غیرفعال است (کلیک برای فعال‌سازی)'
            }
            className={`relative p-2 rounded-xl border transition-all cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center ${
              reminderEnabled
                ? 'border-[#DDD6FE] dark:border-violet-700/70 bg-[#F5F3FF] dark:bg-violet-950/60 text-[#6D28D9] dark:text-violet-300 hover:bg-[#EDE9FE]'
                : 'border-[#EAE6FE] dark:border-[#2B2554] bg-white/80 dark:bg-[#1B1738] text-[#7C779E] dark:text-slate-400 hover:text-[#6D28D9] hover:bg-[#F5F3FF]'
            }`}
          >
            {reminderEnabled ? (
              <>
                <Bell className="w-[18px] h-[18px]" />
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-violet-600 dark:bg-violet-400 ring-2 ring-white dark:ring-[#131029]" />
              </>
            ) : (
              <BellOff className="w-[18px] h-[18px]" />
            )}
          </button>

          {/* Light / Dark Mode Switch */}
          <button
            type="button"
            onClick={() => setIsDark(!isDark)}
            aria-label="تغییر پوسته روز و شب"
            title={isDark ? 'تغییر به پوسته روشن' : 'تغییر به پوسته تاریک'}
            className="p-2 rounded-xl border border-[#EAE6FE] dark:border-[#2B2554] bg-white/80 dark:bg-[#1B1738] text-[#5B5682] dark:text-slate-200 hover:text-[#6D28D9] hover:bg-[#F5F3FF] dark:hover:bg-violet-950/50 transition-colors cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            {isDark ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
          </button>

          {/* Clickable Student Profile Chip (Matches Desktop Reference Top-Left Avatar & Name) */}
          <button
            type="button"
            onClick={() => handleSelectCoreSection('profile')}
            aria-label="مشاهده پروفایل دانش‌آموز"
            className="hidden sm:inline-flex items-center gap-2.5 pr-1.5 pl-3 py-1 rounded-full border border-[#E5DFFE] dark:border-[#2E2859] bg-white/90 dark:bg-[#1B1738] hover:border-[#C4B5FD] dark:hover:border-violet-600/70 shadow-2xs transition-all cursor-pointer"
          >
            <StudentAvatar
              profile={studentProfile}
              sizeClass="w-8 h-8"
              roundedClass="rounded-full"
            />
            <span className="text-xs font-extrabold text-[#1E1B4B] dark:text-slate-100 max-w-[130px] truncate">
              {studentProfile.fullName}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-[#7C779E] dark:text-slate-400 shrink-0" />
          </button>
        </div>
      </header>

      {/* =====================================================================
          WORKSPACE SHELL:
          - Desktop/Laptop (md+): Right-hand Collapsible 8-Item Sidebar + Fluid Main Content
          - Mobile (<md): Single-column viewport with Floating Curved 5-Item Bottom Nav
      ===================================================================== */}
      <div className="flex-1 flex min-h-0 w-full">
        {/* Right-Hand Desktop Sidebar (in RTL flex row, first child sits on the RIGHT) */}
        <DesktopSidebar
          activeMenu={activeMenu}
          collapsed={isSidebarCollapsed}
          onToggleCollapse={handleToggleSidebarCollapse}
          onSelectMenu={handleSelectMenu}
        />

        {/* Main Content Viewport */}
        <main className="flex-1 min-w-0 w-full mx-auto px-3.5 sm:px-5 lg:px-7 py-4 sm:py-6 pb-28 md:pb-10">
          <div className="w-full max-w-[1440px] mx-auto">
            {loading && <SectionPageSkeleton menu={activeMenu} />}

            {error && !loading && (
              <div className="mp-card rounded-3xl border-rose-200 dark:border-rose-900 bg-rose-50/90 dark:bg-rose-950/40 p-6 text-center space-y-3">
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
                <div className="mp-card mb-4 rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                  <div className="flex items-center gap-2 text-[#1E1B4B] dark:text-slate-200">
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
                      className="mp-btn-primary px-3 py-1.5 rounded-xl text-[11px] font-extrabold cursor-pointer"
                    >
                      ارسال صف تغییرات
                    </button>
                  )}
                </div>
              )}

            {!loading && bootstrapData && (
              <Suspense fallback={<SectionPageSkeleton menu={activeMenu} />}>
                {/* Unified Responsive Home Hub (Available on BOTH Desktop and Mobile) */}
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
