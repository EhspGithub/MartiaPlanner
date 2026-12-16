import { OnlineSettings } from './OnlineStudy';
import {ReasonSettings} from './PlanReview';
import { UpdatePanel } from './UpdatePanel';
import { MartiaIcon3D } from './ui/MartiaIcon3D.tsx';
import { AppSelect } from './ui/AppSelect';
import type { MartiaIcon3DId, PastelCardTone } from '../config/icons3d.ts';
import React, { useState, useEffect, useRef } from 'react';
import {
  Plus,
  Edit3,
  Trash2,
  Check,
  X,
  Download,
  Upload,
  CheckCircle2,
  Database,
  Tag,
  Bell,
  Sparkles,
  RefreshCw,
  FileText,
  ShieldCheck,
  AlertTriangle,
  ArchiveRestore,
  FlaskConical,
  Sliders,
  Palette,
  LayoutGrid,
  ArrowRight,
  ListChecks,
  BookOpenCheck,
  Award,
  Cloud,
  MessageSquareText,
  KeyRound,
} from 'lucide-react';
import type {
  ActivityCategory,
  StudyActivityType,
  PriorityLevel,
  ActivityGroupType,
} from '../types.ts';
import { api } from '../services/api.ts';
import { firebaseCloudSync, type CloudSyncStatus } from '../services/firebaseCloudSync.ts';
import {
  toPersianDigits,
  formatJalaliNumeric,
  syncMotivationalQuotesBank,
  getMotivationalQuotesStats,
} from '../utils/jalali.ts';
import { APP_VERSION, APP_RELEASE_TAG, RELEASE_HISTORY } from '../version.ts';
import {
  getSmartReminderEnabled,
  setSmartReminderEnabled,
  SMART_REMINDER_EVENT_NAME,
} from './StudyReminderManager.tsx';
import {
  getMicroCelebrationsEnabled,
  setMicroCelebrationsEnabled,
  MICRO_CELEBRATION_EVENT_NAME,
} from '../utils/motionPreferences.ts';
import { CoefficientsSettingsPanel } from './CoefficientsSettingsPanel.tsx';
import { AppearanceSettingsPanel } from './AppearanceSettingsPanel.tsx';
import { DatabaseConnectionView } from './DatabaseConnectionView.tsx';
import { SmsSettingsPanel } from './SmsSettingsPanel.tsx';
import { BannerIllustration3D, PASTEL_TONE_CLASS } from './ui/DesignPrimitives.tsx';
import { LicenseSettingsPanel } from './LicenseSettingsPanel.tsx';
import { DemoFeatureLockCard } from './DemoFeatureLockCard.tsx';
import {
  getLicenseStateSync,
  isCloudSyncAllowedByLicense,
  isSmsAllowedByLicense,
  isBackupExportAllowedByLicense,
  type ActiveLicenseState,
} from '../services/licenseService.ts';
import type { AnalyticsCoefficientsConfig } from '../utils/analyticsCoefficients.ts';
import { stripPriorityCodeSuffix } from '../utils/priorityLabels.ts';
import { backNavigationManager, useBackHandler } from '../utils/backNavigationManager.ts';

export type SettingsTabId =
  | 'general'
  | 'appearance'
  | 'license'
  | 'database'
  | 'sms'
  | 'backup'
  | 'sampleData'
  | 'categories'
  | 'coefficients'
  | 'analysis'
  | 'updates';

interface SettingsViewProps {
  categories: ActivityCategory[];
  studyTypes: StudyActivityType[];
  priorities: PriorityLevel[];
  onRefreshBootstrap: () => Promise<void>;
  initialSubTab?: SettingsTabId;
  highlightedCoeffKey?: keyof AnalyticsCoefficientsConfig | null;
  onNavigateToDefinition?: (definitionId: string) => void;
  onNavigateToTableRow?: (rowId: string) => void;
  onNavigateToProfile?: () => void;
  licenseState?: ActiveLicenseState;
  onOpenLicenseModal?: (tab: 'activate' | 'buy') => void;
  isActive?: boolean;
  resetNonce?: number;
}

const ACTIVITY_GROUP_LABELS: Record<ActivityGroupType, string> = {
  educational: 'گروه ۱: آموزشی و یادگیری',
  restricted: 'گروه ۲: تفریحی و محدودشونده (گوشی/بازی/تلویزیون)',
  essential: 'گروه ۳: ضروری و بازیابی (استراحت/غذا/ورزش)',
};

function buildFallbackChangelogMarkdown(): string {
  const lines: string[] = [
    '# تاریخچه نسخه‌ها و تغییرات برنامه — M Planner',
    '',
    'فهرست کامل تغییرات، امکانات جدید و بهبودهای ارائه‌شده در نسخه‌های مختلف برنامه:',
    '',
    '---',
    '',
  ];
  for (const rel of RELEASE_HISTORY) {
    lines.push(`## [${rel.version}] (${rel.tag}) — ${rel.title}`);
    for (const ch of rel.changes) {
      lines.push(`- ${ch}`);
    }
    lines.push('', '---', '');
  }
  return lines.join('\n');
}

interface SettingsTabMeta {
  id: SettingsTabId;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: PastelCardTone;
  illustration?: MartiaIcon3DId;
}

