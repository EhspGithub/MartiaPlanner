import { nativeInvoke } from './services/appUpdate.ts';
import { clearStudySession } from './components/OnlineStudy';
import {ReviewReminder} from './components/PlanReview';
import { UpdateNotice } from './components/UpdateNotice.tsx';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo, useRef, lazy, Suspense } from 'react';
import { AlarmClock, Sun, Moon, Eye, CloudOff, Bell, BellOff, ChevronDown, CalendarDays, KeyRound, Sparkles, ShieldCheck } from 'lucide-react';
import type { AppBootstrapData } from './types.ts';
import {useXpJournal} from './services/xpJournal';
import { api } from './services/api.ts';
import {
  firebaseCloudSync,
  CLOUD_RECONNECT_EVENT,
  type CloudSyncStatus,
} from './services/firebaseCloudSync.ts';
import { checkAndRunScheduledDailySms } from './services/smsReportService.ts';
import {
  getLicenseStateSync,
  refreshLicenseState,
  setDemoPreviewMode,
  LICENSE_CHANGED_EVENT,
  type ActiveLicenseState,
} from './services/licenseService.ts';
import { LicenseGateModal, type LicenseGateInitialTab } from './components/LicenseGateModal.tsx';
import { getTodayISO, formatJalaliWeekdaySlash } from './utils/jalali.ts';
import { safeGetItem, safeSetItem } from './utils/safeStorage.ts';
import {
  loadStudentProfile,
  STUDENT_PROFILE_EVENT_NAME,
  type StudentProfile,
} from './utils/studentProfile.ts';
import {
  loadUserAccount,
  signOutLocalAccount,
  exitSuperAdminAccount,
  USER_ACCOUNT_EVENT_NAME,
  type LocalUserAccount,
} from './utils/userAccount.ts';
import { logoutSuperAdmin } from './services/superAdminAuth.ts';
import {
  OnboardingAuthScreen,
  type OnboardingCompleteOptions,
} from './components/OnboardingAuthScreen.tsx';
import {
  StudyReminderManager,
  getSmartReminderEnabled,
  setSmartReminderEnabled,
  SMART_REMINDER_EVENT_NAME,
} from './components/StudyReminderManager.tsx';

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
import { backNavigationManager, useBackHandler } from './utils/backNavigationManager.ts';
import {
  APPEARANCE_CHANGED_EVENT,
  applyAppearancePreferencesToDom,
  getThemePresetById,
  loadAppearancePreferences,
  type AppearancePreferences,
  type ThemePresetId,
} from './utils/appearancePreferences.ts';
import type { SettingsTabId } from './components/SettingsView.tsx';
import martiaIconUrl from './assets/martia-icon.png?inline';

