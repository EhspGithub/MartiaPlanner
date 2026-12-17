import { MetricMap, PenaltyRule } from './MetricMap';
import { useBackHandler } from '../utils/backNavigationManager.ts';
import React, { useState, useMemo, useEffect } from 'react';
import { BannerIllustration3D } from './ui/DesignPrimitives.tsx';
import {
  BookOpen,
  Calculator,
  ChevronDown,
  Sparkles,
  CheckCircle2,
  Search,
  Layers,
  Award,
  Timer,
  ShieldAlert,
  TrendingUp,
  Clock,
  FileCheck2,
  GraduationCap,
  Gamepad2,
  Trophy,
  Gauge,
  Scale,
  GitCompare,
  Flame,
  Crown,
  CalendarCheck2,
  BarChart3,
  Settings,
  HelpCircle,
  Compass,
  PlusCircle,
  X,
  Database,
  Variable,
  Target,
  Link2,
  Table2,
  Sliders,
  ArrowLeft,
} from 'lucide-react';
import { APP_VERSION } from '../version.ts';
import { toPersianDigits } from '../utils/jalali.ts';
import { WeeklySampleCalculationsReport } from './WeeklySampleCalculationsReport.tsx';
import { MetricsInfographicPoster } from './MetricsInfographicPoster.tsx';
import { ComprehensiveMetricsTable } from './ComprehensiveMetricsTable.tsx';
import { EvaluationPhilosophyArticle } from './EvaluationPhilosophyArticle.tsx';
import {
  getCoefficientsForDefinitionId,
  METRIC_DEFINITION_TO_TABLE_ROW_MAP,
  type AnalyticsCoefficientsConfig,
} from '../utils/analyticsCoefficients.ts';

const WEEKLY_SAMPLE_ACCORDION_ID = 'metric-20-weekly-sample-calculations';
const INFOGRAPHIC_POSTER_ACCORDION_ID = 'metric-infographic-poster-overview';
export const COMPREHENSIVE_TABLE_ACCORDION_ID = 'metric-comprehensive-master-table';


export interface MetricDefinitionRecord {
  id: string;
  codeBadge: string;
  categoryBadge: string;
  categoryTone: 'indigo' | 'emerald' | 'amber' | 'purple';
  title: string; // الف) عنوان شاخص
  shortSummary: string;
  formula: string;
  meaning: string;
}

function normalizeSearchText(input: string): string {
  return String(input || '')
    .toLowerCase()
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/ة/g, 'ه')
    .replace(/\u200c/g, ' ')
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632))
    .replace(/[٫/]/g, '.')
    .replace(/\s+/g, ' ')
    .trim();
}

