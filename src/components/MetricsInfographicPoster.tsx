import React, { useState } from 'react';
import {
  ArrowDown,
  Download,
  Printer,
  Eye,
  Scale,
  CheckCircle2,
  Trophy,
  BookOpen,
} from 'lucide-react';

import { getAllGlobalStages, getAllSubjectStages, calculateEducationalCompositeScoreE, calculateFinalDailyScoreS } from '../utils/analyticsEngine';
import { getAnalyticsCoefficients, ANALYTICS_COEFFICIENTS_CHANGED_EVENT } from '../utils/analyticsCoefficients';
import { toPersianDigits } from '../utils/jalali';

const globalStages = getAllGlobalStages();
const subjectStages = getAllSubjectStages();
const COMPLETE_13_LEVELS_39_STAGES_DATA = globalStages.filter(stage => stage.stepNumber === 1).map(stage => {
  const format = (steps: typeof globalStages) => steps.filter(s => s.levelNumber === stage.levelNumber)
    .map(s => 'پلهٔ ' + toPersianDigits(s.stageNumber) + ' · ' + toPersianDigits(s.minXp) + ' XP');
  return { levelLabel: stage.levelNameEn, honoraryTitle: stage.honoraryTitle, globalSteps: format(globalStages), subjectSteps: format(subjectStages) };
});

function subscribe(refresh: () => void) {
  window.addEventListener(ANALYTICS_COEFFICIENTS_CHANGED_EVENT, refresh);
  return () => window.removeEventListener(ANALYTICS_COEFFICIENTS_CHANGED_EVENT, refresh);
}

