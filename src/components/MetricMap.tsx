import React, { useState, useSyncExternalStore } from 'react';
import {
  getAnalyticsCoefficients,
  ANALYTICS_COEFFICIENTS_CHANGED_EVENT as event,
} from '../utils/analyticsCoefficients';
import { toPersianDigits as fa } from '../utils/jalali';

function subscribe(refresh: () => void) {
  window.addEventListener(event, refresh);
  return () => window.removeEventListener(event, refresh);
}
function useSettings() {
  return useSyncExternalStore(subscribe, getAnalyticsCoefficients, getAnalyticsCoefficients);
}

export function PenaltyRule() {
  const c = useSettings();
  return (
    <p className="rounded-xl bg-amber-500/10 px-3">
      {fa(
        `روز مؤثر یعنی تحقق دست‌کم ${c.effectiveDayFulfillmentThresholdPct}٪ برنامه، یا حداقل ${c.effectiveDayMinStudyMinutes} دقیقه با یک کار درسی کامل یا ناقص دارای تلاش و کیفیت ثبت‌نشده یا حداقل ${c.effectiveDayMinQualityScore} از ده. پایه برابر ${c.globalBasePenaltyRatePct}٪ میانگین پاداش مثبت روزهای مؤثر قبلی (بدون سابقه، میانگین ${c.globalFallbackAvgDailyXp}) در محدودهٔ ${c.globalBasePenaltyMinXp} تا ${c.globalBasePenaltyMaxXp} است. ضریب تکرار از یک شروع می‌شود و هر بار ${c.globalStreakEscalationStep} تا سقف ${c.globalStreakEscalationCap} بیشتر می‌شود.`,
      )}
    </p>
  );
}

