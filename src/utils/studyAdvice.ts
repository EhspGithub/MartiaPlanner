import type { DailyPlanItem as Plan, DailyTimeBudgetConfig } from '../types';
import { calculateWeightedLearningQualityL, calculateXpFromPlans } from './analyticsEngine.ts';
import { hasStudyEffort, plannedMinutes, uniquePlans } from './studyRecords.ts';
import { closed, history, unresolved } from './planDecision.ts';
import { toPersianDigits as fa } from './jalali.ts';

export function studyAdvice(
  all: Plan[],
  start: string,
  end: string,
  today: string,
  subject = '',
  budgets: DailyTimeBudgetConfig[] = [],
) {
  const inPeriod = (d: string) => d >= start && d <= end && d <= today;
  const study = uniquePlans(all).filter(
    (p) => Number(p.is_study) === 1 && (!subject || p.subject_id === subject),
  );
  const rows = study.filter((p) => inPeriod(p.plan_date));
  const events = study.flatMap((p) => {
    const list = history(p);
    return list.filter(
      (e, i) => inPeriod(e.from_date) && (e.to_date || (i === list.length - 1 && closed(p))),
    );
  });
  const reasons = new Map<string, number>();
  for (const e of events) if (e.reason) reasons.set(e.reason, (reasons.get(e.reason) || 0) + 1);
  const notes = [...reasons].map(([key, n]) => key + ' (' + fa(n) + ')').join('، ');
  const causes = notes
    ? 'علت‌های ثبت‌شده: ' + notes + '؛ این علت‌ها جریمهٔ جداگانه ندارند.'
    : 'علت ثبت‌شده‌ای در این بازه نیست.';
  const eligible = rows.filter((p) => closed(p)?.kind !== 'cancel' && closed(p)?.reason !== 'بیماری');
  const done = (p: Plan) => p.status === 'completed' && hasStudyEffort(p);
  const groups = ['A', 'B', 'C'].map((code) => {
    const items = eligible.filter((p) => p.priority_code?.startsWith(code));
    const count = items.filter(done).length;
    return {
      code,
      count,
      total: items.length,
      percent: items.length ? Math.round((100 * count) / items.length) : null,
    };
  });
  const days = new Map<string, Plan[]>();
  for (const p of eligible) {
    if (!days.has(p.plan_date)) days.set(p.plan_date, []);
    days.get(p.plan_date)!.push(p);
  }
  const finished = [...days].filter(([day]) => day < today).sort(([a], [b]) => a.localeCompare(b));
  const gaps = finished.filter(
    ([, ps]) =>
      ps.some((p) => /^A/.test(p.priority_code) && !done(p)) &&
      ps.some((p) => /^[BC]/.test(p.priority_code) && done(p)),
  ).length;
  const active = finished.filter(([, ps]) => ps.some(hasStudyEffort)).length;
  const missedA = eligible.filter((p) => p.priority_code?.startsWith('A') && unresolved(p)).length;
  const priority = fa(
    groups
      .map(
        (g) =>
          g.code +
          ' ' +
          (g.total ? g.count + ' از ' + g.total + ' (' + g.percent + '٪)' : 'بدون برنامه'),
      )
      .join('، ') +
      '. ' +
      (gaps
        ? 'در ' + gaps + ' روز بسته، با وجود تکمیل B یا C، کار A کامل نشده است. ترتیب اجرا معلوم نیست.'
        : 'شواهد کافی برای مقایسهٔ A با کارهای تکمیل‌شدهٔ B یا C نداریم.') +
      (missedA ? ' ' + missedA + ' کار A هنوز تعیین تکلیف نشده است.' : ''),
  );
  const sum = (ps: Plan[], fn: (p: Plan) => number) => ps.reduce((a, p) => a + fn(p), 0);
  const minutes = (p: Plan) => Number(p.performance?.actual_minutes || 0);
  const target = sum(rows, plannedMinutes),
    actual = sum(rows, minutes);
  const tests = sum(rows, (p) => p.performance?.exercises_count || 0),
    goal = sum(rows, (p) => p.target_exercises || 0);
  const quality = calculateWeightedLearningQualityL(rows).weightedAverage0To10;
  const n = rows.filter((p) => p.performance).length;
  // Like the XP ledger, round each day's components before summing the period.
  const reward =
    [...days.values()].reduce(
      (sum, group) => sum + Math.round(calculateXpFromPlans(group).totalXp * 100),
      0,
    ) / 100;
  const stats = fa(
    'از ' +
      rows.length +
      ' فعالیت درسی، برای ' +
      n +
      ' مورد عملکرد ثبت شده؛ ' +
      actual +
      ' دقیقه از ' +
      target +
      ' دقیقه، ' +
      tests +
      ' تمرین' +
      (goal ? ' از ' + goal : '') +
      ' و ' +
      reward +
      ' سکهٔ پاداش XP از این فعالیت‌های درسی پیش از کسر روزانه.',
  );
  const learning =
    quality == null
      ? 'کیفیت قابل محاسبه نیست.'
      : fa(
          'میانگین کیفیت با وزن زمان ' +
            Number(quality.toFixed(1)) +
            ' از ۱۰ است. ' +
            (quality < 6
              ? 'قبل از بیشتر کردن ساعت، یک تمرین را بدون نگاه به پاسخ حل کن.'
              : 'برای سنجش ماندگاری، فردا یکی از تمرین‌ها را دوباره حل کن.'),
        );
  const half = Math.floor(finished.length / 2);
  const ratio = (part: typeof finished) => {
    const ps = part.flatMap(([, list]) => list);
    const t = sum(ps, plannedMinutes);
    return t && part.every(([, list]) => list.some((p) => p.performance))
      ? Math.round((100 * sum(ps, minutes)) / t)
      : null;
  };
  const first = ratio(finished.slice(0, half)),
    last = ratio(finished.slice(-half));
  const trend =
    finished.length === 0
      ? 'امروز هنوز تمام نشده و برای قضاوت دربارهٔ استمرار زود است.'
      : fa(
          'در ' +
            active +
            ' روز از ' +
            finished.length +
            ' روز برنامه‌دارِ پایان‌یافته تلاش ثبت شده است. ' +
            (half >= 3 && first != null && last != null
              ? 'تحقق زمان در ' +
                half +
                ' روز اول ' +
                first +
                '٪ و در ' +
                half +
                ' روز آخر ' +
                last +
                '٪ بوده است.'
              : 'برای مقایسهٔ روند، دست‌کم شش روز برنامه‌دار با ثبت عملکرد لازم است.'),
        );
  const capacity = new Map(
    budgets
      .filter((b) => b.budget_minutes && inPeriod(b.plan_date))
      .map((b) => [b.plan_date, b.budget_minutes!]),
  );
  const known = [...days].filter(([date]) => capacity.has(date));
  const over = known.filter(([date, ps]) => sum(ps, plannedMinutes) > capacity.get(date)!).length;
  const load = subject
    ? ''
    : known.length
      ? fa(
          'در ' +
            over +
            ' روز از ' +
            known.length +
            ' روز با ظرفیت ثبت‌شده، زمان برنامه از ظرفیت بیشتر بوده است.',
        )
      : 'برای سنجش حجم برنامه، ظرف زمانی روز را ثبت کن.';
  const next =
    !subject && over > 0
      ? 'پیش از افزودن کار تازه، زمان فعالیت‌های کم‌اولویت را تا حد ظرفیت روز کم کن.'
      : gaps >= 2 || missedA
        ? 'برای نخستین کار A یک شروع ده‌دقیقه‌ای در ساعت پرانرژی روز مشخص کن و بعد استراحت کن.'
        : (reasons.get('کمبود وقت') || 0) >= 2 ||
            (finished.length >= 2 && sum(eligible, minutes) < sum(eligible, plannedMinutes) * 0.7)
          ? 'حجم فردا را با زمان واقعی روزهای مشابه بسنج و یک بازهٔ خالی برای جبران بگذار.'
          : goal > tests
            ? 'در نوبت بعد، چند تمرین از هدف باقی‌مانده را پیش از شروع مبحث بعدی حل کن.'
            : 'یک زمان ثابت برای مرور کوتاه پس از مطالعه انتخاب کن.';
  const completed = eligible.filter(done).length;
  const strength =
    completed > 0
      ? fa(
          'از ' +
            eligible.length +
            ' فعالیت قابل ارزیابی، ' +
            completed +
            ' کار را کامل کردی. ' +
            (groups[0].total > 0 && groups[0].total === groups[0].count
              ? 'همهٔ کارهای A این بازه را تکمیل کردی.'
              : tests >= goal && goal > 0
                ? 'به هدف تمرین این بازه رسیدی.'
                : ''),
        )
      : 'هنوز فعالیت کاملی با تلاش ثبت‌شده برای نتیجه‌گیری نداریم.';
  const context =
    (reasons.get('اهمال‌کاری') || 0) >= 2
      ? 'چند بار تعویق ثبت کرده‌ای. یک نشانهٔ ثابت انتخاب کن، مثلاً «بعد از صبحانه ده دقیقه از مهم‌ترین درس را شروع می‌کنم».'
      : eligible.length === 0
        ? 'برای توصیهٔ تازه، منتظر یک روز درسی با شرایط عادی بمان.'
        : next;
  const summary =
    rows.length && !eligible.length
      ? 'بیماری یا تغییر برنامه را از ارزیابی اولویت جدا کردیم. برای مقایسه به روزهای عادی بیشتری نیاز است.'
      : !rows.length
        ? 'در این بازه فعالیت درسی پیدا نشد.'
        : !n
          ? 'عملکردی ثبت نشده است؛ از نبود ثبت نمی‌توان نتیجه گرفت که مطالعه نکرده‌ای.'
          : [
              trend,
              load,
              gaps
                ? fa(
                    'در ' +
                      gaps +
                      ' روز، کارهای B یا C کامل شدند و A ناتمام ماند؛ علت را از روی اولویت نمی‌توان فهمید.',
                  )
                : '',
              strength,
              learning,
              context,
            ].join(' ');
  return {
    summary,
    strength,
    stats,
    priority,
    trend,
    learning,
    next: context,
    load,
    causes,
    groups,
    n,
    gaps,
    excluded: rows.length - eligible.length,
  };
}
export function answer(a: ReturnType<typeof studyAdvice>, question: string) {
  const q = question.replaceAll('ي', 'ی').replaceAll('ك', 'ک').toLowerCase();
  if (/علت|دلیل|انتقال|تعویق|بیمار|لغو/.test(q))
    return (
      a.causes + ' ' + (a.causes.includes('بیماری') ? 'در دوران بیماری استراحت را در نظر بگیر.' : '')
    );
  if (/حجم|ظرفیت/.test(q)) return a.load || 'برای مقایسه با ظرفیت روز، همهٔ درس‌ها را انتخاب کن.';
  if (/اولویت|مهم|[abc]\b/.test(q)) return a.priority + ' ' + (a.n ? a.next : a.summary);
  if (!a.n) return a.summary + ' ' + a.causes;
  if (/نمره|درصد درست|رتبه|هوش من/.test(q))
    return 'از تعداد تمرین یا ساعت مطالعه نمی‌توان نمره یا رتبه را به دست آورد.';

  if (/قوت|خوب|موفق/.test(q)) return a.strength;
  if (/کیفیت|یادگیر/.test(q)) return a.learning;
  if (/روند|افت|استمرار|پیشرفت|نظم/.test(q)) return a.trend;
  if (/پیشنهاد|ضعف|چطور|بهتر|برنامه|توصیه|چکار|چه کار/.test(q)) return a.summary;
  if (/زمان|دقیقه|ساعت|تمرین|تست|چقدر|سکه|xp|چند/.test(q)) return a.stats;
  return 'پاسخ این پرسش را از داده‌های این بازه نمی‌توانم پیدا کنم. دربارهٔ زمان، تمرین، کیفیت، اولویت‌ها، روند یا پیشنهاد بعدی بپرس.';
}