const METRICS_DEFINITIONS_DATA: MetricDefinitionRecord[] = [
  {
    id: 'metric-1-study-time-t',
    codeBadge: 'T',
    categoryBadge: 'عملکرد آموزشی روزانه',
    categoryTone: 'indigo',
    title: '۱. شاخص تحقق زمان مطالعه (T)',
    shortSummary: 'چقدر از زمان برنامه‌ات را خواندی؟',
    formula: 'زمان واقعی ÷ زمان هدف × ۱۰۰، حداکثر ۱۰۰.',
    meaning: 'دو ساعت از سه ساعت یعنی ۶۷٪. این نسبت نشان می‌دهد هدف زمانی چقدر شدنی بوده است. زمان اضافه نمره را بالاتر از صد نمی‌برد. برای بهبود امتیاز آموزشی روز (E) یا درس (E_s) تمرین و کیفیت را هم ببین.',
  },
  {
    id: 'metric-2-exercises-q',
    codeBadge: 'Q',
    categoryBadge: 'عملکرد آموزشی روزانه',
    categoryTone: 'indigo',
    title: '۲. شاخص تحقق تست و تمرین (Q)',
    shortSummary: 'چند درصد تمرین‌های هدف را انجام دادی؟',
    formula: 'تعداد انجام‌شده ÷ هدف × ۱۰۰، حداکثر ۱۰۰. بدون هدف، وزن تمرین حذف می‌شود.',
    meaning: 'تمرین فرصت بازیابی آموخته‌هاست. اگر تحقق زمان (T) بالا و تحقق تمرین (Q) پایین است، بخشی از جلسه را به حل مستقل اختصاص بده. در امتیاز آموزشی (E) حجم تمرین سنجیده می‌شود. دقت پاسخ‌ها را جدا بررسی کن.',
  },
  {
    id: 'metric-3-learning-quality-l',
    codeBadge: 'L / Q_w',
    categoryBadge: 'عملکرد آموزشی روزانه',
    categoryTone: 'indigo',
    title: '۳. شاخص کیفیت یادگیری وزنی (L و Q_w)',
    shortSummary: 'به یادگیری‌ات در جلسه‌ها چه نمره‌ای دادی؟',
    formula: 'جمع حاصل‌ضرب کیفیت در زمان ÷ مجموع زمان جلسه‌های دارای نمره. برای L نتیجه در ۱۰ ضرب و گرد می‌شود.',
    meaning: 'کیفیت وزنی (Q_w) برداشت تو از یادگیری را متناسب با طول جلسه نشان می‌دهد. ۳۰ دقیقه با نمرهٔ ۸ و ۹۰ دقیقه با نمرهٔ ۴ میانگین ۵ و امتیاز کیفیت (L) برابر ۵۰ می‌دهد. شمار تست این تفاوت را نشان نمی‌دهد. این خودارزیابی در امتیاز آموزشی (E) و برآورد تسلط (Mastery) اثر دارد. فردا با چند سؤال تازه آن را محک بزن.',
  },
  {
    id: 'metric-4-educational-score-e',
    codeBadge: 'E',
    categoryBadge: 'عملکرد آموزشی روزانه',
    categoryTone: 'indigo',
    title: '۴. امتیاز مستقیم آموزشی (E)',
    shortSummary: 'زمان، تمرین و کیفیت کنار هم چطور بوده‌اند؟',
    formula: 'جمع نمره‌های وزن‌دار T، Q و L ÷ مجموع وزن‌های دارای داده',
    meaning: 'زمان (T) فرصت یادگیری، تمرین (Q) میزان تمرین عملی و کیفیت (L) برداشت تو از نتیجه را نشان می‌دهد. وزن‌ها اهمیت نسبی هر بخش را تعیین می‌کنند. با زمان کامل و تمرین کم، حل مسئله می‌تواند مفیدتر از طولانی‌تر کردن مطالعه باشد. امتیاز روز در نمرهٔ نهایی (DS) و همین ترکیب برای هر درس (E_s) در برآورد تسلط (Mastery) اثر دارد.',
  },
  {
    id: 'metric-5-restricted-control-c',
    codeBadge: 'C',
    categoryBadge: 'کنترل سرگرمی و نظم',
    categoryTone: 'amber',
    title: '۵. شاخص کنترل فعالیت‌های محدودشونده / سرگرمی (C)',
    shortSummary: 'زمان سرگرمی را چقدر در حد برنامه نگه داشتی؟',
    formula: 'تا سقف مجاز ۱۰۰، بالاتر از آن سقف ÷ مصرف × ۱۰۰. میانگین با وزن زمان و ضریب فعالیت محاسبه می‌شود.',
    meaning: 'این شاخص پایبندی به حد انتخابی خودت را می‌سنجد. ۴۵ دقیقه بازی با سقف ۳۰ دقیقه برای آن فعالیت حدود ۶۷ می‌گیرد. اگر نمرهٔ روز (DS) افت کرد و امتیاز آموزشی (E) ثابت ماند، اول سرگرمی‌های با وزن بیشتر را بررسی کن. برای XP، زمان اضافهٔ هر سرگرمی بدون مجوز را نسبت به برنامهٔ خودش حساب می‌کنیم. این زمان‌ها جمع می‌شوند و ارفاق و سقف کسر در کل روز یک بار اعمال می‌شوند. کسر از موجودی بیشتر نمی‌شود. مجوز والدین زمان واقعی را از گزارش روز حذف نمی‌کند.',
  },
  {
    id: 'metric-6-final-daily-score-ds',
    codeBadge: 'DS',
    categoryBadge: 'عملکرد آموزشی روزانه',
    categoryTone: 'indigo',
    title: '۶. امتیاز نهایی روز (DS)',
    shortSummary: 'مطالعه و کنترل سرگرمی در کنار هم چطور بوده‌اند؟',
    formula: 'میانگین وزنی E و C. در نبود C همان E و در نبود E بدون نمره است.',
    meaning: 'دو نفر هر دو چهار ساعت خوانده‌اند. اولی تمرین‌ها را کامل کرده، کیفیت بالایی گزارش داده و در محدودهٔ سرگرمی مانده است. دومی تمرین کمی داشته و از سقف بازی گذشته است. ترکیب امتیاز آموزشی (E) و کنترل سرگرمی (C) این تفاوت را آشکار می‌کند. برای اصلاح فردا هر بخش را جدا ببین. استمرار را با مقایسهٔ چند روز بسنج، چون در نمرهٔ یک روز وزن مستقلی ندارد.',
  },
  {
    id: 'metric-7-daily-time-budget',
    codeBadge: 'Budget',
    categoryBadge: 'ظرف زمانی و توازن',
    categoryTone: 'emerald',
    title: '۷. ظرف زمانی روز و سهم‌بندی فعالیت‌ها (B_day)',
    shortSummary: 'زمان در دسترس روزت چطور تقسیم شد؟',
    formula: 'زمان واقعی هر گروه ÷ ظرفیت روز × ۱۰۰',
    meaning: 'ظرفیت روز (B_day) کمک می‌کند بین کمبود وقت و هدف سنگین فرق بگذاری. دو ساعت مطالعه از چهار ساعت آزاد یعنی نصف ظرفیت، حتی اگر هدف زمانی (T) کاملاً محقق شده باشد. برای استراحت هم وقت کنار بگذار.',
  },
  {
    id: 'metric-8-plan-adherence-variance',
    codeBadge: 'Adherence',
    categoryBadge: 'ظرف زمانی و توازن',
    categoryTone: 'emerald',
    title: '۸. شاخص انطباق برنامه‌ریزی و انحراف زمانی (Variance)',
    shortSummary: 'کدام کار بیشتر از پیش‌بینی طول کشید؟',
    formula: 'زمان واقعی منهای پیش‌بینی. نسبت زمان واقعی به پیش‌بینی می‌تواند از ۱۰۰٪ بگذرد.',
    meaning: 'انحراف مثبت تکراری می‌تواند نشانهٔ کم‌برآورد کردن زمان باشد. برای جریمه، نسبت زمانی (TR) حداکثر یک است و با نسبت تکمیل کارها (CR) تحقق روز (F_d) را می‌سازد. پس طولانی شدن یک کار لزوماً کارهای عقب‌افتاده را جبران نمی‌کند.',
  },
  {
    id: 'metric-9-period-aggregation',
    codeBadge: 'Period',
    categoryBadge: 'گزارش‌های بازه‌ای و روند',
    categoryTone: 'purple',
    title: '۹. شاخص‌های تجمیعی و مقایسه‌ای بازه‌ای (هفتگی، ماهانه و دلخواه) (S_period)',
    shortSummary: 'در بازهٔ انتخابی چه تغییری کرده‌ای؟',
    formula: 'زمان و تمرین جمع می‌شوند. میانگین نمرهٔ روز فقط روزهای دارای نمره را در بر می‌گیرد.',
    meaning: 'میانگین امتیاز روز (DS) در بازه (S_period) اثر نوسان یک روز را کمتر می‌کند. هر روز معتبر یک رأی دارد، ولی در کیفیت وزنی (Q_w) هر دقیقهٔ نمره‌دار سهم دارد. بازه‌های هم‌اندازه با تعداد روز ثبت مشابه را مقایسه کن.',
  },
  {
    id: 'metric-10-subject-share-comparison',
    codeBadge: 'Share %',
    categoryBadge: 'گزارش‌های بازه‌ای و روند',
    categoryTone: 'purple',
    title: '۱۰. سهم درس از کل مطالعه و شاخص‌های مقایسه بین دروس (Share)',
    shortSummary: 'کدام درس بیشتر وقت گرفته؟',
    formula: 'زمان درس ÷ کل زمان مطالعهٔ بازه × ۱۰۰',
    meaning: 'سهم زمان (Share) اولویت عملی درس را نشان می‌دهد. با افزایش زمان درس‌های دیگر سهم ریاضی ممکن است کم شود حتی اگر زمانش ثابت بماند. پیش از تغییر ساعت‌ها امتیاز آموزشی درس (E_s) را هم ببین.',
  },
  {
    id: 'metric-11-positive-xp-formula',
    codeBadge: '+XP',
    categoryBadge: 'سیستم XP و سطح‌بندی ۳۹ مرحله‌ای',
    categoryTone: 'indigo',
    title: '۱۱. سکه‌های پاداش XP (پایه و عملکرد)',
    shortSummary: 'برای تلاش امروز چند سکه گرفتی؟',
    formula: 'پاداش کارهای کامل و ناقص مجاز + پاداش زمان، تمرین و کیفیت مطالعه',
    meaning: 'سکه‌های پاداش XP تلاش‌های کوچک را بلافاصله قابل مشاهده می‌کند تا بازگشت به برنامه به عادت تبدیل شود. کار کامل یا ناقص به‌جز سرگرمی محدود پاداش دارد. برای کار درسی باید زمان یا تمرین ثبت شود. دقایق، تعداد تمرین و مجموع نمره‌های کیفیت جلسه‌های زمان‌دار هم سکه می‌آورند. پاداش روز فعال فقط به حساب درس می‌رود. اگر سکه بیشتر شد ولی امتیاز آموزشی (E) یا نمرهٔ روز (DS) افت کرد، کیفیت و هدف‌ها را بررسی کن. XP معیار تسلط نیست.',
  },
  {
    id: 'metric-12-negative-xp-penalty-demotion',
    codeBadge: '-XP / Penalty',
    categoryBadge: 'سیستم XP و سطح‌بندی ۳۹ مرحله‌ای',
    categoryTone: 'amber',
    title: '۱۲. مکانیسم هوشمند کسر امتیاز (XP منفی) و تنزل سطح/پله (P_d)',
    shortSummary: 'کدام برنامهٔ درسی عقب افتاده؟',
    formula: 'جریمهٔ وقفه = پایه × ضریب تکرار × سهم انجام‌نشده | جریمهٔ تخطی سرگرمی = min(سقف روزانه، (دقیقهٔ مازاد بالای ارفاق ÷ ۳۰) × نرخ کسر)',
    meaning: 'کسر امتیاز دو مسیر شفاف دارد: ۱) وقفه در برنامهٔ درسیِ روزهای گذشته (امروز، آینده و روز بی‌برنامه جریمهٔ وقفه ندارند و روز مؤثر زنجیره را صفر می‌کند)؛ ۲) در روزهای فاقد ظرفیت ثبت‌شده، اضافه‌روی در فعالیت‌های سرگرمی محدودشونده بیش از آستانهٔ ارفاق (پیش‌فرض ۱۵ دقیقه ارفاق، سپس ۱ سکه به ازای هر ۳۰ دقیقه مازاد تا سقف ۵ سکه در روز) که با برچسب «جریمه سرگرمی» در تاریخچه ثبت می‌شود و در تب ضرایب قابل تنظیم یا غیرفعال‌سازی است. کسرها محدود به موجودی هستند و بدهی ایجاد نمی‌شود.',
  },
  {
    id: 'metric-13-global-39-stages',
    codeBadge: '39 Stages',
    categoryBadge: 'سیستم XP و سطح‌بندی ۳۹ مرحله‌ای',
    categoryTone: 'indigo',
    title: '۱۳. سیستم سطح‌بندی کل ۱۳ سطحی و ۳۹ مرحله‌ای (Global Level)',
    shortSummary: 'تا پلهٔ بعد چقدر فاصله داری؟',
    formula: '۱۳ سطح با سه پله در هر سطح. پیشرفت از فاصلهٔ موجودی تا مرزهای پله به دست می‌آید.',
    meaning: 'پله‌ها پیشرفت تدریجی را قابل مشاهده می‌کنند. موجودی خالص (XP_net) جای تو را بین آستانه‌های کل تعیین می‌کند. با عبور از مرز، درصد پلهٔ تازه از ابتدا محاسبه می‌شود. برای هدف کوتاه‌مدت سکهٔ باقی‌مانده را ببین.',
  },
  {
    id: 'metric-14-subject-xp-continuity',
    codeBadge: 'Subject XP',
    categoryBadge: 'سیستم XP و سطح‌بندی ۳۹ مرحله‌ای',
    categoryTone: 'indigo',
    title: '۱۴. سیستم XP، ضریب عمق یادگیری و پیوستگی اختصاصی هر درس (M-Depth)',
    shortSummary: 'تلاش در یک درس چقدر به پیشرفت آن کمک کرده؟',
    formula: 'عمق = پایه + شیب × برآورد تسلط. تسلط از کیفیت، امتیاز آموزشی درس، تکمیل و استمرار ساخته می‌شود.',
    meaning: 'برآورد تسلط درس (Mastery، Estimated Subject Mastery) کیفیت، امتیاز آموزشی درس (E_s)، تکمیل و استمرار را ترکیب می‌کند. ضریب عمق این برآورد را به ضریب پاداش روزهای درس تبدیل می‌کند. دو ساعت مطالعه در چند روز با تمرین کامل و کیفیت بالا می‌تواند از دو ساعت مطالعهٔ یک‌باره با تمرین ناقص ضریب بیشتری بگیرد. از این تفاوت برای انتخاب درس نیازمند مرور استفاده کن و تسلط بر مبحث را با آزمون مستقل بسنج.',
  },
  {
    id: 'metric-15-xp-daily-velocity',
    codeBadge: 'Velocity',
    categoryBadge: 'گزارش‌های بازه‌ای و روند',
    categoryTone: 'purple',
    title: '۱۵. سرعت روزانه کسب XP (۷، ۱۴ و ۳۰ روزه) (Rate)',
    shortSummary: 'به طور متوسط روزی چند سکه می‌گیری؟',
    formula: 'سرعت تقویمی = خالص غیرمنفی هفته ÷ ۷. سرعت مؤثر، میانگین تقویمی، روزهای مسئولیت و میانگین بدون دو مقدار انتهایی را ترکیب می‌کند.',
    meaning: 'سرعت تقویمی (Rate) روزهای خالی را هم حساب می‌کند. سرعت مؤثر برای کاهش اثر جهش‌ها در یکی از اجزا کمترین و بیشترین مقدار روزانه را کنار می‌گذارد. هفته و ماه را مقایسه کن تا پایداری آهنگ اخیر را بسنجی.',
  },
  {
    id: 'metric-16-xp-weekly-trend-alignment',
    codeBadge: 'Trend & E',
    categoryBadge: 'گزارش‌های بازه‌ای و روند',
    categoryTone: 'purple',
    title: '۱۶. روند سرعت پیشرفت هفتگی و هم‌سنجی XP با رشد واقعی تحصیلی (E)',
    shortSummary: 'آیا هم‌زمان با رشد سکه، کیفیت هم بهتر شده؟',
    formula: 'روند سکهٔ هفت روز اخیر با هفت روز قبل مقایسه می‌شود و کنار اطلاعات مطالعه تفسیر می‌شود.',
    meaning: 'روند (Trend) تغییر سرعت قابل مقایسه را نشان می‌دهد. رشد سکه همراه افت امتیاز آموزشی (E) می‌تواند از زیاد شدن کارهای آسان باشد. قبل از افزودن زمان، کیفیت را بررسی کن. با سابقهٔ ناکافی درصد رشد نداریم.',
  },
  {
    id: 'metric-17-next-level-prediction',
    codeBadge: 'ETA',
    categoryBadge: 'گزارش‌های بازه‌ای و روند',
    categoryTone: 'purple',
    title: '۱۷. پیش‌بینی هوشمند زمان صعود به سطح / پله بعد (ETA)',
    shortSummary: 'با همین آهنگ چه زمانی به پلهٔ بعد می‌رسی؟',
    formula: 'سکهٔ مانده ÷ بیشترین مقدار بین سرعت مؤثر هفته، میانگین ۱۴ روز و ۷۵٪ سکهٔ امروز، گرد به بالا',
    meaning: 'زمان تخمینی (ETA) برای هدف‌گذاری کوتاه‌مدت است. چون سریع‌ترین آهنگ را می‌گیرد، یک روز پربار می‌تواند پیش‌بینی را خوش‌بینانه کند. زیر ۱٫۵ سکه در روز تخمین نداریم و در آخرین پله زمان باقی‌مانده صفر است.',
  },
  {
    id: 'metric-18-net-global-level-balance',
    title: '۱۸. تراز خالص سطح کل و دفتر کل تجمعی امتیاز تجربه (XP_net)',
    codeBadge: 'XP_net = XP_gross - XP_penalty',
    categoryBadge: 'سطح‌بندی و تراز کل XP',
    categoryTone: 'emerald',
    shortSummary: 'بعد از جریمه‌ها چقدر سکه داری؟',
    formula: 'موجودی هر روز از موجودی قبلی به‌علاوهٔ پاداش و منهای جریمه، با حداقل صفر به دست می‌آید.',
    meaning: 'ناخالص (XP_gross) همهٔ پاداش‌ها را نشان می‌دهد. خالص (XP_net) پس از کسرهای واقعی جایگاه کل را تعیین می‌کند. اگر تلاش زیاد بود و پله ثابت ماند، وقفه‌ها و فاصله تا مرز بعدی را بررسی کن.',
  },
  {
    id: 'metric-19-subject-net-xp-and-continuity-status',
    title: '۱۹. تراز XP اختصاصی و وضعیت چهارگانه استمرار هر درس (XP_subj,net)',
    codeBadge: 'XP_subj,net & Continuity_Status',
    categoryBadge: 'گزارش تحلیلی و سطح دروس',
    categoryTone: 'purple',
    shortSummary: 'کدام درس به مرور نیاز دارد؟',
    formula: 'سکهٔ هر روز درس = تلاش خام با پاداش روز فعال × عمق × ضریب کیفیت همان روز. جریمهٔ درس جدا کسر می‌شود.',
    meaning: 'حساب خالص درس (XP_subj,net) کمک می‌کند پیشرفت کل، عقب‌افتادگی یک درس را پنهان نکند. در حالت عادی روال را ادامه بده. یک نوبت ازدست‌رفته علامت توجه، دو نوبت یا تنزل علامت هشدار و سه نوبت متوالی نشانهٔ استمرار ضعیف است. فاصله از آخرین مطالعهٔ مؤثر هم می‌تواند بدون جریمه هشدار بدهد. با مرور کوتاه شروع کن.',
  },
];

