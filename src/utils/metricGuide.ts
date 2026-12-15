import type { CoefficientMetadataItem } from './analyticsCoefficients';

export const interpretation: Record<string,string> = {
  "minutes": "نشان می‌دهد چقدر وقت برای درس گذاشتی. اگر بیشتر شد، کیفیت را هم بررسی کن.",
  "target": "مبنای مقایسهٔ وقت مطالعه است. هدف بلندتر با زمان یکسان درصد کمتری می‌دهد.",
  "count": "حجم تمرینت را می‌بینی. برای سنجش دقت، جواب‌های اشتباه را هم مرور کن.",
  "goal": "تعداد تمرینی است که قصد داشتی انجام بدهی. اگر مدام عقب می‌مانی هدف کوچک‌تری انتخاب کن.",
  "quality": "برداشت خودت از یادگیری جلسه است. اگر پایین بود با چند سؤال دوباره خودت را بسنج.",
  "tasks": "فرق بین شروع کردن و تمام کردن کارها را نشان می‌دهد. کارهای نیمه‌تمام را پیدا کن.",
  "T": "چقدر از زمان هدفت را درس خواندی؟ رسیدن به صد یعنی زمان پیش‌بینی‌شده را کامل گذاشتی.",
  "Q": "نشان می‌دهد چند درصد تمرین‌های هدف را انجام دادی. افت آن یعنی تمرین بیشتری باقی مانده.",
  "Qw": "کیفیت جلسه‌های طولانی‌تر بیشتر اثر دارد. اگر افت کرد اول همان جلسه‌ها را بررسی کن.",
  "L": "کیفیت یادگیری را در مقیاس صد می‌بینی تا بتوانی آن را کنار زمان و تمرین مقایسه کنی.",
  "E": "نشان می‌دهد امروز چقدر به هدف‌های درسی نزدیک شدی. اگر افت کرد زمان، تمرین و کیفیت را کنار هم ببین.",
  "Es": "برای مقایسهٔ درس‌ها در یک بازه است. درس با امتیاز پایین‌تر را از نظر تمرین و کیفیت بررسی کن.",
  "limit": "زمانی است که برای سرگرمی کنار گذاشتی. سقف بالاتر یعنی آزادی بیشتر پیش از افت امتیاز کنترل.",
  "used": "مدت واقعی سرگرمی را با سقف همان فعالیت مقایسه کن تا ببینی کجا وقت بیشتری گذاشتی.",
  "Ci": "نشان می‌دهد چقدر به محدودیت این سرگرمی پایبند بودی. زیر صد یعنی از سقف گذشتی.",
  "C": "کنترل همهٔ سرگرمی‌ها را یکجا می‌بینی. برای بهبودش اول موردهای پراثر را بررسی کن.",
  "DS": "جمع‌بندی درس و کنترل سرگرمی امروز است. اگر از E کمتر شد، زمان سرگرمی‌ها را نگاه کن.",
  "period": "تصویر کلی چند روز است. برای بررسی پیشرفت، دو بازهٔ مشابه را مقایسه کن.",
  "budget": "وقتی است که واقعاً در اختیار داری. روزهای شلوغ برنامهٔ سبک‌تری بچین.",
  "share": "می‌بینی چه بخشی از وقت آزادت صرف درس شد. برای استراحت هم جا بگذار.",
  "subjectTime": "میزان وقتی است که برای یک درس گذاشتی. افزایش آن را کنار کیفیت همان درس ببین.",
  "subjectShare": "سهم هر درس از کل مطالعه را می‌بینی. سهم کم می‌تواند نشانهٔ جا ماندن درس باشد.",
  "plan": "زمانی است که اول برای کار در نظر گرفتی. با زمان واقعی مقایسه کن تا دفعهٔ بعد دقیق‌تر برنامه بریزی.",
  "variance": "مثبت یعنی بیشتر از پیش‌بینی وقت گذاشتی و منفی یعنی کمتر. اختلاف مکرر را در برنامهٔ بعد لحاظ کن.",
  "TR": "سهم انجام‌شده از زمان برنامه است. هرچه به یک نزدیک‌تر باشد زمان بیشتری از هدف را پوشش دادی.",
  "CR": "نشان می‌دهد چقدر از کارهای برنامه را پیش بردی. با کامل کردن کارهای نیمه‌تمام بهتر می‌شود.",
  "F": "زمان و تمام کردن کارها را با هم می‌سنجد. اگر وقت گذاشتی ولی پایین مانده، کارهای باز را مرور کن.",
  "active": "مشخص می‌کند تلاشت برای مؤثر شمردن روز کافی بوده یا نه. روزهای مؤثر بیشتر یعنی استمرار بهتر.",
  "XP": "سکه‌ها پاداش تلاش‌های ثبت‌شده‌اند و برای بالا رفتن از پله‌ها کمک می‌کنند. برای سنجش یادگیری کیفیت را هم ببین.",
  "base": "نقطهٔ شروع محاسبهٔ کسر است. وقتی پاداش معمولت بیشتر شود، وقفه هم ممکن است هزینهٔ بیشتری داشته باشد.",
  "streak": "وقفه‌های پشت سر هم اثر بیشتری دارند. یک روز مؤثر زنجیره را قطع می‌کند.",
  "penalty": "نشان می‌دهد بابت برنامهٔ انجام‌نشده چند سکه کم شد. پیش بردن بخشی از برنامه می‌تواند کسر را کمتر کند.",
  "entPenalty": "نشان می‌دهد بابت اضافه‌روی بیش از حد ارفاق در سرگرمی چند سکه کسر شده است. این جریمه ملایم، سقف‌دار و قابل تنظیم است.",
  "delta": "تغییر موجودی امروز است. عدد منفی یعنی کسرها از پاداش بیشتر بوده‌اند.",
  "net": "سکه‌هایی که بعد از کسرها داری. با رشد موجودی به پلهٔ بعد نزدیک می‌شوی.",
  "stage": "جای فعلی تو در مسیر پیشرفت است. فاصله تا پلهٔ بعد را برای هدف کوتاه‌مدت ببین.",
  "days": "نشان می‌دهد چند روز سراغ این درس رفتی. افزایش آن یعنی تمرین در روزهای بیشتری پخش شده.",
  "mastery": "تخمینی از پیشرفت در یک درس است. برای اطمینان از یادگیری چند سؤال تازه حل کن.",
  "depth": "اثر تسلط روی سکه‌های درس را نشان می‌دهد. با عمق بیشتر، تلاش مشابه پاداش بیشتری دارد.",
  "raw": "حجم تلاش یک درس را پیش از اثر عمق نشان می‌دهد. اگر بالا رفت ولی پاداش کم بود، کیفیت را ببین.",
  "gain": "پاداشی است که از این درس گرفتی. برای رشد آن هم تلاش و هم یادگیری مهم‌اند.",
  "session": "می‌گوید مطالعهٔ این درس در آن روز کافی بوده یا نه. بیشتر شدن نوبت‌های مؤثر نشانهٔ نظم است.",
  "loss": "اثر وقفه روی سکه‌های همین درس است. با برگشت به مطالعهٔ منظم جلوی کسرهای بعدی را بگیر.",
  "balance": "جایگاه درس با این موجودی مشخص می‌شود. افت آن یعنی کسرها از پاداش بیشتر بوده‌اند.",
  "continuity": "هشدار می‌دهد از آخرین مطالعهٔ مؤثر درس فاصله گرفته‌ای. یک مرور کوتاه برنامه‌ریزی کن.",
  "rate": "سرعت معمول پیشرفت را با در نظر گرفتن روزهای متفاوت تخمین می‌زند. رشد پایدار یعنی نزدیک‌تر شدن به پلهٔ بعد.",
  "calendar": "می‌بینی به‌طور متوسط هر روز چقدر جلو رفتی. روزهای خالی هم روی سرعت اثر دارند.",
  "responsibility": "روزهایی را می‌شمارد که فعالیت یا وقفه داشتی. تعداد کم یعنی برای مقایسه شواهد کمتری داری.",
  "account": "سرعتت را در روزهای فعالیت و وقفه نشان می‌دهد. افت آن را کنار کسرهای هفته ببین.",
  "trim": "سرعت روزهای معمولی را می‌بینی. اگر از سرعت تقویمی کمتر است یک روز پربازده ممکن است میانگین را بالا برده باشد.",
  "trend": "سرعت پیشرفت این هفته را با هفتهٔ قبل می‌سنجد. عدد منفی یعنی آهسته‌تر جلو رفتی.",
  "eduShare": "نشان می‌دهد چه بخشی از پاداش از درس آمده. افت آن یعنی فعالیت‌های دیگر سهم بیشتری گرفته‌اند.",
  "alignment": "بررسی می‌کند آیا با بیشتر شدن سکه‌ها، یادگیری هم خوب پیش رفته. اگر هشدار گرفتی کیفیت را مرور کن.",
  "eta": "تخمین روزهای مانده تا پلهٔ بعد است. با تغییر سرعت، این زمان هم تغییر می‌کند."
};