type Node = [title: string, rule: string, inputs: Record<string, string>];
export function metricGraph(c: ReturnType<typeof getAnalyticsCoefficients>): Record<string, Node> {
  const w = (n: number) => 'وزن ' + n;
  const reward = {
    tasks: 'کامل × ' + c.xpCompletedActivity + '، ناقص × ' + c.xpPartialActivity,
    minutes: 'تقسیم بر ' + c.xpStudyMinutesDivisor,
    count: 'هر مورد × ' + c.xpExerciseUnit,
    quality: 'جمع نمرات × ' + c.xpQualityPointMultiplier,
  };
  const edu = { T: w(c.studyTimeWeightPct), Q: w(c.exercisesWeightPct), L: w(c.learningQualityWeightPct) };
  const mean = 'جمع حاصل‌ضرب‌ها تقسیم بر مجموع وزن‌های معتبر و گرد کردن به عدد صحیح';
  return {
    minutes: ['دقیقهٔ مطالعه', 'زمان واقعی ثبت‌شده برای درس‌ها', {}],
    target: [
      'هدف زمان',
      'مجموع زمان اولیهٔ برنامه‌ها. برای روز دارای برنامه با مجموع صفر، هدف روز جایگزین می‌شود.',
      { plan: 'جمع در دامنه' },
    ],
    count: ['تعداد تمرین', 'تعداد انجام‌شده، مستقل از درستی پاسخ', {}],
    goal: ['هدف تمرین', 'تعداد هدف در دامنهٔ محاسبه', {}],
    quality: ['کیفیت جلسه', 'نمرهٔ جلسهٔ دارای زمان از ده', {}],
    tasks: [
      'وضعیت کار',
      'کامل یا ناقص. برای درس، زمان یا تمرین مثبت لازم است. سرگرمی محدود پاداش ندارد.',
      {},
    ],
    T: [
      'تحقق زمان (T)',
      'درصد تحقق با سقف صد و گرد کردن به عدد صحیح',
      { minutes: 'صورت × ۱۰۰', target: 'مخرج مثبت' },
    ],
    Q: [
      'تحقق تمرین (Q)',
      'درصد تحقق با سقف صد. بدون هدف معتبر حذف می‌شود.',
      { count: 'صورت × ۱۰۰', goal: 'مخرج مثبت' },
    ],
    Qw: [
      'کیفیت وزنی (Q_w)',
      'جمع نمره × زمان تقسیم بر زمان نمره‌دار. نمایش با یک اعشار.',
      { minutes: 'وزن جلسه', quality: 'مقدار جلسه' },
    ],
    L: ['امتیاز کیفیت (L)', 'میانگین خام در ده ضرب و گرد می‌شود.', { Qw: 'پیش از گرد کردن × ۱۰' }],
    E: ['آموزش روز (E)', mean + ' برای داده‌های روز', edu],
    Es: ['آموزش درس (E_s)', mean + ' برای داده‌های همان درس در کل بازه', edu],
    limit: ['سقف سرگرمی', 'زمان مجاز و ضریب اثر دسته', {}],
    used: ['مصرف سرگرمی', 'دقیقه‌های واقعی هر فعالیت محدود', {}],
    Ci: [
      'کنترل هر فعالیت (Ci)',
      'در سقف مجاز صد، با مصرف بیش از سقف درصد سقف به مصرف، گرد به عدد صحیح. دو صفر حذف می‌شوند.',
      { limit: 'صورت × ۱۰۰', used: 'مخرج' },
    ],
    C: [
      'کنترل سرگرمی (C)',
      mean,
      { Ci: 'نمرهٔ فعالیت', limit: 'زمان مجاز × ضریب اثر', used: 'جایگزین زمان مجاز صفر' },
    ],
    DS: [
      'نمرهٔ روز (DS)',
      mean + '، بدون آموزش خالی و بدون کنترل برابر آموزش',
      { E: w(c.educationalCompositeWeightPct), C: w(c.restrictedControlWeightPct) },
    ],
    period: ['عملکرد بازه (S_period)', 'میانگین حسابی روزهای معتبر با یک رقم اعشار', { DS: 'هر روز یک رأی' }],
    budget: ['ظرفیت روز (B_day)', 'دقایق در دسترس ثبت‌شده', {}],
    share: ['سهم مطالعه از روز', 'درصد با یک رقم اعشار', { minutes: 'صورت × ۱۰۰', budget: 'مخرج مثبت' }],
    subjectTime: ['زمان یک درس', 'جمع زمان واقعی همان درس', { minutes: 'فیلتر درس' }],
    subjectShare: [
      'سهم درس (Share)',
      'درصد با یک رقم اعشار',
      { subjectTime: 'صورت × ۱۰۰', minutes: 'کل زمان بازه' },
    ],
    plan: ['زمان پیش‌بینی', 'زمان اولیه و در نبود آن زمان پیش‌بینی فعلی', {}],
    variance: ['انحراف زمانی', 'زمان واقعی منهای پیش‌بینی اولیه', { minutes: 'مثبت', plan: 'منفی' }],
    TR: [
      'تحقق زمان برنامه (TR)',
      'حداکثر یک. با پیش‌بینی صفر، برای زمان مثبت یک و در غیر این صورت صفر',
      { minutes: 'صورت', plan: 'مخرج' },
    ],
    CR: [
      'نسبت تکمیل (CR)',
      'تعداد کامل به‌علاوهٔ سهم ناقص تقسیم بر همهٔ برنامه‌های درسی دامنه',
      { tasks: 'ناقص × ' + c.partialTaskCreditFactor },
    ],
    F: [
      'تحقق برنامه (F_d)',
      'میانگین وزنی با دو اعشار، برای روز یا همان درس در روز',
      { TR: w(c.dailyFulfillmentTimeWeightPct), CR: w(c.dailyFulfillmentTaskWeightPct) },
    ],
    active: [
      'روز مؤثر',
      'تحقق کافی یا حداقل زمان همراه کار کامل یا ناقص و کیفیت قابل قبول یا ثبت‌نشده',
      {
        F: 'حداقل ' + c.effectiveDayFulfillmentThresholdPct + '٪',
        minutes: 'حداقل ' + c.effectiveDayMinStudyMinutes,
        tasks: 'حداقل یک کار درسی',
        Qw: 'حداقل ' + c.effectiveDayMinQualityScore + ' یا خالی',
      },
    ],
    XP: ['پاداش روز (XP)', 'جمع پنج بخش پس از گرد کردن جداگانه تا صدم. فقط کارهای واجد شرایط.', reward],
    base: [
      'پایهٔ کسر (B)',
      `میانگین پاداش مثبت روزهای مؤثر قبلی یا ${c.globalFallbackAvgDailyXp} در نبود سابقه. پایه بین ${c.globalBasePenaltyMinXp} و ${c.globalBasePenaltyMaxXp} با دو اعشار.`,
      { XP: 'میانگین × ' + c.globalBasePenaltyRatePct + '٪', active: 'انتخاب سابقه' },
    ],
    streak: [
      'ضریب وقفه (r_d)',
      `یک به‌علاوهٔ ${c.globalStreakEscalationStep} برای هر وقفه پس از اولی، حداکثر ${c.globalStreakEscalationCap}. روز بی‌برنامه بی‌اثر است.`,
      { active: 'روز مؤثر ← شروع مجدد' },
    ],
    penalty: [
      'کسر روز (P_d)',
      'فقط روز درسی گذشته و غیرمؤثر. حاصل‌ضرب با دو اعشار تا سقف موجودی پس از پاداش.',
      { base: 'پایه', streak: 'ضرب در ضریب', F: 'ضرب در یک منهای تحقق', active: 'معافیت' },
    ],
    delta: [
      'خالص روز',
      'پاداش منهای کسر واقعی همان روز. این تغییر می‌تواند منفی باشد.',
      { XP: 'افزایش', penalty: 'کاهش' },
    ],
    net: ['موجودی کل (XP_net)', 'موجودی قبلی به اضافهٔ خالص روز، حداقل صفر', { delta: 'جمع تجمعی' }],
    stage: [
      'پلهٔ کل (Stage)',
      'بالاترین آستانهٔ طی‌شده از ۳۹ پله. فاصله از ابتدا تقسیم بر پهنای پله، در پلهٔ آخر صد درصد.',
      { net: 'مقایسه با آستانه‌ها' },
    ],
    days: [
      'روزهای فعال درس',
      'تعداد تاریخ‌های متمایز با زمان یا تمرین مثبت',
      { subjectTime: 'زمان مثبت', count: 'تمرین همان درس' },
    ],
    mastery: [
      'تسلط تخمینی (Mastery)',
      `میانگین وزنی نسبت‌ها در همان درس. جایگزین کیفیت غایب ۰٫۵۵ و آموزش غایب ۰٫۵ است. استمرار حداکثر یک است.`,
      {
        Qw: '÷ ۱۰ · ' + w(c.subjectMasteryQualityWeightPct),
        Es: '÷ ۱۰۰ · ' + w(c.subjectMasteryEduWeightPct),
        CR: w(c.subjectMasteryTaskWeightPct),
        days: '÷ ' + c.subjectConsistencyMaxDaysCap + ' · ' + w(c.subjectMasteryConsistencyWeightPct),
      },
    ],
    depth: [
      'ضریب عمق (M-Depth)',
      'با تلاش مثبت، پایهٔ ' +
        c.subjectDepthBaseIntercept +
        ' به‌علاوهٔ سهم تسلط، گرد تا صدم. بدون تلاش ضریب ۰٫۵ است.',
      { mastery: 'ضرب در ' + c.subjectDepthSlope },
    ],
    raw: [
      'تلاش روز درس',
      'جمع اجزای پاداش همان درس پیش از اعمال ضریب عمق و گرد کردن',
      { ...reward, days: 'روز فعال + ' + c.xpSubjectActiveDayBonus },
    ],
    gain: [
      'پاداش درس',
      'حاصل‌ضرب روزانه تا صدم. کیفیت خام وزنی روز اگر ثبت نشده یا کافی باشد ضریب یک دارد.',
      {
        raw: 'تلاش خام',
        depth: 'ضرب در عمق',
        Qw: 'زیر ' + c.effectiveDayMinQualityScore + ' × ' + c.subjectShallowQualityPenaltyFactor,
      },
    ],
    session: [
      'نوبت مؤثر درس',
      'کیفیت خام کافی یا خالی الزامی است. تحقق کافی یا حداقل زمان با کار کامل یا ناقص لازم است.',
      {
        F: 'حداقل ' + c.effectiveDayFulfillmentThresholdPct + '٪',
        minutes: 'درس ≥ ' + c.subjectEffectiveMinStudyMinutes,
        tasks: 'حداقل یک کار',
        Qw: 'حداقل ' + c.effectiveDayMinQualityScore + ' یا خالی',
      },
    ],
    loss: [
      'کسر درس',
      `میانگین پاداش مثبت نوبت‌های مؤثر قبلی یا ۶٫۵، ضرب در نرخ و محدود به ${c.subjectBasePenaltyMinXp} تا ${c.subjectBasePenaltyMaxXp}. ضریب از یک با گام ${c.subjectStreakEscalationStep} تا ${c.subjectStreakEscalationCap}. کسر تا سقف موجودی همان درس.`,
      {
        gain: 'میانگین × ' + c.subjectBasePenaltyRatePct + '٪',
        session: 'وقفه‌های متوالی گذشته',
        F: 'ضرب در سهم انجام‌نشده',
      },
    ],
    balance: [
      'موجودی درس',
      'جمع خالص روزها با کف صفر و آستانه‌های اختصاصی درس',
      { gain: 'افزایش', loss: 'کاهش' },
    ],
    continuity: [
      'استمرار درس',
      `یک، دو و سه وقفهٔ متوالی به‌ترتیب توجه، هشدار و استمرار ضعیف. فاصلهٔ بیش از ${c.subjectAttentionDaysThreshold} روز برای توجه و بیش از ${c.subjectCriticalDaysThreshold} روز با حداقل دو تاریخ برنامه برای وضعیت بحرانی.`,
      { session: 'وقفه و آخرین تاریخ مؤثر', balance: 'تنزل پله ← هشدار' },
    ],
    rate: [
      'سرعت مؤثر (Rate)',
      'میانگین وزنی سه نرخ هفته. خالص غیرمثبت صفر است. جزء پیرایش‌شده میانگین پنج مقدار میانی خالص روزانه با کف صفر است.',
      {
        calendar: w(c.velocityCalendarWeightPct),
        account: w(c.velocityAccountableWeightPct),
        trim: w(c.velocityTrimmedWeightPct),
      },
    ],
    calendar: [
      'سرعت تقویمی',
      'خالص غیرمنفی بازه تقسیم بر ۷، ۱۴ یا ۳۰ روز، با یک اعشار',
      { delta: 'جمع بازه' },
    ],
    responsibility: [
      'روزهای مسئولیت',
      'روزهای فعال و وقفه‌های هفته. فعالیت ثبت‌شده بدون کسر، فعال محسوب می‌شود. در غیر این صورت روز درسی گذشته وقفه است.',
      { tasks: 'کار واجد پاداش', minutes: 'مطالعهٔ مثبت', count: 'تمرین مثبت', penalty: 'کسر واقعی' },
    ],
    account: [
      'سرعت روزهای مسئولیت',
      'خالص غیرمنفی هفته تقسیم بر تعداد روزهای فعال و وقفه‌های ثبت‌شده، مخرج حداقل یک',
      { delta: 'جمع هفته', responsibility: 'مخرج' },
    ],
    trim: [
      'میانگین پیرایش‌شده',
      'پس از حذف دو مقدار انتهایی، جمع پنج روز تقسیم بر پنج',
      { delta: 'روزانه با کف صفر' },
    ],
    trend: [
      'روند (Trend)',
      'درصد تغییر نرخ دو هفته با مخرج حداقل سه روز مسئولیت برای هر هفتهٔ فعال، محدود به منفی ۱۰۰ تا ۲۵۰ درصد. بدون هفتهٔ فعال قبلی یا با خالص قبلی زیر ۵ درصد رشد گزارش نمی‌شود.',
      { account: 'مخرج تعدیل‌شده', penalty: 'تفسیر افت' },
    ],
    eduShare: [
      'سهم آموزشی سکه‌ها',
      'درصد پاداش کارهای درسی از کل پاداش هفته، گرد به عدد صحیح. در نبود پاداش، مقدار جایگزین صد است.',
      { XP: 'درسی ÷ کل × ۱۰۰' },
    ],
    alignment: [
      'هم‌راستایی یادگیری و سکه',
      'با روز فعال و امتیاز آموزشی معتبر، از ۱۵ سکهٔ ناخالص به بالا، کیفیت زیر ۶٫۵، آموزش زیر ۶۸ یا سهم آموزشی زیر ۵۵٪ هشدار می‌دهد. سپس افت روند همراه آموزش زیر ۷۵ یا کسر سکه بررسی می‌شود. با آموزش حداقل ۷۸، کیفیت خالی یا حداقل ۷٫۵ و کمتر از چهار روز فعال، پیام کیفیت خوب با حجم کم نمایش داده می‌شود.',
      {
        eduShare: 'سهم آموزشی',
        XP: 'ناخالص هفت روز',
        E: 'میانگین روزهای معتبر',
        Qw: 'میانگین روزهای نمره‌دار',
        trend: 'بررسی افت',
        penalty: 'کسر هفته',
        responsibility: 'تعداد روزهای فعال',
      },
    ],
    eta: [
      'زمان صعود (ETA)',
      'مانده تقسیم بر بیشترین آهنگ، گرد به بالا. حداقل سرعت لازم ۱٫۵ و در پلهٔ آخر زمان صفر است.',
      { stage: 'مانده تا مرز بعد', rate: 'سرعت هفته', calendar: 'میانگین ۱۴ روز', XP: 'امروز × ۰٫۷۵' },
    ],
  };
}