function getMetricIconConfig(id: string): {
  Icon: React.FC<{ className?: string }>;
  iconBoxClass: string;
} {
  switch (id) {
    case 'metric-1-study-time-t':
      return {
        Icon: Clock,
        iconBoxClass:
          'bg-gradient-to-br from-indigo-500/20 to-blue-500/10 text-indigo-600 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
      };
    case 'metric-2-exercises-q':
      return {
        Icon: FileCheck2,
        iconBoxClass:
          'bg-gradient-to-br from-sky-500/20 to-blue-500/10 text-sky-600 dark:text-sky-300 border-sky-200 dark:border-sky-800',
      };
    case 'metric-3-learning-quality-l':
      return {
        Icon: Award,
        iconBoxClass:
          'bg-gradient-to-br from-purple-500/20 to-fuchsia-500/10 text-purple-600 dark:text-purple-300 border-purple-200 dark:border-purple-800',
      };
    case 'metric-4-educational-score-e':
      return {
        Icon: GraduationCap,
        iconBoxClass:
          'bg-gradient-to-br from-violet-500/20 to-indigo-500/10 text-violet-600 dark:text-violet-300 border-violet-200 dark:border-violet-800',
      };
    case 'metric-5-restricted-control-c':
      return {
        Icon: Gamepad2,
        iconBoxClass:
          'bg-gradient-to-br from-amber-500/20 to-orange-500/10 text-amber-600 dark:text-amber-300 border-amber-200 dark:border-amber-800',
      };
    case 'metric-6-final-daily-score-ds':
      return {
        Icon: Trophy,
        iconBoxClass:
          'bg-gradient-to-br from-emerald-500/20 to-teal-500/10 text-emerald-600 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
      };
    case 'metric-7-daily-time-budget':
      return {
        Icon: Scale,
        iconBoxClass:
          'bg-gradient-to-br from-teal-500/20 to-emerald-500/10 text-teal-600 dark:text-teal-300 border-teal-200 dark:border-teal-800',
      };
    case 'metric-8-plan-adherence-variance':
      return {
        Icon: Gauge,
        iconBoxClass:
          'bg-gradient-to-br from-cyan-500/20 to-sky-500/10 text-cyan-600 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800',
      };
    case 'metric-9-period-aggregation':
      return {
        Icon: Layers,
        iconBoxClass:
          'bg-gradient-to-br from-violet-500/20 to-purple-500/10 text-violet-600 dark:text-violet-300 border-violet-200 dark:border-violet-800',
      };
    case 'metric-10-subject-share-comparison':
      return {
        Icon: GitCompare,
        iconBoxClass:
          'bg-gradient-to-br from-blue-500/20 to-indigo-500/10 text-blue-600 dark:text-blue-300 border-blue-200 dark:border-blue-800',
      };
    case 'metric-11-positive-xp-formula':
      return {
        Icon: Flame,
        iconBoxClass:
          'bg-gradient-to-br from-orange-500/20 to-amber-500/10 text-orange-600 dark:text-orange-300 border-orange-200 dark:border-orange-800',
      };
    case 'metric-12-negative-xp-penalty-demotion':
      return {
        Icon: ShieldAlert,
        iconBoxClass:
          'bg-gradient-to-br from-rose-500/20 to-amber-500/10 text-rose-600 dark:text-rose-300 border-rose-200 dark:border-rose-800',
      };
    case 'metric-13-global-39-stages':
      return {
        Icon: Crown,
        iconBoxClass:
          'bg-gradient-to-br from-amber-500/20 to-yellow-500/10 text-amber-600 dark:text-amber-300 border-amber-300 dark:border-amber-800',
      };
    case 'metric-14-subject-xp-continuity':
      return {
        Icon: BookOpen,
        iconBoxClass:
          'bg-gradient-to-br from-indigo-500/20 to-violet-500/10 text-indigo-600 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
      };
    case 'metric-15-xp-daily-velocity':
      return {
        Icon: Gauge,
        iconBoxClass:
          'bg-gradient-to-br from-indigo-500/20 to-cyan-500/10 text-indigo-600 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
      };
    case 'metric-16-xp-weekly-trend-alignment':
      return {
        Icon: TrendingUp,
        iconBoxClass:
          'bg-gradient-to-br from-emerald-500/20 to-teal-500/10 text-emerald-600 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
      };
    case 'metric-17-next-level-prediction':
      return {
        Icon: Compass,
        iconBoxClass:
          'bg-gradient-to-br from-amber-500/20 to-orange-500/10 text-amber-600 dark:text-amber-300 border-amber-200 dark:border-amber-800',
      };
    case 'metric-18-net-global-level-balance':
      return {
        Icon: Scale,
        iconBoxClass:
          'bg-gradient-to-br from-emerald-500/20 to-teal-500/10 text-emerald-600 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
      };
    case 'metric-19-subject-net-xp-and-continuity-status':
      return {
        Icon: BookOpen,
        iconBoxClass:
          'bg-gradient-to-br from-purple-500/20 to-indigo-500/10 text-purple-600 dark:text-purple-300 border-purple-200 dark:border-purple-800',
      };
    default:
      return {
        Icon: Award,
        iconBoxClass:
          'bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
      };
  }
}

