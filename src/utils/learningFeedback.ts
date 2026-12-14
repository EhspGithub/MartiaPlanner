import type { DailyPerformanceEvaluation } from './analyticsEngine.ts';

export function describeStudyDay(day: DailyPerformanceEvaluation) {
  const remaining = day.targetStudyMinutes - day.actualStudyMinutes;
  const exercises = (day.targetExercisesCount ?? 0) - day.actualExercisesCount;
  if (!day.loggedEducationalCount) {
    return { title: 'هنوز عملکرد درسی ثبت نشده', description: 'بعد از مطالعه، زمان واقعی و کیفیت یادگیری‌ات را ثبت کن. روز بدون ثبت، نمرهٔ صفر نمی‌گیرد.' };
  }
  const title = day.actualStudyMinutes === 0 ? 'زمان مطالعه ثبت‌شده صفر است'
    : day.targetStudyMinutes === 0 ? 'مطالعه ثبت شد، باکس‌ها هدف زمانی ندارند'
    : remaining > 0 ? 'بخشی از برنامهٔ زمانی انجام شده'
    : 'به هدف زمانی مطالعه رسیدی';
  const quality = day.learningQuality0To10;
  const description = day.loggedEducationalCount < day.educationalPlansCount
    ? 'بعضی باکس‌ها هنوز گزارش ندارند. نتیجه تا تکمیل ثبت‌ها موقت است.'
    : quality !== null && quality < 6
    ? 'پیش از ادامه، یک سؤال از همین مبحث را بدون نگاه به کتاب حل کن و پاسخت را بررسی کن.'
    : remaining > 0 ? 'برای رسیدن به هدف زمانی، ' + remaining.toLocaleString('fa-IR') + ' دقیقه مطالعه باقی مانده.'
    : exercises > 0 ? 'تا هدف تمرین، ' + exercises.toLocaleString('fa-IR') + ' سؤال باقی مانده.'
    : day.restrictedOveruseMinutes > 0 ? 'زمان سرگرمی از سقف برنامه گذشت. برای نوبت بعد یک یادآور پایان بگذار.'
    : quality === null ? 'برای ارزیابی کیفیت، زمان واقعی و نمرهٔ خودت را بعد از مطالعه ثبت کن.'
    : 'برای سنجش یادگیری، نکتهٔ اصلی درس را بدون کتاب توضیح بده و با متن مقایسه کن.';
  return { title, description };
}