export const MetricsInfographicPoster: React.FC = () => {
  const [showSampleNumbers, setShowSampleNumbers] = useState<boolean>(true);
  const c = React.useSyncExternalStore(subscribe, getAnalyticsCoefficients);
  const exampleE = calculateEducationalCompositeScoreE(85, 90, 80, true);
  const exampleDS = calculateFinalDailyScoreS(exampleE, 80);
  const fa = toPersianDigits;

  const handlePrintPoster = () => {
    window.print();
  };

  const handleDownloadStandalonePoster = () => {
    const posterEl = document.getElementById('martia-metrics-infographic-poster');
    if (!posterEl) return;

    const htmlContent = `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>پوستر اینفوگرافیک جامع شاخص‌ها و فرمول‌های Martia Planner</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/Vazirmatn-font-face.css" rel="stylesheet" type="text/css" />
  <style>
    body { font-family: 'Vazirmatn', system-ui, -apple-system, sans-serif; background: #0f172a; color: #f8fafc; padding: 24px; }
    @media print { body { background: #ffffff; color: #0f172a; padding: 0; } }
  </style>
</head>
<body>
  <div class="max-w-7xl mx-auto">
    ${posterEl.innerHTML}
  </div>
</body>
</html>`;

    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'MartiaPlanner-Metrics-Infographic-Poster.html';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4" dir="rtl">
      {/* Poster Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-100 dark:bg-slate-800/80 p-3 rounded-2xl border border-slate-200 dark:border-slate-700">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSampleNumbers((prev) => !prev)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
 showSampleNumbers
 ? 'bg-indigo-600 text-white '
 : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700'
 }`}
          >
            <Eye className="w-4 h-4" />
            <span>
              {showSampleNumbers
                ? 'نمایش اعداد نمونه یک‌هفته‌ای روی پوستر: روشن'
                : 'نمایش اعداد نمونه یک‌هفته‌ای روی پوستر: خاموش'}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadStandalonePoster}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>دانلود فایل پوستر (HTML)</span>
          </button>
          <button
            type="button"
            onClick={handlePrintPoster}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 text-xs font-extrabold transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>چاپ / PDF</span>
          </button>
        </div>
      </div>

      {/* =====================================================================
          MAIN INFOGRAPHIC POSTER CANVAS
         ===================================================================== */}
      <div
        id="martia-metrics-infographic-poster"
        className="rounded-3xl bg-slate-950 text-slate-100 p-5 sm:p-8 border border-slate-800 space-y-8"
      >
        {/* POSTER HEADER */}
        <div className="border-b border-slate-800 pb-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="text-xs font-bold text-indigo-400 tracking-wide">
              نقشه معماری محاسبات، وزن‌ها، ضرایب، آستانه‌های ۳۹ مرحله‌ای و ارتباط شاخص‌ها در یک نگاه
            </div>
            <h2 className="text-xl sm:text-2xl lg:text-3xl font-black text-white">
              پوستر اینفوگرافیک جامع شاخص‌ها و فرمول‌های Martia Planner
            </h2>
            <p className="text-xs sm:text-sm text-slate-400">
              از لحظه ثبت یک فعالیت روزانه تا محاسبه امتیاز نهایی روز (DS)، شاخص F_d، تراز XP، ضریب عمق یادگیری (M_depth) و سطح ۳۹ پله‌ای کل و دروس
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 shrink-0 text-center">
            <div className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2">
              <div className="text-[11px] text-slate-400">مؤلفه‌های پایه</div>
              <div className="text-sm font-black text-indigo-400 tabular-nums" dir="ltr">
                T · Q · L · C
              </div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2">
              <div className="text-[11px] text-slate-400">امتیازهای ترکیبی</div>
              <div className="text-sm font-black text-emerald-400 tabular-nums" dir="ltr">
                E (80%) + C (20%)
              </div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2">
              <div className="text-[11px] text-slate-400">مقیاس XP و F_d</div>
              <div className="text-sm font-black text-amber-400 tabular-nums">
                ۵ منبع + جریمه وقفه
              </div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2">
              <div className="text-[11px] text-slate-400">سیستم ارتقا</div>
              <div className="text-sm font-black text-purple-400 tabular-nums">
                ۱۳ سطح × ۳ پله = ۳۹
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-4 text-sm leading-7">
          <h3 className="font-black text-indigo-200">۱ · مسیر نمرهٔ روز با وزن‌های فعلی</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {([['زمان T', c.studyTimeWeightPct, 85], ['تمرین Q', c.exercisesWeightPct, 90], ['کیفیت L', c.learningQualityWeightPct, 80]] as const).map(([label,w,n]) =>
              <div key={label} className="rounded-2xl bg-indigo-500/15 p-4 text-center"><strong>{label}</strong> · وزن {fa(w)}
                {showSampleNumbers && <p className="text-amber-300">نمونه {fa(n)}</p>}
              </div>)}
          </div>
          <ArrowDown className="mx-auto text-slate-400" />
          <div className="rounded-2xl bg-cyan-500/10 p-4 text-center">
            امتیاز آموزشی E · میانگین وزنی داده‌های موجود
            {showSampleNumbers && <b className="block text-amber-300">{fa(exampleE ?? '—')} از ۱۰۰</b>}
          </div>
          <ArrowDown className="mx-auto text-slate-400" />
          <div className="rounded-2xl bg-emerald-500/10 p-4 text-center">
            نمرهٔ روز DS · وزن آموزش {fa(c.educationalCompositeWeightPct)} و کنترل سرگرمی {fa(c.restrictedControlWeightPct)}
            {showSampleNumbers && <b className="block text-amber-300">با کنترل سرگرمی ۸۰، نمرهٔ روز {fa(exampleDS ?? '—')} از ۱۰۰</b>}
          </div>
          <div className="grid lg:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-amber-400/30 p-4 space-y-2">
              <h3 className="font-black text-amber-300">۲ · سکهٔ کل</h3>
              <p>کار کامل × {fa(c.xpCompletedActivity)} + کار ناقص × {fa(c.xpPartialActivity)} + دقیقهٔ مطالعه ÷ {fa(c.xpStudyMinutesDivisor)} + تمرین × {fa(c.xpExerciseUnit)} + مجموع کیفیت جلسه‌های دارای زمان × {fa(c.xpQualityPointMultiplier)}</p>
              <p>جریمهٔ روز ازدست‌رفته از پایه، تکرار و سهم انجام‌نشده به دست می‌آید. موجودی از صفر کمتر نمی‌شود.</p>
            </div>
            <div className="rounded-2xl border border-cyan-400/30 p-4 space-y-2">
              <h3 className="font-black text-cyan-300">۳ · سکهٔ درس</h3>
              <p>کیفیت، امتیاز درس، تکمیل و استمرار ← برآورد تسلط ← ضریب عمق</p>
              <p>پاداش هر روز فعال {fa(c.xpSubjectActiveDayBonus)} سکه به تلاش خام اضافه می‌کند. تلاش در عمق و در روز کم‌کیفیت در {fa(c.subjectShallowQualityPenaltyFactor)} ضرب می‌شود. جریمهٔ درس جداست.</p>
            </div>
          </div>
        </div>
        {/* =====================================================================
            COMPLETE 13-LEVEL / 39-STAGE THRESHOLD TABLES (GLOBAL & SUBJECT)
           ===================================================================== */}
        <div className="space-y-4 pt-4 border-t border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
              <span>جدول مرجع کامل ۱۳ سطح اصلی و ۳۹ مرحله (آستانه‌های XP سطح کل و سطح اختصاصی هر درس)</span>
            </h3>
            <span className="text-xs text-slate-400">
              مقایسه هم‌زمان آستانه‌های ۳۹ مرحله در «سطح کل دانش‌آموز (۰ تا ۱۵٬۰۰۰ XP)» و «سطح اختصاصی هر درس (۰ تا ۲٬۰۰۰ XP)»
            </span>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/90">
            <table className="w-full text-right text-xs tabular-nums">
              <thead className="bg-slate-950 text-slate-200 font-extrabold border-b border-slate-800">
                <tr>
                  <th className="px-3 py-2.5">سطح اصلی (Level 1..13) و لقب افتخاری</th>
                  <th className="px-3 py-2.5 text-amber-300">پله ۱ کل (ساده)</th>
                  <th className="px-3 py-2.5 text-amber-300">پله ۲ کل (Plus +)</th>
                  <th className="px-3 py-2.5 text-amber-300 border-l border-slate-800">پله ۳ کل (Star ★)</th>
                  <th className="px-3 py-2.5 text-emerald-300">پله ۱ درس (ساده)</th>
                  <th className="px-3 py-2.5 text-emerald-300">پله ۲ درس (Plus +)</th>
                  <th className="px-3 py-2.5 text-emerald-300">پله ۳ درس (Star ★)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {COMPLETE_13_LEVELS_39_STAGES_DATA.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-800/50 transition-colors">
                    <td className="px-3 py-2 font-black text-white whitespace-nowrap">
                      <span>{row.levelLabel}</span>
                      <span className="text-[10px] font-normal text-slate-400 mr-1.5">
                        ({row.honoraryTitle})
                      </span>
                    </td>
                    <td className="px-3 py-2 text-amber-100 whitespace-nowrap">{row.globalSteps[0]}</td>
                    <td className="px-3 py-2 text-amber-200 whitespace-nowrap">{row.globalSteps[1]}</td>
                    <td className="px-3 py-2 font-bold text-amber-300 border-l border-slate-800 whitespace-nowrap">
                      {row.globalSteps[2]}
                    </td>
                    <td className="px-3 py-2 text-emerald-100 whitespace-nowrap">{row.subjectSteps[0]}</td>
                    <td className="px-3 py-2 text-emerald-200 whitespace-nowrap">{row.subjectSteps[1]}</td>
                    <td className="px-3 py-2 font-bold text-emerald-300 whitespace-nowrap">
                      {row.subjectSteps[2]}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* =====================================================================
            FLOW 4: DAILY TIME BUDGET, VELOCITY & ANTI-CHEAT RULES
           ===================================================================== */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-4 border-t border-slate-800">
          {/* Card 1: Daily Time Budget B_day */}
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-2">
            <div className="text-xs sm:text-sm font-black text-teal-400 flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 shrink-0" />
              <span>۴-الف) ظرف زمانی روزانه (B_day: Daily Time Budget)</span>
            </div>
            <div
              dir="ltr"
              className="bg-slate-950 rounded-xl p-2.5 font-mono text-[11px] text-teal-300 border border-slate-800"
            >
              StudyShare% = round((actualStudy / B_day) × 100, 1)
              <br />
              FreeTime = max(0, B_day - (Study + Restricted + Essential))
            </div>
            <p className="text-xs text-slate-400 leading-6">
              فعالیت‌های روز به ۳ گروه <strong>آموزشی</strong>، <strong>محدودشونده (سرگرمی)</strong> و <strong>ضروری (ورزش/استراحت بدون نمره منفی)</strong> تقسیم شده و سهم هر یک از کل ظرف روز (<code dir="ltr">B_day</code>: <strong>B</strong>udget of <strong>day</strong>) محاسبه می‌شود.
            </p>
          </div>

          {/* Card 2: XP Velocity & Alignment */}
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-2">
            <div className="text-xs sm:text-sm font-black text-cyan-400">
              ۴-ب) سرعت کسب XP (Rate_7d,eff &amp; ETA)
            </div>
            <div
              dir="ltr"
              className="bg-slate-950 rounded-xl p-2.5 font-mono text-[11px] text-cyan-300 border border-slate-800"
            >
                pace = max(rate7_eff, rate14, round1(0.75 × todayXP))
                <br />ETA = ceil(remaining ÷ pace)
              </div>
              <p className="text-xs text-slate-400 leading-6">
                تخمین صعود به پلهٔ بعد به سرعت مثبت نیاز دارد و با ثبت فعالیت تازه تغییر می‌کند.
            </p>
          </div>

          {/* Card 3: Golden Rules & Anti-Cheat */}
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-2">
            <div className="text-xs sm:text-sm font-black text-amber-400">
              ۴-ج) قوانین طلایی حفاظت از دقت محاسبات
            </div>
            <ul className="text-xs text-slate-300 space-y-1.5 leading-6 list-disc list-inside">
              <li>
                <strong>قفل پیش‌بینی اولیه (<code dir="ltr">initial_predicted_minutes</code>):</strong> ویرایش بعدی زمان پیش‌بینی، مخرج فرمول پایبندی را تغییر نمی‌دهد.
              </li>
              <li>
                  نسبت زمانی کارت ممکن است از صد درصد عبور کند. شاخص زمان روزانه تا صد محاسبه می‌شود.
              </li>
            </ul>
          </div>
        </div>


      </div>
    </div>
  );
};