const SETTINGS_TABS: SettingsTabMeta[] = [
  {
    id: 'general',
    label: 'کلیات',
    mobileLabel: 'کلیات',
    icon: LayoutGrid,
    tone: 'lilac', illustration: 'puzzle',
  },
  {
    id: 'appearance',
    label: 'ظاهر برنامه',
    mobileLabel: 'ظاهر برنامه',
    icon: Palette,
    tone: 'peach',
  },
  {
    id: 'license',
    label: 'لایسنس و فعال‌سازی',
    mobileLabel: 'لایسنس',
    icon: KeyRound,
    tone: 'cream', illustration: 'winged-shield',
  },
  {
    id: 'database',
    label: 'اتصال و فضای ابری',
    mobileLabel: 'فضای ابری',
    icon: Cloud,
    tone: 'aqua', illustration: 'cloud-sync',
  },
  {
    id: 'sms',
    label: 'ارسال پیامک',
    mobileLabel: 'ارسال پیامک',
    icon: MessageSquareText,
    tone: 'mint', illustration: 'reminder',
  },
  {
    id: 'backup',
    label: 'پشتیبان‌گیری و بازیابی',
    mobileLabel: 'پشتیبان و بازیابی',
    icon: Database,
    tone: 'sky', illustration: 'chest',
  },
  {
    id: 'sampleData',
    label: 'داده‌ها',
    mobileLabel: 'داده‌ها',
    icon: FlaskConical,
    tone: 'lavender', illustration: 'stats',
  },
  {
    id: 'categories',
    label: 'تعاریف', mobileLabel: 'تعاریف',
    icon: ListChecks,
    tone: 'rose', illustration: 'bookmark',
  },
  {
    id: 'coefficients',
    label: 'تنظیم ضرایب',
    mobileLabel: 'تنظیم ضرایب',
    icon: Sliders,
    tone: 'mint',
  },
  {
    id: 'analysis',
    label: 'تحلیل هوشمند',
    mobileLabel: 'تحلیل هوشمند',
    icon: Sparkles,
    tone: 'mint',
  },
  {
    id: 'updates',
    label: 'به‌روزرسانی',
    mobileLabel: 'به‌روزرسانی',
    icon: RefreshCw,
    tone: 'sky',
  },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  categories,
  studyTypes,
  priorities,
  onRefreshBootstrap,
  initialSubTab,
  highlightedCoeffKey,
  onNavigateToDefinition,
  onNavigateToTableRow,
  onNavigateToProfile,
  licenseState,
  onOpenLicenseModal,
  isActive = true,
  resetNonce = 0,
}) => {
  const activeLicenseState = licenseState || getLicenseStateSync();
  const handleOpenActivateLicense = () => {
    if (onOpenLicenseModal) onOpenLicenseModal('activate');
    else {
      setActiveSubTab('license');
      setMobileSubPage('license');
    }
  };
  const handleOpenBuyLicense = () => {
    if (onOpenLicenseModal) onOpenLicenseModal('buy');
    else {
      setActiveSubTab('license');
      setMobileSubPage('license');
    }
  };
  const [activeSubTab, setActiveSubTab] = useState<SettingsTabId>(initialSubTab || 'general');
  const [mobileSubPage, setMobileSubPage] = useState<SettingsTabId | null>(() =>
    highlightedCoeffKey ? 'coefficients' : null
  );

  useEffect(() => {
    if (initialSubTab) {
      setActiveSubTab(initialSubTab);
      if (initialSubTab !== 'general') {
        setMobileSubPage(initialSubTab);
      } else if (!highlightedCoeffKey) {
        setMobileSubPage(null);
      }
    }
  }, [initialSubTab, highlightedCoeffKey]);

  // Reset sub-pages & transient modals whenever navigating away from Settings or explicitly re-entering root Settings
  useEffect(() => {
    if (!isActive) {
      setMobileSubPage(null);
      setActiveSubTab('general');
      setPendingRestoreCandidate(null);
      setIsChangelogModalOpen(false);
      setDeletingCategory(null);
      setDeletingStudyType(null);
      setConfirmDeleteSampleModal(false);
      setConfirmReplaceWeeklySampleModal(false);
      setConfirmDeleteWeeklySampleModal(false);
    }
  }, [isActive]);

  useEffect(() => {
    if (isActive && resetNonce > 0 && (!initialSubTab || initialSubTab === 'general') && !highlightedCoeffKey) {
      setMobileSubPage(null);
      setActiveSubTab('general');
    }
  }, [isActive, resetNonce, initialSubTab, highlightedCoeffKey]);

  useEffect(() => {
    if (highlightedCoeffKey) {
      setActiveSubTab('coefficients');
      setMobileSubPage('coefficients');
    }
  }, [highlightedCoeffKey]);

  useEffect(() => {
    if (!isActive) return;
    if (mobileSubPage !== null) {
      return backNavigationManager.register(110, () => {
        setMobileSubPage(null);
        return true;
      });
    }
    if (activeSubTab !== 'general') {
      return backNavigationManager.register(110, () => {
        setActiveSubTab('general');
        return true;
      });
    }
  }, [isActive, mobileSubPage, activeSubTab]);

  // Smart Study Reminder visibility setting
  const [smartReminderEnabledState, setSmartReminderEnabledState] = useState<boolean>(() =>
    getSmartReminderEnabled()
  );

  useEffect(() => {
    const syncHandler = () => {
      setSmartReminderEnabledState(getSmartReminderEnabled());
    };
    window.addEventListener(SMART_REMINDER_EVENT_NAME, syncHandler);
    return () => window.removeEventListener(SMART_REMINDER_EVENT_NAME, syncHandler);
  }, []);

  const handleToggleSmartReminder = () => {
    const next = !smartReminderEnabledState;
    setSmartReminderEnabledState(next);
    setSmartReminderEnabled(next);
  };

  // Micro-Celebration & Reduced Motion / Minimal Mode setting
  const [microCelebrationsEnabledState, setMicroCelebrationsEnabledState] = useState<boolean>(() =>
    getMicroCelebrationsEnabled()
  );

  useEffect(() => {
    const syncMotionHandler = () => {
      setMicroCelebrationsEnabledState(getMicroCelebrationsEnabled());
    };
    window.addEventListener(MICRO_CELEBRATION_EVENT_NAME, syncMotionHandler);
    return () => window.removeEventListener(MICRO_CELEBRATION_EVENT_NAME, syncMotionHandler);
  }, []);

  const handleToggleMicroCelebrations = () => {
    const next = !microCelebrationsEnabledState;
    setMicroCelebrationsEnabledState(next);
    setMicroCelebrationsEnabled(next);
  };

  // Motivational Quotes Bank state
  const [quotesStats, setQuotesStats] = useState(() => getMotivationalQuotesStats());
  const [quotesSyncLoading, setQuotesSyncLoading] = useState<boolean>(false);
  const [quotesSyncMessage, setQuotesSyncMessage] = useState<string | null>(null);

  const handleSyncMotivationalQuotes = async () => {
    setQuotesSyncLoading(true);
    setQuotesSyncMessage(null);
    const res = await syncMotivationalQuotesBank();
    setQuotesStats(getMotivationalQuotesStats());
    setQuotesSyncMessage(res.message);
    setQuotesSyncLoading(false);
  };

  // Category CRUD state
  const [newCategoryTitle, setNewCategoryTitle] = useState('');
  const [newCategoryIsStudy, setNewCategoryIsStudy] = useState<number>(0);
  const [newCategoryGroup, setNewCategoryGroup] = useState<ActivityGroupType>('essential');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editCatTitle, setEditCatTitle] = useState('');
  const [editCatGroup, setEditCatGroup] = useState<ActivityGroupType>('essential');
  const [deletingCategory, setDeletingCategory] = useState<ActivityCategory | null>(null);

  // StudyType CRUD state
  const [newStudyTypeTitle, setNewStudyTypeTitle] = useState('');
  const [newStudyTypeDesc, setNewStudyTypeDesc] = useState('');
  const [editingStId, setEditingStId] = useState<string | null>(null);
  const [editStTitle, setEditStTitle] = useState('');
  const [editStDesc, setEditStDesc] = useState('');
  const [deletingStudyType, setDeletingStudyType] = useState<StudyActivityType | null>(null);

  // Priority Edit state
  const [editingPriorityCode, setEditingPriorityCode] = useState<string | null>(null);
  const [editPriorityLabel, setEditPriorityLabel] = useState('');

  // Section 4: Comprehensive Backup & Restore state
  const [backupLoading, setBackupLoading] = useState<boolean>(false);
  const [restoreLoading, setRestoreLoading] = useState<boolean>(false);
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [autoBackupBeforeRestore, setAutoBackupBeforeRestore] = useState<boolean>(true);
  const [pendingRestoreCandidate, setPendingRestoreCandidate] = useState<{
    fileName: string;
    normalizedPayload: any;
    summary: {
      version: string;
      exportedAt: string;
      subjectsCount: number;
      unitsCount: number;
      plansCount: number;
      performanceLogsCount: number;
      categoriesCount: number;
      studyTypesCount: number;
      prioritiesCount: number;
      studyGoalsCount: number;
      timeBudgetsCount: number;
      hasClientPreferences: boolean;
    };
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  // Section 3: External Release Notes (CHANGELOG.md) Modal Viewer state
  const [isChangelogModalOpen, setIsChangelogModalOpen] = useState<boolean>(false);
  const [changelogContent, setChangelogContent] = useState<string>('');
  const [changelogLoading, setChangelogLoading] = useState<boolean>(false);

  const handleOpenChangelogModal = async () => {
    setIsChangelogModalOpen(true);
    if (changelogContent) return;
    setChangelogLoading(true);
    const md = await api.getChangelogDocument();
    setChangelogContent(md || buildFallbackChangelogMarkdown());
    setChangelogLoading(false);
  };

  // Sample Data (3-Month Demo Dataset + 1-Week Verification Dataset) state
  const [sampleDataStatus, setSampleDataStatus] = useState<{
    hasSampleData: boolean;
    samplePlansCount: number;
    samplePerformancesCount: number;
    sampleDaysCount: number;
    hasWeeklySampleData?: boolean;
    weeklySamplePlansCount?: number;
    weeklySamplePerformancesCount?: number;
    weeklySampleDaysCount?: number;
  }>({
    hasSampleData: false,
    samplePlansCount: 0,
    samplePerformancesCount: 0,
    sampleDaysCount: 0,
    hasWeeklySampleData: false,
    weeklySamplePlansCount: 0,
    weeklySamplePerformancesCount: 0,
    weeklySampleDaysCount: 0,
  });
  const [sampleDataLoading, setSampleDataLoading] = useState<boolean>(false);
  const [weeklySampleLoading, setWeeklySampleLoading] = useState<boolean>(false);
  const [sampleDataMessage, setSampleDataMessage] = useState<string | null>(null);
  const [sampleDataError, setSampleDataError] = useState<string | null>(null);
  const [confirmDeleteSampleModal, setConfirmDeleteSampleModal] = useState<boolean>(false);
  const [confirmDeleteWeeklySampleModal, setConfirmDeleteWeeklySampleModal] =
    useState<boolean>(false);
  const [confirmReplaceWeeklySampleModal, setConfirmReplaceWeeklySampleModal] =
    useState<boolean>(false);

  // Back button hierarchical closing for all open Settings modals (only while Settings tab is active)
  useBackHandler(
    isActive && Boolean(pendingRestoreCandidate),
    210,
    () => setPendingRestoreCandidate(null),
    true
  );
  useBackHandler(isActive && isChangelogModalOpen, 210, () => setIsChangelogModalOpen(false), true);
  useBackHandler(isActive && Boolean(deletingCategory), 210, () => setDeletingCategory(null), true);
  useBackHandler(isActive && Boolean(deletingStudyType), 210, () => setDeletingStudyType(null), true);
  useBackHandler(
    isActive && confirmDeleteSampleModal,
    210,
    () => setConfirmDeleteSampleModal(false),
    true
  );
  useBackHandler(
    isActive && confirmReplaceWeeklySampleModal,
    210,
    () => setConfirmReplaceWeeklySampleModal(false),
    true
  );
  useBackHandler(
    isActive && confirmDeleteWeeklySampleModal,
    210,
    () => setConfirmDeleteWeeklySampleModal(false),
    true
  );

  const refreshSampleDataStatus = async () => {
    try {
      const st = await api.getSampleDataStatus();
      setSampleDataStatus(st);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    refreshSampleDataStatus();
  }, []);

  const handleSeedSampleData = async () => {
    if (!cloudPermissions.canManageSampleData) return;
    try {
      setSampleDataLoading(true);
      setSampleDataError(null);
      setSampleDataMessage(null);
      const res = await api.seedSampleData();
      setSampleDataStatus((prev) => ({
        ...prev,
        ...res,
      }));
      await onRefreshBootstrap();
      if (res.alreadyLoaded) {
        setSampleDataMessage(
          `داده‌های نمونه ۳ ماهه قبلاً در سامانه بارگذاری شده‌اند (${toPersianDigits(
            res.samplePlansCount
          )} فعالیت در ${toPersianDigits(res.sampleDaysCount)} روز) و از ثبت تکراری جلوگیری شد.`
        );
      } else {
        setSampleDataMessage(
          `داده‌های نمونه ۳ ماهه شامل ${toPersianDigits(
            res.samplePlansCount
          )} برنامه مطالعاتی و فعالیت روزانه و ${toPersianDigits(
            res.samplePerformancesCount
          )} رکورد عملکرد و XP در ${toPersianDigits(
            res.sampleDaysCount
          )} روز با موفقیت به سامانه اضافه شد.`
        );
      }
    } catch (err: any) {
      setSampleDataError(err.message || 'خطا در افزودن داده‌های نمونه');
    } finally {
      setSampleDataLoading(false);
    }
  };

  const handleConfirmDeleteSampleData = async () => {
    if (!cloudPermissions.canManageSampleData) return;
    try {
      setSampleDataLoading(true);
      setSampleDataError(null);
      setSampleDataMessage(null);
      const res = await api.deleteSampleData();
      setSampleDataStatus((prev) => ({
        ...prev,
        ...res,
      }));
      setConfirmDeleteSampleModal(false);
      await onRefreshBootstrap();
      setSampleDataMessage(
        `تمام داده‌های نمونه ۳ ماهه (${toPersianDigits(
          res.removedPlansCount || 0
        )} رکورد آزمایشی) با موفقیت پاک‌سازی شدند و داده‌های واقعی شما ۱۰۰٪ دست‌نخورده باقی ماندند.`
      );
    } catch (err: any) {
      setSampleDataError(err.message || 'خطا در حذف داده‌های نمونه');
    } finally {
      setSampleDataLoading(false);
    }
  };

  const handleSeedWeeklySampleData = async (replace = false) => {
    if (!cloudPermissions.canManageSampleData) return;
    if (sampleDataStatus.hasWeeklySampleData && !replace) {
      setConfirmReplaceWeeklySampleModal(true);
      return;
    }
    try {
      setWeeklySampleLoading(true);
      setConfirmReplaceWeeklySampleModal(false);
      setSampleDataError(null);
      setSampleDataMessage(null);
      const res = await api.seedWeeklySampleData(replace);
      setSampleDataStatus((prev) => ({
        ...prev,
        ...res,
      }));
      await onRefreshBootstrap();
      setSampleDataMessage(
        res.replaced
          ? `داده‌های نمونه یک‌هفته‌ای (شنبه ۱۶ آبان ۱۴۰۵ تا جمعه ۲۲ آبان ۱۴۰۵) بدون ایجاد رکورد تکراری با موفقیت بازنویسی و جایگزین شدند (${toPersianDigits(
              res.weeklySamplePlansCount
            )} فعالیت و ${toPersianDigits(res.weeklySamplePerformancesCount)} رکورد عملکرد در ۷ روز).`
          : `داده‌های نمونه یک‌هفته‌ای در بازه ثابت شنبه ۱۶ آبان ۱۴۰۵ تا جمعه ۲۲ آبان ۱۴۰۵ شامل ${toPersianDigits(
              res.weeklySamplePlansCount
            )} فعالیت و ${toPersianDigits(
              res.weeklySamplePerformancesCount
            )} رکورد عملکرد با موفقیت وارد سامانه شد. می‌توانید محاسبات گام‌به‌گام آن را در «منوی راهنما ← تب تعاریف ← محاسبات داده‌های نمونه یک‌هفته‌ای» مشاهده کنید.`
      );
    } catch (err: any) {
      setSampleDataError(err.message || 'خطا در ورود داده‌های نمونه یک‌هفته‌ای');
    } finally {
      setWeeklySampleLoading(false);
    }
  };

  const handleConfirmDeleteWeeklySampleData = async () => {
    if (!cloudPermissions.canManageSampleData) return;
    try {
      setWeeklySampleLoading(true);
      setSampleDataError(null);
      setSampleDataMessage(null);
      const res = await api.deleteWeeklySampleData();
      setSampleDataStatus((prev) => ({
        ...prev,
        ...res,
      }));
      setConfirmDeleteWeeklySampleModal(false);
      await onRefreshBootstrap();
      setSampleDataMessage(
        `داده‌های نمونه یک‌هفته‌ای (۱۶ تا ۲۲ آبان ۱۴۰۵ — ${toPersianDigits(
          res.removedWeeklyPlansCount || 0
        )} رکورد) با موفقیت حذف شدند و سایر داده‌های شما کاملاً دست‌نخورده باقی ماندند.`
      );
    } catch (err: any) {
      setSampleDataError(err.message || 'خطا در حذف داده‌های نمونه یک‌هفته‌ای');
    } finally {
      setWeeklySampleLoading(false);
    }
  };

  const [settingsCrudSubmitting, setSettingsCrudSubmitting] = useState(false);
  const [settingsCrudError, setSettingsCrudError] = useState<string | null>(null);
  const extractPermissions = (st: CloudSyncStatus) => ({
    role: st.permissions.role,
    isCloud: st.connectionMode === 'cloud',
    isReadOnly: st.permissions.isReadOnly,
    canBackupRestore: st.permissions.canBackupRestore,
    canManageSampleData: st.permissions.canManageSampleData,
    canManageWorkspaceSettings: st.permissions.canManageWorkspaceSettings,
    canManageCoefficients: st.permissions.canManageCoefficients,
  });

  const [cloudPermissions, setCloudPermissions] = useState(() =>
    extractPermissions(firebaseCloudSync.getStatus())
  );

  useEffect(() => {
    return firebaseCloudSync.subscribeStatus((st) => {
      setCloudPermissions(extractPermissions(st));
    });
  }, []);

  // Category Handlers
  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cloudPermissions.canManageWorkspaceSettings || settingsCrudSubmitting || !newCategoryTitle.trim()) return;
    try {
      setSettingsCrudError(null);
      setSettingsCrudSubmitting(true);
      await api.createCategory({
        title: newCategoryTitle.trim(),
        is_study: newCategoryIsStudy,
        activity_group: newCategoryIsStudy === 1 ? 'educational' : newCategoryGroup,
      });
      setNewCategoryTitle('');
      setNewCategoryIsStudy(0);
      setNewCategoryGroup('essential');
      await onRefreshBootstrap();
    } catch (err: any) {
      setSettingsCrudError(err?.message || 'خطا در افزودن عنوان فعالیت');
    } finally {
      setSettingsCrudSubmitting(false);
    }
  };

  const handleSaveCategory = async (id: string) => {
    if (!cloudPermissions.canManageWorkspaceSettings || settingsCrudSubmitting || !editCatTitle.trim()) return;
    try {
      setSettingsCrudError(null);
      setSettingsCrudSubmitting(true);
      await api.updateCategory(id, {
        title: editCatTitle.trim(),
        activity_group: editCatGroup,
      });
      setEditingCatId(null);
      await onRefreshBootstrap();
    } catch (err: any) {
      setSettingsCrudError(err?.message || 'خطا در ذخیره ویرایش عنوان فعالیت');
    } finally {
      setSettingsCrudSubmitting(false);
    }
  };

  const handleConfirmDeleteCategory = async () => {
    if (!cloudPermissions.canManageWorkspaceSettings || settingsCrudSubmitting || !deletingCategory) return;
    try {
      setSettingsCrudError(null);
      setSettingsCrudSubmitting(true);
      await api.deleteCategory(deletingCategory.id);
      setDeletingCategory(null);
      await onRefreshBootstrap();
    } catch (err: any) {
      setSettingsCrudError(err?.message || 'خطا در حذف عنوان فعالیت');
    } finally {
      setSettingsCrudSubmitting(false);
    }
  };

  // StudyType Handlers
  const handleAddStudyType = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cloudPermissions.canManageWorkspaceSettings || settingsCrudSubmitting || !newStudyTypeTitle.trim()) return;
    try {
      setSettingsCrudError(null);
      setSettingsCrudSubmitting(true);
      await api.createStudyType({
        title: newStudyTypeTitle.trim(),
        description: newStudyTypeDesc.trim(),
      });
      setNewStudyTypeTitle('');
      setNewStudyTypeDesc('');
      await onRefreshBootstrap();
    } catch (err: any) {
      setSettingsCrudError(err?.message || 'خطا در افزودن نوع فعالیت درسی');
    } finally {
      setSettingsCrudSubmitting(false);
    }
  };

  const handleSaveStudyType = async (id: string) => {
    if (!cloudPermissions.canManageWorkspaceSettings || settingsCrudSubmitting || !editStTitle.trim()) return;
    try {
      setSettingsCrudError(null);
      setSettingsCrudSubmitting(true);
      await api.updateStudyType(id, {
        title: editStTitle.trim(),
        description: editStDesc.trim(),
      });
      setEditingStId(null);
      await onRefreshBootstrap();
    } catch (err: any) {
      setSettingsCrudError(err?.message || 'خطا در ذخیره ویرایش نوع فعالیت درسی');
    } finally {
      setSettingsCrudSubmitting(false);
    }
  };

  const handleConfirmDeleteStudyType = async () => {
    if (!cloudPermissions.canManageWorkspaceSettings || settingsCrudSubmitting || !deletingStudyType) return;
    try {
      setSettingsCrudError(null);
      setSettingsCrudSubmitting(true);
      await api.deleteStudyType(deletingStudyType.id);
      setDeletingStudyType(null);
      await onRefreshBootstrap();
    } catch (err: any) {
      setSettingsCrudError(err?.message || 'خطا در حذف نوع فعالیت درسی');
    } finally {
      setSettingsCrudSubmitting(false);
    }
  };

  // Priority Handlers
  const handleSavePriority = async (code: string) => {
    if (!cloudPermissions.canManageWorkspaceSettings || settingsCrudSubmitting) return;
    const cleaned = stripPriorityCodeSuffix(editPriorityLabel);
    if (!cleaned) return;
    try {
      setSettingsCrudError(null);
      setSettingsCrudSubmitting(true);
      await api.updatePriority(code, { label: cleaned });
      setEditingPriorityCode(null);
      await onRefreshBootstrap();
    } catch (err: any) {
      setSettingsCrudError(err?.message || 'خطا در ذخیره عنوان اولویت');
    } finally {
      setSettingsCrudSubmitting(false);
    }
  };

  // Helper to download a JSON backup object to user's device
  const triggerBackupDownload = (data: any, filePrefix = 'MartiaPlanner-Backup') => {
    const dateStamp = new Date().toISOString().slice(0, 10);
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filePrefix}-${dateStamp}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Section 4-A: Export Full Backup
  const handleExportBackup = async () => {
    try {
      setBackupLoading(true);
      setBackupError(null);
      setBackupMessage(null);
      const data = await api.exportBackup();
      triggerBackupDownload(data, `MartiaPlanner-Backup-v${APP_VERSION}`);
      const plansCount = Array.isArray(data?.daily_plans) ? data.daily_plans.length : 0;
      const perfCount = Array.isArray(data?.performance_logs) ? data.performance_logs.length : 0;
      const subjCount = Array.isArray(data?.subjects) ? data.subjects.length : 0;
      setBackupMessage(
        `نسخه پشتیبان کامل سامانه (شامل ${toPersianDigits(subjCount)} درس، ${toPersianDigits(
          plansCount
        )} برنامه مطالعاتی، ${toPersianDigits(
          perfCount
        )} سابقه عملکرد و XP، ظرف زمانی و تنظیمات) آماده شد. برای اطمینان، فایل را در دانلودهای دستگاه بررسی کنید.`
      );
    } catch (err: any) {
      setBackupError(err.message || 'خطا در تهیه فایل پشتیبان');
    } finally {
      setBackupLoading(false);
    }
  };

  // Section 4-B Step 1: Select & Validate Backup File before Restore
  const handleSelectBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    if (!file) return;

    try {
      setBackupError(null);
      setBackupMessage(null);
      const text = await file.text();
      let parsed: any;
      try {
        parsed = JSON.parse(text);
      } catch {
        setBackupError(
          'فایل انتخاب‌شده خراب است یا فرمت JSON معتبری ندارد. هیچ تغییری در اطلاعات فعلی شما اعمال نشد.'
        );
        return;
      }

      const validation = api.validateBackupPayload(parsed);
      if (!validation.valid || !validation.normalizedPayload || !validation.summary) {
        setBackupError(
          validation.error ||
            'فایل پشتیبان انتخاب‌شده نامعتبر یا ناسازگار با نسخه فعلی برنامه است.'
        );
        return;
      }

      setPendingRestoreCandidate({
        fileName: file.name,
        normalizedPayload: validation.normalizedPayload,
        summary: validation.summary,
      });
    } catch (err: any) {
      setBackupError(err.message || 'خطا در خواندن فایل پشتیبان انتخاب‌شده.');
    }
  };

  // Section 4-B Step 2: Confirm & Execute Atomic Restore (with optional pre-restore safety backup)
  const handleConfirmRestoreBackup = async () => {
    if (!cloudPermissions.canBackupRestore || !pendingRestoreCandidate) return;
    try {
      setRestoreLoading(true);
      setBackupError(null);
      setBackupMessage(null);

      // Automatic safety backup of current data before overwriting
      if (autoBackupBeforeRestore) {
        try {
          const currentBackup = await api.exportBackup();
          triggerBackupDownload(currentBackup, 'MartiaPlanner-SafetyBackup-BeforeRestore');
        } catch {
          throw new Error('تهیهٔ پشتیبان ایمنی ممکن نشد. بازیابی پیش از تغییر اطلاعات متوقف شد.');
        }
      }

      await api.importBackup(pendingRestoreCandidate.normalizedPayload);
      setSmartReminderEnabledState(getSmartReminderEnabled());
      setQuotesStats(getMotivationalQuotesStats());
      await onRefreshBootstrap();

      const s = pendingRestoreCandidate.summary;
      setPendingRestoreCandidate(null);
      setBackupMessage(
        `بازیابی اطلاعات با موفقیت و به‌صورت یکپارچه انجام شد (${toPersianDigits(
          s.subjectsCount
        )} درس، ${toPersianDigits(s.plansCount)} برنامه مطالعاتی و ${toPersianDigits(
          s.performanceLogsCount
        )} سابقه عملکرد و XP بازیابی شدند).`
      );
    } catch (err: any) {
      setBackupError(
        err.message ||
          'خطا در بازیابی فایل پشتیبان. اطلاعات قبلی سامانه بدون تغییر حفظ شد.'
      );
    } finally {
      setRestoreLoading(false);
    }
  };

  const activeTabMeta = SETTINGS_TABS.find((t) => t.id === activeSubTab) || SETTINGS_TABS[0];

  const handleSelectDesktopTab = (tabId: SettingsTabId) => {
    setActiveSubTab(tabId);
    setMobileSubPage(tabId);
    if (tabId === 'sampleData') {
      void refreshSampleDataStatus();
    }
  };

  const handleSelectMobileCard = (tabId: SettingsTabId) => {
    setActiveSubTab(tabId);
    setMobileSubPage(tabId);
    if (tabId === 'sampleData') {
      void refreshSampleDataStatus();
    }
  };

  return (
    <div className="space-y-5">
      {/* Unified Page Title Banner with 3D Puzzle & Cloud-Sync Illustration */}
      <div className="mp-hero-violet relative overflow-hidden rounded-[22px] sm:rounded-[24px] text-white px-4 py-4 sm:px-6 sm:py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="relative z-10 flex items-center gap-3.5 min-w-0">
          <BannerIllustration3D primary="puzzle" secondary="cloud-sync" size="sm" />
          <div className="min-w-0">
            <h1 className="text-[17px] sm:text-xl lg:text-2xl font-black tracking-tight">
              تنظیمات سامانه و شخصی‌سازی
            </h1>
            <p className="text-[11.5px] sm:text-xs text-white/88 mt-1">
              شخصی‌سازی ظاهر برنامه، پشتیبان‌گیری، داده‌ها، سطوح و تنظیم ضرایب
            </p>
          </div>
        </div>
        <div className="relative z-10 inline-flex items-center gap-2 text-xs font-extrabold bg-white/15 border border-white/25 px-3.5 py-2 rounded-full tabular-nums self-start sm:self-auto shrink-0">
          <Tag className="w-4 h-4 text-amber-300 shrink-0" />
          <span>نسخه {toPersianDigits(APP_VERSION)} ({APP_RELEASE_TAG})</span>
        </div>
      </div>

      {/* DESKTOP: Compact Unified Tab Bar (Public Sections) */}
      <div className="hidden md:flex flex-wrap items-center gap-1.5 p-1.5 mp-card rounded-[20px]">
        {SETTINGS_TABS.map((tab) => {
          const IconComp = tab.icon;
          const isActive = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleSelectDesktopTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-extrabold rounded-xl transition-colors cursor-pointer whitespace-nowrap min-h-[38px] ${
 isActive
 ? 'mp-btn-primary text-white'
 : 'text-[var(--mp-ink-secondary)] hover:text-[var(--mp-ink-primary)] hover:bg-[var(--mp-surface-soft)]'
 }`}
            >
              <IconComp className="w-3.5 h-3.5 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {settingsCrudError && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs font-bold text-rose-700 dark:text-rose-200 flex items-center justify-between gap-2"
        >
          <span>{settingsCrudError}</span>
          <button type="button" onClick={() => setSettingsCrudError(null)} className="p-1 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* MOBILE HUB: Home-Style Compact Grid (Visible when mobileSubPage === null) */}
      {mobileSubPage === null && (
        <div className="md:hidden grid grid-cols-2 min-[390px]:grid-cols-3 gap-2.5">
          {SETTINGS_TABS.map((tab) => {
            const IconComp = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectMobileCard(tab.id)}
                className={`${PASTEL_TONE_CLASS[tab.tone]} mp-pastel-interactive rounded-[18px] p-3 flex flex-col items-center justify-center text-center gap-2 min-h-[96px] min-w-0 cursor-pointer`}
              >
                {tab.illustration ? (
                  <MartiaIcon3D name={tab.illustration} size={42} />
                ) : (
                  <IconComp className="size-9 text-[var(--mp-ink-secondary)]" />
                )}
                <span className="text-[11.5px] font-extrabold text-[var(--mp-ink-primary)] dark:text-white leading-snug line-clamp-2">
                  {tab.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* MOBILE SUB-PAGE HEADER: Explicit Back to Settings Hub Button */}
      {mobileSubPage !== null && (
        <div className="md:hidden mp-card rounded-2xl px-3 py-2 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setMobileSubPage(null)}
            className="mp-btn-surface inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer min-h-[38px] shrink-0"
          >
            <ArrowRight className="w-4 h-4 text-[var(--mp-brand-700)] dark:text-violet-300 shrink-0" />
            <span>بازگشت به تنظیمات</span>
          </button>
          <span className="text-xs font-black text-[var(--mp-ink-primary)] dark:text-white truncate">
            {activeTabMeta.label}
          </span>
        </div>
      )}

      {/* SECTION BODY: Always visible on Desktop (>=md); visible on Mobile only inside selected sub-page */}
      <div className={mobileSubPage === null ? 'hidden md:block space-y-5' : 'block space-y-5'}>
        {/* ===================================================================
            TAB 1: کلیات (2-Column Responsive Grid of General Preferences)
        =================================================================== */}
        {activeSubTab === 'general' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
            {/* Card 1: Smart Study Reminder */}
            <div className="mp-card rounded-[22px] p-4 sm:p-5 flex flex-col justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="mp-icon-tile w-10 h-10 rounded-[13px] text-[var(--mp-brand-700)] dark:text-violet-300 flex items-center justify-center shrink-0">
                  <Bell className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-black text-slate-900 dark:text-white leading-snug">
                    نمایش بخش «یادآور هوشمند زمان مطالعه» در برنامه‌ریزی
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed mp-prose-justify">
                    با غیرفعال کردن این گزینه، آکاردئون یادآور هوشمند از صفحه برنامه‌ریزی پنهان می‌شود اما هیچ‌یک از تنظیمات یا ساعت‌های یادآوری ذخیره‌شده حذف نخواهند شد.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-200/70 dark:border-slate-800">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                  وضعیت فعلی:
                </span>
                <label
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-extrabold border transition-colors cursor-pointer select-none ${
 smartReminderEnabledState
 ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
 : 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
 }`}
                >
                  <input
                    type="checkbox"
                    checked={smartReminderEnabledState}
                    onChange={handleToggleSmartReminder}
                    className="w-4 h-4 rounded accent-[#6D28D9] cursor-pointer shrink-0"
                  />
                  <span>{smartReminderEnabledState ? 'فعال شد' : 'غیرفعال شد'}</span>
                </label>
              </div>
            </div>

            {/* Card 2: Micro-Celebration Animations */}
            <div className="mp-card rounded-[22px] p-4 sm:p-5 flex flex-col justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="mp-icon-tile w-10 h-10 rounded-[13px] text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-black text-slate-900 dark:text-white leading-snug">
                      انیمیشن‌های جشن تکمیل مطالعه و دستاورد روزانه
                    </h2>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed mp-prose-justify">
                    با فعال بودن این گزینه، هنگام تکمیل هر فعالیت جشن سبک درون همان کارت و هنگام رسیدن به هدف روزانه نشان دستاورد نمایش داده می‌شود.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-200/70 dark:border-slate-800">
                <span className="text-[11px] font-black text-emerald-700 dark:text-emerald-300">
                  {microCelebrationsEnabledState ? 'حالت استاندارد (پویا)' : 'حالت مینیمال'}
                </span>
                <label
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-extrabold border transition-colors cursor-pointer select-none ${
 microCelebrationsEnabledState
 ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
 : 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
 }`}
                >
                  <input
                    type="checkbox"
                    checked={microCelebrationsEnabledState}
                    onChange={handleToggleMicroCelebrations}
                    className="w-4 h-4 rounded accent-emerald-600 cursor-pointer shrink-0"
                  />
                  <span>
                    {microCelebrationsEnabledState ? 'انیمیشن‌ها فعال' : 'حالت مینیمال (خاموش)'}
                  </span>
                </label>
              </div>
            </div>

            {/* Card 3: Motivational Quotes Bank */}
            <div className="mp-card rounded-[22px] p-4 sm:p-5 flex flex-col justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="mp-icon-tile w-10 h-10 rounded-[13px] text-violet-600 dark:text-violet-300 flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-sm font-black text-slate-900 dark:text-white leading-snug">
                    بانک جملات انگیزشی و آموزشی روزانه
                  </h2>
                  <div className="text-[11px] font-bold text-violet-700 dark:text-violet-300 mt-1 tabular-nums">
                    {toPersianDigits(quotesStats.totalCount)} جمله علمی در{' '}
                    {toPersianDigits(quotesStats.categoriesCount)} محور تخصصی
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed mp-prose-justify">
                    به‌روزرسانی و غنی‌سازی بانک جملات انگیزشی با بررسی خودکار ساختار، حذف موارد تکراری و حفظ ۱۰۰٪ جملات قبلی در حافظه آفلاین برنامه.
                  </p>
                </div>
              </div>

              <div className="space-y-2.5 pt-3 border-t border-slate-200/70 dark:border-slate-800">
                {quotesSyncMessage && (
                  <div className="rounded-xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 px-3 py-2 text-xs font-bold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>{quotesSyncMessage}</span>
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={quotesSyncLoading}
                    onClick={handleSyncMotivationalQuotes}
                    className="mp-btn-primary inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold cursor-pointer min-h-[38px] w-full sm:w-auto"
                  >
                    <RefreshCw className={`w-4 h-4 ${quotesSyncLoading ? 'animate-spin' : ''}`} />
                    <span>
                      {quotesSyncLoading ? 'در حال به‌روزرسانی...' : 'به‌روزرسانی جملات انگیزشی'}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {/* Card 4: User-Friendly Release Notes History (No internal filename exposure) */}
            <div className="mp-card rounded-[22px] p-4 sm:p-5 flex flex-col justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="mp-icon-tile w-10 h-10 rounded-[13px] text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-black text-slate-900 dark:text-white leading-snug">
                      تاریخچه نسخه‌های برنامه
                    </h2>
                    <span className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 tabular-nums">
                      · نسخه {toPersianDigits(APP_VERSION)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed mp-prose-justify">
                    گزارش کامل قابلیت‌های جدید، بهبودهای طراحی و اصلاحات ارائه‌شده در هر نسخه از برنامه را می‌توانید به‌صورت یکجا مشاهده کنید.
                  </p>
                </div>
              </div>

              <div className="flex justify-end pt-3 border-t border-slate-200/70 dark:border-slate-800">
                <button
                  type="button"
                  onClick={handleOpenChangelogModal}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-xs font-extrabold transition-colors cursor-pointer min-h-[38px] w-full sm:w-auto"
                >
                  <FileText className="w-4 h-4" />
                  <span>مشاهده تاریخچه تغییرات برنامه</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================
            TAB 2: ظاهر برنامه (Header & Page Title Banner Customization)
        =================================================================== */}
        {activeSubTab === 'appearance' && <AppearanceSettingsPanel />}

        {/* ===================================================================
            TAB: COEFFICIENTS SETTINGS («تنظیم ضرایب»)
        =================================================================== */}
        {activeSubTab === 'coefficients' && (
          <CoefficientsSettingsPanel
            highlightedCoeffKey={highlightedCoeffKey}
            onNavigateToDefinition={onNavigateToDefinition}
            onNavigateToTableRow={onNavigateToTableRow}
            onCoefficientsUpdated={() => {
              void onRefreshBootstrap();
            }}
          />
        )}

        {/* ===================================================================
            TAB: OFFLINE LICENSE & ACTIVATION («لایسنس و فعال‌سازی»)
        =================================================================== */}
        {activeSubTab === 'license' && (
          <LicenseSettingsPanel licenseState={activeLicenseState} />
        )}

        {/* ===================================================================
            TAB: DATABASE CONNECTION & SHARED WORKSPACE («اتصال و فضای ابری»)
        =================================================================== */}
        {activeSubTab === 'database' &&
          (isCloudSyncAllowedByLicense(activeLicenseState) ? (
            <DatabaseConnectionView
              onDataSynced={onRefreshBootstrap}
              onNavigateToProfile={onNavigateToProfile}
            />
          ) : (
            <DemoFeatureLockCard
              featureTitle="اتصال به فضای ابری و همگام‌سازی"
              description="همگام‌سازی لحظه‌ای اطلاعات بین دستگاه دانش‌آموز، والدین و مشاور در نسخه کامل (بسته‌های دانش‌آموز، خانوادگی و حرفه‌ای) فعال می‌شود."
              onOpenActivate={handleOpenActivateLicense}
              onOpenBuy={handleOpenBuyLicense}
            />
          ))}

        {/* ===================================================================
            TAB: DAILY SMS REPORT GATEWAY & SCHEDULER («ارسال پیامک»)
        =================================================================== */}
        {activeSubTab === 'sms' &&
          (isSmsAllowedByLicense(activeLicenseState) ? (
            <SmsSettingsPanel />
          ) : (
            <DemoFeatureLockCard
              featureTitle="ارسال پیامک گزارش روزانه"
              description="اتصال به درگاه‌های پیامکی و ارسال خودکار گزارش عملکرد پایان روز برای والدین در نسخه کامل فعال می‌شود."
              onOpenActivate={handleOpenActivateLicense}
              onOpenBuy={handleOpenBuyLicense}
            />
          ))}

        {/* ===================================================================
            TAB: BACKUP & RESTORE ONLY («پشتیبان‌گیری و بازیابی»)
        =================================================================== */}
      {activeSubTab === 'backup' && !isBackupExportAllowedByLicense(activeLicenseState) && (
        <DemoFeatureLockCard
          featureTitle="پشتیبان‌گیری و بازیابی کامل"
          description="دریافت فایل پشتیبان JSON و بازیابی کامل اطلاعات در نسخه کامل فعال می‌شود. اطلاعات شما در حالت دمو همچنان امن روی دستگاه نگهداری می‌شوند."
          onOpenActivate={handleOpenActivateLicense}
          onOpenBuy={handleOpenBuyLicense}
        />
      )}

      {activeSubTab === 'backup' && isBackupExportAllowedByLicense(activeLicenseState) && (
        <div className="space-y-5">
          {!cloudPermissions.canBackupRestore && (
            <div className="rounded-2xl border border-amber-200 dark:border-amber-800/80 bg-amber-50/90 dark:bg-amber-950/35 px-4 py-3 text-xs font-bold text-amber-800 dark:text-amber-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>
                دریافت فایل پشتیبان (Backup) برای شما آزاد است؛ اما «بازیابی نسخه پشتیبان مدیریتی» فقط برای نقش مدیر فضای کاری فعال است.
              </span>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* الف) دریافت نسخه پشتیبان (Backup) */}
            <div className="rounded-3xl border border-indigo-200/90 dark:border-indigo-900/60 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                    <Download className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                      دریافت نسخه پشتیبان (Backup)
                    </h3>
                    <p className="text-xs text-indigo-600 dark:text-indigo-400 font-bold mt-0.5">
                      ذخیره کامل اطلاعات روی دستگاه شما
                    </p>
                  </div>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed text-justify">
                  با کلیک روی دکمه زیر، یک فایل پشتیبان استاندارد و یکپارچه حاوی تمام اطلاعات شما تهیه و دانلود می‌شود:
                </p>

                <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 list-disc list-inside leading-relaxed bg-slate-50 dark:bg-slate-800/60 rounded-2xl p-3.5 border border-slate-200/70 dark:border-slate-800">
                  <li>تمام کتاب‌های درسی، پایه‌ها و فصل‌های تعریف‌شده</li>
                  <li>برنامه‌های مطالعاتی و فعالیت‌های روزانه ثبت‌شده در تمام تاریخ‌ها</li>
                  <li>سوابق مطالعه، عملکرد واقعی، تست‌ها، نمرات کیفیت یادگیری، امتیازهای XP و سطح (Level)</li>
                  <li>ظرف زمانی روزانه، اهداف عددی و تنظیمات دسته‌بندی‌ها و یادآورها</li>
                </ul>
              </div>

              <button
                type="button"
                disabled={backupLoading}
                onClick={handleExportBackup}
                className="w-full flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 px-5 py-3 text-xs sm:text-sm font-extrabold text-white transition-colors cursor-pointer min-h-[46px]"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>
                  {backupLoading ? 'در حال آماده‌سازی فایل پشتیبان...' : 'دریافت نسخه پشتیبان (.json)'}
                </span>
              </button>
            </div>

            {/* ب) بازیابی نسخه پشتیبان (Import / Restore) */}
            <div className="rounded-3xl border border-emerald-200/90 dark:border-emerald-900/60 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <ArchiveRestore className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                      بازیابی نسخه پشتیبان (Restore)
                    </h3>
                    <p className="text-xs text-emerald-600 dark:text-emerald-400 font-bold mt-0.5">
                      بررسی اعتبار فایل و بازگردانی ایمن اطلاعات
                    </p>
                  </div>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed text-justify">
                  فایل پشتیبان قبلی خود را انتخاب کنید. سامانه قبل از هرگونه تغییر، ساختار و سلامت فایل را اعتبارسنجی کرده و خلاصه محتویات آن را برای تأیید نهایی به شما نمایش می‌دهد:
                </p>

                <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 list-disc list-inside leading-relaxed bg-slate-50 dark:bg-slate-800/60 rounded-2xl p-3.5 border border-slate-200/70 dark:border-slate-800">
                  <li>اعتبارسنجی خودکار ساختار فایل و جلوگیری از ورود فایل‌های معیوب یا ناسازگار</li>
                  <li>دریافت تأیید صریح از شما قبل از جایگزینی اطلاعات فعلی</li>
                  <li>تهیه نسخه پشتیبان خودکار از وضعیت فعلی قبل از شروع بازیابی</li>
                  <li>اجرای تراکنشی و یکپارچه (حفظ کامل اطلاعات قبلی در صورت بروز هرگونه خطا)</li>
                </ul>
              </div>

              <div>
                <label
                  className={`w-full flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 px-5 py-3 text-xs sm:text-sm font-extrabold text-white transition-colors min-h-[46px] ${
 !cloudPermissions.canBackupRestore ? 'opacity-50 pointer-events-none cursor-not-allowed' : 'cursor-pointer'
 }`}
                >
                  <Upload className="w-4 h-4 shrink-0" />
                  <span>
                    {cloudPermissions.canBackupRestore
                      ? 'انتخاب فایل پشتیبان جهت بازیابی (.json)'
                      : 'بازیابی پشتیبان برای نقش فعلی شما غیرفعال است'}
                  </span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    disabled={!cloudPermissions.canBackupRestore}
                    onChange={handleSelectBackupFile}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Feedback Banner for Backup / Restore */}
          {backupMessage && (
            <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-4 flex items-start gap-3 text-xs sm:text-sm font-bold text-emerald-800 dark:text-emerald-200">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <span>{backupMessage}</span>
            </div>
          )}

          {backupError && (
            <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 p-4 flex items-start gap-3 text-xs sm:text-sm font-bold text-rose-800 dark:text-rose-200">
              <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <span>{backupError}</span>
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          TAB 1.5: SAMPLE DATA ENGINE (افزودن و حذف داده‌های نمونه ۳ ماهه)
      ===================================================================== */}
      {activeSubTab === 'sampleData' && (
        <div className="space-y-5">
          {!cloudPermissions.canManageSampleData && (
            <div className="rounded-2xl border border-amber-200 dark:border-amber-800/80 bg-amber-50/90 dark:bg-amber-950/35 px-4 py-3 text-xs font-bold text-amber-800 dark:text-amber-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>
                افزودن یا حذف داده‌های نمونه برای نقش‌های فقط‌خواندنی (والدین و مشاور بدون مجوز ویرایش) غیرفعال است.
              </span>
            </div>
          )}
          {/* Status Banner */}
          <div
            className={`rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
 sampleDataStatus.hasSampleData
 ? 'border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/70 dark:bg-emerald-950/30'
 : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
 }`}
          >
            <div className="flex items-start sm:items-center gap-3">
              <div
                className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
 sampleDataStatus.hasSampleData
 ? 'bg-emerald-600 text-white'
 : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
 }`}
              >
                <FlaskConical className="w-5 h-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    وضعیت داده‌های نمونه در سامانه
                  </h2>
                  <span
                    className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-lg ${
 sampleDataStatus.hasSampleData
 ? 'bg-emerald-100 dark:bg-emerald-900/70 text-emerald-800 dark:text-emerald-200'
 : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
 }`}
                  >
                    {sampleDataStatus.hasSampleData ? 'فعال و بارگذاری‌شده' : 'بارگذاری‌نشده'}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed text-justify">
                  {sampleDataStatus.hasSampleData
                    ? `در حال حاضر ${toPersianDigits(
                        sampleDataStatus.samplePlansCount
                      )} برنامه و فعالیت نمونه و ${toPersianDigits(
                        sampleDataStatus.samplePerformancesCount
                      )} رکورد عملکرد در ${toPersianDigits(
                        sampleDataStatus.sampleDaysCount
                      )} روز در سامانه ثبت شده است.`
                    : 'هیچ داده نمونه‌ای در حال حاضر در سامانه وجود ندارد. می‌توانید برای مشاهده و تست کامل نمودارها و کارنامه‌ها، داده‌های نمونه ۳ ماهه را اضافه کنید.'}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* الف) افزودن داده‌های نمونه ۳ ماهه */}
            <div className="rounded-3xl border border-indigo-200/90 dark:border-indigo-900/60 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                    <Plus className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                      افزودن داده‌های نمونه (۳ ماهه)
                    </h3>
                    <p className="text-xs text-indigo-600 dark:text-indigo-400 font-bold mt-0.5">
                      تولید هوشمند ۹۰ روز سابقه مطالعه، تست، کیفیت یادگیری و تفریح
                    </p>
                  </div>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed text-justify">
                  با اجرای این گزینه، مجموعه‌ای غنی، واقع‌گرایانه و متنوع از فعالیت‌های یک دانش‌آموز در بازه ۳ ماه اخیر (۹۰ روز) تولید و ثبت می‌شود تا تمام نمودارها، کارنامه هوشمند، امتیازهای XP، مقایسه درس‌ها و گزارش‌های تفریحی به‌طور کامل قابل بررسی باشند:
                </p>

                <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 list-disc list-inside leading-relaxed bg-slate-50 dark:bg-slate-800/60 rounded-2xl p-3.5 border border-slate-200/70 dark:border-slate-800">
                  <li>توزیع طبیعی ساعات مطالعه در دروس و فصل‌های مختلف با وضعیت‌های تکمیل‌شده، ناقص و انجام‌نشده</li>
                  <li>ثبت تعداد تمرین/تست و نمره کیفیت یادگیری (۰ تا ۱۰) برای تغذیه شاخص‌های کارنامه</li>
                  <li>شامل فعالیت‌های تفریحی هم در محدوده مجاز و هم دارای تجاوز از سقف مجاز روزانه</li>
                  <li>کاملاً ایزوله و بدون تداخل با برنامه‌ها و اطلاعات شخصی شما</li>
                </ul>
              </div>

              <button
                type="button"
                disabled={!cloudPermissions.canManageSampleData || sampleDataLoading || sampleDataStatus.hasSampleData}
                onClick={handleSeedSampleData}
                className="w-full flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-55 px-5 py-3 text-xs sm:text-sm font-extrabold text-white transition-colors cursor-pointer min-h-[46px]"
              >
                <FlaskConical className="w-4 h-4 shrink-0" />
                <span>
                  {sampleDataLoading
                    ? 'در حال تولید و ثبت داده‌های نمونه ۳ ماهه...'
                    : sampleDataStatus.hasSampleData
                    ? 'داده‌های نمونه قبلاً اضافه شده‌اند'
                    : 'افزودن داده‌های نمونه'}
                </span>
              </button>
            </div>

            {/* ب) حذف ایمن داده‌های نمونه */}
            <div className="rounded-3xl border border-rose-200/90 dark:border-rose-900/60 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-rose-600 text-white flex items-center justify-center shrink-0">
                    <Trash2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                      حذف داده‌های نمونه
                    </h3>
                    <p className="text-xs text-rose-600 dark:text-rose-400 font-bold mt-0.5">
                      پاک‌سازی اختصاصی رکوردهای نمونه بدون دستکاری اطلاعات واقعی شما
                    </p>
                  </div>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed text-justify">
                  با استفاده از این قابلیت، فقط و فقط رکوردهایی که توسط دکمه «افزودن داده‌های نمونه» ایجاد شده‌اند شناسایی و حذف می‌شوند و هیچ‌یک از برنامه‌ها یا سوابق واقعی شما حذف یا دستکاری نخواهد شد:
                </p>

                <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 list-disc list-inside leading-relaxed bg-slate-50 dark:bg-slate-800/60 rounded-2xl p-3.5 border border-slate-200/70 dark:border-slate-800">
                  <li>حفظ ۱۰۰٪ برنامه‌های روزانه و سوابق عملکرد ثبت‌شده توسط خود دانش‌آموز</li>
                  <li>حفظ کامل کتاب‌های درسی، فصل‌ها، دسته‌بندی‌ها و تنظیمات شخصی</li>
                  <li>بازمحاسبه آنی نمودارها، امتیاز XP و گزارش‌ها بر اساس داده‌های واقعی</li>
                </ul>
              </div>

              <button
                type="button"
                disabled={!cloudPermissions.canManageSampleData || sampleDataLoading || !sampleDataStatus.hasSampleData}
                onClick={() => setConfirmDeleteSampleModal(true)}
                className="w-full flex items-center justify-center gap-2 rounded-2xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 px-5 py-3 text-xs sm:text-sm font-extrabold text-white transition-colors cursor-pointer min-h-[46px]"
              >
                <Trash2 className="w-4 h-4 shrink-0" />
                <span>حذف داده‌های نمونه</span>
              </button>
            </div>
          </div>

          {/* Section B: 1-Week Controlled Sample Dataset (۱۶ تا ۲۲ آبان ۱۴۰۵) */}
          <div
            className={`rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
 sampleDataStatus.hasWeeklySampleData
 ? 'border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/70 dark:bg-emerald-950/30'
 : 'border-indigo-200/80 dark:border-indigo-900/50 bg-indigo-50/40 dark:bg-indigo-950/20'
 }`}
          >
            <div className="flex items-start sm:items-center gap-3">
              <div
                className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
 sampleDataStatus.hasWeeklySampleData
 ? 'bg-emerald-600 text-white'
 : 'bg-indigo-600 text-white'
 }`}
              >
                <FlaskConical className="w-5 h-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    وضعیت داده‌های نمونه یک‌هفته‌ای (شنبه ۱۶ آبان ۱۴۰۵ تا جمعه ۲۲ آبان ۱۴۰۵)
                  </h2>
                  <span
                    className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-lg ${
 sampleDataStatus.hasWeeklySampleData
 ? 'bg-emerald-100 dark:bg-emerald-900/70 text-emerald-800 dark:text-emerald-200'
 : 'bg-indigo-100 dark:bg-indigo-900/70 text-indigo-800 dark:text-indigo-200'
 }`}
                  >
                    {sampleDataStatus.hasWeeklySampleData
                      ? 'فعال و بارگذاری‌شده (۱۶ تا ۲۲ آبان ۱۴۰۵)'
                      : 'آماده بارگذاری'}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed text-justify">
                  {sampleDataStatus.hasWeeklySampleData
                    ? `در حال حاضر ${toPersianDigits(
                        sampleDataStatus.weeklySamplePlansCount || 0
                      )} فعالیت نمونه یک‌هفته‌ای و ${toPersianDigits(
                        sampleDataStatus.weeklySamplePerformancesCount || 0
                      )} رکورد عملکرد در ${toPersianDigits(
                        sampleDataStatus.weeklySampleDaysCount || 7
                      )} روز (۱۴۰۵/۰۸/۱۶ تا ۱۴۰۵/۰۸/۲۲) ثبت شده است.`
                    : 'داده‌های نمونه یک‌هفته‌ای مخصوص بررسی دقیق و گام‌به‌گام فرمول‌ها در بازه ثابت شنبه ۱۶ آبان ۱۴۰۵ تا جمعه ۲۲ آبان ۱۴۰۵ طراحی شده‌اند و کاملاً مستقل از داده‌های نمونه ۳ ماهه هستند.'}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* پ) ورود داده‌های نمونه یک‌هفته‌ای (۱۶ تا ۲۲ آبان ۱۴۰۵) */}
            <div className="rounded-3xl border border-emerald-200/90 dark:border-emerald-900/60 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <Plus className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                      ورود داده‌های نمونه یک‌هفته‌ای
                    </h3>
                    <p className="text-xs text-emerald-600 dark:text-emerald-400 font-bold mt-0.5">
                      بازه ثابت: شنبه ۱۶ آبان ۱۴۰۵ تا جمعه ۲۲ آبان ۱۴۰۵ (۷ روز کامل)
                    </p>
                  </div>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed text-justify">
                  با کلیک روی این دکمه، یک هفته نمونه کنترل‌شده و دقیق شامل ۶ درس (ریاضی، علوم تجربی، فارسی، عربی، زبان انگلیسی و مطالعات اجتماعی) در بازه ۱۶ تا ۲۲ آبان ۱۴۰۵ وارد برنامه می‌شود که تمامی محاسبات گام‌به‌گام آن در منوی «راهنما ← تعاریف ← محاسبات داده‌های نمونه یک‌هفته‌ای» قابل راستی‌آزمایی است:
                </p>

                <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 list-disc list-inside leading-relaxed bg-slate-50 dark:bg-slate-800/60 rounded-2xl p-3.5 border border-slate-200/70 dark:border-slate-800">
                  <li>شامل تمام حالت‌های واقعی: تکمیل‌شده، ناقص، انجام‌نشده، روز بدون تست و روز دارای جریمه وقفه (-XP)</li>
                  <li>پوشش زمان واقعی کمتر، مساوی و بیشتر از پیش‌بینی + فعالیت‌های سرگرمی در سقف مجاز و بیش از سقف مجاز</li>
                  <li>کاملاً مستقل از داده‌های نمونه ۳ ماهه و داده‌های شخصی شما (بدون ایجاد رکورد تکراری)</li>
                </ul>
              </div>

              <button
                type="button"
                disabled={!cloudPermissions.canManageSampleData || weeklySampleLoading}
                onClick={() => handleSeedWeeklySampleData(false)}
                className="w-full flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-55 px-5 py-3 text-xs sm:text-sm font-extrabold text-white transition-colors cursor-pointer min-h-[46px]"
              >
                <FlaskConical className="w-4 h-4 shrink-0" />
                <span>
                  {weeklySampleLoading
                    ? 'در حال ثبت داده‌های نمونه یک‌هفته‌ای...'
                    : sampleDataStatus.hasWeeklySampleData
                    ? 'بازنویسی مجدد داده‌های نمونه یک‌هفته‌ای'
                    : 'ورود داده‌های نمونه یک‌هفته‌ای'}
                </span>
              </button>
            </div>

            {/* ت) حذف داده‌های نمونه یک‌هفته‌ای */}
            <div className="rounded-3xl border border-amber-200/90 dark:border-amber-900/60 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-amber-600 text-white flex items-center justify-center shrink-0">
                    <Trash2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                      حذف داده‌های نمونه یک‌هفته‌ای
                    </h3>
                    <p className="text-xs text-amber-600 dark:text-amber-400 font-bold mt-0.5">
                      پاک‌سازی اختصاصی رکوردهای ۱۶ تا ۲۲ آبان ۱۴۰۵
                    </p>
                  </div>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed text-justify">
                  با کلیک روی این گزینه، فقط رکوردهای مربوط به «داده‌های نمونه یک‌هفته‌ای» (۱۶ تا ۲۲ آبان ۱۴۰۵) حذف می‌شوند و نه داده‌های واقعی شما و نه داده‌های نمونه ۳ ماهه دستکاری نخواهند شد:
                </p>

                <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 list-disc list-inside leading-relaxed bg-slate-50 dark:bg-slate-800/60 rounded-2xl p-3.5 border border-slate-200/70 dark:border-slate-800">
                  <li>جداسازی کامل با پیشوند اختصاصی بدون تداخل با سایر تاریخ‌ها</li>
                  <li>امکان بارگذاری و حذف چندباره بدون ایجاد تغییر در اطلاعات شخصی</li>
                  <li>بازمحاسبه فوری شاخص‌های عملکرد و دروس پس از حذف</li>
                </ul>
              </div>

              <button
                type="button"
                disabled={!cloudPermissions.canManageSampleData || weeklySampleLoading || !sampleDataStatus.hasWeeklySampleData}
                onClick={() => setConfirmDeleteWeeklySampleModal(true)}
                className="w-full flex items-center justify-center gap-2 rounded-2xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 px-5 py-3 text-xs sm:text-sm font-extrabold text-white transition-colors cursor-pointer min-h-[46px]"
              >
                <Trash2 className="w-4 h-4 shrink-0" />
                <span>حذف داده‌های نمونه یک‌هفته‌ای</span>
              </button>
            </div>
          </div>

          {sampleDataMessage && (
            <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-4 flex items-start gap-3 text-xs sm:text-sm font-bold text-emerald-800 dark:text-emerald-200">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <span>{sampleDataMessage}</span>
            </div>
          )}

          {sampleDataError && (
            <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 p-4 flex items-start gap-3 text-xs sm:text-sm font-bold text-rose-800 dark:text-rose-200">
              <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <span>{sampleDataError}</span>
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          TAB 2: ACTIVITY CATEGORIES (عنوان فعالیت‌ها)
      ===================================================================== */}
      {activeSubTab === 'categories' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          {!cloudPermissions.canManageWorkspaceSettings && (
            <div className="m-4 mb-0 rounded-2xl border border-amber-200 dark:border-amber-800/80 bg-amber-50/90 dark:bg-amber-950/35 px-4 py-3 text-xs font-bold text-amber-800 dark:text-amber-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>
                این بخش مربوط به تنظیمات مدیریتی است و فقط برای نقش «مدیر فضای کاری» فعال است؛ استفاده عادی دانش‌آموز از دروس، برنامه‌ریزی و اتصال ابری بدون محدودیت فعال است.
              </span>
            </div>
          )}
          <div className="p-6 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              مدیریت عنوان فعالیت‌ها (درسی و غیردرسی)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              گزینه‌هایی که در فیلد اول فرم برنامه‌ریزی («عنوان فعالیت») به دانش‌آموز نمایش داده می‌شوند.
            </p>

            <form onSubmit={handleAddCategory} className="mt-4 flex flex-wrap items-center gap-2.5">
              <input
                type="text"
                required
                value={newCategoryTitle}
                onChange={(e) => setNewCategoryTitle(e.target.value)}
                placeholder="عنوان فعالیت جدید (مثلاً: مطالعه آزاد، کلاس زبان، ورزش...)"
                className="flex-1 min-w-[200px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-xs text-slate-900 dark:text-white"
              />
              <AppSelect
                value={String(newCategoryIsStudy)}
                onChange={(rawVal) => {
                  const val = Number(rawVal);
                  setNewCategoryIsStudy(val);
                  if (val === 1) setNewCategoryGroup('educational');
                }}
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-xs text-slate-900 dark:text-white min-w-[205px]"
              >
                <option value="0">نوع: فعالیت غیردرسی (فرم ساده)</option>
                <option value="1">نوع: فعالیت درسی (نیازمند انتخاب درس و فصل)</option>
              </AppSelect>
              {newCategoryIsStudy === 0 && (
                <AppSelect
                  value={newCategoryGroup}
                  onChange={(val) => setNewCategoryGroup(val as ActivityGroupType)}
                  className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-xs text-slate-900 dark:text-white min-w-[215px]"
                >
                  <option value="essential">گروه ۳: ضروری و بازیابی (بدون نمره منفی)</option>
                  <option value="restricted">گروه ۲: تفریحی و محدودشونده (کنترل سقف مجاز)</option>
                  <option value="educational">گروه ۱: آموزشی و یادگیری</option>
                </AppSelect>
              )}
              <button
                type="submit"
                disabled={!cloudPermissions.canManageWorkspaceSettings || settingsCrudSubmitting}
                className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer min-h-[40px]"
              >
                <Plus className="w-4 h-4" />
                <span>افزودن عنوان فعالیت</span>
              </button>
            </form>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {categories.map((cat) => {
              const isEditing = editingCatId === cat.id;
              const groupKey: ActivityGroupType =
                cat.activity_group || (Number(cat.is_study) === 1 ? 'educational' : 'essential');
              return (
                <div
                  key={cat.id}
                  className="px-6 py-4 flex items-center justify-between gap-4 hover:bg-slate-50/60 dark:hover:bg-slate-800/30"
                >
                  {isEditing ? (
                    <div className="flex flex-wrap items-center gap-2 flex-1">
                      <input
                        type="text"
                        value={editCatTitle}
                        onChange={(e) => setEditCatTitle(e.target.value)}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                      />
                      {Number(cat.is_study) === 0 && (
                        <AppSelect
                          value={editCatGroup}
                          onChange={(val) => setEditCatGroup(val as ActivityGroupType)}
                          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white min-w-[160px]"
                        >
                          <option value="essential">ضروری و بازیابی</option>
                          <option value="restricted">تفریحی و محدودشونده</option>
                          <option value="educational">آموزشی و یادگیری</option>
                        </AppSelect>
                      )}
                      <button
                        type="button"
                        onClick={() => handleSaveCategory(cat.id)}
                        className="p-1.5 rounded-lg bg-emerald-600 text-white cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingCatId(null)}
                        className="p-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div>
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        {cat.title}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400 mr-2">
                        · {Number(cat.is_study) === 1 ? 'فعالیت درسی' : 'فعالیت غیردرسی'} ·{' '}
                        <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                          {ACTIVITY_GROUP_LABELS[groupKey]}
                        </span>
                      </span>
                    </div>
                  )}

                  {cloudPermissions.canManageWorkspaceSettings && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCatId(cat.id);
                          setEditCatTitle(cat.title);
                          setEditCatGroup(groupKey);
                        }}
                        className="p-2 rounded-lg text-slate-400 hover:text-indigo-600 cursor-pointer"
                        title="ویرایش"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      {cat.id !== 'cat-study' && (
                        <button
                          type="button"
                          onClick={() => setDeletingCategory(cat)}
                          className="p-2 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                          title="حذف"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 3: STUDY ACTIVITY TYPES (مدیریت انواع فعالیت درسی)
      ===================================================================== */}
      {activeSubTab === 'categories' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="p-6 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              مدیریت انواع فعالیت درسی
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              گزینه‌هایی مانند تکلیف، امتحان، پس‌خوانی و حضور در شاد که هنگام انتخاب فعالیت «درس» نمایش داده می‌شوند.
            </p>

            <form onSubmit={handleAddStudyType} className="mt-4 grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                type="text"
                required
                value={newStudyTypeTitle}
                onChange={(e) => setNewStudyTypeTitle(e.target.value)}
                placeholder="عنوان (مثلاً: پیش‌خوانی، حل تست، پروژه کلاسی)"
                className="sm:col-span-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-xs text-slate-900 dark:text-white"
              />
              <input
                type="text"
                value={newStudyTypeDesc}
                onChange={(e) => setNewStudyTypeDesc(e.target.value)}
                placeholder="توضیح کوتاه برای راهنمایی دانش‌آموز..."
                className="sm:col-span-5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-xs text-slate-900 dark:text-white"
              />
              <button
                type="submit"
                disabled={!cloudPermissions.canManageWorkspaceSettings || settingsCrudSubmitting}
                className="sm:col-span-3 flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer min-h-[40px]"
              >
                <Plus className="w-4 h-4" />
                <span>افزودن نوع فعالیت درسی</span>
              </button>
            </form>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {studyTypes.map((st) => {
              const isEditing = editingStId === st.id;
              return (
                <div
                  key={st.id}
                  className="px-6 py-4 flex items-center justify-between gap-4 hover:bg-slate-50/60 dark:hover:bg-slate-800/30"
                >
                  {isEditing ? (
                    <div className="flex flex-wrap items-center gap-2 flex-1">
                      <input
                        type="text"
                        value={editStTitle}
                        onChange={(e) => setEditStTitle(e.target.value)}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                      />
                      <input
                        type="text"
                        value={editStDesc}
                        onChange={(e) => setEditStDesc(e.target.value)}
                        className="flex-1 min-w-[200px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveStudyType(st.id)}
                        className="p-1.5 rounded-lg bg-emerald-600 text-white cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingStId(null)}
                        className="p-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">
                        {st.title}
                      </div>
                      {st.description && (
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {st.description}
                        </div>
                      )}
                    </div>
                  )}

                  {cloudPermissions.canManageWorkspaceSettings && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingStId(st.id);
                          setEditStTitle(st.title);
                          setEditStDesc(st.description || '');
                        }}
                        className="p-2 rounded-lg text-slate-400 hover:text-indigo-600 cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingStudyType(st)}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 4: PRIORITIES (مدیریت اولویت‌ها A1 تا C3)
      ===================================================================== */}
      {activeSubTab === 'categories' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="p-6 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              سطوح اولویت (A1 تا C3)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              ترتیب استاندارد اجرای فعالیت‌ها: A1 ← A2 ← A3 ← B1 ← B2 ← B3 ← C1 ← C2 ← C3. می‌توانید برچسب راهنمای هر اولویت را سفارشی کنید.
            </p>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {priorities.map((prio) => {
              const isEditing = editingPriorityCode === prio.code;
              const cleanLabel = stripPriorityCodeSuffix(prio.label);
              return (
                <div
                  key={prio.code}
                  className="px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <span className="w-10 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-bold text-xs flex items-center justify-center tabular-nums shrink-0">
                      {prio.code}
                    </span>

                    {isEditing ? (
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <input
                          type="text"
                          value={editPriorityLabel}
                          onChange={(e) => setEditPriorityLabel(e.target.value)}
                          className="flex-1 min-w-0 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() => handleSavePriority(prio.code)}
                          className="p-1.5 rounded-lg bg-emerald-600 text-white cursor-pointer shrink-0"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingPriorityCode(null)}
                          className="p-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="min-w-0">
                        <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                          {cleanLabel}
                        </span>
                        <span className="text-xs text-slate-400 mr-2 tabular-nums">
                          · رتبه اولویت: {toPersianDigits(prio.sort_rank)}
                        </span>
                      </div>
                    )}
                  </div>

                  {!isEditing && cloudPermissions.canManageWorkspaceSettings && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPriorityCode(prio.code);
                        setEditPriorityLabel(cleanLabel);
                      }}
                      className="p-2 rounded-lg text-slate-400 hover:text-indigo-600 cursor-pointer shrink-0"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeSubTab==='categories'&&<ReasonSettings/>}
      {activeSubTab === 'analysis' && (
        <section className="mp-card max-w-2xl mx-auto rounded-[22px] p-5 sm:p-7 space-y-4">
          <div className="flex items-center gap-2 flex-wrap">
            <Sparkles className="size-5 text-teal-600 dark:text-teal-300" />
            <h3 className="font-black">تحلیل هوشمند</h3>
            <span className="rounded-full bg-teal-500/10 text-teal-800 dark:text-teal-200 px-3 py-1 text-xs font-bold">تحلیل محلی فعال است</span>
          </div>
          <p className="text-sm leading-7">برای بررسی روند مطالعه و کیفیت یادگیری، در منوی اصلی «تحلیل هوشمند» بازه و درس را انتخاب کن. جمع‌بندی و توصیه‌های فعلی داخل برنامه محاسبه می‌شوند.</p>
              <OnlineSettings />
        </section>
      )}
      {activeSubTab === 'updates' && <UpdatePanel />}
      </div>

      {/* =====================================================================
          MODAL 1: EXPLICIT RESTORE CONFIRMATION & PRE-RESTORE VALIDATION PREVIEW
      ===================================================================== */}
      {pendingRestoreCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="mp-modal-surface w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    تأیید نهایی بازیابی اطلاعات از فایل پشتیبان
                  </h3>
                  <p className="text-xs text-emerald-600 dark:text-emerald-400 font-bold mt-0.5">
                    اعتبارسنجی فایل با موفقیت انجام شد ({pendingRestoreCandidate.fileName})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPendingRestoreCandidate(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Summary of Validated Backup File */}
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 p-4 space-y-3 text-xs">
              <div className="font-extrabold text-slate-900 dark:text-white">
                خلاصه اطلاعات موجود در فایل پشتیبان انتخاب‌شده:
              </div>
              <div className="grid grid-cols-2 gap-2.5 tabular-nums">
                <div className="rounded-xl bg-white dark:bg-slate-900 p-2.5 border border-slate-200/60 dark:border-slate-700">
                  <span className="text-slate-500 dark:text-slate-400 block text-[11px]">
                    نسخه فایل پشتیبان:
                  </span>
                  <strong className="text-slate-900 dark:text-white font-mono">
                    v{pendingRestoreCandidate.summary.version}
                  </strong>
                </div>
                <div className="rounded-xl bg-white dark:bg-slate-900 p-2.5 border border-slate-200/60 dark:border-slate-700">
                  <span className="text-slate-500 dark:text-slate-400 block text-[11px]">
                    تاریخ تهیه پشتیبان:
                  </span>
                  <strong className="text-slate-900 dark:text-white">
                    {formatJalaliNumeric(
                      pendingRestoreCandidate.summary.exportedAt.slice(0, 10)
                    )}
                  </strong>
                </div>
                <div className="rounded-xl bg-white dark:bg-slate-900 p-2.5 border border-slate-200/60 dark:border-slate-700">
                  <span className="text-slate-500 dark:text-slate-400 block text-[11px]">
                    کتاب‌های درسی و فصل‌ها:
                  </span>
                  <strong className="text-indigo-600 dark:text-indigo-400">
                    {toPersianDigits(pendingRestoreCandidate.summary.subjectsCount)} درس /{' '}
                    {toPersianDigits(pendingRestoreCandidate.summary.unitsCount)} فصل
                  </strong>
                </div>
                <div className="rounded-xl bg-white dark:bg-slate-900 p-2.5 border border-slate-200/60 dark:border-slate-700">
                  <span className="text-slate-500 dark:text-slate-400 block text-[11px]">
                    برنامه‌های مطالعاتی ثبت‌شده:
                  </span>
                  <strong className="text-indigo-600 dark:text-indigo-400">
                    {toPersianDigits(pendingRestoreCandidate.summary.plansCount)} برنامه
                  </strong>
                </div>
                <div className="rounded-xl bg-white dark:bg-slate-900 p-2.5 border border-slate-200/60 dark:border-slate-700">
                  <span className="text-slate-500 dark:text-slate-400 block text-[11px]">
                    سوابق عملکرد و XP:
                  </span>
                  <strong className="text-emerald-600 dark:text-emerald-400">
                    {toPersianDigits(pendingRestoreCandidate.summary.performanceLogsCount)} رکورد عملکرد
                  </strong>
                </div>
                <div className="rounded-xl bg-white dark:bg-slate-900 p-2.5 border border-slate-200/60 dark:border-slate-700">
                  <span className="text-slate-500 dark:text-slate-400 block text-[11px]">
                    ظرف زمانی و اهداف روزانه:
                  </span>
                  <strong className="text-purple-600 dark:text-purple-400">
                    {toPersianDigits(
                      pendingRestoreCandidate.summary.timeBudgetsCount +
                        pendingRestoreCandidate.summary.studyGoalsCount
                    )}{' '}
                    مورد
                  </strong>
                </div>
              </div>
            </div>

            {/* Warning & Pre-restore Safety Backup Option */}
            <div className="rounded-2xl bg-amber-50/90 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/80 p-4 space-y-3 text-xs leading-relaxed">
              <div className="flex items-start gap-2 text-amber-900 dark:text-amber-200 font-bold">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <span>
                  هشدار: با تأیید بازیابی، اطلاعات موجود در این فایل پشتیبان جایگزین اطلاعات فعلی سامانه خواهد شد.
                </span>
              </div>

              <label className="flex items-center gap-2.5 pt-1 cursor-pointer select-none text-slate-800 dark:text-slate-200 font-extrabold">
                <input
                  type="checkbox"
                  checked={autoBackupBeforeRestore}
                  onChange={(e) => setAutoBackupBeforeRestore(e.target.checked)}
                  className="w-4 h-4 rounded accent-indigo-600 cursor-pointer"
                />
                <span>
                  قبل از بازیابی، یک نسخه پشتیبان از اطلاعات فعلی من نیز به‌صورت خودکار دانلود شود (پیشنهادی)
                </span>
              </label>
            </div>

            {backupError && <p role="alert" className="text-xs font-bold leading-6 text-rose-700 dark:text-rose-300">{backupError}</p>}
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={restoreLoading}
                onClick={() => setPendingRestoreCandidate(null)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-xs font-extrabold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="button"
                disabled={restoreLoading}
                onClick={handleConfirmRestoreBackup}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 px-5 py-2.5 text-xs font-extrabold text-white cursor-pointer"
              >
                <ArchiveRestore className="w-4 h-4" />
                <span>
                  {restoreLoading ? 'در حال بازیابی یکپارچه اطلاعات...' : 'تأیید و بازیابی اطلاعات'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 2: RELEASE HISTORY VIEWER (User-friendly — no internal file names)
      ===================================================================== */}
      {isChangelogModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="mp-modal-surface w-full max-w-3xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 flex flex-col max-h-[88vh]">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4 shrink-0">
              <div className="flex items-center gap-2.5">
                <FileText className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                    تاریخچه نسخه‌ها و تغییرات برنامه
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    مرور قابلیت‌های جدید، بهبودها و اصلاحات ارائه‌شده در هر نسخه
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsChangelogModalOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 flex-1 overflow-y-auto rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5">
              {changelogLoading ? (
                <div className="text-center py-10 text-xs font-bold text-slate-500">
                  در حال بارگذاری تاریخچه نسخه‌ها...
                </div>
              ) : (
                <pre className="whitespace-pre-wrap font-sans text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                  {changelogContent}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete Category Confirmation */}
      {deletingCategory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="mp-modal-surface w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              تأیید حذف عنوان فعالیت «{deletingCategory.title}»
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
              آیا از حذف این عنوان مطمئن هستید؟ فعالیت‌های قبلی ثبت‌شده با این عنوان در تاریخچه بدون تغییر باقی می‌مانند.
            </p>
            <div className="flex items-center justify-end gap-2.5 mt-5">
              <button
                type="button"
                onClick={() => setDeletingCategory(null)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteCategory}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
              >
                حذف عنوان
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete StudyType Confirmation */}
      {deletingStudyType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="mp-modal-surface w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              تأیید حذف نوع فعالیت درسی «{deletingStudyType.title}»
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 leading-relaxed text-justify">
              آیا از حذف این گزینه مطمئن هستید؟
            </p>
            <div className="flex items-center justify-end gap-2.5 mt-5">
              <button
                type="button"
                onClick={() => setDeletingStudyType(null)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteStudyType}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
              >
                حذف گزینه
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Sample Data Modal */}
      {confirmDeleteSampleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="mp-modal-surface w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  تأیید حذف داده‌های نمونه
                </h3>
                <p className="text-xs text-rose-600 dark:text-rose-400 font-bold mt-0.5">
                  حذف {toPersianDigits(sampleDataStatus.samplePlansCount)} رکورد نمونه در{' '}
                  {toPersianDigits(sampleDataStatus.sampleDaysCount)} روز
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed text-justify">
              آیا از حذف داده‌های نمونه ۳ ماهه مطمئن هستید؟ با تأیید این گزینه، فقط داده‌های آزمایشی اضافه‌شده از بخش «داده‌های نمونه» پاک می‌شوند و تمام برنامه‌ها، دروس و سوابق واقعی شما بدون هیچ تغییری حفظ خواهند شد.
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={sampleDataLoading}
                onClick={() => setConfirmDeleteSampleModal(false)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-xs font-extrabold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="button"
                disabled={sampleDataLoading}
                onClick={handleConfirmDeleteSampleData}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 px-5 py-2.5 text-xs font-extrabold text-white cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>
                  {sampleDataLoading ? 'در حال حذف داده‌های نمونه...' : 'تأیید و حذف داده‌های نمونه'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Replace 1-Week Sample Data Modal */}
      {confirmReplaceWeeklySampleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="mp-modal-surface w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <RefreshCw className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  داده‌های نمونه یک‌هفته‌ای قبلاً وارد شده‌اند
                </h3>
                <p className="text-xs text-emerald-600 dark:text-emerald-400 font-bold mt-0.5">
                  بازه شنبه ۱۶ آبان ۱۴۰۵ تا جمعه ۲۲ آبان ۱۴۰۵
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed text-justify">
              داده‌های نمونه یک‌هفته‌ای هم‌اکنون در سامانه وجود دارند. آیا مایل هستید بدون ایجاد رکوردهای تکراری، این داده‌ها به حالت استاندارد اولیه بازنویسی و جایگزین شوند؟
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={weeklySampleLoading}
                onClick={() => setConfirmReplaceWeeklySampleModal(false)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-xs font-extrabold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="button"
                disabled={weeklySampleLoading}
                onClick={() => handleSeedWeeklySampleData(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 px-5 py-2.5 text-xs font-extrabold text-white cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>تأیید و بازنویسی بدون تکرار</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete 1-Week Sample Data Modal */}
      {confirmDeleteWeeklySampleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="mp-modal-surface w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  تأیید حذف داده‌های نمونه یک‌هفته‌ای
                </h3>
                <p className="text-xs text-amber-600 dark:text-amber-400 font-bold mt-0.5">
                  حذف {toPersianDigits(sampleDataStatus.weeklySamplePlansCount || 0)} رکورد نمونه در بازه ۱۶ تا ۲۲ آبان ۱۴۰۵
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed text-justify">
              آیا از حذف داده‌های نمونه یک‌هفته‌ای مطمئن هستید؟ با تأیید این گزینه، فقط رکوردهای آزمایشی هفته ۱۶ تا ۲۲ آبان ۱۴۰۵ پاک می‌شوند و سایر اطلاعات شما کاملاً دست‌نخورده باقی خواهند ماند.
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={weeklySampleLoading}
                onClick={() => setConfirmDeleteWeeklySampleModal(false)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-xs font-extrabold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="button"
                disabled={weeklySampleLoading}
                onClick={handleConfirmDeleteWeeklySampleData}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 px-5 py-2.5 text-xs font-extrabold text-white cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>
                  {weeklySampleLoading
                    ? 'در حال حذف...'
                    : 'تأیید و حذف داده‌های نمونه یک‌هفته‌ای'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