export interface MetricAcronymEtymologyItem {
  symbol: string;
  englishPhrase: string;
  persianMeaning: string;
}

const METRIC_ACRONYM_ETYMOLOGY_MAP: Record<string, MetricAcronymEtymologyItem[]> = {
  'metric-1-study-time-t': [
    { symbol: 'T', englishPhrase: 'Time Fulfillment Score', persianMeaning: 'تحقق زمان هدف' },
  ],
  'metric-2-exercises-q': [
    { symbol: 'Q', englishPhrase: 'Question Fulfillment Score', persianMeaning: 'تحقق تعداد تمرین‌ها' },
  ],
  'metric-3-learning-quality-l': [
    { symbol: 'L', englishPhrase: 'Learning Quality Score', persianMeaning: 'کیفیت از صد' },
    { symbol: 'Q_w', englishPhrase: 'Weighted Quality', persianMeaning: 'میانگین وزنی کیفیت از ده' },
  ],
  'metric-4-educational-score-e': [
    { symbol: 'E', englishPhrase: 'Educational Score', persianMeaning: 'امتیاز مستقیم آموزشی' },
  ],
  'metric-5-restricted-control-c': [
    { symbol: 'C', englishPhrase: 'Restricted Activity Control Score', persianMeaning: 'رعایت سقف سرگرمی' },
  ],
  'metric-6-final-daily-score-ds': [
    { symbol: 'DS', englishPhrase: 'Daily Score', persianMeaning: 'امتیاز نهایی روز' },
  ],
  'metric-7-daily-time-budget': [
    { symbol: 'B_day', englishPhrase: 'Daily Time Budget', persianMeaning: 'زمان در دسترس روز' },
  ],
  'metric-8-plan-adherence-variance': [
    { symbol: 'TR', englishPhrase: 'Time Ratio', persianMeaning: 'نسبت زمان انجام‌شده به برنامه' },
    { symbol: 'CR', englishPhrase: 'Completion Ratio', persianMeaning: 'نسبت تکمیل با احتساب سهم کار ناقص' },
    { symbol: 'F_d', englishPhrase: 'Daily Fulfillment Ratio', persianMeaning: 'میانگین وزنی این دو نسبت برای تشخیص روز مؤثر' },
  ],
  'metric-9-period-aggregation': [
    { symbol: 'S_period', englishPhrase: 'Period Score', persianMeaning: 'میانگین نمره‌های معتبر' },
  ],
  'metric-10-subject-share-comparison': [
    { symbol: 'Share', englishPhrase: 'Subject Time Share', persianMeaning: 'درصد زمان درس' },
  ],
  'metric-11-positive-xp-formula': [
    { symbol: 'XP', englishPhrase: 'Experience Points', persianMeaning: 'سکهٔ تجربه' },
  ],
  'metric-12-negative-xp-penalty-demotion': [
    { symbol: 'B', englishPhrase: 'Base Penalty', persianMeaning: 'پایهٔ جریمه' },
    { symbol: 'r_d', englishPhrase: 'Streak Multiplier', persianMeaning: 'ضریب تکرار' },
    { symbol: 'M_d', englishPhrase: 'Missed Fraction', persianMeaning: 'سهم انجام‌نشده، برابر یک منهای تحقق برنامه' },
  ],
  'metric-13-global-39-stages': [
    { symbol: 'Stage', englishPhrase: 'Progression Stage', persianMeaning: 'پلهٔ کنونی' },
  ],
  'metric-14-subject-xp-continuity': [
    { symbol: 'M_depth', englishPhrase: 'Learning Depth Multiplier', persianMeaning: 'ضریب عمق درس' },
    { symbol: 'E_s', englishPhrase: 'Subject Educational Score', persianMeaning: 'امتیاز آموزشی درس' },
    { symbol: 'Mastery', englishPhrase: 'Estimated Subject Mastery', persianMeaning: 'برآورد تسلط' },
  ],
  'metric-15-xp-daily-velocity': [
    { symbol: 'Rate', englishPhrase: 'Daily XP Rate', persianMeaning: 'میانگین سکه در روز' },
  ],
  'metric-16-xp-weekly-trend-alignment': [
    { symbol: 'Trend', englishPhrase: 'Weekly Trend', persianMeaning: 'تغییر نسبت به هفتهٔ قبل' },
  ],
  'metric-17-next-level-prediction': [
    { symbol: 'ETA', englishPhrase: 'Estimated Time of Arrival', persianMeaning: 'روزهای تخمینی تا پلهٔ بعد' },
  ],
  'metric-18-net-global-level-balance': [
    { symbol: 'XP_net', englishPhrase: 'Net Experience Points', persianMeaning: 'موجودی پس از کسر' },
    { symbol: 'XP_gross', englishPhrase: 'Gross Experience Points', persianMeaning: 'مجموع پاداش‌ها' },
  ],
  'metric-19-subject-net-xp-and-continuity-status': [
    { symbol: 'XP_subj,net', englishPhrase: 'Net Subject Experience Points', persianMeaning: 'سکهٔ خالص درس' },
    { symbol: 'Continuity', englishPhrase: 'Subject Continuity Status', persianMeaning: 'وضعیت استمرار' },
  ],
};

export type GuideTabKey =
  | 'about'
  | 'user_guide'
  | 'design_philosophy'
  | 'definitions'
  | 'sample_calculations';

export interface GuideExternalNavRequest {
  targetAccordionId: string;
  highlightedTableRowId?: string | null;
  timestamp: number;
}

export interface MetricsDefinitionsViewProps {
  initialTab?: GuideTabKey;
  externalNavRequest?: GuideExternalNavRequest | null;
  onNavigateToCoefficient?: (coeffKey: keyof AnalyticsCoefficientsConfig) => void;
  isActive?: boolean;
  resetNonce?: number;
}