export const relatedSettings: Record<string,CoefficientMetadataItem['key'][]> = {
  "E": [
    "studyTimeWeightPct",
    "exercisesWeightPct",
    "learningQualityWeightPct"
  ],
  "Es": [
    "studyTimeWeightPct",
    "exercisesWeightPct",
    "learningQualityWeightPct"
  ],
  "DS": [
    "educationalCompositeWeightPct",
    "restrictedControlWeightPct"
  ],
  "CR": [
    "partialTaskCreditFactor"
  ],
  "F": [
    "dailyFulfillmentTimeWeightPct",
    "dailyFulfillmentTaskWeightPct"
  ],
  "active": [
    "effectiveDayFulfillmentThresholdPct",
    "effectiveDayMinStudyMinutes",
    "effectiveDayMinQualityScore"
  ],
  "XP": [
    "xpCompletedActivity",
    "xpPartialActivity",
    "xpStudyMinutesDivisor",
    "xpExerciseUnit",
    "xpQualityPointMultiplier"
  ],
  "base": [
    "globalFallbackAvgDailyXp",
    "globalBasePenaltyMinXp",
    "globalBasePenaltyMaxXp",
    "globalBasePenaltyRatePct"
  ],
  "streak": [
    "globalStreakEscalationStep",
    "globalStreakEscalationCap"
  ],
  "entPenalty": [
    "restrictedOveruseGraceMinutes",
    "restrictedOverusePenaltyPer30Min",
    "restrictedOveruseDailyPenaltyCap"
  ],
  "mastery": [
    "subjectMasteryQualityWeightPct",
    "subjectMasteryEduWeightPct",
    "subjectMasteryTaskWeightPct",
    "subjectConsistencyMaxDaysCap",
    "subjectMasteryConsistencyWeightPct"
  ],
  "depth": [
    "subjectDepthBaseIntercept",
    "subjectDepthSlope"
  ],
  "raw": [
    "xpSubjectActiveDayBonus",
    "xpCompletedActivity",
    "xpPartialActivity",
    "xpStudyMinutesDivisor",
    "xpExerciseUnit",
    "xpQualityPointMultiplier"
  ],
  "gain": [
    "effectiveDayMinQualityScore",
    "subjectShallowQualityPenaltyFactor"
  ],
  "session": [
    "effectiveDayFulfillmentThresholdPct",
    "subjectEffectiveMinStudyMinutes",
    "effectiveDayMinQualityScore"
  ],
  "loss": [
    "subjectBasePenaltyMinXp",
    "subjectBasePenaltyMaxXp",
    "subjectStreakEscalationStep",
    "subjectStreakEscalationCap",
    "subjectBasePenaltyRatePct"
  ],
  "continuity": [
    "subjectAttentionDaysThreshold",
    "subjectCriticalDaysThreshold"
  ],
  "rate": [
    "velocityCalendarWeightPct",
    "velocityAccountableWeightPct",
    "velocityTrimmedWeightPct"
  ]
};