const SmartStudy=lazy(()=>import('./components/SmartStudy'));
const PlannerView = lazy(() =>
  import('./components/PlannerView.tsx').then(m => ({ default: m.PlannerView }))
);
const DashboardView = lazy(() =>
  import('./components/DashboardView.tsx').then((m) => ({ default: m.DashboardView }))
);
const ReportsHubView = lazy(() =>
  import('./components/ReportsHubView.tsx').then((m) => ({ default: m.ReportsHubView }))
);
const OtherActivitiesReportView = lazy(() =>
  import('./components/OtherActivitiesReportView.tsx').then((m) => ({
    default: m.OtherActivitiesReportView,
  }))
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
const DARK_MODE_STORAGE_KEY = 'martia_theme_dark_v1';

export default function App() {
  // Mandatory default screen on every new app launch: Home (خانه)
  const [performanceNotice, setPerformanceNotice] = useState<{workspaceId:string;count:number} | null>(null);
  useEffect(() => {
    const notify = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      const status = firebaseCloudSync.getStatus();
      if (/Android/i.test(navigator.userAgent) && ['parent','counselor'].includes(status.memberRole) &&
          status.workspaceId === detail.workspaceId && !loadUserAccount()?.isSignedOut) {
        void nativeInvoke()?.('performance_alert', {action:'notify:'+detail.workspaceId+':'+detail.eventId}).catch(() => {});
      }
      setPerformanceNotice(prev => ({ ...detail, count: detail.count +
        (prev && prev.workspaceId === detail.workspaceId ? prev.count : 0) }));
    };
    window.addEventListener('martia:student-performance', notify);
    return () => window.removeEventListener('martia:student-performance', notify);
  }, []);
  useEffect(() => {
    if (!performanceNotice) return;
    const timeout = window.setTimeout(() => setPerformanceNotice(null), 7000);
    return () => window.clearTimeout(timeout);
  }, [performanceNotice]);

  const [activeMenu, setActiveMenu] = useState<ActiveMenu>('home');
  const [menuVisitNonce, setMenuVisitNonce] = useState<number>(0);
  const activeMenuRef = useRef<ActiveMenu>('home');
  activeMenuRef.current = activeMenu;
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(
    () => safeGetItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === '1'
  );
  const [initialReportSubjectId, setInitialReportSubjectId] = useState<string | null>(null);
  const [guideNavRequest, setGuideNavRequest] = useState<GuideExternalNavRequest | null>(null);
  const [highlightedCoeffKey, setHighlightedCoeffKey] = useState<
    keyof AnalyticsCoefficientsConfig | null
  >(null);
  const [settingsInitialSubTab, setSettingsInitialSubTab] =
    useState<SettingsTabId>('general');
  const [isMorePopoverOpen, setIsMorePopoverOpen] = useState<boolean>(false);
  const [exitToastVisible, setExitToastVisible] = useState<boolean>(false);
  const menuHistoryRef = useRef<ActiveMenu[]>(['home']);

  const [bootstrapData, setBootstrapData] = useState<AppBootstrapData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isDark, setIsDark] = useState<boolean>(() => {
    const prefs = loadAppearancePreferences();
    if (getThemePresetById(prefs.themePresetId).isDarkPreset) return true;
    return safeGetItem(DARK_MODE_STORAGE_KEY) === '1';
  });
  const prevThemePresetRef = useRef<ThemePresetId>(loadAppearancePreferences().themePresetId);
  const [todayIsoState, setTodayIsoState] = useState<string>(() => getTodayISO());
  const bootstrapRequestSeqRef = useRef<number>(0);
  const reconnectToastTimerRef = useRef<number | null>(null);
  const [dataMutationTick, setDataMutationTick] = useState<number>(0);
  const [externalRefreshTick, setExternalRefreshTick] = useState<number>(0);
  const syncedTabTicksRef = useRef<Partial<Record<ActiveMenu, number>>>({});
  const [visitedMenus, setVisitedMenus] = useState<Set<ActiveMenu>>(
    () => new Set(['home'])
  );
  const [cloudStatus, setCloudStatus] = useState<CloudSyncStatus>(() =>
    firebaseCloudSync.getStatus()
  );
  const [studentProfile, setStudentProfile] = useState<StudentProfile>(() =>
    loadStudentProfile()
  );
  const [userAccount, setUserAccount] = useState<LocalUserAccount | null>(() =>
    loadUserAccount()
  );
  const [reconnectToast, setReconnectToast] = useState<string | null>(null);
  const [reminderOpen, setReminderOpen] = useState(false);
  const [plannerDay, setPlannerDay] = useState(getTodayISO);
  const [reminderPlan, setReminderPlan] = useState<import('./types').DailyPlanItem|null>(null);
  const [reminderEnabled, setReminderEnabled] = useState<boolean>(() =>
    getSmartReminderEnabled()
  );
  useXpJournal(bootstrapData && userAccount?.onboardingCompleted && !userAccount.isSignedOut
    ? JSON.stringify([userAccount.accountId,cloudStatus.provider,cloudStatus.workspaceId]) : null,
    todayIsoState,dataMutationTick);
  const androidParent = (userAccount?.userType === 'parent' || userAccount?.userType==='counselor') && !userAccount.isSignedOut &&
    /Android/i.test(navigator.userAgent) && Boolean(nativeInvoke());
  useEffect(() => {
    const invoke=nativeInvoke();
    if(!invoke||!/Android/i.test(navigator.userAgent))return;
    const unbind=()=>void invoke('performance_alert',{action:'unbind'}).catch(()=>{});
    if(!androidParent || userAccount?.userType!==cloudStatus.memberRole ||
       cloudStatus.membershipStatus!=='active' || !cloudStatus.workspaceId || !cloudStatus.cloudUser){
      if(!androidParent || !cloudStatus.workspaceId || cloudStatus.connectionMode==='offline' ||
         cloudStatus.membershipStatus==='disabled') unbind();
      return;
    }
    const scope=[cloudStatus.provider,cloudStatus.workspaceId,cloudStatus.cloudUser.uid].join(':');
    let cancelled=false, busy=false, last=0;
    const bind=async()=>{
      if(cancelled||busy||Date.now()-last<3600000)return;
      busy=true;
      try {
        const result=await invoke<string>('performance_alert',{action:'bind:'+scope});
        if(cancelled||!result||result.indexOf(':')!==64)return;
        if(await firebaseCloudSync.registerNotifications(result.slice(65),result.slice(0,64)))last=Date.now();
      }catch { /* The in-app alert remains available on builds without FCM. */ }
      finally {busy=false;}
    };
    void invoke('performance_alert',{action:'enable'}).then(bind).catch(()=>{});
    window.addEventListener('focus',bind);
    window.addEventListener('online',bind);
    const retry=window.setInterval(bind,300000);
    return ()=>{cancelled=true;window.clearInterval(retry);window.removeEventListener('focus',bind);window.removeEventListener('online',bind);};
  }, [androidParent,userAccount?.userType,cloudStatus.memberRole,cloudStatus.membershipStatus,
      cloudStatus.connectionMode,cloudStatus.workspaceId,cloudStatus.provider,cloudStatus.cloudUser?.uid]);

  const [licenseState, setLicenseState] = useState<ActiveLicenseState>(() =>
    getLicenseStateSync()
  );
  const [licenseModalTab, setLicenseModalTab] = useState<LicenseGateInitialTab | null>(null);

  useEffect(() => {
    const initialPrefs = loadAppearancePreferences();
    applyAppearancePreferencesToDom(initialPrefs);

    const onAppearanceChanged = (e: Event) => {
      const nextPrefs =
        (e as CustomEvent<AppearancePreferences>).detail || loadAppearancePreferences();
      const prevPresetId = prevThemePresetRef.current;
      const nextPresetId = nextPrefs.themePresetId;
      if (prevPresetId !== nextPresetId) {
        prevThemePresetRef.current = nextPresetId;
        const nextPreset = getThemePresetById(nextPresetId);
        if (nextPreset.isDarkPreset) {
          setIsDark(true);
        } else if (getThemePresetById(prevPresetId).isDarkPreset) {
          setIsDark(false);
        }
      }
    };
    window.addEventListener(APPEARANCE_CHANGED_EVENT, onAppearanceChanged);
    return () => window.removeEventListener(APPEARANCE_CHANGED_EVENT, onAppearanceChanged);
  }, []);

  useEffect(() => {
    return backNavigationManager.init({
      onRootBack: () => {
        const stack = menuHistoryRef.current;
        if (stack.length > 1) {
          stack.pop();
          const prevMenu = stack[stack.length - 1] || 'home';
          setActiveMenu(prevMenu);
          setIsMorePopoverOpen(false);
          return true;
        }
        // Only allow exiting from root ('home') — if somehow on another menu with 1-item stack, go to 'home' first
        if (activeMenuRef.current !== 'home') {
          menuHistoryRef.current = ['home'];
          setActiveMenu('home');
          setIsMorePopoverOpen(false);
          return true;
        }
        return false;
      },
      onExitToastChange: setExitToastVisible,
    });
  }, []);

  useBackHandler(
    isMorePopoverOpen,
    310,
    () => setIsMorePopoverOpen(false),
    true
  );

  useBackHandler(
    licenseModalTab !== null,
    450,
    () => setLicenseModalTab(null),
    true
  );

  useEffect(() => {
    const unsub = firebaseCloudSync.subscribeStatus(setCloudStatus);
    return unsub;
  }, []);

  useEffect(() => {
    void refreshLicenseState();
    const onLicenseChanged = (e: Event) => {
      const detail = (e as CustomEvent<ActiveLicenseState>).detail;
      setLicenseState(detail || getLicenseStateSync());
    };
    window.addEventListener(LICENSE_CHANGED_EVENT, onLicenseChanged);
    return () => window.removeEventListener(LICENSE_CHANGED_EVENT, onLicenseChanged);
  }, []);

  useEffect(() => {
    const onProfileChange = (e: Event) => {
      const detail = (e as CustomEvent<StudentProfile>).detail;
      setStudentProfile(detail || loadStudentProfile());
    };
    const onAccountChange = (e: Event) => {
      const detail = (e as CustomEvent<LocalUserAccount | null>).detail;
      setUserAccount(detail !== undefined ? detail : loadUserAccount());
    };
    const onReminderChange = () => {
      setReminderEnabled(getSmartReminderEnabled());
    };
    const onReconnectSync = (e: Event) => {
      const msg =
        (e as CustomEvent<{ message?: string }>).detail?.message ||
        'اتصال اینترنت برقرار شد — در حال همگام‌سازی تغییرات آفلاین...';
      setReconnectToast(msg);
      if (reconnectToastTimerRef.current !== null) {
        window.clearTimeout(reconnectToastTimerRef.current);
      }
      reconnectToastTimerRef.current = window.setTimeout(() => {
        reconnectToastTimerRef.current = null;
        setReconnectToast((cur) => (cur === msg ? null : cur));
      }, 4500);
    };
    const refreshTodayIso = () => {
      const next = getTodayISO();
      setTodayIsoState((cur) => (cur === next ? cur : next));
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        refreshTodayIso();
        void checkAndRunScheduledDailySms();
      }
    };
    const midnightCheckTimer = window.setInterval(() => {
      refreshTodayIso();
      void checkAndRunScheduledDailySms();
    }, 60_000);
    void checkAndRunScheduledDailySms();
    window.addEventListener(STUDENT_PROFILE_EVENT_NAME, onProfileChange);
    window.addEventListener(USER_ACCOUNT_EVENT_NAME, onAccountChange);
    window.addEventListener(SMART_REMINDER_EVENT_NAME, onReminderChange);
    window.addEventListener(CLOUD_RECONNECT_EVENT, onReconnectSync);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.clearInterval(midnightCheckTimer);
      if (reconnectToastTimerRef.current !== null) {
        window.clearTimeout(reconnectToastTimerRef.current);
        reconnectToastTimerRef.current = null;
      }
      window.removeEventListener(STUDENT_PROFILE_EVENT_NAME, onProfileChange);
      window.removeEventListener(USER_ACCOUNT_EVENT_NAME, onAccountChange);
      window.removeEventListener(SMART_REMINDER_EVENT_NAME, onReminderChange);
      window.removeEventListener(CLOUD_RECONNECT_EVENT, onReconnectSync);
      document.removeEventListener('visibilitychange', onVisibilityChange);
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

  const pushMenuHistory = useCallback((target: ActiveMenu) => {
    if (target === 'home') {
      menuHistoryRef.current = ['home'];
    } else {
      const stack = menuHistoryRef.current;
      if (stack[stack.length - 1] !== target) {
        const deduped = stack.filter((m) => m !== target);
        deduped.push(target);
        menuHistoryRef.current = deduped;
      }
      backNavigationManager.notifyNavigatedAwayFromRoot();
    }
  }, []);

  const handleToggleSidebarCollapse = useCallback(() => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      safeSetItem(SIDEBAR_COLLAPSED_STORAGE_KEY, next ? '1' : '0');
      return next;
    });
  }, []);

  const handleSelectMenu = useCallback(
    (target: ActiveMenu) => {
      if (target === 'reports') {
        setInitialReportSubjectId(null);
      }
      if (target === 'settings') {
        setSettingsInitialSubTab('general');
        setHighlightedCoeffKey(null);
      }
      if (target === 'guide') {
        setGuideNavRequest(null);
      }
      setMenuVisitNonce((n) => n + 1);
      pushMenuHistory(target);
      setActiveMenu(target);
      setIsMorePopoverOpen(false);
    },
    [pushMenuHistory]
  );

  const handleSelectCoreSection = useCallback(
    (target: CoreSectionMenu) => {
      if (target === 'reports') {
        setInitialReportSubjectId(null);
      }
      if (target === 'settings') {
        setSettingsInitialSubTab('general');
        setHighlightedCoeffKey(null);
      }
      if (target === 'guide') {
        setGuideNavRequest(null);
      }
      setMenuVisitNonce((n) => n + 1);
      pushMenuHistory(target);
      setActiveMenu(target);
      setIsMorePopoverOpen(false);
    },
    [pushMenuHistory]
  );

  const handleToggleHeaderReminder = useCallback(() => {
    const next = !getSmartReminderEnabled();
    setSmartReminderEnabled(next);
    setReminderEnabled(next);
  }, []);

  const handleNavigateToCoefficient = useCallback(
    (coeffKey: keyof AnalyticsCoefficientsConfig) => {
      setSettingsInitialSubTab('coefficients');
      setHighlightedCoeffKey(coeffKey);
      pushMenuHistory('settings');
      setActiveMenu('settings');
      setIsMorePopoverOpen(false);
    },
    [pushMenuHistory]
  );

  const handleNavigateToDefinitionFromSettings = useCallback(
    (definitionId: string) => {
      setGuideNavRequest({
        targetAccordionId: definitionId,
        highlightedTableRowId: null,
        timestamp: Date.now(),
      });
      pushMenuHistory('guide');
      setActiveMenu('guide');
      setIsMorePopoverOpen(false);
    },
    [pushMenuHistory]
  );

  const handleNavigateToTableRowFromSettings = useCallback(
    (rowId: string) => {
      setGuideNavRequest({
        targetAccordionId: COMPREHENSIVE_TABLE_ACCORDION_ID,
        highlightedTableRowId: rowId,
        timestamp: Date.now(),
      });
      pushMenuHistory('guide');
      setActiveMenu('guide');
      setIsMorePopoverOpen(false);
    },
    [pushMenuHistory]
  );

  // Sync dark mode class on <html> and persist preference
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    safeSetItem(DARK_MODE_STORAGE_KEY, isDark ? '1' : '0');
  }, [isDark]);

  const loadBootstrap = useCallback(async (fromCloudSync = false) => {
    const seq = ++bootstrapRequestSeqRef.current;
    try {
      setError(null);
      // A view refresh never changes study data. The write methods queue their own sync.
      api.invalidateCache(fromCloudSync ? 'all' : 'bootstrap', true);
      const data = await api.getBootstrap();
      if (seq !== bootstrapRequestSeqRef.current) return;
      setBootstrapData(data);
      setDataMutationTick((prev) => prev + 1);
      setExternalRefreshTick((prev) => prev + 1);
    } catch (err: any) {
      if (seq !== bootstrapRequestSeqRef.current) return;
      setError(err.message || 'خطا در برقراری ارتباط با پایگاه داده SQLite');
    } finally {
      if (seq === bootstrapRequestSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  const handlePlanMutated = useCallback(() => {
    api.invalidateCache('plans', true);
    setDataMutationTick((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!userAccount?.onboardingCompleted || userAccount.isSignedOut) return;
    firebaseCloudSync.syncRoleFromLocalAccount();
    setLoading(true);
    void loadBootstrap();
    return () => { ++bootstrapRequestSeqRef.current; };
  }, [loadBootstrap, userAccount?.accountId, userAccount?.isSignedOut, userAccount?.onboardingCompleted]);

  useEffect(() => {
    const onCloudUpdated = () => {
      const current = loadUserAccount();
      if (current?.onboardingCompleted && !current.isSignedOut) void loadBootstrap(true);
    };
    window.addEventListener('martia:cloud-sync-updated', onCloudUpdated);
    return () => window.removeEventListener('martia:cloud-sync-updated', onCloudUpdated);
  }, [loadBootstrap]);

  const handleInspectSubjectFromPlanner = useCallback(
    (subjectId: string) => {
      setInitialReportSubjectId(subjectId);
      pushMenuHistory('reports');
      setActiveMenu('reports');
      setIsMorePopoverOpen(false);
    },
    [pushMenuHistory]
  );

  const handleOnboardingComplete = useCallback(
    async (
      account: LocalUserAccount,
      chosenMode: 'offline' | 'cloud',
      options?: OnboardingCompleteOptions
    ) => {
      // Auto-import official textbooks BEFORE mounting workspace bootstrap so subjects are immediately ready
      if (account.userType === 'student' && options?.isNewRegistration && account.gradeLevel) {
        try {
          await api.importGradeSubjects(account.gradeLevel, {
            replaceUntouchedDefault: true,
            skipPermissionCheck: true,
          });
        } catch {
          // Non-blocking: existing Grade 8 defaults remain safe
        }
      }

      setUserAccount(account);
      setStudentProfile(loadStudentProfile());
      firebaseCloudSync.syncRoleFromLocalAccount();

      if (account.userType === 'super_admin') {
        void firebaseCloudSync.setConnectionMode(chosenMode);
        setActiveMenu('home');
        return;
      }

      if (chosenMode === 'cloud') {
        void firebaseCloudSync.setConnectionMode('cloud');
        setSettingsInitialSubTab('database');
        pushMenuHistory('settings');
        setActiveMenu('settings');
      } else {
        void firebaseCloudSync.setConnectionMode('offline');
        setActiveMenu('home');
      }
    },
    [pushMenuHistory]
  );

  const handleSignOutAccount = useCallback(async () => {
    const currentAcct = loadUserAccount();
    if(/Android/i.test(navigator.userAgent))await nativeInvoke()?.('performance_alert',{action:'unbind'}).catch(()=>{});
    if (cloudStatus.isSuperAdminInspecting) {
      try {
        await firebaseCloudSync.exitSuperAdminInspection();
      } catch {}
    }
    try {
      await firebaseCloudSync.pauseForLocalLogout();
    } catch {}
    api.invalidateCache('all', true);
    setVisitedMenus(new Set(['home']));
    setActiveMenu('home');
    ++bootstrapRequestSeqRef.current;
    setLoading(true);
    setBootstrapData(null);
    clearStudySession();
    if (currentAcct?.userType === 'super_admin') {
      await logoutSuperAdmin();
      const restored = exitSuperAdminAccount();
      setUserAccount(restored);
      setStudentProfile(loadStudentProfile());
      firebaseCloudSync.syncRoleFromLocalAccount();
    } else {
      const signedOut = signOutLocalAccount();
      setUserAccount(signedOut);
    }
  }, [cloudStatus.isSuperAdminInspecting]);

  const handleToggleMorePopover = useCallback(() => {
    setIsMorePopoverOpen((prev) => !prev);
  }, []);

  const handleCloseMorePopover = useCallback(() => {
    setIsMorePopoverOpen(false);
  }, []);

  const handleNavigateToGuide = useCallback(() => {
    handleSelectCoreSection('guide');
  }, [handleSelectCoreSection]);

  const [reviewTick,review]=useState(0);
  const handleNavigateToPlanner = useCallback(() => {
    handleSelectCoreSection('planner');
  }, [handleSelectCoreSection]);

  const handleNavigateToProfile = useCallback(() => {
    handleSelectCoreSection('profile');
  }, [handleSelectCoreSection]);

  const getTabRefreshTrigger = (menu: ActiveMenu): number => {
    const sourceTick = menu === 'planner' ? externalRefreshTick : dataMutationTick;
    if (activeMenu === menu) {
      syncedTabTicksRef.current[menu] = sourceTick;
      return sourceTick;
    }
    if (syncedTabTicksRef.current[menu] === undefined) {
      syncedTabTicksRef.current[menu] = sourceTick;
    }
    return syncedTabTicksRef.current[menu] as number;
  };

  const activeSectionTitle = getActiveMenuTitle(activeMenu);
  const todayHeaderDate = useMemo(
    () => formatJalaliWeekdaySlash(todayIsoState),
    [todayIsoState]
  );

  const effectiveLicenseState = useMemo<ActiveLicenseState>(
    () =>
      cloudStatus.permissions.isSuperAdmin
        ? {
            ...licenseState,
            isDemoEnforced: false,
            isLicensed: true,
            mode: 'full_owner',
          }
        : licenseState,
    [licenseState, cloudStatus.permissions.isSuperAdmin]
  );

  // Show initial Demo / Buy / Activate launch gate ONLY in Demo edition (never for verified Super Admin)
  if (
    effectiveLicenseState.isDemoEnforced &&
    !effectiveLicenseState.demoAcknowledged
  ) {
    return (
      <LicenseGateModal
        variant="fullscreen"
        initialTab="menu"
        licenseState={effectiveLicenseState}
      />
    );
  }

  // Show simple 2-step initial registration / mode selection OR returning sign-in screen
  if (!userAccount || !userAccount.onboardingCompleted || userAccount.isSignedOut) {
    return (
      <OnboardingAuthScreen
        existingAccount={userAccount}
        onComplete={handleOnboardingComplete}
      />
    );
  }

  return (
    <div
      dir="rtl"
      className="min-h-screen flex flex-col bg-student-canvas text-[var(--mp-ink-primary)] overflow-x-clip"
    >
      <UpdateNotice />
      {performanceNotice && performanceNotice.workspaceId === cloudStatus.workspaceId &&
        cloudStatus.connectionMode === 'cloud' && cloudStatus.membershipStatus === 'active' &&
        ['parent','counselor'].includes(cloudStatus.memberRole) && userAccount?.userType === cloudStatus.memberRole && (
          <div role="status" className="fixed inset-x-3 z-[200] flex justify-center pointer-events-none"
            style={{top:'calc(env(safe-area-inset-top, 0px) + 0.75rem)'}}>
            <button type="button" onClick={() => { setPerformanceNotice(null); handleSelectMenu('dashboard'); }}
              className="pointer-events-auto flex items-center gap-2 rounded-2xl bg-emerald-800 px-4 py-3 text-xs font-bold text-white shadow-lg">
              <Bell className="size-4 shrink-0" />
              دانش‌آموز {performanceNotice.count === 1 ? 'یک' : performanceNotice.count.toLocaleString('fa-IR')} عملکرد جدید ثبت کرد.
              <span className="underline">مشاهده</span>
            </button>
          </div>
        )}
      {/* =====================================================================
          UNIFIED TOP HEADER BAR (Warm Orange Gradient — Desktop & Mobile)
          Opaque sticky dock masks safe-area-inset-top & rounded corners so
          scrolled content cleanly disappears underneath and NEVER bleeds above.
      ===================================================================== */}
      <div className="mp-sticky-header-dock sticky top-0 z-40 px-2.5 sm:px-4 md:px-5 pb-1.5">
        <header className="mp-header-orange mx-auto max-w-[1640px] flex items-center justify-between gap-2 px-3 md:px-5 h-[48px] md:h-[56px] rounded-[18px] md:rounded-[20px]">
          {/* Right Zone: Brand Lockup + Active Section / Mobile Date */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <a
              href="#home"
              onClick={(e) => {
                e.preventDefault();
                handleSelectMenu('home');
              }}
              className="flex items-center gap-2 leading-none cursor-pointer select-none shrink-0"
            >
              <img
                src={martiaIconUrl}
                alt="لوگوی رسمی M Planner"
                className="w-10 h-10 md:w-12 md:h-12 shrink-0 object-contain"
              />
              <div className="flex flex-col justify-center min-w-0">
                <span className="mp-header-text-main text-[14.5px] sm:text-[16px] md:text-[17px] font-black tracking-tight text-white whitespace-nowrap leading-tight">
                  M Planner
                </span>
                <span className="mp-header-text-muted sm:hidden text-[10px] font-bold text-amber-100/95 mt-0.5 tabular-nums whitespace-nowrap leading-none">
                  {todayHeaderDate}
                </span>
              </div>
            </a>

            <span
              aria-hidden="true"
              className="mp-header-divider hidden sm:inline-block h-5 w-px bg-white/25 mx-0.5 shrink-0"
            />

            <span className="mp-header-text-main hidden sm:inline-block text-[13px] font-extrabold text-white/95 truncate">
              {activeSectionTitle}
            </span>
          </div>

          {/* Center-Left Zone: Authoritative Current Shamsi Date (Desktop/Tablet) */}
          <div className="mp-header-control hidden sm:inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold tabular-nums whitespace-nowrap shrink-0">
            <CalendarDays className="w-3.5 h-3.5 shrink-0" />
            <span>امروز، {todayHeaderDate}</span>
          </div>

          {/* Left Zone: Interactive Actions (PWA + Reminder Bell + Theme + Student Profile Pill) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <PWAInstallButton />

            <button type="button" aria-haspopup="dialog" title="یادآور هوشمند زمان مطالعه" aria-label="یادآور هوشمند زمان مطالعه"
              onClick={() => setReminderOpen(true)}
              className="mp-header-control rounded-xl cursor-pointer size-[34px] md:size-9 flex items-center justify-center">
              <AlarmClock className="size-4 md:size-[18px]"/>
            </button>
            {/* Functional Smart Study Reminder Toggle */}
            <button
              type="button"
              onClick={androidParent ? () => void nativeInvoke()?.('performance_alert', {action:'settings'}).catch(() => window.alert('تنظیمات اعلان برنامه را در اندروید باز کن.')) : handleToggleHeaderReminder}
              aria-label={androidParent ? 'تنظیمات اعلان عملکرد' : reminderEnabled ? 'غیرفعال کردن یادآور مطالعه' : 'فعال کردن یادآور مطالعه'}
              title={androidParent ? 'تنظیمات اعلان عملکرد' :
                reminderEnabled
                  ? 'یادآور هوشمند مطالعه فعال است (کلیک برای تغییر وضعیت)'
                  : 'یادآور هوشمند مطالعه غیرفعال است (کلیک برای فعال‌سازی)'
              }
              className="mp-header-control relative rounded-xl cursor-pointer h-[34px] w-[34px] md:h-[36px] md:w-[36px] flex items-center justify-center"
            >
              {androidParent ? <Bell className="size-4" /> : reminderEnabled ? (
                <>
                  <Bell className="w-[16px] h-[16px] md:w-[17px] md:h-[17px]" />
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-amber-300 ring-2 ring-[#EA580C] dark:ring-[#9A3412]" />
                </>
              ) : (
                <BellOff className="w-[16px] h-[16px] md:w-[17px] md:h-[17px] opacity-80" />
              )}
            </button>

            {/* Light / Dark Mode Switch */}
            <button
              type="button"
              onClick={() => setIsDark(!isDark)}
              aria-label="تغییر پوسته روز و شب"
              title={isDark ? 'تغییر به پوسته روشن' : 'تغییر به پوسته تاریک'}
              className="mp-header-control rounded-xl cursor-pointer h-[34px] w-[34px] md:h-[36px] md:w-[36px] flex items-center justify-center"
            >
              {isDark ? (
                <Sun className="w-[16px] h-[16px] md:w-[17px] md:h-[17px]" />
              ) : (
                <Moon className="w-[16px] h-[16px] md:w-[17px] md:h-[17px]" />
              )}
            </button>

            {/* Clickable Student Profile Pill */}
            <button
              type="button"
              onClick={() => handleSelectCoreSection('profile')}
              aria-label="مشاهده پروفایل دانش‌آموز"
              className="mp-header-control hidden sm:inline-flex items-center gap-2 pr-1.5 pl-3 py-1 rounded-full cursor-pointer h-[36px]"
            >
              <StudentAvatar
                profile={studentProfile}
                sizeClass="w-7 h-7"
                roundedClass="rounded-full"
              />
              <span className="mp-header-text-main text-xs font-extrabold text-white max-w-[130px] truncate">
                {studentProfile.fullName}
              </span>
              <ChevronDown className="mp-header-text-muted w-3.5 h-3.5 text-white/80 shrink-0" />
            </button>
          </div>
        </header>
      </div>

      {/* =====================================================================
          WORKSPACE SHELL:
          - Desktop/Laptop (md+): Floating Right-hand Collapsible 8-Item Sidebar + Fluid Main Content
          - Mobile (<md): Single-column viewport with Compact Bottom Nav + Version Footer
      ===================================================================== */}
      <div className="flex-1 flex min-h-0 w-full max-w-[1640px] mx-auto px-0 md:px-5 md:gap-4 lg:gap-5">
        {/* Right-Hand Desktop Sidebar (in RTL flex row, first child sits on the RIGHT) */}
        <DesktopSidebar
          activeMenu={activeMenu}
          collapsed={isSidebarCollapsed}
          onToggleCollapse={handleToggleSidebarCollapse}
          onSelectMenu={handleSelectMenu}
        />

        {/* Main Content Viewport */}
        <main
          className={`flex-1 min-w-0 w-full px-3 sm:px-4 md:px-0 ${
 activeMenu === 'home'
 ? 'pt-0.5 md:pt-3 mp-main-mobile-pad-home md:pb-8'
 : 'py-2.5 md:py-3.5 mp-main-mobile-pad md:pb-10'
 }`}
        >
          <div className="w-full mx-auto">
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

            {/* Slim non-intrusive Demo mode strip (ONLY in Demo builds or Developer Demo Preview) */}
            {licenseState.isDemoEnforced && (
              <div className="mp-card mb-3 rounded-2xl px-3.5 py-2 border border-amber-300/75 dark:border-amber-700/60 bg-amber-50/85 dark:bg-amber-950/30 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-amber-950 dark:text-amber-100 min-w-0">
                  <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0" />
                  <span className="font-extrabold">
                    {licenseState.isDemoPreview ? 'پیش‌نمایش نسخه دمو فعال است' : 'نسخه دمو فعال است'}
                  </span>
                  <span className="hidden md:inline-flex items-center gap-1 text-[11px] font-bold text-amber-800/85 dark:text-amber-200/80 min-w-0">
                    <span>• شناسه دستگاه:</span>
                    <span dir="ltr" className="font-mono font-black max-w-[200px] truncate">
                      {licenseState.deviceId}
                    </span>
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {licenseState.isDemoPreview && (
                    <button
                      type="button"
                      onClick={() => setDemoPreviewMode(false)}
                      className="px-2.5 py-1 rounded-xl text-[11px] font-extrabold bg-slate-800 text-white hover:bg-slate-700 cursor-pointer"
                    >
                      خروج از پیش‌نمایش
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setLicenseModalTab('activate')}
                    className="mp-btn-primary inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-extrabold text-white cursor-pointer"
                  >
                    <KeyRound className="w-3 h-3" />
                    فعال‌سازی
                  </button>
                  <button
                    type="button"
                    onClick={() => setLicenseModalTab('buy')}
                    className="px-2.5 py-1 rounded-xl text-[11px] font-extrabold border border-amber-400/80 dark:border-amber-600/80 text-amber-900 dark:text-amber-200 hover:bg-amber-100/80 dark:hover:bg-amber-900/40 cursor-pointer"
                  >
                    خرید لایسنس
                  </button>
                </div>
              </div>
            )}

            {/* Non-destructive Super Admin Workspace Inspection Banner */}
            {cloudStatus.isSuperAdminInspecting && (
              <div className="mb-4 rounded-2xl border-2 border-indigo-400 dark:border-indigo-600 bg-indigo-50/95 dark:bg-indigo-950/60 px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 text-xs font-bold">
                <div className="flex items-center gap-2 text-indigo-950 dark:text-indigo-100 min-w-0">
                  <ShieldCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <span className="leading-relaxed">
                    حالت بررسی مدیر کل روی فضای کاری «{cloudStatus.inspectingWorkspaceName}» ({cloudStatus.inspectingWorkspaceId}) — مالکیت و نقش دانش‌آموز بدون تغییر حفظ شده است.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void firebaseCloudSync.exitSuperAdminInspection()}
                  className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-1.5 text-[11px] font-black cursor-pointer shrink-0"
                >
                  خروج از حالت بررسی
                </button>
              </div>
            )}

            {/* Quiet operational banner strictly in Cloud mode when offline-queued, disconnected, pending approval, or read-only role */}
            {cloudStatus.connectionMode === 'cloud' &&
              !cloudStatus.isSuperAdminInspecting &&
              (cloudStatus.permissions.isReadOnly ||
                cloudStatus.membershipStatus === 'pending' ||
                cloudStatus.hasPendingOfflineChanges ||
                !cloudStatus.isNetworkOnline) && (
                <div className="mp-card mb-4 rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                  <div className="flex items-center gap-2 text-[#1E1B4B] dark:text-slate-200">
                    {cloudStatus.permissions.isReadOnly ? (
                      <Eye className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                    ) : (
                      <CloudOff className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    )}
                    <span>
                      {cloudStatus.membershipStatus === 'pending'
                        ? 'حالت آنلاین: درخواست عضویت شما در انتظار تأیید مدیر فضای کاری است (اطلاعات محلی شما همچنان قابل استفاده است و پس از تأیید همگام‌سازی می‌شوند)'
                        : cloudStatus.permissions.isReadOnly
                        ? cloudStatus.membershipStatus === 'disabled'
                          ? 'دسترسی شما در این فضای کاری توسط مدیر غیرفعال شده است'
                          : 'حالت مشترک: دسترسی فقط‌خواندنی (والدین / مشاور بدون مجوز ویرایش)'
                        : !cloudStatus.isNetworkOnline
                        ? 'قطع ارتباط با سرور — تغییرات روی دستگاه ذخیره و پس از اتصال ارسال می‌شوند'
                        : cloudStatus.errorMessage || (cloudStatus.isSyncing ? 'در حال همگام‌سازی…' :
                          !cloudStatus.autoSyncEnabled ? 'ارسال خودکار خاموش است. تغییرات روی دستگاه ذخیره شده‌اند.' : 'تغییرات در انتظار ارسال به فضای ابری است')}
                    </span>
                  </div>
                  {cloudStatus.hasPendingOfflineChanges &&
                    cloudStatus.isNetworkOnline &&
                    !cloudStatus.permissions.isReadOnly && (
                      <button
                        type="button"
                        onClick={() => void firebaseCloudSync.pushToCloudNow()}
                        className="mp-btn-primary px-3 py-1.5 rounded-xl text-[11px] font-extrabold text-white cursor-pointer"
                      >
                        ارسال صف تغییرات
                      </button>
                    )}
                </div>
              )}

            {!loading && bootstrapData && (
              <Suspense fallback={<SectionPageSkeleton menu={activeMenu} />}>
                <StudyReminderManager key={userAccount.accountId}
                  open={reminderOpen} onClose={()=>setReminderOpen(false)} refresh={dataMutationTick}
                  selectedDate={activeMenu==='planner'?plannerDay:todayIsoState}
                  onOpenPlan={plan=>{
                    setReminderPlan(plan);
                    if(activeMenu!=='planner') handleNavigateToPlanner();
                  }}/>
                <ReviewReminder account={userAccount.accountId} enabled={reminderEnabled && ['student','manager','super_admin'].includes(userAccount.userType)} refresh={dataMutationTick} go={()=>{review(Date.now());handleNavigateToPlanner()}}/>
                {/* Unified Responsive Home Hub (Available on BOTH Desktop and Mobile) */}
                {visitedMenus.has('home') && (
                  <div className={activeMenu === 'home' ? 'block' : 'hidden'}>
                    <HomeHubView refreshTrigger={getTabRefreshTrigger('home')} onSelectMenu={handleSelectCoreSection} />
                  </div>
                )}

                {activeMenu==='smart' && <SmartStudy refresh={getTabRefreshTrigger('smart')}/>}
                {visitedMenus.has('dashboard') && (
                  <div className={activeMenu === 'dashboard' ? 'block' : 'hidden'}>
                    <DashboardView
                      isActive={activeMenu === 'dashboard'}
                      refreshTrigger={getTabRefreshTrigger('dashboard')}
                    />
                  </div>
                )}

                {visitedMenus.has('planner') && (
                  <div className={activeMenu === 'planner' ? 'block' : 'hidden'}>
                    <PlannerView
                      isActive={activeMenu === 'planner'}
                      resetNonce={menuVisitNonce}
                      ledgerRevision={dataMutationTick}
                      reviewTick={reviewTick}
                      onPlannerDay={setPlannerDay}
                      reminderPlan={reminderPlan}
                      onReminderHandled={()=>setReminderPlan(null)}
                      studentGrade={studentProfile.gradeLevel}
                      categories={bootstrapData.categories}
                      studyTypes={bootstrapData.studyTypes}
                      priorities={bootstrapData.priorities}
                      subjects={bootstrapData.subjects}
                      onDataMutated={handlePlanMutated}
                      onNavigateToDefinitions={handleNavigateToGuide}
                      onInspectSubject={handleInspectSubjectFromPlanner}
                      refreshTrigger={getTabRefreshTrigger('planner')}
                    />
                  </div>
                )}

                {visitedMenus.has('reports') && (
                  <div className={activeMenu === 'reports' ? 'block' : 'hidden'}>
                    <ReportsHubView
                      isActive={activeMenu === 'reports'}
                      resetNonce={menuVisitNonce}
                      subjects={bootstrapData.subjects}
                      categories={bootstrapData.categories}
                      onNavigateToPlanner={handleNavigateToPlanner}
                      initialSubjectId={initialReportSubjectId}
                      refreshTrigger={getTabRefreshTrigger('reports')}
                    />
                  </div>
                )}

                {visitedMenus.has('other-activities') && (
                  <div className={activeMenu === 'other-activities' ? 'block' : 'hidden'}>
                    <OtherActivitiesReportView
                      categories={bootstrapData.categories}
                      refreshTrigger={getTabRefreshTrigger('other-activities')}
                    />
                  </div>
                )}

                {visitedMenus.has('guide') && (
                  <div className={activeMenu === 'guide' ? 'block' : 'hidden'}>
                    <MetricsDefinitionsView
                      isActive={activeMenu === 'guide'}
                      resetNonce={menuVisitNonce}
                      externalNavRequest={guideNavRequest}
                      onNavigateToCoefficient={handleNavigateToCoefficient}
                    />
                  </div>
                )}

                {visitedMenus.has('subjects') && (
                  <div className={activeMenu === 'subjects' ? 'block' : 'hidden'}>
                    <SubjectsView
                      isActive={activeMenu === 'subjects'}
                      studentGrade={studentProfile.gradeLevel}
                      subjects={bootstrapData.subjects}
                      onRefreshBootstrap={loadBootstrap}
                      licenseState={effectiveLicenseState}
                      onOpenLicenseModal={(tab) => setLicenseModalTab(tab)}
                    />
                  </div>
                )}

                {visitedMenus.has('settings') && (
                  <div className={activeMenu === 'settings' ? 'block' : 'hidden'}>
                    <SettingsView
                      isActive={activeMenu === 'settings'}
                      resetNonce={menuVisitNonce}
                      categories={bootstrapData.categories}
                      studyTypes={bootstrapData.studyTypes}
                      priorities={bootstrapData.priorities}
                      onRefreshBootstrap={loadBootstrap}
                      initialSubTab={settingsInitialSubTab}
                      highlightedCoeffKey={highlightedCoeffKey}
                      onNavigateToDefinition={handleNavigateToDefinitionFromSettings}
                      onNavigateToTableRow={handleNavigateToTableRowFromSettings}
                      onNavigateToProfile={handleNavigateToProfile}
                      licenseState={effectiveLicenseState}
                      onOpenLicenseModal={(tab) => setLicenseModalTab(tab)}
                    />
                  </div>
                )}

                {visitedMenus.has('profile') && (
                  <div className={activeMenu === 'profile' ? 'block' : 'hidden'}>
                    <UserProfileView
                      subjects={bootstrapData.subjects}
                      refreshTrigger={getTabRefreshTrigger('profile')}
                      onSignOut={handleSignOutAccount}
                    />
                  </div>
                )}
              </Suspense>
            )}
          </div>
        </main>
      </div>

      {/* =====================================================================
          MOBILE 5-ITEM BOTTOM NAVIGATION BAR
          ۱. خانه | ۲. عملکرد | ۳. برنامه‌ریزی (مرکز - برجسته) | ۴. دروس | ۵. غیردرسی
      ===================================================================== */}
      <MobileBottomNav
        activeMenu={activeMenu}
        onSelectMenu={handleSelectMenu}
      />

      {exitToastVisible && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-22 md:bottom-6 left-1/2 -translate-x-1/2 z-[120] px-4 py-2.5 rounded-full bg-slate-900/92 dark:bg-slate-100/95 text-white dark:text-slate-950 text-xs font-extrabold border border-white/15 dark:border-slate-300 whitespace-nowrap pointer-events-none"
        >
          برای خروج از برنامه، دکمه بازگشت را دوباره فشار دهید
        </div>
      )}

      {reconnectToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-16 left-1/2 -translate-x-1/2 z-[125] px-4 py-2.5 rounded-full bg-emerald-700 text-white text-xs font-extrabold border border-emerald-400/40 whitespace-nowrap pointer-events-none"
        >
          {reconnectToast}
        </div>
      )}

      {licenseModalTab !== null && (
        <LicenseGateModal
          variant="modal"
          initialTab={licenseModalTab}
          licenseState={licenseState}
          onClose={() => setLicenseModalTab(null)}
          onActivated={() => setLicenseModalTab(null)}
        />
      )}
    </div>
  );
}