export const MetricsDefinitionsView: React.FC<MetricsDefinitionsViewProps> = ({
  initialTab = 'user_guide',
  externalNavRequest,
  onNavigateToCoefficient,
  isActive = true,
  resetNonce = 0,
}) => {
  const [activeGuideTab, setActiveGuideTab] = useState<GuideTabKey>(initialTab);
  // Single-select accordion state inside «تعریف شاخص‌ها» (metrics 1..19)
  const [openAccordionId, setOpenAccordionId] = useState<string | null>(null);
  const [isMasterTableOpen, setIsMasterTableOpen] = useState(false);
  const [isInfographicPosterOpen, setIsInfographicPosterOpen] = useState<boolean>(false);
  const [highlightedTableRowId, setHighlightedTableRowId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Reset Guide sub-tab & accordions when navigating away or re-entering cleanly from main nav
  useEffect(() => {
    if (!isActive) {
      setActiveGuideTab(initialTab);
      setOpenAccordionId(null);
      setIsMasterTableOpen(false);
      setIsInfographicPosterOpen(false);
    }
  }, [isActive, initialTab]);

  useEffect(() => {
    if (isActive && resetNonce > 0 && !externalNavRequest) {
      setActiveGuideTab(initialTab);
      setOpenAccordionId(null);
    }
  }, [isActive, resetNonce, externalNavRequest, initialTab]);

  useBackHandler(
    isActive && activeGuideTab !== 'user_guide',
    110,
    () => setActiveGuideTab('user_guide'),
    true
  );

  const jumpToDefinitionAccordion = (definitionId: string) => {
    setActiveGuideTab('definitions');
    setSearchQuery('');
    setHighlightedTableRowId(null);
    setOpenAccordionId(definitionId);
    window.setTimeout(() => {
      const el = document.getElementById(`accordion-card-${definitionId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 120);
  };

  const jumpToTableRow = (rowId: string) => {
    setActiveGuideTab('definitions');
    setIsMasterTableOpen(true);
    setHighlightedTableRowId(rowId);
    window.setTimeout(() => {
      const rowEl = document.getElementById(`master-table-${rowId}`);
      const tableEl = document.getElementById(`accordion-card-${COMPREHENSIVE_TABLE_ACCORDION_ID}`);
      if (rowEl) {
        rowEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else if (tableEl) {
        tableEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 180);
  };

  useEffect(() => {
    if (!externalNavRequest) return;
    const normalizedTarget =
      externalNavRequest.targetAccordionId === 'metric-0-comprehensive-table'
        ? COMPREHENSIVE_TABLE_ACCORDION_ID
        : externalNavRequest.targetAccordionId;

    if (
      normalizedTarget === COMPREHENSIVE_TABLE_ACCORDION_ID ||
      externalNavRequest.highlightedTableRowId
    ) {
      setActiveGuideTab('definitions');
      setIsMasterTableOpen(true);
      setHighlightedTableRowId(externalNavRequest.highlightedTableRowId || null);
      const timer = window.setTimeout(() => {
        if (externalNavRequest.highlightedTableRowId) {
          const rowEl = document.getElementById(
            `master-table-${externalNavRequest.highlightedTableRowId}`
          );
          if (rowEl) {
            rowEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
          }
        }
        const cardEl = document.getElementById(`accordion-card-${COMPREHENSIVE_TABLE_ACCORDION_ID}`);
        if (cardEl) {
          cardEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 160);
      return () => window.clearTimeout(timer);
    }

    if (normalizedTarget === INFOGRAPHIC_POSTER_ACCORDION_ID) {
      setActiveGuideTab('definitions');
      setIsInfographicPosterOpen(true);
      const timer = window.setTimeout(() => document.getElementById('accordion-card-' + INFOGRAPHIC_POSTER_ACCORDION_ID)?.scrollIntoView(), 120);
      return () => window.clearTimeout(timer);
    }

    if (normalizedTarget === WEEKLY_SAMPLE_ACCORDION_ID) {
      setActiveGuideTab('sample_calculations');
      return;
    }

    setActiveGuideTab('definitions');
    setSearchQuery('');
    setOpenAccordionId(normalizedTarget);
    setHighlightedTableRowId(null);

    const timer = window.setTimeout(() => {
      const cardEl = document.getElementById(`accordion-card-${normalizedTarget}`);
      if (cardEl) {
        cardEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 160);
    return () => window.clearTimeout(timer);
  }, [externalNavRequest]);

  const normalizedQuery = useMemo(() => normalizeSearchText(searchQuery), [searchQuery]);
  const isSearchActive = normalizedQuery.length > 0;

  // Pre-build normalized searchable text index across all sections + Acronym Etymology for each of the 19 metrics
  const searchableMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of METRICS_DEFINITIONS_DATA) {
      const fullText = [item.title, item.categoryBadge, item.codeBadge, item.shortSummary, item.formula, item.meaning,
        ...(METRIC_ACRONYM_ETYMOLOGY_MAP[item.id] || []).map(e => e.symbol + ' ' + e.englishPhrase + ' ' + e.persianMeaning)].join(' ');
      map.set(item.id, normalizeSearchText(fullText));
    }
    return map;
  }, []);

  const filteredMetrics = useMemo(() => {
    if (!isSearchActive) return METRICS_DEFINITIONS_DATA;
    const tokens = normalizedQuery.split(' ').filter(Boolean);
    return METRICS_DEFINITIONS_DATA.filter((item) => {
      const haystack = searchableMap.get(item.id) || '';
      return tokens.every((tk) => haystack.includes(tk));
    });
  }, [isSearchActive, normalizedQuery, searchableMap]);

  // Single-select toggle: opening an item automatically closes any previously open item; clicking the open item closes it
  const toggleAccordion = (id: string) => {
    setOpenAccordionId((prev) => (prev === id ? null : id));
  };

  const collapseAll = () => {
    setOpenAccordionId(null);
  };

  return (
    <div className="space-y-6">

      <div className="mp-hero-violet relative overflow-hidden rounded-[22px] sm:rounded-[24px] text-white px-4 py-4 sm:px-6 sm:py-5 space-y-3.5">
        <div className="relative z-10 flex items-center justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="inline-flex items-center gap-2 text-[15px] sm:text-lg lg:text-xl font-black text-white tracking-tight">
                <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                <span>مرجع رسمی مستندات آموزشی و راهنمای M Planner</span>
              </h1>
              <span className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-white/15 text-white border border-white/20 tabular-nums">
                <span>نسخه {toPersianDigits(APP_VERSION)}</span>
              </span>
            </div>
            <p className="text-[11px] sm:text-xs font-semibold text-white/85">
              از ثبت برنامه تا تفسیر نمره‌ها
            </p>
          </div>
          <BannerIllustration3D primary="insight" secondary="study" size="sm" />
        </div>

        {/* 5 Responsive Pill Tabs (Zero , zero ) */}
        <div
          role="tablist"
          aria-label="تب‌های منوی راهنما"
          className="relative z-10 grid grid-cols-2 md:grid-cols-5 gap-1.5 p-1.5 rounded-2xl lg:rounded-full bg-black/20 border border-white/20"
        >
          {/* Tab 1: راهنما (Default) */}
          <button
            type="button"
            role="tab"
            aria-selected={activeGuideTab === 'user_guide'}
            onClick={() => setActiveGuideTab('user_guide')}
            className={`flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-extrabold transition-colors duration-150 cursor-pointer whitespace-nowrap ${
 activeGuideTab === 'user_guide'
 ? 'bg-white text-slate-900'
 : 'text-white/90 hover:text-white hover:bg-white/10'
 }`}
          >
            <HelpCircle className="w-4 h-4 shrink-0" />
            <span>۱. راهنما</span>
          </button>

          {/* Tab 2: فلسفه طراحی */}
          <button
            type="button"
            role="tab"
            aria-selected={activeGuideTab === 'design_philosophy'}
            onClick={() => setActiveGuideTab('design_philosophy')}
            className={`flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-extrabold transition-colors duration-150 cursor-pointer whitespace-nowrap ${
 activeGuideTab === 'design_philosophy'
 ? 'bg-white text-slate-900'
 : 'text-white/90 hover:text-white hover:bg-white/10'
 }`}
          >
            <GraduationCap className="w-4 h-4 shrink-0" />
            <span>۲. فلسفه طراحی</span>
          </button>

          {/* Tab 4: محاسبات نمونه */}
          <button
            type="button"
            role="tab"
            aria-selected={activeGuideTab === 'sample_calculations'}
            onClick={() => setActiveGuideTab('sample_calculations')}
            className={`flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-extrabold transition-colors duration-150 cursor-pointer whitespace-nowrap ${
 activeGuideTab === 'sample_calculations'
 ? 'bg-white text-slate-900'
 : 'text-white/90 hover:text-white hover:bg-white/10'
 }`}
          >
            <Calculator className="w-4 h-4 shrink-0" />
            <span>۳. محاسبات نمونه</span>
          </button>
          {/* Tab 3: تعریف شاخص‌ها */}
          <button
            type="button"
            role="tab"
            aria-selected={activeGuideTab === 'definitions'}
            onClick={() => setActiveGuideTab('definitions')}
            className={`flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-extrabold transition-colors duration-150 cursor-pointer whitespace-nowrap ${
 activeGuideTab === 'definitions'
 ? 'bg-white text-slate-900'
 : 'text-white/90 hover:text-white hover:bg-white/10'
 }`}
          >
            <BookOpen className="w-4 h-4 shrink-0" />
            <span>۴. تعریف شاخص‌ها</span>
          </button>
          <button role="tab" aria-selected={activeGuideTab==='about'} onClick={()=>setActiveGuideTab('about')} className="rounded-full p-2 text-xs font-black text-white aria-selected:bg-white aria-selected:text-teal-800">۵. درباره برنامه</button>
        </div>
      </div>

      {/* =====================================================================
          TAB 1 (DEFAULT): «راهنما» — Practical Step-by-Step User Guide
      ===================================================================== */}
      {activeGuideTab==='about'&&<section className="mp-card mx-auto rounded-3xl max-w-3xl p-5 space-y-4 text-sm leading-7">
        <h2 className="text-xl font-black">M Planner</h2>
        <p>طراحی و توسعه: اسلام حسن پور (پزشک و مهندس نرم افزار)</p>
        <p>با برنامه‌ای کوچک شروع کن، کار واقعی‌ات را ثبت کن و با بازخورد هر روز، زمان و انرژی‌ات را بهتر مدیریت کن. هدف مارتیا ساختن عادت‌های پایدار، نظم شخصی و پیشرفت تدریجی است.</p>
        <dl className="space-y-2">{[['T','تحقق زمان؛ چقدر از زمان برنامه‌ریزی‌شده را مطالعه کردی؟'],['E','امتیاز آموزشی؛ زمان، تمرین و کیفیت یادگیری را کنار هم می‌سنجد.'],['DS','امتیاز نهایی روز؛ علاوه بر عملکرد آموزشی، مدیریت سرگرمی را هم می‌سنجد.'],['XP','سکه‌های پاداش برای تلاش و فعالیت ثبت‌شده؛ تعداد سکه نشان‌دهندهٔ تسلط علمی نیست.']].map(([key,value])=><div key={key} className="flex gap-3 bg-teal-500/10 p-3 rounded-xl"><dt className="font-black">{key}</dt><dd>{value}</dd></div>)}</dl>
      </section>}
      {activeGuideTab === 'user_guide' && (
        <div className="space-y-6">
          {/* Quick Roadmap Strip: Operational vs Observational Sections */}
          <div className="rounded-3xl border border-indigo-200/80 dark:border-indigo-900/50 bg-gradient-to-l from-indigo-50/80 via-white to-violet-50/50 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/30 p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-sm sm:text-base font-black text-slate-900 dark:text-white">
              <Compass className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span>نقشه راه سریع استفاده از برنامه (از کجا شروع کنم؟)</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              اپلیکیشن به دو دسته بخش‌های <strong>«عملیاتی (ثبت اطلاعات)»</strong> و بخش‌های{' '}
              <strong>«مشاهده‌ای و تحلیلی (کارنامه‌ها)»</strong> تقسیم می‌شود. شما فقط در بخش‌های عملیاتی فعالیت‌های خود را وارد می‌کنید و تمام نمودارها، امتیازها و گزارش‌ها به‌طور خودکار ساخته می‌شوند:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="rounded-2xl bg-white dark:bg-slate-800/90 border border-indigo-200/70 dark:border-slate-700 p-4 space-y-1.5">
                <div className="font-black text-indigo-600 dark:text-indigo-400">
                  گام اول: تعریف درس‌ها (یک‌بار)
                </div>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  از منوی <strong>«سایر ← ایجاد درس»</strong>، کتاب‌های درسی (ریاضی، علوم تجربی، فارسی، عربی، زبان انگلیسی و...) و فصل‌های خود را بررسی یا اضافه کنید.
                </p>
              </div>
              <div className="rounded-2xl bg-white dark:bg-slate-800/90 border border-emerald-200/70 dark:border-slate-700 p-4 space-y-1.5">
                <div className="font-black text-emerald-600 dark:text-emerald-400">
                  گام دوم: برنامه‌ریزی، رعایت اولویت و ثبت عملکرد (روزانه)
                </div>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  در منوی <strong>«برنامه‌ریزی»</strong>، فعالیت‌ها را به ترتیب اولویت (A، B، C) انجام دهید یا در صورت ناتمام ماندن، با دکمه <strong>«انتقال به روز بعد»</strong> به فردا منتقل کنید.
                </p>
              </div>
              <div className="rounded-2xl bg-white dark:bg-slate-800/90 border border-purple-200/70 dark:border-slate-700 p-4 space-y-1.5">
                <div className="font-black text-purple-600 dark:text-purple-400">
                  گام سوم: مشاهده کارنامه، XP و سطح در «عملکرد» و «دروس»
                </div>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  در منوهای <strong>«عملکرد»</strong> و <strong>«دروس»</strong>، سطح ۳۹ مرحله‌ای، تاریخچه ارتقا/تنزل XP و وضعیت پیوستگی هر درس را دنبال کنید.
                </p>
              </div>
            </div>
          </div>

          {/* Detailed Operational Sections Guide */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* ۱. راهنمای بخش برنامه‌ریزی (مهم‌ترین بخش عملیاتی) */}
            <div className="lg:col-span-2 rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div className="w-11 h-11 rounded-2xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <CalendarCheck2 className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                      ۱. منوی «برنامه‌ریزی» (ثبت فعالیت‌ها، کنترل اولویت و انتقال به روز بعد)
                    </h2>
                    <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-lg bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                      بخش عملیاتی و ثبت اطلاعات
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    تمام برنامه‌های مطالعه، استراحت، سرگرمی و گزارش اجرای واقعی آن‌ها در این بخش ثبت می‌شوند.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs leading-relaxed">
                <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70 p-4 space-y-2">
                  <div className="font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Timer className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    <span>الف) تنظیم ظرف زمانی روز</span>
                  </div>
                  <ul className="space-y-1.5 text-slate-600 dark:text-slate-300 list-disc list-inside">
                    <li>
                      در بالای صفحه برنامه‌ریزی، با کلیک روی <strong>«ظرف زمانی روز»</strong> مشخص کنید امروز در مجموع چند ساعت یا دقیقه وقت آزاد برای برنامه‌ریزی دارید (مثلاً ۶ ساعت).
                    </li>
                    <li>
                      نوارهای مقایسه زیر آن به شما نشان می‌دهند چقدر از ظرفیت روز را برنامه‌ریزی کرده‌اید و چقدر در عمل مطالعه داشته‌اید.
                    </li>
                  </ul>
                </div>

                <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70 p-4 space-y-2">
                  <div className="font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                    <PlusCircle className="w-4 h-4 text-amber-500 shrink-0" />
                    <span>ب) ثبت فعالیت و اولویت‌بندی (A، B، C)</span>
                  </div>
                  <ul className="space-y-1.5 text-slate-600 dark:text-slate-300 list-disc list-inside">
                    <li>
                      روی دکمه زردرنگ <strong>«ثبت فعالیت جدید»</strong> کلیک کنید و درس، فصل، نوع مطالعه، زمان پیش‌بینی‌شده و اولویت (از A1 تا C3) را انتخاب نمایید.
                    </li>
                    <li>
                      اولین جابه‌جایی فقط هشدار دارد. از دومین تعویق همان روز، هر بار ۲ امتیاز و در مجموع حداکثر ۶ امتیاز کم می‌شود. کارهای ضروری، موعدهای آینده و تغییر ترتیب موجه معاف‌اند. هنگام ثبت عملکرد، اگر فعالیت اولویت بالاتر (مثلاً گروه A) هنوز انجام نشده باشد، سامانه <strong>«هشدار ترتیب اولویت فعالیت‌ها»</strong> را به شما نمایش می‌دهد.
                    </li>
                  </ul>
                </div>

                <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70 p-4 space-y-2">
                  <div className="font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>ج) ثبت عملکرد، تحلیل درس یا انتقال به روز بعد</span>
                  </div>
                  <ul className="space-y-1.5 text-slate-600 dark:text-slate-300 list-disc list-inside">
                    <li>
                      پس از انجام هر فعالیت، روی کارت کلیک کرده و زمان واقعی، تعداد تست و کیفیت یادگیری (۰ تا ۱۰) را ثبت کنید.
                    </li>
                    <li>
                      روی کارت‌های درسی، با کلیک بر دکمه <strong>«تحلیل درس»</strong> در پایین راست کارت، مستقیماً به گزارش اختصاصی همان درس در منوی <strong>«دروس»</strong> منتقل می‌شوید.
                    </li>
                    <li>
                      اگر فرصت انجام فعالیتی را در روز جاری نداشتید، با دکمه <strong>«انتقال به روز بعد»</strong> آن را با حفظ تمام مشخصات به فردا منتقل کنید.
                    </li>
                  </ul>
                </div>
              </div>
            </div>

            {/* ۲. راهنمای بخش ایجاد درس (در منوی سایر) */}
            <div className="rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-3.5">
              <div className="flex items-center gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5">
                <div className="w-10 h-10 rounded-2xl bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                      ۲. بخش «ایجاد درس» (در زیرمنوی سایر)
                    </h2>
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-lg bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                      بخش عملیاتی
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    تعریف کتاب‌های درسی، تعیین پایه تحصیلی و ثبت فصل‌های هر درس
                  </p>
                </div>
              </div>
              <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300 list-disc list-inside leading-relaxed">
                <li>
                  با کلیک روی منوی <strong>«سایر»</strong> و انتخاب گزینه <strong>«ایجاد درس»</strong> وارد این صفحه می‌شوید.
                </li>
                <li>
                  برای افزودن درس جدید، نام درس (مانند ریاضی، علوم تجربی، فارسی، عربی، زبان انگلیسی)، پایه تحصیلی (هفتم، هشتم یا نهم) و رنگ دلخواه کارت درس را انتخاب کرده و آن را ثبت کنید.
                </li>
                <li>
                  در پایین هر کارت درس، می‌توانید <strong>فصل‌ها، بخش‌ها یا درس‌نامه‌های کتاب</strong> را اضافه کنید تا هنگام ثبت برنامه روزانه، به سرعت از لیست انتخاب شوند.
                </li>
              </ul>
            </div>

            {/* ۳. راهنمای بخش تنظیمات (در منوی سایر) */}
            <div className="rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-3.5">
              <div className="flex items-center gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <Settings className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                      ۳. بخش «تنظیمات» (در زیرمنوی سایر)
                    </h2>
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-lg bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                      پیکربندی و پشتیبان‌گیری
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    مدیریت دسته‌بندی فعالیت‌ها، انواع مطالعه و پشتیبان‌گیری اطلاعات
                  </p>
                </div>
              </div>
              <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300 list-disc list-inside leading-relaxed">
                <li>
                  در این بخش می‌توانید دسته‌بندی‌های فعالیت را در ۳ گروه <strong>«آموزشی و مطالعه»</strong>، <strong>«تفریحی محدودشونده (مانند موبایل و بازی)»</strong> و <strong>«ضروری و استراحت»</strong> تعریف یا ویرایش کنید.
                </li>
                <li>
                  امکان فعال‌سازی <strong>یادآور هوشمند مطالعه</strong>، تهیه <strong>نسخه پشتیبان (Backup)</strong> و بازیابی ایمن اطلاعات (Restore) نیز در این صفحه قرار دارد.
                </li>
              </ul>
            </div>

            {/* ۴. معرفی منوی «عملکرد» (بخش مشاهده‌ای) */}
            <div className="rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-3.5">
              <div className="flex items-center gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <TrendingUp className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                      ۴. منوی «عملکرد» (سطح ۳۹ مرحله‌ای، تاریخچه XP و نمودارها)
                    </h2>
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                      بخش مشاهده‌ای و تحلیلی
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    بررسی خودکار شاخص‌ها، تراز خالص XP، هشدار پسرفت و تاریخچه ارتقا/تنزل
                  </p>
                </div>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                در منوی <strong>«عملکرد»</strong>، سیستم به‌طور خودکار <strong>سطح کل در ۱۳ Level و ۳۹ مرحله</strong>، <strong>امتیاز تجربه خالص (XP مثبت منهای کسر امتیاز وقفه)</strong>، <strong>تاریخچه کامل ارتقا، تنزل و تغییرات XP</strong>، <strong>نمودارهای تحلیلی روزانه، هفتگی، ماهانه و بازه دلخواه</strong> و <strong>توصیه‌های مشاوره‌ای</strong> را به شما نمایش می‌دهد.
              </p>
            </div>

            {/* ۵. معرفی منوی «دروس» (بخش مشاهده‌ای) */}
            <div className="rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-3.5">
              <div className="flex items-center gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5">
                <div className="w-10 h-10 rounded-2xl bg-purple-500/15 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
                  <BarChart3 className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                      ۵. منوی «دروس» (سطح مستقل، وضعیت پیوستگی و نقشه پیشرفت دروس)
                    </h2>
                    <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                      بخش مشاهده‌ای و تحلیلی
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    سطح اختصاصی هر درس، وضعیت استمرار مطالعه، نقشه پلکانی و مقایسه کتاب‌ها
                  </p>
                </div>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                در منوی <strong>«دروس»</strong> می‌توانید برای هر کتاب درسی به‌صورت مستقل <strong>سطح و پله اختصاصی (از Stone تا Black Diamond)</strong>، <strong>وضعیت پیوستگی مطالعه (وضعیت عادی، نیازمند توجه، هشدار جدی، استمرار ضعیف)</strong>، <strong>نوبت‌های ازدست‌رفته و تاریخچه امتیاز درس</strong>، <strong>نقشه پلکانی پیشرفت دروس</strong> و مقایسه نموداری بین ۲ تا ۵ درس را مشاهده کنید.
              </p>
            </div>
          </div>

          {/* Quick Jump Strip to the other 4 specialized tabs */}
          <div className="rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                دسترسی سریع به مستندات علمی و محاسباتی سامانه
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                برای دیدن نمونه یا جزئیات هر شاخص، یکی از بخش‌های زیر را انتخاب کن.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveGuideTab('design_philosophy')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/70 text-indigo-800 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-800 text-xs font-extrabold transition-colors cursor-pointer"
              >
                <GraduationCap className="w-4 h-4 shrink-0" />
                <span>فلسفه طراحی (۱۰ فصل)</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveGuideTab('definitions')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-50 hover:bg-violet-100 dark:bg-violet-950/60 dark:hover:bg-violet-900/70 text-violet-800 dark:text-violet-200 border border-violet-200 dark:border-violet-800 text-xs font-extrabold transition-colors cursor-pointer"
              >
                <BookOpen className="w-4 h-4 shrink-0" />
                <span>تعریف شاخص‌ها (۱۹ شاخص)</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveGuideTab('sample_calculations')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/70 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 text-xs font-extrabold transition-colors cursor-pointer"
              >
                <Calculator className="w-4 h-4 shrink-0" />
                <span>محاسبات نمونه</span>
              </button>

            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 2: «فلسفه طراحی» — Complete 10-Chapter Scientific & Psychological Treatise
      ===================================================================== */}
      {activeGuideTab === 'design_philosophy' && (
        <div className="space-y-6">
          <EvaluationPhilosophyArticle
            onSwitchToDefinitionsTab={() => setActiveGuideTab('definitions')}
            onNavigateToDefinition={jumpToDefinitionAccordion}
          />
        </div>
      )}

      {/* =====================================================================
          TAB 3: «تعریف شاخص‌ها» — Strictly the 19 Indicator Accordions (1..19)
      ===================================================================== */}
      {activeGuideTab === 'definitions' && (
        <>
          <p className="mp-card p-4 text-sm leading-7">برای بررسی یک روز از DS شروع کن. برای پیگیری یک درس، کیفیت و استمرار را کنار هم ببین. جدول و پوستر در انتهای همین بخش‌اند.</p>
          {/* Search & Collapse Control Bar for the 19 Definitions */}
          <div className="mp-card rounded-[24px] p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#8E86AD] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="نام شاخص، نماد یا فرمول"
                className="mp-input w-full rounded-2xl pr-10 pl-10 py-2.5 text-xs sm:text-sm font-bold"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute left-3 top-1/2 -translate-y-1/2 p-1 rounded-lg text-[#8E86AD] hover:text-[#231942] dark:hover:text-white cursor-pointer"
                  title="پاک کردن جستجو"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={collapseAll}
              disabled={!openAccordionId}
              className="mp-btn-surface inline-flex items-center justify-center gap-1.5 rounded-2xl disabled:opacity-50 px-4 py-2.5 text-xs sm:text-sm font-extrabold transition-colors cursor-pointer shrink-0"
            >
              <span>بستن شاخص باز</span>
            </button>
          </div>

          {/* 19 Indicator Accordions (Strictly Items 1 to 19) */}
          {filteredMetrics.length === 0 ? (
            <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-2.5">
              <Search className="w-8 h-8 text-slate-400 mx-auto" />
              <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                شاخصی منطبق با عبارت «{searchQuery}» یافت نشد
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                عبارت دیگری مانند «Time Ratio»، «کیفیت وزنی»، «XP منفی»، «M_depth» یا «DS» را جستجو کنید.
              </p>
            </div>
          ) : (
            <div className="space-y-3.5">
              {filteredMetrics.map((metric) => {
                const isOpen = openAccordionId === metric.id;

                const { Icon: MetricIcon, iconBoxClass } = getMetricIconConfig(metric.id);

                const badgeColorClass =
                  metric.categoryTone === 'indigo'
                    ? 'bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800'
                    : metric.categoryTone === 'amber'
                    ? 'bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                    : metric.categoryTone === 'emerald'
                    ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                    : 'bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800';

                const relatedCoeffs = getCoefficientsForDefinitionId(metric.id);
                const mappedTableRowId = METRIC_DEFINITION_TO_TABLE_ROW_MAP[metric.id];
                const etymologyList = METRIC_ACRONYM_ETYMOLOGY_MAP[metric.id] || [];

                return (
                  <div
                    key={metric.id}
                    id={`accordion-card-${metric.id}`}
                    className="rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden transition-colors duration-150 scroll-mt-20"
                  >
                    {/* Accordion Header — الف) عنوان شاخص */}
                    <button
                      type="button"
                      onClick={() => toggleAccordion(metric.id)}
                      aria-expanded={isOpen}
                      className="w-full flex items-center justify-between gap-3 px-4 sm:px-6 py-4 text-right hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div
                          className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${iconBoxClass}`}
                        >
                          <MetricIcon className="w-5 h-5 stroke-[2.2]" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                              {metric.title}
                            </h2>
                            {etymologyList[0] && (
                              <span
                                dir="ltr"
                                className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/90 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800"
                              >
                                {etymologyList[0].englishPhrase}
                              </span>
                            )}
                            <span
                              className={`text-[10px] font-bold px-2.5 py-0.5 rounded-lg border ${badgeColorClass}`}
                            >
                              حوزهٔ کاربرد · {metric.categoryBadge}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 break-words">
                            {metric.shortSummary}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="hidden sm:inline-block text-xs font-bold text-indigo-600 dark:text-indigo-400">
                          {isOpen ? 'بستن' : 'مشاهده جزئیات کامل'}
                        </span>
                        <div
                          className={`w-8 h-8 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-indigo-600 dark:text-indigo-400 transition-transform duration-200 ${
 isOpen ? 'rotate-180' : ''
 }`}
                        >
                          <ChevronDown className="w-4 h-4" />
                        </div>
                      </div>
                    </button>

                    {/* Accordion Body: Complete Reference Specification + Acronym Etymology */}
                    {isOpen && (
                      <div className="px-4 sm:px-6 pb-3 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs sm:text-sm leading-7 text-justify lg:text-right">
                        <p><span className="font-bold text-indigo-700 dark:text-indigo-300">{metric.formula}</span> · {metric.meaning}</p>
                        {metric.id.startsWith('metric-12-') && <PenaltyRule />}
                        {(mappedTableRowId || (relatedCoeffs.length > 0 && onNavigateToCoefficient)) && (
                          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80 p-3.5 flex flex-wrap items-center justify-between gap-2.5">
                            <div className="flex items-center gap-2 text-xs font-extrabold text-slate-700 dark:text-slate-200">
                              <Link2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                              <span>جزئیات و ضرایب مرتبط</span>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {mappedTableRowId && (
                                <button
                                  type="button"
                                  onClick={() => jumpToTableRow(mappedTableRowId)}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-violet-100/90 hover:bg-violet-200/80 dark:bg-violet-950/80 dark:hover:bg-violet-900/90 text-violet-900 dark:text-violet-200 border border-violet-300 dark:border-violet-700 text-[11px] font-extrabold transition-colors duration-150 cursor-pointer"
                                >
                                  <Table2 className="w-3.5 h-3.5 shrink-0" />
                                  <span>مشاهده در جدول جامع</span>
                                  <ArrowLeft className="w-3 h-3 shrink-0" />
                                </button>
                              )}
                              {onNavigateToCoefficient &&
                                relatedCoeffs.map((coeff) => (
                                  <button
                                    key={coeff.key}
                                    type="button"
                                    onClick={() => onNavigateToCoefficient(coeff.key)}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-100/90 hover:bg-amber-200/80 dark:bg-amber-950/80 dark:hover:bg-amber-900/90 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700 text-[11px] font-extrabold transition-colors duration-150 cursor-pointer"
                                    title={`انتقال به تنظیمات ضریب «${coeff.titleFa}»`}
                                  >
                                    <Sliders className="w-3 h-3 shrink-0" />
                                    <span>تنظیم ضریب {coeff.symbol}</span>
                                    <ArrowLeft className="w-3 h-3 shrink-0" />
                                  </button>
                                ))}
                            </div>
                          </div>
                        )}


                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* =====================================================================
          TAB 4: «محاسبات نمونه» — 1-Week Sample Data Calculations (16..22 Aban 1405)
      ===================================================================== */}
      {activeGuideTab === 'sample_calculations' && (
        <div className="rounded-3xl border-2 border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-4 bg-emerald-50/60 dark:bg-emerald-950/30 border-b border-emerald-200/80 dark:border-emerald-800/80">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-2xl border border-emerald-300 dark:border-emerald-700 bg-gradient-to-br from-emerald-500/25 to-teal-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                <Calculator className="w-5 h-5 stroke-[2.2]" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                    محاسبات داده‌های نمونه یک‌هفته‌ای (۱۶ تا ۲۲ آبان ۱۴۰۵)
                  </h2>
                  <span
                    dir="ltr"
                    className="text-[10px] font-black px-2 py-0.5 rounded-md bg-emerald-900 text-emerald-200"
                  >
                    1405/08/16 .. 22
                  </span>
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-lg border bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-700">
                    گزارش مرجع گام‌به‌گام و راستی‌آزمایی زنده موتور محاسباتی
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  محاسبه عددی و مرحله‌به‌مرحله تمام شاخص‌های روزانه، دروس، امتیاز کل، XP و Level بر اساس داده‌های نمونه یک‌هفته‌ای
                </p>
              </div>
            </div>
          </div>

          <div className="px-4 sm:px-6 pb-6 pt-4 bg-slate-50/50 dark:bg-slate-950/40">
            <WeeklySampleCalculationsReport />
          </div>
        </div>
      )}


      {activeGuideTab === 'definitions' && (
        <div className="space-y-5">

          <div
            id={`accordion-card-${COMPREHENSIVE_TABLE_ACCORDION_ID}`}
            className="rounded-3xl border-2 border-violet-300 dark:border-violet-700 bg-white dark:bg-slate-900 overflow-hidden transition-colors duration-150 scroll-mt-20"
          >
            <button
              type="button"
              onClick={() => setIsMasterTableOpen((prev) => !prev)}
              aria-expanded={isMasterTableOpen}
              className="w-full flex items-center justify-between gap-3 px-4 sm:px-6 py-4 text-right hover:bg-violet-50/50 dark:hover:bg-violet-950/25 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-2xl border border-violet-300 dark:border-violet-700 bg-gradient-to-br from-violet-500/25 to-indigo-500/15 text-violet-700 dark:text-violet-300 flex items-center justify-center shrink-0">
                  <Table2 className="w-5 h-5 stroke-[2.2]" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                      ۱. جدول جامع شاخص‌ها، متغیرها و روابط محاسباتی
                    </h2>
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-lg border bg-violet-100 dark:bg-violet-950/80 text-violet-800 dark:text-violet-200 border-violet-300 dark:border-violet-700">
                      ۷ ستون مرجع کامل + جست‌وجوی یکپارچه
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 break-words">
                    فهرست سلسله‌مراتبی تمام شاخص‌های اصلی، زیرشاخص‌ها، متغیرهای فرمولی، شمارنده‌ها و ضرایب قابل‌تنظیم به همراه نماد، فرمول، عوامل مؤثر، ارتباط با و مثال
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="hidden sm:inline-block text-xs font-bold text-violet-700 dark:text-violet-400">
                  {isMasterTableOpen ? 'بستن جدول جامع' : 'باز کردن جدول جامع'}
                </span>
                <div
                  className={`w-8 h-8 rounded-xl bg-violet-50 dark:bg-violet-950 border border-violet-200 dark:border-violet-800 flex items-center justify-center text-violet-700 dark:text-violet-300 transition-transform duration-200 ${
 isMasterTableOpen ? 'rotate-180' : ''
 }`}
                >
                  <ChevronDown className="w-4 h-4" />
                </div>
              </div>
            </button>

            {isMasterTableOpen && (
              <div className="px-3 sm:px-5 pb-6 pt-4 border-t border-violet-200/80 dark:border-violet-800/80 bg-slate-50/50 dark:bg-slate-950/40">
                <ComprehensiveMetricsTable
                  highlightedRowId={highlightedTableRowId}
                  onNavigateToDefinition={jumpToDefinitionAccordion}
                  onNavigateToCoefficient={onNavigateToCoefficient}
                />
              </div>
            )}
          </div>

          {/* SECTION 2 OF TAB 5: پوستر اینفوگرافیک معماری شاخص‌ها */}
          <div
            id={`accordion-card-${INFOGRAPHIC_POSTER_ACCORDION_ID}`}
            className="rounded-3xl border-2 border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-900 overflow-hidden transition-colors duration-150 scroll-mt-20"
          >
            <button
              type="button"
              onClick={() => setIsInfographicPosterOpen((prev) => !prev)}
              aria-expanded={isInfographicPosterOpen}
              className="w-full flex items-center justify-between gap-3 px-4 sm:px-6 py-4 text-right hover:bg-indigo-50/50 dark:hover:bg-indigo-950/25 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-2xl border border-indigo-300 dark:border-indigo-700 bg-gradient-to-br from-indigo-500/25 to-violet-500/15 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0">
                  <Layers className="w-5 h-5 stroke-[2.2]" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                      ۲. پوستر اینفوگرافیک معماری شاخص‌ها، ضرایب و ارتباطات (در یک نگاه)
                    </h2>
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-lg border bg-indigo-100 dark:bg-indigo-950/80 text-indigo-800 dark:text-indigo-200 border-indigo-300 dark:border-indigo-700">
                      قابل دانلود (HTML)، چاپ (PDF) و نمایش اعداد نمونه یک‌هفته‌ای
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 break-words">
                    نقشه کامل ۴ مسیر محاسباتی به همراه عبارت‌های کامل انگلیسی، منشأ حروف اختصاری، فرمول‌ها و اعداد واقعی نمونه
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="hidden sm:inline-block text-xs font-bold text-indigo-700 dark:text-indigo-400">
                  {isInfographicPosterOpen ? 'بستن پوستر' : 'باز کردن پوستر اینفوگرافیک'}
                </span>
                <div
                  className={`w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950 border border-indigo-200 dark:border-indigo-800 flex items-center justify-center text-indigo-700 dark:text-indigo-300 transition-transform duration-200 ${
 isInfographicPosterOpen ? 'rotate-180' : ''
 }`}
                >
                  <ChevronDown className="w-4 h-4" />
                </div>
              </div>
            </button>

            {isInfographicPosterOpen && (
              <div className="px-4 sm:px-6 pb-6 pt-4 border-t border-indigo-200/80 dark:border-indigo-800/80 bg-slate-50/50 dark:bg-slate-950/40">
                <MetricsInfographicPoster />
              </div>
            )}
          </div>
          <MetricMap />
        </div>
      )}
    </div>
  );
};

