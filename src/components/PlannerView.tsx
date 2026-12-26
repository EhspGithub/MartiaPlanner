import {DayTimeline} from './DayTimeline';
import {clock,minute,resolveStart,durationTo,stamp,windowFor,checkSlot,checkWindow,type Slot} from '../utils/timeline';
import {decision as balanceDecision} from '../utils/dayBalance';
import {ReviewList,DecisionDialog,MiniResults} from './PlanReview';
import {closed,unresolved,type Decision} from '../utils/planDecision';
import { formatDurationPrimePersian } from '../utils/jalali.ts';
import { MetricHelp } from './ui/MetricHelp';
import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Plus,
  Calendar,
  Clock,
  BookOpen,
  Coffee,
  CheckCircle2,
  AlertCircle,
  Edit3,
  Trash2,
  ArrowUp,
  ArrowDown,
  ChevronRight,
  ChevronLeft,
  FileCheck2,
  Award,
  X,
  Trophy,
  Flame,
  Target,
  Sparkles,
  Calculator,
  Atom,
  Languages,
  Globe2,
  Compass,
  Cpu,
  Smartphone,
  Tv,
  Gamepad2,
  Dumbbell,
  Bell,
  Timer,
  ChevronDown,
  CalendarArrowUp,
  Eye,
  Layers,
  BarChart3,
  Flag,
} from 'lucide-react';
import type {
  ActivityCategory,
  StudyActivityType,
  PriorityLevel,
  Subject,
  DailyPlanItem,
  LearningQuality,
  DailyStudyGoalConfig,
  DailyTimeBudgetConfig,
} from '../types.ts';
import { api } from '../services/api.ts';
import {
  getTodayISO,
  addDaysISO,
  formatJalaliFull,
  formatJalaliWeekdaySlash,
  getPersianWeekDays,
  toPersianDigits,
  formatMinutesPersian,
  formatHoursAndMinutesPersian,
} from '../utils/jalali.ts';
import {
  classifyCategoryActivityGroup,
  getActivityGroupLabel,
  calculateActualToPredictedRatioPct,
  evaluateDayPerformance,
  calculateXpFromPlans,
  classifyPlanActivityGroup,
  evaluateGlobalXpLedger,
  summarizeRewards,
} from '../utils/analyticsEngine.ts';
import { ANALYTICS_COEFFICIENTS_CHANGED_EVENT } from '../utils/analyticsCoefficients.ts';
import { PerformanceModal } from './PerformanceModal.tsx';
import { ShamsiDateField } from './ShamsiDateField.tsx';
import {PlannerXpCards,PlannerXpDetails} from './PlannerXp';
import {uniquePlans} from '../utils/studyRecords';
import { firebaseCloudSync } from '../services/firebaseCloudSync.ts';
import {
  getMicroCelebrationsEnabled,
  MICRO_CELEBRATION_EVENT_NAME,
  hasCelebratedDailyGoalForDate,
  markDailyGoalCelebratedForDate,
} from '../utils/motionPreferences.ts';
import {
  CardMicroConfettiOverlay,
  DailyGoalAchievementReward,
} from './MicroCelebration.tsx';
import { PlannerCardsSkeleton } from './SectionSkeleton.tsx';
import { CircularScoreRing } from './CircularScoreRing.tsx';
import { DailyCapacityDonutChart } from './DailyCapacityDonutChart.tsx';
import { PlannerStudyIllustration } from './HeroIllustrations.tsx';
import { MartiaIcon3D } from './ui/MartiaIcon3D.tsx';
import { AppSelect } from './ui/AppSelect';
import {
  stripPriorityCodeSuffix,
  formatImportanceOptionLabel,
} from '../utils/priorityLabels.ts';
import { backNavigationManager, useBackHandler } from '../utils/backNavigationManager.ts';
import { GRADE_CANONICAL_ORDER, normalizeGradeLevel } from '../config/iranianCurriculum.ts';
import { loadStudentProfile } from '../utils/studentProfile.ts';

interface PlannerViewProps {
  ledgerRevision: number;
  onPlannerDay: (date:string)=>void;
  reminderPlan: DailyPlanItem|null;
  onReminderHandled: ()=>void;
  categories: ActivityCategory[];
  studyTypes: StudyActivityType[];
  priorities: PriorityLevel[];
  subjects: Subject[];
  studentGrade?: string;
  onDataMutated: () => void;
  onNavigateToDefinitions?: () => void;
  onInspectSubject?: (subjectId: string) => void;
  refreshTrigger?: number;
  reviewTick?:number;
  isActive?: boolean;
  resetNonce?: number;
}

const REMINDER_TIME_OPTIONS: string[] = [
  '07:00',
  '08:00',
  '09:00',
  '10:00',
  '11:00',
  '12:00',
  '13:00',
  '14:00',
  '14:30',
  '15:00',
  '15:30',
  '16:00',
  '16:30',
  '17:00',
  '17:30',
  '18:00',
  '18:30',
  '19:00',
  '19:30',
  '20:00',
  '20:30',
  '21:00',
  '21:30',
  '22:00',
  '22:30',
];

function getSubjectIconComponent(
  subjectName: string | null,
  categoryTitle: string,
  isStudy: boolean
) {
  if (!isStudy) {
    if (categoryTitle.includes('گوشی')) return Smartphone;
    if (categoryTitle.includes('تلویزیون')) return Tv;
    if (categoryTitle.includes('بازی')) return Gamepad2;
    if (categoryTitle.includes('ورزش')) return Dumbbell;
    return Coffee;
  }
  const name = subjectName || '';
  if (name.includes('ریاضی')) return Calculator;
  if (name.includes('علوم') || name.includes('فیزیک') || name.includes('شیمی') || name.includes('زیست'))
    return Atom;
  if (name.includes('انگلیسی') || name.includes('زبان') || name.includes('عربی')) return Languages;
  if (name.includes('اجتماعی') || name.includes('تاریخ') || name.includes('جغرافیا')) return Globe2;
  if (name.includes('فناوری')) return Cpu;
  if (name.includes('قرآن') || name.includes('آسمان') || name.includes('هدی')) return Compass;
  return BookOpen;
}