export function MetricMap() {
  const graph = metricGraph(useSettings());
  const [overview, setOverview] = useState(false);
  const [id, select] = useState('E');
  const [zoom, setZoom] = useState(1);
  const view = React.useRef<HTMLDivElement>(null);
  const [title, rule, inputs] = graph[id];
  const before = Object.entries(inputs);
  const after = Object.entries(graph).flatMap(([key, [, , edges]]) => (edges[id] ? [[key, edges[id]]] : []));
  const height = Math.max(2, before.length, after.length) * 78;
  const center = height / 2;
  const width = 980;
  React.useEffect(() => {
    const el = view.current;
    if (el) el.scrollTo((width * zoom - el.clientWidth) / 2, (height * zoom - el.clientHeight) / 2);
  }, [id, zoom, height]);
  const drag = React.useRef<{ x: number; y: number } | null>(null);
  // Expand each dependency once. Shared inputs remain clickable references.
  const expanded = new Set<string>();
  const outputs = new Set(Object.values(graph).flatMap(([, , edges]) => Object.keys(edges)));
  function branch(key: string, via?: string): React.ReactNode {
    const [name, , edges] = graph[key];
    const children = expanded.has(key) ? [] : Object.entries(edges);
    expanded.add(key);
    return (
      <li key={key} className="relative py-1">
        <div className="flex items-center gap-2">
          {via && (
            <span className="text-[11px] text-teal-700 dark:text-teal-300 border-b border-teal-400 px-2">
              → {fa(via)}
            </span>
          )}
          <button
            type="button"
            className="rounded-lg border border-indigo-300 bg-indigo-50 dark:bg-indigo-950 px-3 py-2 font-bold"
            onClick={() => {
              select(key);
              setOverview(false);
            }}
          >
            {name}
          </button>
        </div>
        {children.length > 0 && (
          <ul className="mr-4 pr-3 border-r-2 border-teal-400/60">
            {children.map(([k, v]) => branch(k, v))}
          </ul>
        )}
      </li>
    );
  }
  return (
    <section className="rounded-3xl border border-indigo-300 dark:border-indigo-800 bg-white dark:bg-slate-900 p-4 space-y-3 min-w-0">
      <h2 className="font-extrabold">۳. نقشهٔ ارتباط شاخص‌ها و ضرایب فعلی</h2>
      <p className="text-xs leading-6">
        از راست به چپ بخوان. روی هر گره بزن تا مسیرهای ورودی و خروجی آن را ببینی. برای جابه‌جایی، زمینه را
        بکش. وزن هر ورودی بر مجموع وزن‌های معتبر تقسیم می‌شود.
      </p>
      <div className="flex flex-wrap gap-2 items-center text-sm font-bold">
        <button
          type="button"
          aria-expanded={overview}
          className="rounded-xl bg-indigo-700 text-white p-2"
          onClick={() => setOverview(!overview)}
        >
          همهٔ مسیرها
        </button>
        <select
          aria-label="مرکز نقشه"
          className="max-w-full rounded-xl bg-indigo-50 dark:bg-slate-800 p-2"
          value={id}
          onChange={(e) => {
            select(e.target.value);
            setOverview(false);
          }}
        >
          {Object.entries(graph).map(([key, [name]]) => (
            <option key={key} value={key}>
              {name}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="size-10 rounded-xl border"
          aria-label="کوچک‌نمایی"
          onClick={() => setZoom((z) => Math.max(0.3, z - 0.1))}
        >
          −
        </button>
        <button type="button" className="p-2" aria-label="اندازهٔ اصلی" onClick={() => setZoom(1)}>
          {fa(Math.round(zoom * 100))}٪
        </button>
        <button
          type="button"
          className="size-10 rounded-xl border"
          aria-label="بزرگ‌نمایی"
          onClick={() => setZoom((z) => Math.min(2, z + 0.1))}
        >
          +
        </button>
        <button
          type="button"
          className="p-2 text-indigo-600 dark:text-indigo-300"
          onClick={() => setZoom(Math.min(1, (view.current?.clientWidth || width) / width))}
        >
          نمای کامل مسیر
        </button>
      </div>
      {overview && (
        <div className="overflow-auto max-h-96 rounded-xl border p-3">
          <p className="text-xs mb-2">
            زیر هر نتیجه، ورودی‌های آن را ببین. شاخه‌های مشترک فقط بار اول باز می‌شوند. با انتخاب هر عنوان به
            جزئیات آن برو.
          </p>
          <ul className="w-max text-xs whitespace-nowrap" style={{ zoom }}>
            {Object.keys(graph)
              .filter((key) => !outputs.has(key))
              .map((key) => branch(key))}
          </ul>
        </div>
      )}
      <div
        className="bg-indigo-50 dark:bg-indigo-950 rounded-xl px-4 py-2 text-sm leading-7"
        aria-live="polite"
      >
        <b>{title}</b> · {fa(rule)}
      </div>
      <div
        ref={view}
        dir="ltr"
        tabIndex={0}
        aria-label="مسیر محاسبه"
        className="max-h-96 overflow-auto cursor-grab rounded-xl bg-slate-50 dark:bg-slate-950 select-none"
        style={{
          backgroundImage: 'radial-gradient(#94a3b845 1px, transparent 1px)',
          backgroundSize: '16px 16px',
        }}
        onPointerDown={(e) => {
          if (e.pointerType !== 'mouse' || (e.target as HTMLElement).closest('button')) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = {
            x: e.clientX + e.currentTarget.scrollLeft,
            y: e.clientY + e.currentTarget.scrollTop,
          };
        }}
        onLostPointerCapture={() => (drag.current = null)}
        onPointerMove={(e) => {
          if (drag.current) e.currentTarget.scrollTo(drag.current.x - e.clientX, drag.current.y - e.clientY);
        }}
      >
        <div style={{ width: width * zoom, height: height * zoom, overflow: 'hidden' }}>
          <div
            className="relative text-xs font-bold"
            style={{ width, height, transform: 'scale(' + zoom + ')', transformOrigin: 'top left' }}
          >
            <div
              dir="rtl"
              className="absolute bg-indigo-700 text-white rounded-2xl flex items-center justify-center text-center shadow-lg"
              style={{ left: 400, width: 180, height: 70, top: center - 35 }}
            >
              {title}
            </div>
            {[before, after].map((list, side) =>
              list.map(([key, label], i) => {
                const y = center + (i - (list.length - 1) / 2) * 78;
                const end = center + ((i - (list.length - 1) / 2) * 54) / list.length;
                const color = side ? '#0d9488' : '#818cf8';
                return (
                  <React.Fragment key={key}>
                    <svg
                      className="absolute inset-0 pointer-events-none"
                      width={width}
                      height={height}
                      aria-hidden
                    >
                      <path
                        d={
                          side
                            ? `M400 ${end} C350 ${end} 370 ${y} 310 ${y} H204`
                            : `M776 ${y} H670 C610 ${y} 630 ${end} 580 ${end}`
                        }
                        fill="none"
                        stroke={color}
                        strokeWidth="2"
                      />
                      <path d={`M${side ? 204 : 580} ${side ? y : end} l9 -4 v8 Z`} fill={color} />
                    </svg>
                    <span
                      dir="rtl"
                      className="absolute text-center bg-slate-50 dark:bg-slate-950 rounded px-1 text-[11px]"
                      style={{ left: side ? 211 : 617, top: y - 26, width: 151 }}
                    >
                      {fa(label)}
                    </span>
                    <button
                      type="button"
                      dir="rtl"
                      title={fa(graph[key][1])}
                      className="absolute border-2 rounded-xl bg-white dark:bg-slate-900 hover:shadow-md"
                      style={{
                        left: side ? 14 : 776,
                        width: 190,
                        height: 54,
                        top: y - 27,
                        borderColor: color,
                      }}
                      onClick={() => select(key)}
                    >
                      {graph[key][0]}
                    </button>
                  </React.Fragment>
                );
              }),
            )}
          </div>
        </div>
      </div>
      <details className="text-xs leading-7">
        <summary className="cursor-pointer font-bold">فهرست مسیرها و ضرایب این گره</summary>
        {[before, after].map((list, i) => (
          <div key={i}>
            <b>{i ? 'اثر بر' : 'ورودی از'}</b>
            {list.map(([key, label]) => (
              <button
                type="button"
                className="block text-right text-indigo-700 dark:text-indigo-300"
                key={key}
                onClick={() => select(key)}
              >
                {graph[key][0]} · {fa(label)}
              </button>
            ))}
          </div>
        ))}
      </details>
    </section>
  );
}