export const PlannerView: React.FC<PlannerViewProps> = ({
  categories,
  studyTypes,
  priorities,
  subjects,
  studentGrade,
  onDataMutated,
  onInspectSubject,
  refreshTrigger = 0,
  reviewTick=0,
  ledgerRevision, onPlannerDay, reminderPlan, onReminderHandled,
  isActive = true,
  resetNonce = 0,
}) => {
  const todayIso = getTodayISO();

  const priorityBadge = (code: string) => {
    const priority = priorities.find(p => p.code === code);
    if (!code) return null;
    return (
      <MetricHelp label={'اولویت ' + code} className={'mp-priority mp-priority-' + code[0]}
        text={priority ? stripPriorityCodeSuffix(priority.label) : code}>
        <bdi dir="ltr">{code}</bdi>
      </MetricHelp>
    );
  };

  const [activeTab, setActiveTab] = useState<'today' | 'weekly'>('today');
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [weekRefDate, setWeekRefDate] = useState<string>(todayIso);
  const [timeline,setTimeline]=useState(true);
  const [sortBy, setSortBy] = useState<'priority' | 'custom'>('priority');
  const [isReadOnlyObserver, setIsReadOnlyObserver] = useState<boolean>(() =>
    firebaseCloudSync.isReadOnlyObserver()
  );

  useEffect(() => {
    const unsub = firebaseCloudSync.subscribeStatus((st) => {
      setIsReadOnlyObserver(
        st.permissions.isReadOnly || !st.permissions.canEditPlans
      );
    });
    return unsub;
  }, []);

  const [xpOpen,setXpOpen] = useState<'earned'|'deducted'|null>(null);
  useEffect(()=>{if(isActive) onPlannerDay(selectedDate); else setXpOpen(null)},[isActive,selectedDate,onPlannerDay]);
  const [microCelebrationsEnabled, setMicroCelebrationsEnabled] = useState<boolean>(() =>
    getMicroCelebrationsEnabled()
  );
  const [celebratingPlanIds, setCelebratingPlanIds] = useState<Record<string, boolean>>({});
  const [autoPopDailyGoalDate, setAutoPopDailyGoalDate] = useState<string | null>(null);
  const [budgetJustSaved, setBudgetJustSaved] = useState<boolean>(false);

  useEffect(() => {
    const syncMotionSetting = () => {
      setMicroCelebrationsEnabled(getMicroCelebrationsEnabled());
    };
    window.addEventListener(MICRO_CELEBRATION_EVENT_NAME, syncMotionSetting);
    return () => {
      window.removeEventListener(MICRO_CELEBRATION_EVENT_NAME, syncMotionSetting);
    };
  }, []);

  const activeTimersRef = useRef<number[]>([]);
  const dailyRequestSeqRef = useRef<number>(0);
  const weeklyRequestSeqRef = useRef<number>(0);
  const formSubmittingRef = useRef<boolean>(false);
  const inFlightPlanOpsRef = useRef<Set<string>>(new Set());
  const reorderTimerRef = useRef<number | null>(null);

  const scheduleManagedTimeout = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      activeTimersRef.current = activeTimersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    activeTimersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    return () => {
      for (const id of activeTimersRef.current) {
        window.clearTimeout(id);
      }
      activeTimersRef.current = [];
      if (reorderTimerRef.current !== null) {
        window.clearTimeout(reorderTimerRef.current);
        reorderTimerRef.current = null;
      }
    };
  }, []);

  const triggerCardMicroCelebration = (planId: string) => {
    if (!getMicroCelebrationsEnabled()) return;
    setCelebratingPlanIds((prev) => ({ ...prev, [planId]: true }));
    scheduleManagedTimeout(() => {
      setCelebratingPlanIds((prev) => {
        if (!prev[planId]) return prev;
        const copy = { ...prev };
        delete copy[planId];
        return copy;
      });
    }, 1450);
  };

  const [dailyPlans, setDailyPlans] = useState<DailyPlanItem[]>([]);
  const [dailyPlansLoadedDate, setDailyPlansLoadedDate] = useState<string | null>(null);
  const [allTimePlansForXp, setAllTimePlansForXp] = useState<DailyPlanItem[]>([]);
  const [xpCoeffTick, setXpCoeffTick] = useState<number>(0);
  const [weeklyBudgets,setWeeklyBudgets]=useState<DailyTimeBudgetConfig[]>([]);
  const [weeklyGoals, setWeeklyGoals] = useState<DailyStudyGoalConfig[]>([]);
  const [weeklyPlans, setWeeklyPlans] = useState<DailyPlanItem[]>([]);
  const [dailyGoal, setDailyGoal] = useState<DailyStudyGoalConfig | null>(null);
  const [timeBudget, setTimeBudget] = useState<DailyTimeBudgetConfig | null>(null);
  const [budgetUnit, setBudgetUnit] = useState<'hours' | 'minutes'>('hours');
  const [budgetInputValue, setBudgetInputValue] = useState<string>('6');
  const [windowTime,setWindowTime]=useState('');
  const [budgetError,setBudgetError]=useState('');
  const [formTime,setFormTime]=useState('');
  const budgetLength=Math.round(Number(budgetInputValue)*(budgetUnit==='hours'?60:1));
  const formBudget=activeTab==='weekly'?weeklyBudgets.find(b=>b.plan_date===selectedDate):timeBudget;
  const planningWindow=windowFor(formBudget);
  const formStart=resolveStart(formTime,planningWindow);
  const schedulePlans=useMemo(()=>{
    const from=addDaysISO(selectedDate,-2),to=addDaysISO(selectedDate,2);
    return [...(activeTab==='weekly'?weeklyPlans:dailyPlans).filter(p=>p.plan_date===selectedDate),
      ...allTimePlansForXp.filter(p=>p.plan_date!==selectedDate&&p.scheduled_start!=null&&p.plan_date>=from&&p.plan_date<=to)];
  },[activeTab,weeklyPlans,dailyPlans,selectedDate,allTimePlansForXp]);
  const [savingBudget, setSavingBudget] = useState<boolean>(false);

  const [loading, setLoading] = useState<boolean>(true);
  const hasLoadedOnceRef = useRef<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [showPlanForm, setShowPlanForm] = useState<boolean>(false);
  const [editingPlan, setEditingPlan] = useState<DailyPlanItem | null>(null);

  const canonicalStudentGrade = useMemo(
    () => normalizeGradeLevel(studentGrade || loadStudentProfile().gradeLevel),
    [studentGrade]
  );

  const availableFormGrades = useMemo(() => {
    const set = new Set<string>();
    if (canonicalStudentGrade) set.add(canonicalStudentGrade);
    for (const s of subjects) {
      if (!s.is_archived && s.grade_level) {
        set.add(normalizeGradeLevel(s.grade_level));
      }
    }
    return Array.from(set).sort((a, b) => {
      const ia = GRADE_CANONICAL_ORDER.indexOf(a);
      const ib = GRADE_CANONICAL_ORDER.indexOf(b);
      if (ia === -1 && ib === -1) return a.localeCompare(b, 'fa');
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
  }, [subjects, canonicalStudentGrade]);

  const defaultStudyCategory = categories.find((c) => Number(c.is_study) === 1) || categories[0];
  const [formCategoryId, setFormCategoryId] = useState<string>(defaultStudyCategory?.id || '');
  const [formGradeLevel, setFormGradeLevel] = useState<string>(canonicalStudentGrade);
  const [formSubjectId, setFormSubjectId] = useState<string>(subjects[0]?.id || '');
  const [formUnitId, setFormUnitId] = useState<string>(subjects[0]?.units[0]?.id || '');
  const [formStudyTypeId, setFormStudyTypeId] = useState<string>(studyTypes[0]?.id || '');

  const subjectsForSelectedGrade = useMemo(
    () =>
      subjects.filter(
        (s) =>
          !s.is_archived &&
          normalizeGradeLevel(s.grade_level) === normalizeGradeLevel(formGradeLevel)
      ),
    [subjects, formGradeLevel]
  );

  const handleFormGradeChange = useCallback(
    (nextGrade: string) => {
      const normalized = normalizeGradeLevel(nextGrade);
      setFormGradeLevel(normalized);
      const matching = subjects.filter(
        (s) => !s.is_archived && normalizeGradeLevel(s.grade_level) === normalized
      );
      const firstSubj = matching[0];
      setFormSubjectId(firstSubj?.id || '');
      setFormUnitId(firstSubj?.units[0]?.id || '');
      setFormSupplementaryBook(firstSubj?.supplementary_books?.[0] || '');
    },
    [subjects]
  );
  const [formSupplementaryBook, setFormSupplementaryBook] = useState<string>('');
  const [formTestRange, setFormTestRange] = useState<string>('');
  const [formPriorityCode, setFormPriorityCode] = useState<string>('A1');
  const [formPredictedMinutes, setFormPredictedMinutes] = useState<string>('60');
  const [formTargetExercises, setFormTargetExercises] = useState<string>('');
  const [formReminderTime, setFormReminderTime] = useState<string>('');
  const [formDescription, setFormDescription] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);
  const [formSubmitting, setFormSubmitting] = useState<boolean>(false);

  const [activePerformancePlan, setActivePerformancePlan] = useState<DailyPlanItem | null>(null);
  const openPerformance = (plan:DailyPlanItem) => {
    if (plan.plan_date>getTodayISO()) {
      window.alert('برنامهٔ این روز را می‌توانی ویرایش کنی. ثبت عملکرد از روز فعالیت امکان‌پذیر است.');
      return;
    }
    setActivePerformancePlan(plan);
  };
  const [deletingPlan, setDeletingPlan] = useState<DailyPlanItem | null>(null);
  const [transferringPlan, setTransferringPlan] = useState<DailyPlanItem | null>(null);
  useEffect(()=>{if(reviewTick){setSelectedDate(getTodayISO());setActiveTab('today');setActivePerformancePlan(null);setTransferringPlan(null)}},[reviewTick]);
  const [transferToastMessage, setTransferToastMessage] = useState<string | null>(null);

  useBackHandler(isActive && showPlanForm, 200, () => setShowPlanForm(false), true);
  useBackHandler(isActive && Boolean(transferringPlan), 200, () => setTransferringPlan(null), true);
  useBackHandler(isActive && Boolean(deletingPlan), 200, () => setDeletingPlan(null), true);

  useEffect(() => {
    if (!isActive) {
      setShowPlanForm(false);
      setTransferringPlan(null);
      setDeletingPlan(null);
      setActivePerformancePlan(null);
      return;
    }
    if (resetNonce > 0) {
      setActiveTab('today');
    }
  }, [isActive, resetNonce]);

  useEffect(()=>{
    if(!isActive || !reminderPlan) return;
    setSelectedDate(reminderPlan.plan_date);
    setActiveTab('today');
    if(dailyPlansLoadedDate!==reminderPlan.plan_date) return;
    const target=dailyPlans.find(p=>p.id===reminderPlan.id);
    if(target) openPerformance(target);
    onReminderHandled();
  },[isActive,reminderPlan,dailyPlansLoadedDate,dailyPlans,onReminderHandled]);

  useEffect(() => {
    if (!isActive || activeTab !== 'weekly') return;
    return backNavigationManager.register(105, () => {
      setActiveTab('today');
      return true;
    });
  }, [isActive, activeTab]);

  const categoriesMap = useMemo(() => {
    const map = new Map<string, ActivityCategory>();
    for (const c of categories) {
      map.set(c.id, c);
    }
    return map;
  }, [categories]);

  const selectedSubjectObj = useMemo(
    () => subjects.find((s) => s.id === formSubjectId) || null,
    [subjects, formSubjectId]
  );

  const loadDailyData = async (dateStr: string) => {
    const seq = ++dailyRequestSeqRef.current;
    try {
      if (!hasLoadedOnceRef.current) {
        setLoading(true);
      }
      setError(null);
      const [plansData, goalData, budgetData] = await Promise.all([
        api.getPlansByDate(dateStr),
        api.getDailyGoal(dateStr),
        api.getTimeBudget(dateStr),
      ]);
      if (seq !== dailyRequestSeqRef.current) return;
      setDailyPlans(plansData);
      setDailyPlansLoadedDate(dateStr);
      setDailyGoal(goalData);
      setTimeBudget(budgetData);
      setWindowTime(budgetData?.window_start==null?'':clock(budgetData.window_start));
      setBudgetError('');
      hasLoadedOnceRef.current = true;
      if (budgetData && budgetData.budget_minutes !== null && budgetData.budget_minutes > 0) {
        const bm = budgetData.budget_minutes;
        if (bm % 60 === 0) {
          setBudgetUnit('hours');
          setBudgetInputValue(String(bm / 60));
        } else {
          setBudgetUnit('minutes');
          setBudgetInputValue(String(bm));
        }
      } else {
        setBudgetUnit('hours');
        setBudgetInputValue('');
      }
    } catch (err: any) {
      if (seq !== dailyRequestSeqRef.current) return;
      setError(err.message || 'خطا در بارگذاری برنامه روزانه');
    } finally {
      if (seq === dailyRequestSeqRef.current) {
        setLoading(false);
      }
    }
  };

  const weekDays = useMemo(() => getPersianWeekDays(weekRefDate), [weekRefDate]);

  const loadWeeklyPlans = async () => {
    const seq = ++weeklyRequestSeqRef.current;
    try {
      if (!hasLoadedOnceRef.current) {
        setLoading(true);
      }
      setError(null);
      const start = weekDays[0].isoDate;
      const end = weekDays[6].isoDate;
      const [data, goals, budgets] = await Promise.all([
        api.getPlansByRange(start, end),
        api.getDailyGoalsByRange(start, end),
        api.getTimeBudgetsByRange(start,end),
      ]);
      if (seq !== weeklyRequestSeqRef.current) return;
      setWeeklyGoals(goals);
      setWeeklyBudgets(budgets);
      setWeeklyPlans(data);
      hasLoadedOnceRef.current = true;
    } catch (err: any) {
      if (seq !== weeklyRequestSeqRef.current) return;
      setError(err.message || 'خطا در بارگذاری برنامه هفتگی');
    } finally {
      if (seq === weeklyRequestSeqRef.current) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    setBudgetJustSaved(false);
  }, [selectedDate]);

  useEffect(() => {
    if (activeTab === 'weekly') {
      loadWeeklyPlans();
    } else {
      loadDailyData(selectedDate);
    }
  }, [activeTab, selectedDate, weekRefDate, refreshTrigger]);

  // Load full plan history for accurate selected-day XP earned & XP deducted ledger
  useEffect(() => {
    let cancelled = false;
    api
      .getPlansByRange('2020-01-01', '2099-12-31')
      .then((all) => {
        if (!cancelled) setAllTimePlansForXp(all);
      })
      .catch(() => {
        // Non-fatal fallback: dailyPlans still powers immediate earned XP
      });
    return () => {
      cancelled = true;
    };
  }, [todayIso, refreshTrigger, ledgerRevision]);

  useEffect(() => {
    const onCoeffChanged = () => setXpCoeffTick((t) => t + 1);
    window.addEventListener(ANALYTICS_COEFFICIENTS_CHANGED_EVENT, onCoeffChanged);
    return () => {
      window.removeEventListener(ANALYTICS_COEFFICIENTS_CHANGED_EVENT, onCoeffChanged);
    };
  }, []);

  const handleSaveTimeBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnlyObserver) return;
    const rawNum = Number(budgetInputValue);
    if (budgetInputValue === '' || isNaN(rawNum) || rawNum < 0) {setBudgetError('ظرفیت روز را وارد کن.');return;}
    const totalMins =
      budgetUnit === 'hours' ? Math.round(rawNum * 60) : Math.round(rawNum);
    if (totalMins > 1440) return;

    try {
      setBudgetError('');
      checkWindow(selectedDate,{window_start:minute(windowTime),budget_minutes:totalMins||null},dailyPlans);
      setSavingBudget(true);
      const saved = await api.saveTimeBudget({
        plan_date: selectedDate,
        window_start:minute(windowTime),
        budget_minutes: totalMins > 0 ? totalMins : null,
        input_unit: budgetUnit,
      });
      setTimeBudget(saved);
      setBudgetJustSaved(true);
      onDataMutated();
    } catch (err: any) {
      setBudgetError(err.message || 'خطا در ذخیره ظرفیت زمانی روز');
    } finally {
      setSavingBudget(false);
    }
  };

  const selectedCategoryObj = useMemo(
    () => categories.find((c) => c.id === formCategoryId) || null,
    [categories, formCategoryId]
  );
  const formGroup = selectedCategoryObj && classifyCategoryActivityGroup(selectedCategoryObj);
  const isFormStudyActivity = Number(selectedCategoryObj?.is_study) === 1;

  const selectedStudyTypeObj = useMemo(
    () => studyTypes.find((st) => st.id === formStudyTypeId) || null,
    [studyTypes, formStudyTypeId]
  );
  const isFormRevisionActivity =
    isFormStudyActivity &&
    Boolean(
      selectedStudyTypeObj &&
        (selectedStudyTypeObj.id === 'st-revision' ||
          selectedStudyTypeObj.title.trim() === 'مرور')
    );

  const availableSupplementaryBooks = useMemo(() => {
    const baseBooks = [...(selectedSubjectObj?.supplementary_books || [])];
    if (
      formSupplementaryBook &&
      formSupplementaryBook.trim() &&
      !baseBooks.includes(formSupplementaryBook.trim())
    ) {
      baseBooks.push(formSupplementaryBook.trim());
    }
    return baseBooks;
  }, [selectedSubjectObj, formSupplementaryBook]);

  const openCreateForm = (targetDate?: string,slot?:Slot) => {
    if (isReadOnlyObserver) return;
    if (targetDate && activeTab === 'weekly') {
      setSelectedDate(targetDate);
    }
    setEditingPlan(null);
    const studyCat = categories.find((c) => Number(c.is_study) === 1) || categories[0];
    setFormCategoryId(studyCat?.id || '');
    const defaultGrade = availableFormGrades.includes(canonicalStudentGrade)
      ? canonicalStudentGrade
      : availableFormGrades[0] || canonicalStudentGrade;
    setFormGradeLevel(defaultGrade);
    const gradeSubjects = subjects.filter(
      (s) => !s.is_archived && normalizeGradeLevel(s.grade_level) === normalizeGradeLevel(defaultGrade)
    );
    const firstSubj = gradeSubjects[0];
    setFormSubjectId(firstSubj?.id || '');
    setFormUnitId(firstSubj?.units[0]?.id || '');
    setFormStudyTypeId(studyTypes[0]?.id || '');
    setFormSupplementaryBook(firstSubj?.supplementary_books?.[0] || '');
    setFormTestRange('');
    setFormPriorityCode('A1');
    setFormTime(slot?clock(slot.start):'');
    setFormPredictedMinutes(slot?String(slot.end-slot.start):'60');
    setFormTargetExercises('');
    setFormReminderTime('17:30');
    setFormDescription('');
    setFormError(null);
    setShowPlanForm(true);
  };

  const openEditForm = (plan: DailyPlanItem,start=plan.scheduled_start) => {
    if (isReadOnlyObserver) return;
    setEditingPlan(plan);
    setFormTime(start==null?'':clock(start));
    setFormCategoryId(plan.category_id);
    if (Number(plan.is_study) === 1) {
      const subj = subjects.find((s) => s.id === plan.subject_id);
      const targetGrade = subj
        ? normalizeGradeLevel(subj.grade_level)
        : canonicalStudentGrade;
      setFormGradeLevel(targetGrade);
      const fallbackSubj =
        subj ||
        subjects.find(
          (s) => !s.is_archived && normalizeGradeLevel(s.grade_level) === targetGrade
        ) ||
        subjects[0];
      setFormSubjectId(fallbackSubj?.id || '');
      setFormUnitId(plan.unit_id || fallbackSubj?.units[0]?.id || '');
      setFormStudyTypeId(plan.study_type_id || studyTypes[0]?.id || '');
      setFormSupplementaryBook(
        plan.supplementary_book_snapshot || fallbackSubj?.supplementary_books?.[0] || ''
      );
      setFormTestRange(plan.test_range || '');
    } else {
      setFormGradeLevel(canonicalStudentGrade);
      setFormSupplementaryBook('');
      setFormTestRange('');
    }
    setFormPriorityCode(plan.priority_code);
    setFormPredictedMinutes(String(plan.predicted_minutes));
    setFormTargetExercises(
      plan.target_exercises !== null && plan.target_exercises !== undefined
        ? String(plan.target_exercises)
        : ''
    );
    setFormReminderTime(plan.reminder_time || '');
    setFormDescription(plan.description || '');
    setFormError(null);
    setShowPlanForm(true);
  };

  const handlePlanFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnlyObserver || formSubmittingRef.current) return;
    setFormError(null);

    const mins = Number(formPredictedMinutes);
    if (!Number.isInteger(mins) || mins <= 0 || mins > 720) {
      setFormError('زمان پیش‌بینی‌شده باید عددی بین ۱ تا ۷۲۰ دقیقه باشد.');
      return;
    }

    const datePlans = activeTab==='weekly' ? weeklyPlans : dailyPlans;
    const capacity = activeTab==='weekly' ? weeklyBudgets.find(b=>b.plan_date===selectedDate) : timeBudget;
    try{checkSlot(selectedDate,formStart,mins,formBudget,schedulePlans,editingPlan?.id)}
    catch(err:any){setFormError(err.message);return}
    const allocated=uniquePlans(datePlans).reduce((n,p)=>
      p.plan_date!==selectedDate || p.id===editingPlan?.id ? n : n+Number(p.predicted_minutes),0);
    if(allocated+mins>(capacity?.budget_minutes||1440) && mins>Number(editingPlan?.predicted_minutes||0)){
      setFormError('مجموع برنامه از ظرفیت آزاد روز بیشتر است. زمان فعالیت‌ها را بررسی کن.');return;
    }
    if (isFormStudyActivity && (!formSubjectId || !formUnitId || !formStudyTypeId)) {
      setFormError('لطفاً نام درس، فصل/درس و نوع فعالیت درسی را انتخاب کنید.');
      return;
    }

    const parsedTargetEx =
      isFormStudyActivity && formTargetExercises.trim() !== ''
        ? Math.max(0, Number(formTargetExercises))
        : null;

    const suppBookPayload = isFormRevisionActivity
      ? formSupplementaryBook.trim() || null
      : null;
    const testRangePayload = isFormRevisionActivity
      ? formTestRange.trim() || null
      : null;

    const payload={
      category_id: formCategoryId,
      subject_id: isFormStudyActivity ? formSubjectId : null,
      unit_id: isFormStudyActivity ? formUnitId : null,
      study_type_id: isFormStudyActivity ? formStudyTypeId : null,
      supplementary_book_snapshot: suppBookPayload,
      test_range: testRangePayload,
      priority_code: formPriorityCode,
      predicted_minutes: mins,
      target_exercises: parsedTargetEx,
      scheduled_start: formStart,
      reminder_time: formReminderTime.trim() || null,
      description: formDescription.trim(),
    };
    // Keep the form and its input intact until the storage layer accepts the slot.
    formSubmittingRef.current=true;
    setFormSubmitting(true);
    try {
      const saved=editingPlan ? await api.updatePlan(editingPlan.id,payload)
        : await api.createPlan({...payload,plan_date:selectedDate});
      const upsert=(list:DailyPlanItem[])=>list.some(p=>p.id===saved.id)
        ? list.map(p=>p.id===saved.id?saved:p) : [...list,saved];
      if(dailyPlansLoadedDate===saved.plan_date)setDailyPlans(upsert);
      if(activeTab==='weekly')setWeeklyPlans(upsert);
      setEditingPlan(null);
      setShowPlanForm(false);
      onDataMutated();
    }catch(err:any){
      setFormError(err.message || 'ذخیرهٔ برنامه انجام نشد.');
    }finally{
      formSubmittingRef.current=false;
      setFormSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (isReadOnlyObserver) return;
    if (!deletingPlan) return;
    const opKey = `del:${deletingPlan.id}`;
    if (inFlightPlanOpsRef.current.has(opKey)) return;
    inFlightPlanOpsRef.current.add(opKey);
    const planToDelete = deletingPlan;
    setDeletingPlan(null);

    // Optimistic delete
    setDailyPlans((prev) => prev.filter((p) => p.id !== planToDelete.id));
    setWeeklyPlans((prev) => prev.filter((p) => p.id !== planToDelete.id));

    try {
      await api.deletePlan(planToDelete.id);
      setAllTimePlansForXp(prev=>prev.filter(p=>p.id!==planToDelete.id));
      onDataMutated();
    } catch (err: any) {
      setError(err.message || 'خطا در حذف فعالیت');
      if (activeTab === 'weekly') {
        void loadWeeklyPlans();
      } else {
        void loadDailyData(selectedDate);
      }
    } finally {
      inFlightPlanOpsRef.current.delete(opKey);
    }
  };

  const isDailyGoalSatisfied = (
    plansList: DailyPlanItem[],
    evalResult: ReturnType<typeof evaluateDayPerformance>
  ): boolean => {
    if (plansList.length === 0) return false;
    const allCompleted = plansList.every((p) => p.status === 'completed');
    const budgetTargetReached =
      evalResult.budgetMinutes !== null &&
      evalResult.budgetMinutes > 0 &&
      evalResult.actualStudyMinutes >= evalResult.budgetMinutes;
    const goalTargetReached =
      dailyGoal !== null &&
      ((dailyGoal.target_study_minutes > 0 &&
        evalResult.actualStudyMinutes >= dailyGoal.target_study_minutes) ||
        (dailyGoal.target_completed_tasks > 0 &&
          plansList.filter((p) => p.status === 'completed').length >=
            dailyGoal.target_completed_tasks));
    return allCompleted || Boolean(budgetTargetReached) || Boolean(goalTargetReached);
  };

  const handleSavePerformance = async (
    planId: string,
    payload: {
      actual_minutes: number;
      exercises_count: number | null;
      learning_quality: LearningQuality | null;
      balance_json?: string;
      completion_status: 'completed' | 'partial';
      notes: string;
    }
  ) => {
    const nowIso = new Date().toISOString();
    const normalizedQuality =
      payload.learning_quality !== null && payload.learning_quality !== undefined
        ? String(payload.learning_quality)
        : null;

    // Check if daily goal was already satisfied before this action
    const prevWasGoalSatisfied = isDailyGoalSatisfied(dailyPlans, dayEval);

    const applyOptimisticPerf = (list: DailyPlanItem[]): DailyPlanItem[] =>
      list.map((p) => {
        if (p.id !== planId) return p;
        return {
          ...p,
          status: payload.completion_status,
          updated_at: nowIso,
          performance: {
            id: p.performance?.id || `perf-opt-${planId}`,
            plan_id: planId,
            actual_minutes: payload.actual_minutes,
            exercises_count: payload.exercises_count,
            learning_quality: normalizedQuality,
            completion_status: payload.completion_status,
            balance_json: payload.balance_json,
            notes: payload.notes,
            logged_at: p.performance?.logged_at || nowIso,
            updated_at: nowIso,
          },
        };
      });

    const nextDailyPlans = applyOptimisticPerf(dailyPlans);

    // 1. Persist to SQLite / storage layer and await so errors keep PerformanceModal open
    try {
      const savedPlan = await api.savePerformance(planId, {
        ...payload,
        learning_quality: normalizedQuality,
      });
      setAllTimePlansForXp(prev=>[...prev.filter(p=>p.id!==planId),savedPlan]);
      setDailyPlans((prev) =>
        prev.map((p) => (p.id === planId ? savedPlan : p))
      );
      setWeeklyPlans((prev) =>
        prev.map((p) => (p.id === planId ? savedPlan : p))
      );

      // 2. Trigger localized Card Micro-Celebration if completed
      if (payload.completion_status === 'completed') {
        triggerCardMicroCelebration(planId);
      }

      // 3. Check if Daily Goal just transitioned to satisfied
      const nextEval = evaluateDayPerformance({
        dateIso: selectedDate,
        plans: nextDailyPlans,
        budgetConfig: timeBudget,
        goalConfig: dailyGoal,
        categoriesMap,
      });
      const nextIsGoalSatisfied = isDailyGoalSatisfied(nextDailyPlans, nextEval);
      if (
        !prevWasGoalSatisfied &&
        nextIsGoalSatisfied &&
        !hasCelebratedDailyGoalForDate(selectedDate)
      ) {
        markDailyGoalCelebratedForDate(selectedDate);
        if (getMicroCelebrationsEnabled()) {
          setAutoPopDailyGoalDate(selectedDate);
        }
      }

      onDataMutated();
    } catch (err: any) {
      const msg = err?.message || 'خطا در ذخیره عملکرد در پایگاه داده';
      setError(msg);
      throw new Error(msg);
    }
  };

  const handleResetPerformance = async (planId: string) => {
    const nowIso = new Date().toISOString();
    const stripPerf = (list: DailyPlanItem[]): DailyPlanItem[] =>
      list.map((p) =>
        p.id === planId
          ? { ...p, status: 'pending', performance: null, updated_at: nowIso }
          : p
      );

    // Optimistic reset

    setDailyPlans((prev) => stripPerf(prev));
    setWeeklyPlans((prev) => stripPerf(prev));

    void api
      .deletePerformance(planId)
      .then(() => {
        setAllTimePlansForXp(prev=>stripPerf(prev));
        onDataMutated();
      })
      .catch((err: any) => {
        setError(err.message || 'خطا در بازنشانی عملکرد');
        if (activeTab === 'weekly') {
          void loadWeeklyPlans();
        } else {
          void loadDailyData(selectedDate);
        }
      });
  };

  async function saveDecision(d:Decision) {
    if(!transferringPlan || isReadOnlyObserver)return;
    await api.resolvePlan(transferringPlan.id,d);
    setTransferringPlan(null);
    setTransferToastMessage(d.to?'منتقل شد به '+formatJalaliWeekdaySlash(d.to):'تصمیم ثبت شد.');
    scheduleManagedTimeout(()=>setTransferToastMessage(null),4500);
    onDataMutated();
    await loadDailyData(selectedDate);
    if(activeTab==='weekly') await loadWeeklyPlans();
  }

  const sortedDailyPlans = useMemo(() => {
    const copy = [...dailyPlans];
    if (sortBy === 'priority') {
      return copy.sort((a, b) => {
        const rankA = a.priority_rank ?? 99;
        const rankB = b.priority_rank ?? 99;
        if (rankA !== rankB) return rankA - rankB;
        return a.custom_sort_order - b.custom_sort_order;
      });
    }
    return copy.sort((a, b) => a.custom_sort_order - b.custom_sort_order);
  }, [dailyPlans, sortBy]);

  const handleMoveOrder = async (index: number, direction: 'up' | 'down') => {
    if (isReadOnlyObserver) return;
    const list = [...sortedDailyPlans];
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= list.length) return;

    const temp = list[index];
    list[index] = list[targetIdx];
    list[targetIdx] = temp;

    setSortBy('custom');
    setDailyPlans(list.map((item, idx) => ({ ...item, custom_sort_order: idx + 1 })));
    const orderedIds = list.map((item) => item.id);
    if (reorderTimerRef.current !== null) {
      window.clearTimeout(reorderTimerRef.current);
    }
    reorderTimerRef.current = window.setTimeout(() => {
      reorderTimerRef.current = null;
      void api.reorderPlans(orderedIds);
    }, 250);
  };

  // Modular Day Evaluation (Sections 5, 6, 7, 8, 9)
  const dayEval = useMemo(
    () =>
      evaluateDayPerformance({
        dateIso: selectedDate,
        plans: dailyPlans,
        budgetConfig: timeBudget,
        goalConfig: dailyGoal,
        categoriesMap,
      }),
    [selectedDate, dailyPlans, timeBudget, dailyGoal, categoriesMap]
  );

  // Selected-day XP earned & XP deducted from the canonical global XP ledger (never netted)
  const selectedDayXpSummary = useMemo(() => {
    const mergedPlans =
      activeTab==='weekly' && weeklyPlans.some(p=>p.plan_date===selectedDate)
        ? [...allTimePlansForXp.filter(p=>p.plan_date!==selectedDate),...weeklyPlans.filter(p=>p.plan_date===selectedDate)]
        : dailyPlansLoadedDate === selectedDate
        ? [
            ...allTimePlansForXp.filter((p) => p.plan_date !== selectedDate),
            ...dailyPlans,
          ]
        : allTimePlansForXp.length > 0
        ? allTimePlansForXp
        : dailyPlans;

    const ledger = evaluateGlobalXpLedger(mergedPlans, todayIso);
    const summary = summarizeRewards(ledger, selectedDate, selectedDate);
    return {
      plans: ledger.dailyRewards.has(selectedDate) ? uniquePlans(mergedPlans).filter(p=>p.plan_date===selectedDate) : [],
      earnedXp: summary.totalXp,
      deductedXp: summary.penalty,
      rewards: ledger.historyEvents.find(e=>e.dateIso===selectedDate && e.xpDelta>0)?.sources ?? [],
      penalties: ledger.historyEvents.filter(e=>e.dateIso===selectedDate && e.xpDelta<0),
    };
  }, [
    allTimePlansForXp,
    activeTab,weeklyPlans,
    dailyPlans,
    dailyPlansLoadedDate,
    selectedDate,
    todayIso,
    xpCoeffTick,
  ]);

  const xpCards = <PlannerXpCards earnedXp={selectedDayXpSummary.earnedXp}
    deductedXp={selectedDayXpSummary.deductedXp} onOpen={setXpOpen}/>;

  const isCurrentDayGoalReached = useMemo(
    () => isDailyGoalSatisfied(dailyPlans, dayEval),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dailyPlans, dayEval, dailyGoal]
  );

  // Summary values for the 9 unified Hero cards (Section 3)
  const daySummary = useMemo(() => {
    const totalCount = dailyPlans.length;
    const completedCount = dailyPlans.filter((p) => p.status === 'completed').length;
    const partialCount = dailyPlans.filter((p) => p.status === 'partial').length;
    const predStudyMinutes = dayEval.predictedStudyMinutes;
    const actualStudyMinutes = dayEval.actualStudyMinutes;
    return {
      predTotal: dayEval.totalPlannedAllMinutes,
      actualTotal: dayEval.totalActualAllMinutes,
      predStudyMinutes,
      actualStudyMinutes,
      completedCount,
      partialCount,
      totalCount,
      totalExercises: dayEval.actualExercisesCount,
    };
  }, [dailyPlans, dayEval]);

  const isTodaySelected = activeTab !== 'weekly' && selectedDate === todayIso;

  // Format minutes as H:MM′ in Persian digits with LTR isolate so ′ is always after the number
  const formatClockPrime = formatHoursAndMinutesPersian;
  const formattedRegisteredBudgetTitle = dayEval.budgetMinutes
    ? formatClockPrime(dayEval.budgetMinutes) : null;

  return (
    <div className="space-y-4 sm:space-y-5">
      {xpOpen && <PlannerXpDetails date={selectedDate} plans={selectedDayXpSummary.plans}
        rewards={selectedDayXpSummary.rewards} penalties={selectedDayXpSummary.penalties} mode={xpOpen}
        total={xpOpen==='earned'?selectedDayXpSummary.earnedXp:selectedDayXpSummary.deductedXp} onClose={()=>setXpOpen(null)}/>}
      {isReadOnlyObserver && (
        <div className="rounded-2xl border border-sky-200 dark:border-sky-800 bg-sky-50/90 dark:bg-sky-950/50 px-4 py-2.5 flex items-center gap-2.5 text-xs font-extrabold text-sky-900 dark:text-sky-200">
          <Eye className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
          <span>
            حالت «والدین / مشاور (ناظر فقط‌خواندنی)» فعال است — داده‌های زنده دانش‌آموز را بدون امکان تغییر، حذف یا ارسال مشاهده می‌کنید.
          </span>
        </div>
      )}

      {/* =====================================================================
          UNIFIED PLANNING WORKSPACE PANEL (Phase 2 Layout & Visual Hierarchy)
          Order:
          1. Compact Hero Banner (DS & E rings)
          2. Complementary Date Filter Dock straddling Hero bottom border
          3. New activity and pending review
          4. Daily metrics
      ===================================================================== */}
      <div className="space-y-3 sm:space-y-3.5">
        {/* 1 & 2. COMPACT HERO BANNER + STRADDLING DATE FILTER DOCK */}
        <div className="relative">
          <div className="mp-hero-violet relative overflow-hidden rounded-[22px] sm:rounded-[24px] text-white px-3.5 pt-3 pb-7 md:px-6 md:pt-3.5 md:pb-8">
            <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-3 lg:gap-5">
              {/* Right/Center Content: Title, Subtitle Pill & Dual Circular Rings */}
              <div className="flex-1 min-w-0 w-full space-y-2 sm:space-y-2.5">
                {/* Title */}
                <div className="flex items-center justify-center gap-1.5 text-center">
                  <MartiaIcon3D name="calendar" size={30} className="lg:hidden" priority />
                  <Sparkles className="hidden lg:block size-5 text-amber-300 shrink-0" />
                  <h1 className="text-[15.5px] sm:text-xl font-black tracking-tight text-white whitespace-nowrap truncate">
                    برنامه‌ریزی هوشمند دانش‌آموز
                  </h1>
                </div>

                {/* Bordered Motivational Quote Pill (zero ) */}
                <div className="max-w-xl mx-auto w-full rounded-full border border-white/22 bg-white/10 px-4 py-1 text-center">
                  <p className="text-[10.5px] sm:text-xs font-bold text-violet-100/95 tracking-wide leading-snug truncate">
                    {activeTab === 'weekly'
                      ? 'برنامهٔ هفته از شنبه تا جمعه'
                      : selectedDate === todayIso
                      ? 'مأموریت‌های امروزت را با قدرت پیش ببر'
                      : `برنامه‌ریزی هدفمند و پیگیری دقیق عملکرد ${formatJalaliWeekdaySlash(selectedDate)}`}
                  </p>
                </div>

                {/* DESKTOP DUAL CIRCULAR RINGS + DAILY XP EARNED / DEDUCTED LABELS */}
                <div className="hidden md:flex items-center justify-center gap-4 lg:gap-6 pt-0.5">
                  {/* Right Ring: امتیاز نهایی روز (DS) */}
                  <div className="flex items-center gap-3">
                    <div className="text-right space-y-0.5">
                      <div className="text-xs font-extrabold text-white leading-snug whitespace-nowrap">
                        امتیاز نهایی <MetricHelp topic="ds" label="امتیاز نهایی روز (DS)" />
                      </div>
                      <div className="text-xs font-extrabold text-amber-200 leading-snug whitespace-nowrap">
                        روز (DS):
                      </div>
                    </div>
                    <CircularScoreRing
                      score={dayEval.finalDailyScoreS}
                      codeLabel="(DS)"
                      tone="amber"
                      size={82}
                      strokeWidth={7.5}
                    />
                  </div>

                  {/* Center Delicate Daily XP Earned / Deducted Column */}
                  {xpCards}

                  {/* Left Ring: امتیاز مستقیم آموزشی (E) */}
                  <div className="flex items-center gap-3">
                    <div className="text-right space-y-0.5">
                      <div className="text-xs font-extrabold text-white leading-snug whitespace-nowrap">
                        امتیاز مستقیم <MetricHelp topic="e" label="امتیاز مستقیم آموزشی (E)" />
                      </div>
                      <div className="text-xs font-extrabold text-cyan-200 leading-snug whitespace-nowrap">
                        آموزشی (E):
                      </div>
                    </div>
                    <CircularScoreRing
                      score={dayEval.educationalCompositeE}
                      codeLabel="(E)"
                      tone="cyan"
                      size={82}
                      strokeWidth={7.5}
                    />
                  </div>
                </div>

                {/* MOBILE DUAL CIRCULAR RINGS + CENTER DAILY XP LABELS */}
                <div className="grid md:hidden grid-cols-[1fr_auto_1fr] items-center gap-1.5 pt-0.5">
                  <div className="flex flex-col items-center text-center gap-1 min-w-0">
                    <CircularScoreRing
                      score={dayEval.finalDailyScoreS}
                      codeLabel="(DS)"
                      tone="amber"
                      size={66}
                      strokeWidth={6.5}
                    />
                    <span className="text-[10px] font-extrabold text-white/95 leading-tight whitespace-nowrap">
                      امتیاز نهایی روز <MetricHelp topic="ds" label="امتیاز نهایی روز (DS)" />
                    </span>
                  </div>

                  {xpCards}

                  <div className="flex flex-col items-center text-center gap-1 min-w-0">
                    <CircularScoreRing
                      score={dayEval.educationalCompositeE}
                      codeLabel="(E)"
                      tone="cyan"
                      size={66}
                      strokeWidth={6.5}
                    />
                    <span className="text-[10px] font-extrabold text-white/95 leading-tight whitespace-nowrap">
                      امتیاز مستقیم آموزشی <MetricHelp topic="e" label="امتیاز مستقیم آموزشی (E)" />
                    </span>
                  </div>
                </div>
              </div>

              {/* Left 3D Study Checklist Illustration (Desktop Only — Compacted) */}
              <div className="hidden lg:flex items-center justify-center shrink-0 pl-1">
                <PlannerStudyIllustration />
              </div>
            </div>
          </div>

          {/* 2. COMPLEMENTARY DATE FILTER DOCK STRADDLING HERO BOTTOM EDGE */}
          <div className="relative z-20 -mt-5 px-2 sm:px-5 flex justify-center">
            <div className="mp-filter-dock rounded-2xl p-1.5 w-full max-w-3xl">
              {/* DESKTOP: 5 Equal-Width Aligned Options in One Row */}
              <div className="hidden md:grid grid-cols-5 gap-1.5 items-stretch">
                <div className="min-w-0 flex">
                  <ShamsiDateField
                    selectedIso={selectedDate}
                    onSelectIso={(iso) => {
                      setSelectedDate(iso);
                      setWeekRefDate(iso);
                      if (activeTab === 'weekly') {
                        setActiveTab('today');
                      }
                    }}
                    align="right"
                    fullWidth
                    shortFormat
                    hideTodaySuffix
                    centerContent
                    buttonClassName="h-[38px] w-full rounded-xl px-2.5 text-xs font-extrabold bg-white/95 dark:bg-[var(--mp-surface-soft)] border border-orange-200/75 dark:border-orange-500/25 hover:border-orange-400 text-[var(--mp-ink-primary)] dark:text-white"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const prevIso = addDaysISO(selectedDate, -1);
                    setSelectedDate(prevIso);
                    setWeekRefDate(prevIso);
                    setActiveTab('today');
                  }}
                  className="h-[38px] w-full inline-flex items-center justify-center gap-1 px-2.5 rounded-xl text-xs font-extrabold bg-white/95 dark:bg-[var(--mp-surface-soft)] hover:bg-white dark:hover:bg-[var(--mp-surface-soft)] border border-orange-200/75 dark:border-orange-500/25 text-[var(--mp-ink-primary)] dark:text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ChevronRight className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400 shrink-0" />
                  <span>روز قبل</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedDate(todayIso);
                    setWeekRefDate(todayIso);
                    setActiveTab('today');
                  }}
                  className={`h-[38px] w-full inline-flex items-center justify-center gap-1.5 px-2.5 rounded-xl text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
 isTodaySelected
 ? 'mp-btn-cta-orange'
 : 'bg-white/95 dark:bg-[var(--mp-surface-soft)] hover:bg-white dark:hover:bg-[var(--mp-surface-soft)] border border-orange-200/75 dark:border-orange-500/25 text-[var(--mp-ink-primary)] dark:text-white'
 }`}
                >
                  <Calendar className="w-3.5 h-3.5 shrink-0" />
                  <span>امروز</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const nextIso = addDaysISO(selectedDate, 1);
                    setSelectedDate(nextIso);
                    setWeekRefDate(nextIso);
                    setActiveTab('today');
                  }}
                  className="h-[38px] w-full inline-flex items-center justify-center gap-1 px-2.5 rounded-xl text-xs font-extrabold bg-white/95 dark:bg-[var(--mp-surface-soft)] hover:bg-white dark:hover:bg-[var(--mp-surface-soft)] border border-orange-200/75 dark:border-orange-500/25 text-[var(--mp-ink-primary)] dark:text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>روز بعد</span>
                  <ChevronLeft className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab(activeTab === 'weekly' ? 'today' : 'weekly')}
                  className={`h-[38px] w-full inline-flex items-center justify-center gap-1.5 px-2.5 rounded-xl text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
 activeTab === 'weekly'
 ? 'mp-btn-cta-orange'
 : 'bg-white/95 dark:bg-[var(--mp-surface-soft)] hover:bg-white dark:hover:bg-[var(--mp-surface-soft)] border border-orange-200/75 dark:border-orange-500/25 text-[var(--mp-ink-primary)] dark:text-white'
 }`}
                >
                  <Calendar className="w-3.5 h-3.5 shrink-0" />
                  <span>نمایش هفتگی</span>
                </button>
              </div>

              {/* MOBILE: Compact 2-Row Dock (Row 1: 4 quick buttons, Row 2: Centered Selected Date without chevron) */}
              <div className="md:hidden space-y-1.5">
                <div className="grid grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const prevIso = addDaysISO(selectedDate, -1);
                      setSelectedDate(prevIso);
                      setWeekRefDate(prevIso);
                      setActiveTab('today');
                    }}
                    className="h-[34px] w-full flex items-center justify-center gap-0.5 px-1 rounded-xl text-[10.5px] font-extrabold bg-white/95 dark:bg-[var(--mp-surface-soft)] border border-orange-200/75 dark:border-orange-500/25 text-[var(--mp-ink-primary)] dark:text-white cursor-pointer whitespace-nowrap"
                  >
                    <ChevronRight className="w-3 h-3 text-orange-600 dark:text-orange-400 shrink-0" />
                    <span>روز قبل</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDate(todayIso);
                      setWeekRefDate(todayIso);
                      setActiveTab('today');
                    }}
                    className={`h-[34px] w-full flex items-center justify-center gap-1 px-1 rounded-xl text-[10.5px] font-extrabold cursor-pointer whitespace-nowrap ${
 isTodaySelected
 ? 'mp-btn-cta-orange'
 : 'bg-white/95 dark:bg-[var(--mp-surface-soft)] border border-orange-200/75 dark:border-orange-500/25 text-[var(--mp-ink-primary)] dark:text-white'
 }`}
                  >
                    <Calendar className="w-3 h-3 shrink-0" />
                    <span>امروز</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const nextIso = addDaysISO(selectedDate, 1);
                      setSelectedDate(nextIso);
                      setWeekRefDate(nextIso);
                      setActiveTab('today');
                    }}
                    className="h-[34px] w-full flex items-center justify-center gap-0.5 px-1 rounded-xl text-[10.5px] font-extrabold bg-white/95 dark:bg-[var(--mp-surface-soft)] border border-orange-200/75 dark:border-orange-500/25 text-[var(--mp-ink-primary)] dark:text-white cursor-pointer whitespace-nowrap"
                  >
                    <span>روز بعد</span>
                    <ChevronLeft className="w-3 h-3 text-orange-600 dark:text-orange-400 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab(activeTab === 'weekly' ? 'today' : 'weekly')}
                    className={`h-[34px] w-full flex items-center justify-center px-1 rounded-xl text-[10.5px] font-extrabold cursor-pointer whitespace-nowrap ${
 activeTab === 'weekly'
 ? 'mp-btn-cta-orange'
 : 'bg-white/95 dark:bg-[var(--mp-surface-soft)] border border-orange-200/75 dark:border-orange-500/25 text-[var(--mp-ink-primary)] dark:text-white'
 }`}
                  >
                    <span>هفتگی</span>
                  </button>
                </div>

                <div className="flex justify-center pt-0.5">
                  <div className="w-[225px] max-w-full">
                    <ShamsiDateField
                      selectedIso={selectedDate}
                      onSelectIso={(iso) => {
                        setSelectedDate(iso);
                        setWeekRefDate(iso);
                        if (activeTab === 'weekly') {
                          setActiveTab('today');
                        }
                      }}
                      inlinePrefix="تاریخ انتخابی"
                      hideTodaySuffix
                      hideChevron
                      centerContent
                      align="center"
                      fullWidth
                      buttonClassName="h-[34px] w-full rounded-xl px-3 text-[11px] font-extrabold bg-white/95 dark:bg-[var(--mp-surface-soft)] border border-orange-200/75 dark:border-orange-500/25 text-[var(--mp-ink-primary)] dark:text-white"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <button
          type="button"
          disabled={isReadOnlyObserver}
          onClick={() => openCreateForm()}
          title={
            isReadOnlyObserver
              ? 'در نقش ناظر (والدین/مشاور) ثبت فعالیت جدید غیرفعال است'
              : 'ثبت فعالیت جدید'
          }
          className="mp-btn-cta-green w-full flex items-center justify-center gap-2 rounded-2xl disabled:opacity-50 disabled:cursor-not-allowed px-5 py-2.5 sm:py-3 text-sm sm:text-[15px] font-black cursor-pointer whitespace-nowrap min-h-[44px] sm:min-h-[46px]"
        >
          <Plus className="w-5 h-5 stroke-[2.6] shrink-0" />
          <span>{isReadOnlyObserver ? 'حالت مشاهده (فقط‌خواندنی)' : 'ثبت فعالیت جدید'}</span>
        </button>

        {activeTab==='today'&&<ReviewList date={selectedDate} plans={dailyPlans} open={setTransferringPlan} log={openPerformance} readOnly={isReadOnlyObserver} focus={reviewTick}/>}
        {/* ===================================================================
            3. UNIFIED 8 PASTEL 3D KPI CARDS (2×4 Mobile, 4×2 Desktop)
               Row 1 (Primary Fulfillment): Q, T, L, C
               Row 2 (Raw/Supplementary): تست و تمرین، مأموریت، زمان مطالعه، زمان پیش‌بینی
               Single responsive grid = half the DOM nodes, zero shadows, crisp 1px borders
        =================================================================== */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-2.5">
          {/* 1. تحقق تست (Q) */}
          <div className="mp-pastel-lavender relative rounded-[14px] pr-1.5 pl-2 pt-[19px] pb-2 md:static md:px-2.5 md:py-1.5 lg:px-3 lg:py-2 flex flex-row items-center gap-1 md:flex-col md:items-stretch lg:flex-row lg:items-center lg:justify-between lg:gap-2 min-w-0">
            <span className="flex md:hidden items-center justify-center leading-none absolute top-[1px] left-[3px] z-10 text-slate-400/80 dark:text-slate-400/70">
              <MetricHelp
                topic="q"
                label="تحقق تست (Q)"
                className="!w-[14px] !h-[14px] !text-slate-400/80 dark:!text-slate-400/70 [&_svg]:w-[11px] [&_svg]:h-[11px]"
              />
            </span>
            <div className="flex items-center shrink-0 md:justify-between lg:order-2 lg:shrink-0">
              <MartiaIcon3D
                name="practice"
                size={24}
                className="[--illustration-size:16px] min-[380px]:[--illustration-size:18px] min-[410px]:[--illustration-size:20px] md:[--illustration-size:24px]"
              />
              <span className="hidden md:inline-flex lg:hidden"><MetricHelp topic="q" label="تحقق تست (Q)" /></span>
            </div>
            <div className="flex items-baseline justify-between gap-1 md:gap-1.5 min-w-0 flex-1 lg:order-1">
              <span className="text-[9.5px] min-[380px]:text-[10px] min-[410px]:text-[10.5px] sm:text-[11px] font-bold text-[var(--mp-ink-secondary)] inline-flex items-center text-right leading-tight whitespace-nowrap shrink-0 md:shrink md:truncate">
                تحقق تست (Q)<span className="md:hidden">:</span>
                <span className="hidden lg:inline-flex"><MetricHelp topic="q" label="تحقق تست (Q)" /></span>
              </span>
              <span className="text-[11px] min-[380px]:text-[11.5px] min-[410px]:text-[12px] sm:text-[13px] lg:text-[14.5px] font-black text-[var(--mp-ink-primary)] tabular-nums text-left leading-tight whitespace-nowrap shrink-0">
                {dayEval.exercisesIndexQ !== null
                  ? `${toPersianDigits(dayEval.exercisesIndexQ)}٪`
                  : '—'}
              </span>
            </div>
          </div>

          {/* 2. تحقق زمان (T) */}
          <div className="mp-pastel-mint relative rounded-[14px] pr-1.5 pl-2 pt-[19px] pb-2 md:static md:px-2.5 md:py-1.5 lg:px-3 lg:py-2 flex flex-row items-center gap-1 md:flex-col md:items-stretch lg:flex-row lg:items-center lg:justify-between lg:gap-2 min-w-0">
            <span className="flex md:hidden items-center justify-center leading-none absolute top-[1px] left-[3px] z-10 text-slate-400/80 dark:text-slate-400/70">
              <MetricHelp
                topic="t"
                label="تحقق زمان (T)"
                className="!w-[14px] !h-[14px] !text-slate-400/80 dark:!text-slate-400/70 [&_svg]:w-[11px] [&_svg]:h-[11px]"
              />
            </span>
            <div className="flex items-center shrink-0 md:justify-between lg:order-2 lg:shrink-0">
              <MartiaIcon3D
                name="goal"
                size={24}
                className="[--illustration-size:16px] min-[380px]:[--illustration-size:18px] min-[410px]:[--illustration-size:20px] md:[--illustration-size:24px]"
              />
              <span className="hidden md:inline-flex lg:hidden"><MetricHelp topic="t" label="تحقق زمان (T)" /></span>
            </div>
            <div className="flex items-baseline justify-between gap-1 md:gap-1.5 min-w-0 flex-1 lg:order-1">
              <span className="text-[9.5px] min-[380px]:text-[10px] min-[410px]:text-[10.5px] sm:text-[11px] font-bold text-[var(--mp-ink-secondary)] inline-flex items-center text-right leading-tight whitespace-nowrap shrink-0 md:shrink md:truncate">
                تحقق زمان (T)<span className="md:hidden">:</span>
                <span className="hidden lg:inline-flex"><MetricHelp topic="t" label="تحقق زمان (T)" /></span>
              </span>
              <span className="text-[11px] min-[380px]:text-[11.5px] min-[410px]:text-[12px] sm:text-[13px] lg:text-[14.5px] font-black text-[var(--mp-ink-primary)] tabular-nums text-left leading-tight whitespace-nowrap shrink-0">
                {dayEval.studyTimeIndexT !== null
                  ? `${toPersianDigits(dayEval.studyTimeIndexT)}٪`
                  : '—'}
              </span>
            </div>
          </div>

          {/* 3. کیفیت یادگیری (L) */}
          <div className="mp-pastel-lilac relative rounded-[14px] pr-1.5 pl-2 pt-[19px] pb-2 md:static md:px-2.5 md:py-1.5 lg:px-3 lg:py-2 flex flex-row items-center gap-1 md:flex-col md:items-stretch lg:flex-row lg:items-center lg:justify-between lg:gap-2 min-w-0">
            <span className="flex md:hidden items-center justify-center leading-none absolute top-[1px] left-[3px] z-10 text-slate-400/80 dark:text-slate-400/70">
              <MetricHelp
                topic="quality"
                label="کیفیت یادگیری (L)"
                className="!w-[14px] !h-[14px] !text-slate-400/80 dark:!text-slate-400/70 [&_svg]:w-[11px] [&_svg]:h-[11px]"
              />
            </span>
            <div className="flex items-center shrink-0 md:justify-between lg:order-2 lg:shrink-0">
              <MartiaIcon3D
                name="learning"
                size={24}
                className="[--illustration-size:16px] min-[380px]:[--illustration-size:18px] min-[410px]:[--illustration-size:20px] md:[--illustration-size:24px]"
              />
              <span className="hidden md:inline-flex lg:hidden"><MetricHelp topic="quality" label="کیفیت یادگیری (L)" /></span>
            </div>
            <div className="flex items-baseline justify-between gap-1 md:gap-1.5 min-w-0 flex-1 lg:order-1">
              <span className="text-[9.5px] min-[380px]:text-[10px] min-[410px]:text-[10.5px] sm:text-[11px] font-bold text-[var(--mp-ink-secondary)] inline-flex items-center text-right leading-tight whitespace-nowrap shrink-0 md:shrink md:truncate">
                کیفیت یادگیری (L)<span className="md:hidden">:</span>
                <span className="hidden lg:inline-flex"><MetricHelp topic="quality" label="کیفیت یادگیری (L)" /></span>
              </span>
              <span className="text-[11px] min-[380px]:text-[11.5px] min-[410px]:text-[12px] sm:text-[13px] lg:text-[14.5px] font-black text-[var(--mp-ink-primary)] tabular-nums text-left leading-tight whitespace-nowrap shrink-0">
                {dayEval.learningQuality0To10 !== null
                  ? toPersianDigits(String(dayEval.learningQuality0To10).replace('.', '/'))
                  : '—'}
              </span>
            </div>
          </div>

          {/* 4. کنترل سرگرمی (C) */}
          <div className="mp-pastel-peach relative rounded-[14px] pr-1.5 pl-2 pt-[19px] pb-2 md:static md:px-2.5 md:py-1.5 lg:px-3 lg:py-2 flex flex-row items-center gap-1 md:flex-col md:items-stretch lg:flex-row lg:items-center lg:justify-between lg:gap-2 min-w-0">
            <span className="flex md:hidden items-center justify-center leading-none absolute top-[1px] left-[3px] z-10 text-slate-400/80 dark:text-slate-400/70">
              <MetricHelp
                topic="control"
                label="کنترل سرگرمی (C)"
                className="!w-[14px] !h-[14px] !text-slate-400/80 dark:!text-slate-400/70 [&_svg]:w-[11px] [&_svg]:h-[11px]"
              />
            </span>
            <div className="flex items-center shrink-0 md:justify-between lg:order-2 lg:shrink-0">
              <MartiaIcon3D
                name="gaming"
                size={24}
                className="[--illustration-size:16px] min-[380px]:[--illustration-size:18px] min-[410px]:[--illustration-size:20px] md:[--illustration-size:24px]"
              />
              <span className="hidden md:inline-flex lg:hidden"><MetricHelp topic="control" label="کنترل سرگرمی (C)" /></span>
            </div>
            <div className="flex items-baseline justify-between gap-1 md:gap-1.5 min-w-0 flex-1 lg:order-1">
              <span className="text-[9.5px] min-[380px]:text-[10px] min-[410px]:text-[10.5px] sm:text-[11px] font-bold text-[var(--mp-ink-secondary)] inline-flex items-center text-right leading-tight whitespace-nowrap shrink-0 md:shrink md:truncate">
                کنترل سرگرمی (C)<span className="md:hidden">:</span>
                <span className="hidden lg:inline-flex"><MetricHelp topic="control" label="کنترل سرگرمی (C)" /></span>
              </span>
              <span className="text-[11px] min-[380px]:text-[11.5px] min-[410px]:text-[12px] sm:text-[13px] lg:text-[14.5px] font-black text-[var(--mp-ink-primary)] tabular-nums text-left leading-tight whitespace-nowrap shrink-0">
                {dayEval.restrictedControlIndexC !== null
                  ? `${toPersianDigits(dayEval.restrictedControlIndexC)}٪`
                  : '—'}
              </span>
            </div>
          </div>

          {/* 5. تست و تمرین */}
          <div className="mp-pastel-cream relative rounded-[14px] pr-1.5 pl-2 pt-[19px] pb-2 md:static md:px-2.5 md:py-1.5 lg:px-3 lg:py-2 flex flex-row items-center gap-1 md:flex-col md:items-stretch lg:flex-row lg:items-center lg:justify-between lg:gap-2 min-w-0">
            <span className="flex md:hidden items-center justify-center leading-none absolute top-[1px] left-[3px] z-10 text-slate-400/80 dark:text-slate-400/70">
              <MetricHelp
                topic="practice"
                label="تست و تمرین"
                className="!w-[14px] !h-[14px] !text-slate-400/80 dark:!text-slate-400/70 [&_svg]:w-[11px] [&_svg]:h-[11px]"
              />
            </span>
            <div className="flex items-center shrink-0 md:justify-between lg:order-2 lg:shrink-0">
              <MartiaIcon3D
                name="notes"
                size={24}
                className="[--illustration-size:16px] min-[380px]:[--illustration-size:18px] min-[410px]:[--illustration-size:20px] md:[--illustration-size:24px]"
              />
              <span className="hidden md:inline-flex lg:hidden"><MetricHelp topic="practice" label="تست و تمرین" /></span>
            </div>
            <div className="flex items-baseline justify-between gap-1 md:gap-1.5 min-w-0 flex-1 lg:order-1">
              <span className="text-[9.5px] min-[380px]:text-[10px] min-[410px]:text-[10.5px] sm:text-[11px] font-bold text-[var(--mp-ink-secondary)] inline-flex items-center text-right leading-tight whitespace-nowrap shrink-0 md:shrink md:truncate">
                تست و تمرین<span className="md:hidden">:</span>
                <span className="hidden lg:inline-flex"><MetricHelp topic="practice" label="تست و تمرین" /></span>
              </span>
              <span className="text-[11px] min-[380px]:text-[11.5px] min-[410px]:text-[12px] sm:text-[13px] lg:text-[14.5px] font-black text-[var(--mp-ink-primary)] tabular-nums text-left leading-tight whitespace-nowrap shrink-0">
                {toPersianDigits(daySummary.totalExercises)}
              </span>
            </div>
          </div>

          {/* 6. مأموریت */}
          <div className="mp-pastel-rose relative rounded-[14px] pr-1.5 pl-2 pt-[19px] pb-2 md:static md:px-2.5 md:py-1.5 lg:px-3 lg:py-2 flex flex-row items-center gap-1 md:flex-col md:items-stretch lg:flex-row lg:items-center lg:justify-between lg:gap-2 min-w-0">
            <span className="flex md:hidden items-center justify-center leading-none absolute top-[1px] left-[3px] z-10 text-slate-400/80 dark:text-slate-400/70">
              <MetricHelp
                topic="missions"
                label="مأموریت"
                className="!w-[14px] !h-[14px] !text-slate-400/80 dark:!text-slate-400/70 [&_svg]:w-[11px] [&_svg]:h-[11px]"
              />
            </span>
            <div className="flex items-center shrink-0 md:justify-between lg:order-2 lg:shrink-0">
              <MartiaIcon3D
                name="completed"
                size={24}
                className="[--illustration-size:16px] min-[380px]:[--illustration-size:18px] min-[410px]:[--illustration-size:20px] md:[--illustration-size:24px]"
              />
              <span className="hidden md:inline-flex lg:hidden"><MetricHelp topic="missions" label="مأموریت" /></span>
            </div>
            <div className="flex items-baseline justify-between gap-1 md:gap-1.5 min-w-0 flex-1 lg:order-1">
              <span className="text-[9.5px] min-[380px]:text-[10px] min-[410px]:text-[10.5px] sm:text-[11px] font-bold text-[var(--mp-ink-secondary)] inline-flex items-center text-right leading-tight whitespace-nowrap shrink-0 md:shrink md:truncate">
                مأموریت<span className="md:hidden">:</span>
                <span className="hidden lg:inline-flex"><MetricHelp topic="missions" label="مأموریت" /></span>
              </span>
              <span className="text-[11px] min-[380px]:text-[11.5px] min-[410px]:text-[12px] sm:text-[13px] lg:text-[14.5px] font-black text-[var(--mp-ink-primary)] tabular-nums text-left leading-tight inline-flex items-center gap-1 whitespace-nowrap shrink-0">
                <span>
                  {toPersianDigits(daySummary.completedCount)}/{toPersianDigits(daySummary.totalCount)}
                </span>
                {daySummary.totalCount > 0 && daySummary.completedCount === daySummary.totalCount && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                )}
              </span>
            </div>
          </div>

          {/* 7. زمان مطالعه */}
          <div className="mp-pastel-sky relative rounded-[14px] pr-1.5 pl-2 pt-[19px] pb-2 md:static md:px-2.5 md:py-1.5 lg:px-3 lg:py-2 flex flex-row items-center gap-1 md:flex-col md:items-stretch lg:flex-row lg:items-center lg:justify-between lg:gap-2 min-w-0">
            <span className="flex md:hidden items-center justify-center leading-none absolute top-[1px] left-[3px] z-10 text-slate-400/80 dark:text-slate-400/70">
              <MetricHelp
                topic="study"
                label="زمان مطالعه"
                className="!w-[14px] !h-[14px] !text-slate-400/80 dark:!text-slate-400/70 [&_svg]:w-[11px] [&_svg]:h-[11px]"
              />
            </span>
            <div className="flex items-center shrink-0 md:justify-between lg:order-2 lg:shrink-0">
              <MartiaIcon3D
                name="study"
                size={24}
                className="[--illustration-size:16px] min-[380px]:[--illustration-size:18px] min-[410px]:[--illustration-size:20px] md:[--illustration-size:24px]"
              />
              <span className="hidden md:inline-flex lg:hidden"><MetricHelp topic="study" label="زمان مطالعه" /></span>
            </div>
            <div className="flex items-baseline justify-between gap-1 md:gap-1.5 min-w-0 flex-1 lg:order-1">
              <span className="text-[9.5px] min-[380px]:text-[10px] min-[410px]:text-[10.5px] sm:text-[11px] font-bold text-[var(--mp-ink-secondary)] inline-flex items-center text-right leading-tight whitespace-nowrap shrink-0 md:shrink md:truncate">
                زمان مطالعه<span className="md:hidden">:</span>
                <span className="hidden lg:inline-flex"><MetricHelp topic="study" label="زمان مطالعه" /></span>
              </span>
              <span className="text-[11px] min-[380px]:text-[11.5px] min-[410px]:text-[12px] sm:text-[12.5px] lg:text-[14px] font-black text-[var(--mp-ink-primary)] tabular-nums text-left leading-tight whitespace-nowrap shrink-0">
                {formatDurationPrimePersian(daySummary.actualStudyMinutes)}
              </span>
            </div>
          </div>

          {/* 8. زمان پیش‌بینی */}
          <div className="mp-pastel-aqua relative rounded-[14px] pr-1.5 pl-2 pt-[19px] pb-2 md:static md:px-2.5 md:py-1.5 lg:px-3 lg:py-2 flex flex-row items-center gap-1 md:flex-col md:items-stretch lg:flex-row lg:items-center lg:justify-between lg:gap-2 min-w-0">
            <span className="flex md:hidden items-center justify-center leading-none absolute top-[1px] left-[3px] z-10 text-slate-400/80 dark:text-slate-400/70">
              <MetricHelp
                topic="planned"
                label="زمان پیش‌بینی"
                className="!w-[14px] !h-[14px] !text-slate-400/80 dark:!text-slate-400/70 [&_svg]:w-[11px] [&_svg]:h-[11px]"
              />
            </span>
            <div className="flex items-center shrink-0 md:justify-between lg:order-2 lg:shrink-0">
              <MartiaIcon3D
                name="clock"
                size={24}
                className="[--illustration-size:16px] min-[380px]:[--illustration-size:18px] min-[410px]:[--illustration-size:20px] md:[--illustration-size:24px]"
              />
              <span className="hidden md:inline-flex lg:hidden"><MetricHelp topic="planned" label="زمان پیش‌بینی" /></span>
            </div>
            <div className="flex items-baseline justify-between gap-1 md:gap-1.5 min-w-0 flex-1 lg:order-1">
              <span className="text-[9.5px] min-[380px]:text-[10px] min-[410px]:text-[10.5px] sm:text-[11px] font-bold text-[var(--mp-ink-secondary)] inline-flex items-center text-right leading-tight whitespace-nowrap shrink-0 md:shrink md:truncate">
                زمان پیش‌بینی<span className="md:hidden">:</span>
                <span className="hidden lg:inline-flex"><MetricHelp topic="planned" label="زمان پیش‌بینی" /></span>
              </span>
              <span className="text-[11px] min-[380px]:text-[11.5px] min-[410px]:text-[12px] sm:text-[12.5px] lg:text-[14px] font-black text-[var(--mp-ink-primary)] tabular-nums text-left leading-tight whitespace-nowrap shrink-0">
                {formatDurationPrimePersian(daySummary.predStudyMinutes)}
              </span>
            </div>
          </div>
        </div>


      </div>

      {/* =====================================================================
          DAILY VIEW (برنامه امروز / برنامه فردا / روز انتخابی)
      ===================================================================== */}
      {activeTab !== 'weekly' && (
        <div className="space-y-3.5">
          {(dayEval.balance.permissions>0||dayEval.balance.orderPenalty>0||dayEval.balance.excessPenalty>0||dayEval.balance.overPlan) &&
            <p className="text-xs font-bold leading-6 text-center">
              {dayEval.balance.overPlan && 'برنامهٔ سرگرمی از سهم روز بیشتر است. '}
              {dayEval.balance.permissions>0 && 'با مجوز والدین: '+toPersianDigits(dayEval.balance.permissions)+' مورد. '}
              {dayEval.balance.excessPenalty>0 && 'سرگرمی بیش از سقف: '+toPersianDigits(dayEval.balance.excessPenalty)+' امتیاز کسر. '}
              {dayEval.balance.orderPenalty>0 && 'تعویق مکرر: '+toPersianDigits(dayEval.balance.orderPenalty)+' امتیاز کسر.'}
            </p>}
            {/* =================================================================
              SECTION 2: DAILY TIME BUDGET (ظرفیت زمانی روز — Simple Inline Form)
              + Unified Circular Dual-Ring Capacity Donut Chart
          ================================================================= */}
          <div className="space-y-3">
            <div className="mp-card rounded-[20px] px-3.5 py-2.5 sm:px-4">
              <form
                onSubmit={handleSaveTimeBudget}
                className="flex flex-wrap items-center justify-between gap-2.5"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-[var(--mp-surface-tint)] dark:bg-violet-950/70 text-[var(--mp-brand-700)] dark:text-violet-300 flex items-center justify-center shrink-0">
                    <Timer className="w-4 h-4" />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <h2 className="text-xs sm:text-sm font-extrabold text-[var(--mp-ink-primary)] dark:text-white whitespace-nowrap">
                      ظرفیت زمانی روز
                      <span className="block text-[10px] font-normal">زمان آزاد بعد از خواب، مدرسه و کارهای ثابت</span>
                    </h2>
                    {formattedRegisteredBudgetTitle && (
                      <span className="text-[11px] font-bold text-[var(--mp-ink-muted)] tabular-nums whitespace-nowrap">
                        ({formattedRegisteredBudgetTitle})
                      </span>
                    )}
                    {budgetJustSaved && (
                      <span
                        role="status"
                        className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10.5px] font-extrabold text-emerald-700 dark:text-emerald-300 whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-3 h-3 shrink-0" />
                        <span>ثبت شد</span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 mr-auto">
                  <label className="flex items-center gap-1.5 text-xs font-bold">شروع روز
                    <input type="time" aria-label="شروع بازه برنامه‌ریزی" value={windowTime} disabled={isReadOnlyObserver}
                      onChange={e=>{setWindowTime(e.target.value);setBudgetJustSaved(false);setBudgetError('')}}
                      className="mp-input rounded-xl px-2 min-h-9 w-28" dir="ltr"/>
                  </label>
                  {windowTime&&budgetLength>0&&<span className="font-bold text-xs">تا {stamp(minute(windowTime)!+budgetLength)}</span>}
                </div>
                <div className="flex items-center flex-wrap gap-1.5">
                  <input
                    type="number"
                    min={0}
                    max={budgetUnit === 'hours' ? 24 : 1440}
                    step={budgetUnit === 'hours' ? '0.5' : '15'}
                    value={budgetInputValue}
                    onChange={(e) => {
                      setBudgetInputValue(e.target.value);setBudgetError('');
                      if (budgetJustSaved) setBudgetJustSaved(false);
                    }}
                    placeholder={budgetUnit === 'hours' ? 'مثلاً ۶' : 'مثلاً ۳۶۰'}
                    aria-label="ظرفیت زمانی روز"
                    className="mp-input w-20 sm:w-24 rounded-xl px-2.5 py-1 text-xs font-extrabold tabular-nums text-center min-h-[36px]"
                  />
                  <AppSelect
                    value={budgetUnit}
                    aria-label="واحد ظرفیت زمانی روز"
                    onChange={(val) => {
                      const nextUnit = val as 'hours' | 'minutes';
                      const num = Number(budgetInputValue) || 0;
                      if (budgetUnit === 'hours' && nextUnit === 'minutes') {
                        setBudgetInputValue(num > 0 ? String(Math.round(num * 60)) : '');
                      } else if (budgetUnit === 'minutes' && nextUnit === 'hours') {
                        setBudgetInputValue(
                          num > 0 ? String(Math.round((num / 60) * 10) / 10) : ''
                        );
                      }
                      setBudgetUnit(nextUnit);
                      if (budgetJustSaved) setBudgetJustSaved(false);
                    }}
                    className="mp-input rounded-xl px-2.5 py-1 text-xs font-bold min-h-[36px] min-w-[78px]"
                  >
                    <option value="hours">ساعت</option>
                    <option value="minutes">دقیقه</option>
                  </AppSelect>
                  <button
                    type="submit"
                    disabled={savingBudget || isReadOnlyObserver}
                    className="mp-btn-primary rounded-xl disabled:opacity-50 px-3.5 py-1 text-xs font-extrabold cursor-pointer whitespace-nowrap min-h-[36px]"
                  >
                    {savingBudget ? '...' : isReadOnlyObserver ? 'فقط‌خواندنی' : 'ثبت ظرفیت'}
                  </button>
                </div>
              </form>
              {budgetError&&<p role="alert" className="text-xs mt-2 text-rose-600 dark:text-rose-300">{budgetError}</p>}
            </div>

            {/* Unified Dual-Ring Daily Capacity Donut Chart */}
            {!!dayEval.actualOverBudgetMinutes && <p role="status" className="text-xs font-bold text-amber-700 dark:text-amber-300">
              زمان واقعی {formatClockPrime(dayEval.totalActualAllMinutes)} از ظرفیت {formattedRegisteredBudgetTitle} روز،
              {' '}{formatClockPrime(dayEval.actualOverBudgetMinutes)} بیشتر است.
            </p>}
            <DailyCapacityDonutChart dayEval={dayEval} plans={dailyPlans} />
          </div>

          {/* =================================================================
              SECTION 6: COMPACT PILL SORT BUTTONS (Matches Desktop Planning Image 1)
          ================================================================= */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800">
              {['تایم‌لاین','کارت‌ها'].map((label,i)=><button key={label} type="button" aria-pressed={timeline===(i===0)}
                onClick={()=>setTimeline(i===0)} className={'flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold '+(timeline===(i===0)?'mp-btn-primary':'text-[var(--mp-ink-secondary)]')}>
                {i===0?<Clock size={15}/>:<Calendar size={15}/>}{label}
              </button>)}
            </div>
            {!timeline&&<div className="flex gap-2">
            <button
              type="button"
              onClick={() => setSortBy('priority')}
              className={`px-4 py-1.5 text-[11.5px] font-extrabold rounded-full transition-colors duration-150 cursor-pointer ${
 sortBy === 'priority' ? 'mp-btn-primary' : 'mp-btn-surface'
 }`}
            >
              بر اساس اولویت
            </button>
            <button
              type="button"
              onClick={() => setSortBy('custom')}
              className={`px-4 py-1.5 text-[11.5px] font-extrabold rounded-full transition-colors duration-150 cursor-pointer ${
 sortBy === 'custom' ? 'mp-btn-primary' : 'mp-btn-surface'
 }`}
            >
              ترتیب دلخواه
            </button>
            </div>}
          </div>

          {/* Daily Goal Achievement Spring Gift Badge & Compact Stats Modal */}
          <DailyGoalAchievementReward
            stats={{
              dateIso: selectedDate,
              completedTasks: daySummary.completedCount,
              totalTasks: daySummary.totalCount,
              actualStudyMinutes: daySummary.actualStudyMinutes,
              predictedStudyMinutes: daySummary.predStudyMinutes,
              totalExercises: daySummary.totalExercises,
              finalDailyScoreS: dayEval.finalDailyScoreS,
              educationalCompositeE: dayEval.educationalCompositeE,
              learningQuality0To10: dayEval.learningQuality0To10,
            }}
            isGoalReached={isCurrentDayGoalReached}
            celebrationEnabled={microCelebrationsEnabled}
            autoPopOpen={autoPopDailyGoalDate === selectedDate}
            onDismissAutoPop={() => setAutoPopDailyGoalDate(null)}
          />

          {transferToastMessage && (
            <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 p-3.5 flex items-center justify-between gap-2 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>{transferToastMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => setTransferToastMessage(null)}
                className="p-1 rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-900/50 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {error && (
            <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 p-4 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          {loading ? (
            <PlannerCardsSkeleton count={4} />
          ) : timeline ? (
            <DayTimeline key={selectedDate+'-'+planningWindow.start+'-'+planningWindow.end}
              date={selectedDate} plans={schedulePlans} budget={timeBudget} categories={categoriesMap}
              readOnly={isReadOnlyObserver} create={slot=>openCreateForm(undefined,slot)} edit={openEditForm} log={openPerformance}
              badge={priorityBadge} inspect={onInspectSubject}
              convert={Number(defaultStudyCategory?.is_study)===1 ? p=>openEditForm({...p,category_id:defaultStudyCategory.id,is_study:1}) : undefined}/>
          ) : sortedDailyPlans.length === 0 ? (
            <div className="mp-card rounded-[26px] p-10 sm:p-12 text-center space-y-3">
              <div className="w-16 h-16 rounded-2xl bg-[var(--mp-surface-tint)] dark:bg-violet-950/60 text-[var(--mp-brand-700)] dark:text-violet-300 flex items-center justify-center mx-auto">
                <Calendar className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-black text-[var(--mp-ink-primary)] dark:text-white">
                هنوز مأموریتی برای {formatJalaliFull(selectedDate)} ثبت نکردی!
              </h3>
              <p className="text-xs text-[#6B668E] dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                درس‌هایی که امروز در مدرسه تدریس شدن، تکالیف، امتحانات یا حتی زمان استراحت و بازی خودت رو با دکمه زیر اضافه کن.
              </p>
              {!isReadOnlyObserver && (
                <button
                  type="button"
                  onClick={() => openCreateForm()}
                  className="mp-btn-cta-green mt-2 inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-xs font-extrabold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>ثبت اولین فعالیت این روز</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {sortedDailyPlans.map((plan, index) => {
                const isStudy = Number(plan.is_study) === 1;
                const activityGroup = classifyPlanActivityGroup(plan, categoriesMap);
                const predMins = plan.predicted_minutes;
                const actualMins = plan.performance?.actual_minutes;
                const hasPerf = Boolean(plan.performance);
                const decision = closed(plan);
                const diff = hasPerf && actualMins !== undefined ? actualMins - predMins : null;

                const ThemeIcon = getSubjectIconComponent(
                  plan.subject_name_snapshot,
                  plan.category_title_snapshot,
                  isStudy
                );

                // Actual-to-Predicted Time Ratio (can exceed 100%)
                const actualToPredRatioPct =
                  hasPerf && actualMins !== undefined
                    ? calculateActualToPredictedRatioPct(actualMins, predMins) ?? 0
                    : 0;

                const singleLineTitle = isStudy
                  ? `${plan.subject_name_snapshot || 'درس'}${
                      plan.unit_title_snapshot ? ` · ${plan.unit_title_snapshot}` : ''
                    }`
                  : `${plan.category_title_snapshot}`;

                // Line 2: Subtle Yellow Activity Type Subtitle under the main title
                const activityTypeSubtitle = isStudy
                  ? plan.study_type_title_snapshot || 'مطالعه درسی'
                  : activityGroup === 'restricted'
                  ? 'سرگرمی محدودشونده'
                  : 'ضروری و بازیابی';

                return (
                  <div
                    key={plan.id}
                    onClick={() => openPerformance(plan)}
                    className={`mp-card-interactive group relative rounded-[24px] overflow-hidden cursor-pointer flex flex-col justify-between`}
                  >
                    {/* Localized Card Micro-Celebration (1.35s soft confetti/petal fall inside card) */}
                    <CardMicroConfettiOverlay
                      active={Boolean(microCelebrationsEnabled && celebratingPlanIds[plan.id])}
                    />
                    <div>
                      {/* =========================================================
                          Shared activity group colors in both calendar views
                          Compact single-line header on desktop, crisp 2-row on mobile
                      ========================================================= */}
                      <div data-activity-group={activityGroup} className="mp-activity-header px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                        {/* Right: Icon + Title + Activity Type Pill */}
                        <div className="flex items-center gap-2 min-w-[128px] flex-1">
                          {priorityBadge(plan.priority_code)}
                          {activityGroup==='restricted' && balanceDecision(plan).permission!==undefined && <span className="text-[10px] font-bold">
                            {balanceDecision(plan).permission?'با مجوز والدین':'بدون مجوز والدین'}
                          </span>}
                          <div className="w-7 h-7 rounded-xl bg-white/20 hidden sm:flex items-center justify-center text-white shrink-0">
                            <ThemeIcon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <h3
                              className="text-xs sm:text-[13.5px] font-extrabold text-white truncate whitespace-nowrap"
                              title={singleLineTitle}
                            >
                              {singleLineTitle}
                            </h3>
                            <div className="text-[10px] font-bold text-white/95 truncate leading-tight">
                              {activityTypeSubtitle}
                            </div>
                          </div>
                        </div>

                        {/* Left: 4 Compact Action Controls */}
                        {!isReadOnlyObserver && (
                          <div
                            className="flex items-center gap-0.5 bg-white/15 rounded-full px-1.5 py-0.5 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => handleMoveOrder(index, 'up')}
                              disabled={index === 0 || plan.id.startsWith('temp-plan-')}
                              className="p-1 rounded-full text-white/85 hover:text-white hover:bg-white/15 disabled:opacity-30 cursor-pointer"
                              title="جابه‌جایی به بالا"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveOrder(index, 'down')}
                              disabled={index === sortedDailyPlans.length - 1 || plan.id.startsWith('temp-plan-')}
                              className="p-1 rounded-full text-white/85 hover:text-white hover:bg-white/15 disabled:opacity-30 cursor-pointer"
                              title="جابه‌جایی به پایین"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={plan.id.startsWith('temp-plan-')}
                              onClick={() => openEditForm(plan)}
                              className="p-1 rounded-full text-white/85 hover:text-white hover:bg-white/15 disabled:opacity-30 cursor-pointer"
                              title="ویرایش برنامه"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={plan.id.startsWith('temp-plan-')}
                              onClick={() => setDeletingPlan(plan)}
                              className="p-1 rounded-full text-white/85 hover:text-rose-200 hover:bg-white/15 disabled:opacity-30 cursor-pointer"
                              title="حذف فعالیت"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      {/* =========================================================
                          SECTION 8: COMPACT CARD BODY
                      ========================================================= */}
                      <div className="px-4 py-2.5 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                          <span>پیش‌بینی {formatMinutesPersian(plan.predicted_minutes)}</span>
                          {isStudy && hasPerf && <span className={'rounded-full px-2 py-0.5 text-[11px] font-bold ' + (plan.status==='completed'?'bg-emerald-100 text-emerald-800':'bg-amber-100 text-amber-900')}>{plan.status==='completed'?'تکمیل شده':plan.status==='partial'?'ناقص':'در انتظار'}</span>}

                          <div className="flex flex-wrap items-center gap-2">
                            {isStudy &&
                              plan.target_exercises !== null &&
                              plan.target_exercises !== undefined &&
                              plan.target_exercises > 0 && (
                                <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                                  هدف تست: {toPersianDigits(plan.target_exercises)} تست
                                </span>
                              )}
                            {plan.scheduled_start!=null&&<span className="flex gap-1 items-center text-xs font-bold"><Clock size={14}/>{stamp(plan.scheduled_start)} تا {stamp(plan.scheduled_start+plan.predicted_minutes)}</span>}
                            {plan.reminder_time && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                                <Bell className="w-3.5 h-3.5 text-amber-500" />
                                ساعت {toPersianDigits(plan.reminder_time)}
                              </span>
                            )}
                          </div>
                        </div>

                        {isStudy && (plan.supplementary_book_snapshot || plan.test_range) && (
                          <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-indigo-50/75 dark:bg-indigo-950/35 border border-indigo-200/70 dark:border-indigo-800/50 px-2.5 py-1.5 text-[11px] font-bold text-indigo-800 dark:text-indigo-200">
                            {plan.supplementary_book_snapshot && (
                              <span className="inline-flex items-center gap-1">
                                <span className="text-slate-500 dark:text-slate-400">منبع کمک‌آموزشی:</span>
                                <span className="font-extrabold text-indigo-700 dark:text-indigo-300">
                                  {plan.supplementary_book_snapshot}
                                </span>
                              </span>
                            )}
                            {plan.supplementary_book_snapshot && plan.test_range && (
                              <span className="text-indigo-300 dark:text-indigo-700">•</span>
                            )}
                            {plan.test_range && (
                              <span className="inline-flex items-center gap-1">
                                <span className="text-slate-500 dark:text-slate-400">شماره تست:</span>
                                <span className="font-extrabold text-blue-700 dark:text-blue-300 tabular-nums">
                                  {toPersianDigits(plan.test_range)}
                                </span>
                              </span>
                            )}
                          </div>
                        )}

                        {plan.transferred_from_date && (
                          <div className="flex items-center justify-between gap-2 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/50 px-2.5 py-1 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                            <span className="inline-flex items-center gap-1 truncate">
                              <CalendarArrowUp className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                              <span>
                                منتقل‌شده از {formatJalaliWeekdaySlash(plan.transferred_from_date)}
                              </span>
                            </span>
                            {Number(plan.transfer_count || 0) > 1 && (
                              <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-md bg-amber-200/60 dark:bg-amber-900/60 shrink-0">
                                {toPersianDigits(plan.transfer_count || 1)} نوبت انتقال
                              </span>
                            )}
                          </div>
                        )}

                        {plan.description && (
                          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 px-3 py-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed truncate">
                            {plan.description}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* =========================================================
                        SECTIONS 9, 10 & 11: SINGLE-LINE PROGRESS BAR & ACTUAL PERFORMANCE
                    ========================================================= */}
                    <div className="px-4 py-2.5 border-t border-slate-100 dark:border-slate-800/80 space-y-2 bg-slate-50/40 dark:bg-slate-900/50">
                      {!(isStudy && hasPerf) && (
                      <div className="flex items-center gap-2 text-[11px] font-bold tabular-nums">
                        <span className="text-slate-500 dark:text-slate-400 shrink-0 whitespace-nowrap">
                          زمان {hasPerf?toPersianDigits(actualMins||0):'—'} از {toPersianDigits(predMins)} دقیقه
                        </span>

                        <div className="flex-1 h-2 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden min-w-[50px]">
                          <div
                            className={`h-full rounded-full transition-colors duration-150 duration-300 ${
 !hasPerf
 ? 'w-0'
 : activityGroup === 'restricted' && actualToPredRatioPct > 100
 ? 'bg-rose-500'
 : actualToPredRatioPct >= 100
 ? 'bg-emerald-500'
 : 'bg-indigo-600'
 }`}
                            style={{
                              width: `${
                                hasPerf ? Math.min(100, Math.max(8, actualToPredRatioPct)) : 0
                              }%`,
                            }}
                          />
                        </div>

                        <span
                          className={`shrink-0 whitespace-nowrap ${
 !hasPerf
 ? 'text-slate-400'
 : activityGroup === 'restricted' && actualToPredRatioPct > 100
 ? 'text-rose-600 dark:text-rose-400 font-extrabold'
 : actualToPredRatioPct >= 100
 ? 'text-emerald-600 dark:text-emerald-400 font-extrabold'
 : 'text-indigo-600 dark:text-indigo-400 font-extrabold'
 }`}
                        >
                          {hasPerf ? `${toPersianDigits(actualToPredRatioPct)}٪` : '۰٪'}
                        </span>
                      </div>)}

                      {/* Sections 10 & 11: Symmetrical Actual Performance + «تحلیل درس» (Bottom-Right) + «تعیین تکلیف» (Bottom-Left) */}
                      {!hasPerf ? (
                        <div className="space-y-2">
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-medium min-w-0 truncate">
                            <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                            <span className="truncate">{decision?(decision.kind==='cancel'?'لغو شده':'انجام نشد')+' · '+decision.reason:'آماده انجام (برای ثبت عملکرد کلیک کنید)'}</span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            {isStudy && plan.subject_id && onInspectSubject ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onInspectSubject(plan.subject_id!);
                                }}
                                className="inline-flex items-center gap-1 rounded-xl border border-violet-200 dark:border-violet-800/70 bg-violet-50/85 dark:bg-violet-950/50 hover:bg-violet-100 dark:hover:bg-violet-900/60 px-2.5 py-1 text-[11px] font-extrabold text-violet-700 dark:text-violet-300 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                                title="مشاهده کارنامه، سطح و تحلیل اختصاصی این درس"
                              >
                                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                                <span>تحلیل درس</span>
                              </button>
                            ) : (
                              <div />
                            )}
                            {!isReadOnlyObserver && unresolved(plan) && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setTransferringPlan(plan);
                                }}
                                className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 dark:border-indigo-800/70 bg-indigo-50/80 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 px-2.5 py-1 text-[11px] font-extrabold text-indigo-700 dark:text-indigo-300 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                                title="انتقال، لغو یا ثبت علت"
                              >
                                <CalendarArrowUp className="w-3.5 h-3.5 shrink-0" />
                                <span>تعیین تکلیف</span>
                              </button>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px] tabular-nums pt-0.5">
                          {!isStudy && <>
                          <div className="flex items-center gap-1 min-w-0 truncate">
                            {plan.status === 'completed' ? (
                              <span className="flex items-center gap-1 font-extrabold text-emerald-600 dark:text-emerald-400 truncate">
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                <span>تکمیل شده</span>
                              </span>
                            ) : (
                              <span className="flex items-center gap-1 font-extrabold text-amber-600 dark:text-amber-400 truncate">
                                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                <span>ناقص</span>
                              </span>
                            )}
                          </div>

                          {/* Item 2 (Row 1 Left): Actual Time + Prime Symbol Variance in Parentheses */}
                          <div className="flex items-center justify-end gap-1 min-w-0 truncate text-left">
                            <span className="text-slate-800 dark:text-slate-200 font-bold truncate">
                              واقعی: {`\u2066${toPersianDigits(actualMins || 0)}′\u2069`}
                              {diff !== null && (
                                <span
                                  className={`mr-1 font-semibold ${
 diff === 0
 ? 'text-emerald-600 dark:text-emerald-400'
 : diff > 0
 ? activityGroup === 'restricted'
 ? 'text-rose-600 dark:text-rose-400'
 : 'text-amber-600 dark:text-amber-400'
 : 'text-indigo-600 dark:text-indigo-400'
 }`}
                                >
                                  (
                                  {diff === 0
                                    ? 'مطابق پیش‌بینی'
                                    : diff > 0
                                    ? `\u2066${toPersianDigits(diff)}′\u2069 بیشتر`
                                    : `\u2066${toPersianDigits(Math.abs(diff))}′\u2069 کمتر`}
                                  )
                                </span>
                              )}
                            </span>
                          </div>

                          </>}
                          {isStudy && <MiniResults plan={plan}/>}

                          {/* Bottom Action Row: «تحلیل درس» (Bottom-Right) */}
                          {isStudy && plan.subject_id && onInspectSubject && (
                            <div className="col-span-2 pt-1 flex items-center justify-between gap-2">
                              {isStudy && plan.subject_id && onInspectSubject ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onInspectSubject(plan.subject_id!);
                                  }}
                                  className="inline-flex items-center gap-1 rounded-xl border border-violet-200 dark:border-violet-800/70 bg-violet-50/85 dark:bg-violet-950/50 hover:bg-violet-100 dark:hover:bg-violet-900/60 px-2.5 py-1 text-[11px] font-extrabold text-violet-700 dark:text-violet-300 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                                  title="مشاهده کارنامه، سطح و تحلیل اختصاصی این درس"
                                >
                                  <BookOpen className="w-3.5 h-3.5 shrink-0" />
                                  <span>تحلیل درس</span>
                                </button>
                              ) : (
                                <div />
                              )}


                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          WEEKLY VIEW (نمای هفتگی ۷ روزه - شنبه تا جمعه)
      ===================================================================== */}
      {activeTab === 'weekly' && (
        <div className="space-y-5">
          <div className="mp-card flex flex-wrap items-center justify-between gap-3 rounded-[24px] p-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setWeekRefDate(addDaysISO(weekRefDate, -7))}
                className="mp-btn-surface flex items-center gap-1 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer min-h-[40px]"
              >
                <ChevronRight className="w-4 h-4 text-[var(--mp-brand-700)]" />
                <span>هفته قبل</span>
              </button>
              <button
                type="button"
                onClick={() => setWeekRefDate(todayIso)}
                className="mp-btn-primary px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer min-h-[40px]"
              >
                هفته جاری
              </button>
              <button
                type="button"
                onClick={() => setWeekRefDate(addDaysISO(weekRefDate, 7))}
                className="mp-btn-surface flex items-center gap-1 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer min-h-[40px]"
              >
                <span>هفته بعد</span>
                <ChevronLeft className="w-4 h-4 text-[var(--mp-brand-700)]" />
              </button>
            </div>

            <div className="text-xs font-bold text-[var(--mp-ink-secondary)] dark:text-slate-300 tabular-nums">
              مجموع فعالیت‌های این هفته: {toPersianDigits(weeklyPlans.length)} فعالیت
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {weekDays.map((day) => {
              const dayPlans = uniquePlans(weeklyPlans)
                .filter((p) => p.plan_date === day.isoDate)
                .sort((a, b) => (a.priority_rank ?? 99) - (b.priority_rank ?? 99));

              const totalPred = dayPlans.reduce(
                (acc, p) => acc + Number(p.predicted_minutes ?? 0),
                0
              );
              const totalActual = dayPlans.reduce(
                (acc, p) => acc + Number(p.performance?.actual_minutes || 0),
                0
              );
              const scores = evaluateDayPerformance({
                dateIso: day.isoDate,
                plans: dayPlans,
                categoriesMap,
                budgetConfig: weeklyBudgets.find(b=>b.plan_date===day.isoDate),
                goalConfig: weeklyGoals.find(goal => goal.goal_date === day.isoDate),
              });
              const reward = day.isoDate>todayIso ? 0 : calculateXpFromPlans(dayPlans).totalXp;
              return (
                <div
                  key={day.isoDate}
                  className={`mp-card rounded-[24px] p-5 flex flex-col justify-between transition-colors duration-150 ${
 day.isToday
 ? 'ring-2 ring-[#7C3AED]/70 dark:ring-violet-500/80'
 : ''
 }`}
                >
                  <div>
                    <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100 dark:border-slate-800">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                            {day.weekdayName}
                          </h3>
                          {day.isToday && (
                            <span className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400">
                              · امروز
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {day.dayNumberPersian} {day.monthName}
                        </span>
                      </div>

                      {!isReadOnlyObserver && (
                        <button
                          type="button"
                          onClick={() => openCreateForm(day.isoDate)}
                          className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 cursor-pointer min-h-[38px] min-w-[38px] flex items-center justify-center"
                          title={`افزودن فعالیت برای ${day.fullLabel}`}
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs font-bold mb-2">
                      <span>پیش‌بینی {formatMinutesPersian(totalPred)}</span><span>واقعی {formatMinutesPersian(totalActual)}</span>
                      <span dir="ltr" className="text-amber-700 dark:text-amber-300">🪙 {toPersianDigits(reward)} XP</span>
                      <bdi dir="ltr">E {toPersianDigits(scores.educationalCompositeE ?? '—')}</bdi>
                      <bdi dir="ltr">DS {toPersianDigits(scores.finalDailyScoreS ?? '—')}</bdi>
                    </div>
                    {dayPlans.length === 0 ? (
                      <p className="text-xs text-slate-400 dark:text-slate-500 py-8 text-center">
                        برنامه‌ای ثبت نشده
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {dayPlans.map((plan) => {
                          const isStudy = Number(plan.is_study) === 1;
                          const actGroup = classifyPlanActivityGroup(plan, categoriesMap);
                          const pred = plan.predicted_minutes;
                          const act = plan.performance?.actual_minutes;
                          const MiniIcon = getSubjectIconComponent(
                            plan.subject_name_snapshot,
                            plan.category_title_snapshot,
                            isStudy
                          );

                          return (
                            <div
                              key={plan.id}
                              onClick={() => openPerformance(plan)}
                              className="relative rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden hover:border-indigo-400 transition-colors cursor-pointer"
                            >
                              <CardMicroConfettiOverlay
                                active={Boolean(
                                  microCelebrationsEnabled && celebratingPlanIds[plan.id]
                                )}
                              />
                              <div
                                data-activity-group={actGroup}
                                title={getActivityGroupLabel(actGroup)}
                                className="mp-activity-header px-3 py-1.5 flex items-center justify-between gap-2"
                              >
                                <div className="flex items-center gap-1.5 min-w-0">
                                  {priorityBadge(plan.priority_code)}
                                  <MiniIcon className="w-3.5 h-3.5 text-white shrink-0" />
                                  <span className="text-xs font-extrabold text-white truncate">
                                    {isStudy
                                      ? `${plan.subject_name_snapshot}`
                                      : `${plan.category_title_snapshot}`}
                                  </span>
                                </div>
                                {!isReadOnlyObserver && <button type="button" title="حذف فعالیت" aria-label="حذف فعالیت"
                                  className="shrink-0 p-1.5 text-white rounded-full hover:bg-white/20"
                                  onClick={e=>{e.stopPropagation();setDeletingPlan(plan)}}>
                                  <Trash2 className="size-4"/>
                                </button>}
                                {isStudy && plan.study_type_title_snapshot && (
                                  <span className="text-[10px] font-bold text-white/95 bg-black/20 px-1.5 py-0.5 rounded-md shrink-0">
                                    {plan.study_type_title_snapshot}
                                  </span>
                                )}
                              </div>
                              <div className="px-3 py-2 text-[11px] space-y-1">
                                {isStudy && plan.unit_title_snapshot && (
                                  <div className="text-slate-600 dark:text-slate-300 font-semibold truncate">
                                    {plan.unit_title_snapshot}
                                  </div>
                                )}
                                {isStudy && (plan.supplementary_book_snapshot || plan.test_range) && (
                                  <div className="text-[10px] font-bold text-indigo-700 dark:text-indigo-300 truncate">
                                    {[
                                      plan.supplementary_book_snapshot
                                        ? `کتاب: ${plan.supplementary_book_snapshot}`
                                        : '',
                                      plan.test_range ? `تست: ${toPersianDigits(plan.test_range)}` : '',
                                    ]
                                      .filter(Boolean)
                                      .join(' · ')}
                                  </div>
                                )}
                                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 tabular-nums">
                                  <span>پیش‌بینی: {formatMinutesPersian(pred)}</span>
                                  <span className="font-bold text-slate-700 dark:text-slate-200">
                                    {act !== undefined
                                      ? `واقعی: ${formatMinutesPersian(act)} (${toPersianDigits(
                                          calculateActualToPredictedRatioPct(act, pred) ?? 0
                                        )}٪)`
                                      : closed(plan)?.kind==='cancel'?'لغو شده':closed(plan)?'انجام نشد':'در انتظار'}
                                  </span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>


                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* =====================================================================
          SMART COMPACT PLAN FORM MODAL (REORGANIZED WITH UNIFIED APPSELECT)
      ===================================================================== */}
      {showPlanForm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#120B33]/60 p-3 sm:p-5">
          <div className="mp-modal-surface w-full max-w-md rounded-[26px] max-h-[88dvh] flex flex-col overflow-hidden">
            {/* Fixed Modal Header */}
            <div className="shrink-0 flex items-center justify-between px-4 py-3.5 border-b border-[var(--mp-surface-tint)] dark:border-[var(--mp-border)] bg-white/90 dark:bg-[var(--mp-surface)]/95">
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-black text-[var(--mp-ink-primary)] dark:text-white whitespace-nowrap truncate">
                  {editingPlan ? 'ویرایش فعالیت برنامه‌ریزی‌شده' : 'ثبت فعالیت جدید'}
                </h2>
                <p className="text-[11.5px] text-[var(--mp-ink-secondary)] dark:text-slate-400 mt-0.5 whitespace-nowrap tabular-nums">
                  تاریخ: {formatJalaliWeekdaySlash(editingPlan ? editingPlan.plan_date : selectedDate)}
                </p>
              </div>
              <button
                type="button"
                aria-label="بستن فرم"
                onClick={() => {
                  setShowPlanForm(false);
                  setEditingPlan(null);
                }}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer min-h-[36px] min-w-[36px] flex items-center justify-center shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Form Body + Pinned Footer */}
            <form onSubmit={handlePlanFormSubmit} className="flex flex-col flex-1 min-h-0">
              <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5">
                {/* ردیف اول: نوع فعالیت + ساعت یادآوری داخل یک محدوده بصری هماهنگ */}
                <div className="rounded-2xl bg-[var(--mp-surface-soft)]/85 dark:bg-slate-800/55 border border-[var(--mp-border)] p-2.5">
                  <div className="grid grid-cols-2 gap-2.5 [&>div]:min-w-0">
                    <div>
                      <label
                        htmlFor="mp-plan-type"
                        className="flex items-center justify-between gap-1 text-xs font-bold text-slate-700 dark:text-slate-200 mb-1"
                      >
                        <span className="truncate">نوع فعالیت</span>
                        {formGroup && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[var(--mp-ink-muted)] shrink-0">
                            <span
                              aria-hidden="true"
                              data-activity-group={formGroup}
                              className="mp-activity-header size-2 rounded-full"
                            />
                            <span className="hidden sm:inline">{getActivityGroupLabel(formGroup)}</span>
                          </span>
                        )}
                      </label>
                      <AppSelect
                        id="mp-plan-type"
                        value={formCategoryId}
                        onChange={(val) => setFormCategoryId(val)}
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-bold text-slate-900 dark:text-white min-h-[38px]"
                      >
                        {categories.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.title}
                          </option>
                        ))}
                      </AppSelect>
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <label
                          htmlFor="mp-plan-reminder"
                          className="flex items-center gap-1 text-xs font-bold text-slate-700 dark:text-slate-200 truncate"
                        >
                          <Bell className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                          <span className="truncate">ساعت یادآوری</span>
                        </label>
                        {formReminderTime && (
                          <button
                            type="button"
                            onClick={() => setFormReminderTime('')}
                            className="text-[10px] font-bold text-rose-600 dark:text-rose-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            حذف
                          </button>
                        )}
                      </div>
                      <AppSelect
                        id="mp-plan-reminder"
                        value={formReminderTime}
                        onChange={(val) => setFormReminderTime(val)}
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-bold text-slate-900 dark:text-white min-h-[38px] tabular-nums"
                      >
                        <option value="">بدون یادآور</option>
                        {Array.from(
                          new Set(
                            formReminderTime && !REMINDER_TIME_OPTIONS.includes(formReminderTime)
                              ? [formReminderTime, ...REMINDER_TIME_OPTIONS]
                              : REMINDER_TIME_OPTIONS
                          )
                        )
                          .sort()
                          .map((t) => (
                            <option key={t} value={t}>
                              ساعت {toPersianDigits(t)}
                            </option>
                          ))}
                      </AppSelect>
                    </div>
                  </div>
                </div>

                {/* فیلدهای اختصاصی فعالیت درسی */}
                {isFormStudyActivity ? (
                  <div className="space-y-2.5 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/25 border border-indigo-100 dark:border-indigo-900/50 p-2.5">
                    {/* ردیف دوم: نام درس (سمت راست در RTL) و پایه تحصیلی (سمت چپ در RTL) */}
                    <div className="grid grid-cols-2 gap-2.5 [&>div]:min-w-0">
                      <div>
                        <label
                          htmlFor="planner-form-subject-id"
                          className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1 whitespace-nowrap"
                        >
                          نام درس
                        </label>
                        <AppSelect
                          id="planner-form-subject-id"
                          value={formSubjectId}
                          disabled={subjectsForSelectedGrade.length === 0}
                          onChange={(newSubjId) => {
                            setFormSubjectId(newSubjId);
                            const subjObj = subjectsForSelectedGrade.find((s) => s.id === newSubjId);
                            if (subjObj) {
                              setFormUnitId(subjObj.units[0]?.id || '');
                              setFormSupplementaryBook(subjObj.supplementary_books?.[0] || '');
                            }
                          }}
                          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white min-h-[38px]"
                        >
                          {subjectsForSelectedGrade.length === 0 ? (
                            <option value="">درسی برای این پایه ثبت نشده</option>
                          ) : (
                            subjectsForSelectedGrade.map((subj) => (
                              <option key={subj.id} value={subj.id}>
                                {subj.name}
                              </option>
                            ))
                          )}
                        </AppSelect>
                      </div>

                      <div>
                        <label
                          htmlFor="planner-form-grade-level"
                          className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1 whitespace-nowrap"
                        >
                          پایه تحصیلی
                        </label>
                        <AppSelect
                          id="planner-form-grade-level"
                          value={formGradeLevel}
                          onChange={(val) => handleFormGradeChange(val)}
                          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white min-h-[38px]"
                        >
                          {availableFormGrades.map((grade) => (
                            <option key={grade} value={grade}>
                              پایه {grade}
                            </option>
                          ))}
                        </AppSelect>
                      </div>
                    </div>

                    {subjectsForSelectedGrade.length === 0 && (
                      <p className="text-[11px] font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-xl px-3 py-2">
                        برای پایه «{formGradeLevel}» هنوز کتاب درسی وارد نشده است. از بخش تنظیمات ← ایجاد درس، کتاب‌های این پایه را اضافه کنید.
                      </p>
                    )}

                    {/* ردیف سوم: فصل یا درس (بدون تکرار نام کتاب) */}
                    <div>
                      <label
                        htmlFor="planner-form-unit-id"
                        className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1 whitespace-nowrap"
                      >
                        فصل یا درس
                      </label>
                      {selectedSubjectObj && selectedSubjectObj.units.length > 0 ? (
                        <AppSelect
                          id="planner-form-unit-id"
                          value={formUnitId}
                          onChange={(val) => setFormUnitId(val)}
                          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white min-h-[38px]"
                        >
                          {selectedSubjectObj.units.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.title}
                            </option>
                          ))}
                        </AppSelect>
                      ) : (
                        <p className="text-xs text-amber-600 dark:text-amber-400">
                          برای این درس هنوز فصل یا درسی تعریف نشده است. از منوی «ایجاد درس» فصل‌های آن را اضافه کنید.
                        </p>
                      )}
                    </div>

                    {/* ردیف چهارم: نوع فعالیت درسی و اهمیت */}
                    <div className="grid grid-cols-2 gap-2.5 [&>div]:min-w-0">
                      <div>
                        <label
                          htmlFor="planner-form-study-type"
                          className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1 whitespace-nowrap"
                        >
                          فعالیت درسی
                        </label>
                        <AppSelect
                          id="planner-form-study-type"
                          value={formStudyTypeId}
                          onChange={(newStId) => {
                            setFormStudyTypeId(newStId);
                            const stObj = studyTypes.find((st) => st.id === newStId);
                            const isRev =
                              stObj && (stObj.id === 'st-revision' || stObj.title.trim() === 'مرور');
                            if (isRev && !formSupplementaryBook) {
                              setFormSupplementaryBook(
                                selectedSubjectObj?.supplementary_books?.[0] || ''
                              );
                            }
                          }}
                          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white min-h-[38px]"
                        >
                          {studyTypes.filter(st=>st.id!=='st-none' && st.title!=='بدون فعالیت' || editingPlan?.study_type_id===st.id).map((st) => (
                            <option key={st.id} value={st.id}>
                              {st.title}
                            </option>
                          ))}
                        </AppSelect>
                      </div>

                      <div>
                        <label
                          htmlFor="planner-form-importance"
                          className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1 whitespace-nowrap"
                        >
                          اهمیت
                        </label>
                        <AppSelect
                          id="planner-form-importance"
                          value={formPriorityCode}
                          onChange={(val) => setFormPriorityCode(val)}
                          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-bold text-slate-900 dark:text-white min-h-[38px] tabular-nums"
                        >
                          {priorities.map((p) => (
                            <option key={p.code} value={p.code}>
                              {formatImportanceOptionLabel(p.code, p.label)}
                            </option>
                          ))}
                        </AppSelect>
                      </div>
                    </div>

                    {/* فیلدهای اختصاصی فعالیت درسی «مرور» */}
                    {isFormRevisionActivity && (
                      <div className="rounded-xl bg-white/90 dark:bg-slate-900/90 border border-indigo-200 dark:border-indigo-800/70 p-2.5">
                        <div className="grid grid-cols-2 gap-2.5 [&>div]:min-w-0">
                          <div>
                            <label
                              htmlFor="planner-form-supp-book"
                              className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1 truncate"
                            >
                              کتاب کمک‌آموزشی
                            </label>
                            {availableSupplementaryBooks.length > 0 ? (
                              <AppSelect
                                id="planner-form-supp-book"
                                value={formSupplementaryBook}
                                onChange={(val) => setFormSupplementaryBook(val)}
                                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white min-h-[38px]"
                              >
                                <option value="">— بدون انتخاب —</option>
                                {availableSupplementaryBooks.map((bookName) => (
                                  <option key={bookName} value={bookName}>
                                    {bookName}
                                  </option>
                                ))}
                              </AppSelect>
                            ) : (
                              <p className="text-[11px] text-amber-600 dark:text-amber-400 leading-relaxed pt-1">
                                کتاب کمک‌آموزشی ثبت نشده است.
                              </p>
                            )}
                          </div>

                          <div>
                            <label
                              htmlFor="planner-form-test-range"
                              className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1 whitespace-nowrap"
                            >
                              شماره تست
                            </label>
                            <input
                              id="planner-form-test-range"
                              type="text"
                              value={formTestRange}
                              onChange={(e) => setFormTestRange(e.target.value)}
                              placeholder="مثلاً ۱۰-۲۰، ۲۵"
                              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white focus:border-indigo-600 focus:outline-none min-h-[38px]"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  /* اهمیت برای فعالیت‌های غیردرسی */
                  <div>
                    <label
                      htmlFor="planner-form-importance-nonstudy"
                      className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1 whitespace-nowrap"
                    >
                      اهمیت
                    </label>
                    <AppSelect
                      id="planner-form-importance-nonstudy"
                      value={formPriorityCode}
                      onChange={(val) => setFormPriorityCode(val)}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-bold text-slate-900 dark:text-white min-h-[38px] tabular-nums"
                    >
                      {priorities.map((p) => (
                        <option key={p.code} value={p.code}>
                          {formatImportanceOptionLabel(p.code, p.label)}
                        </option>
                      ))}
                    </AppSelect>
                  </div>
                )}

                <div className="rounded-2xl bg-[var(--mp-surface-soft)] dark:bg-slate-800 p-2.5 text-xs font-bold">
                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="min-w-0">ساعت شروع {formStart!=null&&formStart>=1440?'فردا':''}
                      <input type="time" dir="ltr" aria-label="ساعت شروع فعالیت" value={formTime}
                        className="mp-input block w-full min-w-0 rounded-xl px-2 min-h-10 mt-1"
                        onChange={e=>{setFormTime(e.target.value);setFormError(null)}}/>
                    </label>
                    <label className="min-w-0">ساعت پایان {formStart!=null&&formStart+Number(formPredictedMinutes)>=1440?'فردا':''}
                      <input type="time" dir="ltr" aria-label="ساعت پایان فعالیت" disabled={formStart==null}
                        value={formStart==null||!Number(formPredictedMinutes)?'':clock(formStart+Number(formPredictedMinutes))}
                        className="mp-input block w-full min-w-0 rounded-xl px-2 min-h-10 mt-1 disabled:opacity-50"
                        onChange={e=>{
                          const end=minute(e.target.value);
                          if(formStart!=null&&end!=null)setFormPredictedMinutes(String(durationTo(formStart,end)));
                          setFormError(null);
                        }}/>
                    </label>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px]">
                    {formTime?<><span>بازهٔ روز {stamp(planningWindow.start)} تا {stamp(planningWindow.end)}</span>
                      <button type="button" className="text-violet-600 dark:text-violet-300" onClick={()=>{setFormTime('');setFormError(null)}}>حذف ساعت</button></>
                      :<span>اختیاری · ساعت یادآوری جداست.</span>}
                  </div>
                </div>

                {/* زمان پیش‌بینی‌شده + هدف تمرین / تست (اختیاری) */}
                <div className={isFormStudyActivity ? 'grid grid-cols-2 gap-2.5 [&>div]:min-w-0' : 'grid gap-2.5'}>
                  <div>
                    <label
                      htmlFor="planner-form-predicted-minutes"
                      className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1 truncate"
                    >
                      زمان پیش‌بینی‌شده (دقیقه)
                    </label>
                    <input
                      id="planner-form-predicted-minutes"
                      type="number"
                      min={1}
                      max={720}
                      required
                      value={formPredictedMinutes}
                      onChange={(e) => {setFormPredictedMinutes(e.target.value);setFormError(null)}}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs sm:text-[13px] font-bold text-slate-900 dark:text-white focus:border-indigo-600 focus:outline-none tabular-nums min-h-[38px]"
                      placeholder="مثلاً ۶۰"
                    />
                    {editingPlan?.performance && (
                      <p className="mt-1 text-[11px] text-[var(--mp-ink-secondary)] leading-5">
                        مبنای گزارش قبلی{' '}
                        {formatMinutesPersian(
                          editingPlan.initial_predicted_minutes ?? editingPlan.predicted_minutes
                        )}{' '}
                        باقی می‌ماند.
                      </p>
                    )}
                  </div>

                  {isFormStudyActivity && (
                    <div>
                      <label
                        htmlFor="planner-form-target-exercises"
                        className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1 truncate"
                      >
                        هدف تمرین / تست (اختیاری)
                      </label>
                      <input
                        id="planner-form-target-exercises"
                        type="number"
                        min={0}
                        max={1000}
                        value={formTargetExercises}
                        onChange={(e) => setFormTargetExercises(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs sm:text-[13px] font-bold text-slate-900 dark:text-white focus:border-indigo-600 focus:outline-none tabular-nums min-h-[38px]"
                        placeholder="مثلاً ۲۰"
                      />
                    </div>
                  )}
                </div>

                {/* توضیحات تکمیلی */}
                <div>
                  <label
                    htmlFor="planner-form-description"
                    className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1 whitespace-nowrap"
                  >
                    توضیحات تکمیلی (اختیاری)
                  </label>
                  <textarea
                    id="planner-form-description"
                    rows={2}
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder={
                      isFormStudyActivity
                        ? 'مثلاً: حل تمرین‌های صفحه ۴۵ / مطالعه از کتاب کمک‌آموزشی...'
                        : 'مثلاً: استراحت عصرگاهی / بررسی پیام‌ها...'
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-indigo-600 focus:outline-none resize-none"
                  />
                </div>
              </div>

              {formError&&<div role="alert" className="shrink-0 px-4 py-2 bg-rose-50 dark:bg-rose-950 text-xs leading-5 text-rose-700 dark:text-rose-200">{formError}</div>}
              {/* Pinned Modal Footer Buttons */}
              <div className="shrink-0 flex items-center justify-end gap-2.5 px-4 py-3 border-t border-[var(--mp-surface-tint)] dark:border-[var(--mp-border)] bg-white/92 dark:bg-[var(--mp-surface)]/95">
                <button
                  type="button"
                  onClick={() => {
                    setShowPlanForm(false);
                    setEditingPlan(null);
                  }}
                  className="mp-btn-surface rounded-xl px-4 py-2 text-xs font-bold cursor-pointer min-h-[38px]"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={formSubmitting}
                  className="mp-btn-primary rounded-xl px-5 py-2 text-xs font-extrabold cursor-pointer min-h-[38px]"
                >
                  {formSubmitting
                    ? 'در حال ذخیره...'
                    : editingPlan
                    ? 'ذخیره تغییرات'
                    : 'ثبت در برنامه'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <PerformanceModal
        plan={activePerformancePlan}
        categoriesMap={categoriesMap}
        capacity={(activeTab==='weekly'?weeklyBudgets.find(b=>b.plan_date===activePerformancePlan?.plan_date):timeBudget)?.budget_minutes}
        dayPlans={
          activePerformancePlan
            ? activeTab === 'weekly'
              ? weeklyPlans.filter((p) => p.plan_date === activePerformancePlan.plan_date)
              : dailyPlans
            : dailyPlans
        }
        onClose={() => setActivePerformancePlan(null)}
        onSave={handleSavePerformance}
        onResetPerformance={handleResetPerformance}
        onPlanDecision={async ()=>{if(activePerformancePlan)setTransferringPlan(activePerformancePlan)}}
      />

      {transferringPlan&&<DecisionDialog plan={transferringPlan} onClose={()=>setTransferringPlan(null)} onSave={saveDecision}/>}
      {deletingPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#120B33]/60 p-4">
          <div className="mp-modal-surface w-full max-w-sm rounded-[28px] p-6">
            <h3 className="text-base font-black text-[var(--mp-ink-primary)] dark:text-white">
              تأیید حذف فعالیت از برنامه
            </h3>
            <p className="text-xs text-[var(--mp-ink-secondary)] dark:text-slate-300 mt-2 leading-relaxed">
              آیا از حذف فعالیت «
              <strong>
                {Number(deletingPlan.is_study) === 1
                  ? `${deletingPlan.subject_name_snapshot} (${deletingPlan.unit_title_snapshot})`
                  : deletingPlan.category_title_snapshot}
              </strong>
              » مطمئن هستید؟ عملکرد این فعالیت هم حذف می‌شود و امتیازها دوباره محاسبه می‌شوند.
            </p>
            <div className="flex items-center justify-end gap-2.5 mt-5">
              <button
                type="button"
                onClick={() => setDeletingPlan(null)}
                className="mp-btn-surface rounded-xl px-4 py-2 text-xs font-bold cursor-pointer min-h-[40px]"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-rose-700 cursor-pointer min-h-[40px]"
              >
                بله، حذف شود
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
