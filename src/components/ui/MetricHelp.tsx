import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { CircleHelp } from 'lucide-react';

const tips = {
  capacityPlan: 'مجموع زمان برنامه‌ریزی‌شده برای همهٔ کارها را با وقتی که برای امروز در اختیار داری مقایسه می‌کند.',
  capacityStudy: 'نشان می‌دهد از وقتی که در اختیار داشتی، چقدر را واقعاً درس خواندی. زمان بقیهٔ کارها در این نوار حساب نمی‌شود.',
  allowance: 'مجموع زمانی است که برای سرگرمی‌های این بازه در نظر گرفته بودی.',
  excess: 'وقتی ظرفیت مشخص است، فقط زمان اضافهٔ بدون مجوز در مجموع سرگرمی‌های روز حساب می‌شود.',
  periodControl: 'میانگین امتیاز کنترل سرگرمی در روزهایی است که این امتیاز را داشتی. هرچه به ۱۰۰ نزدیک‌تر باشد، بیشتر به سهم روزانهٔ سرگرمی پایبند بودی.',
  last: 'آخرین روزی که برای فصل مطالعه یا تمرین ثبت کردی. برای انتخاب فصل بعدی مرور، تاریخ‌ها را مقایسه کن.',
  reviews: 'تعداد جلسه‌هایی که برای مرور این فصل ثبت کردی.',
  completion: 'درصد جلسه‌های برنامه‌ریزی‌شدهٔ فصل است که کامل کردی. برای بررسی یادگیری، نمره‌های خودت را هم ببین.',
  xp: 'سکه‌های XP پاداش تلاش ثبت‌شده‌اند. با ثبت مطالعه، تمرین و کارهای انجام‌شده می‌بینی تلاشت چطور تو را به پلهٔ بعد می‌رساند. XP نمرهٔ تسلط نیست. امروز و این هفته پاداش‌ها را نشان می‌دهند. موجودی کل، جمع پاداش‌ها پس از کسرهاست. جزئیات را در «حساب سکه‌ها» ببین.',
  pace: 'تقریباً هر روز چند سکه XP می‌گیری؟ برای تخمین، هم روزهای فعال و هم روزهای کم‌کار این هفته در نظر گرفته می‌شوند.',
  trend: 'سرعت گرفتن سکه در ۷ روز اخیر با ۷ روز قبل مقایسه می‌شود. اگر برنامه‌ای از دست رفته باشد، ممکن است مقدار کسر سکه را ببینی.',
  studyWeek: 'میانگین امتیاز آموزشی E در روزهایی است که نمره داشتی. نشان می‌دهد چقدر از برنامهٔ درسی‌ات را انجام دادی و به یادگیری‌ات چه نمره‌ای دادی.',
  next: 'با توجه به سکه‌های باقی‌مانده و سرعت اخیرت، زمان رسیدن به پلهٔ بعد را حدس می‌زنیم. با تغییر برنامه‌ات این زمان هم عوض می‌شود.',
  feedback: 'این پیام از روی روزهای فعالیت، سکه‌ها، امتیاز آموزشی و نمره‌ای که به یادگیری‌ات دادی نوشته می‌شود. کمک می‌کند برای قدم بعدی تصمیم بگیری.',
  study: 'مجموع زمانی است که واقعاً برای درس‌ها ثبت کردی. استراحت و تفریح در این عدد حساب نمی‌شوند.',
  practice: 'مجموع تست‌ها و تمرین‌هایی است که حل کردی، چه برایشان هدف گذاشته باشی چه نه. این عدد تعداد جواب‌های درست را نشان نمی‌دهد.',
  quality: 'میانگین نمره‌هایی است که خودت از ۱۰ به یادگیری‌ات دادی. جلسه‌های طولانی‌تر سهم بیشتری دارند و جلسهٔ بدون نمره یا بدون زمان حساب نمی‌شود.',
  performance: 'این همان امتیاز نهایی روز (DS) از ۱۰۰ است. زمان مطالعه، تمرین، کیفیت یادگیری و کنترل تفریح روی آن اثر دارند. سکه‌های XP جدا حساب می‌شوند.',
  period: 'میانگین امتیاز نهایی (DS) روزهای دارای امتیاز است. رسیدن به هدف‌های درسی، کیفیت یادگیری و کنترل تفریح روی آن اثر دارند. سکه‌های XP جدا حساب می‌شوند.',
  share: 'از وقتی که در روز در اختیار داشتی، چند درصد را درس خواندی؟ فقط روزهایی حساب می‌شوند که زمان در دسترس را برایشان مشخص کردی.',
  recreation: 'زمانی که برای تفریح‌هایی مثل گوشی، بازی یا تلویزیون ثبت کردی. زمان استراحت و غذا جدا حساب می‌شود.',
  sessions: 'هر برنامهٔ درسی که برایش زمان مطالعه یا تمرین ثبت کردی یک جلسه است. دو نوبت در یک روز یعنی دو جلسه.',
  active: 'هر روزی که برای این درس یا فصل زمان مطالعه یا تمرین ثبت کردی یک روز فعال است. چند جلسه در یک روز هم فقط یک روز حساب می‌شود.',
  tests: 'تعداد سؤال‌های جلسه‌هایی است که شمارهٔ تست دارند یا در نوع مطالعه، توضیح یا یادداشتشان به تست یا آزمون اشاره شده است.',
  exercises: 'تمرین‌های جلسه‌هایی که به‌عنوان تست یا آزمون شناخته نشده‌اند اینجا جمع می‌شوند.',
  chapters: 'چند فصل از فصل‌های ثبت‌شدهٔ کتاب را در این بازه خواندی یا برایشان تمرین حل کردی؟ هر فصل فقط یک بار حساب می‌شود.',
  coverage: 'این درصد نشان می‌دهد سراغ چه بخشی از کتاب رفته‌ای. مثلاً مطالعهٔ ۳ فصل از ۶ فصل یعنی پوشش ۵۰٪، حتی اگر هنوز در آن‌ها مسلط نباشی.',
  depth: 'این عدد ضریب سکه‌های درس است و درصد تسلطت را نشان نمی‌دهد. کیفیت یادگیری، امتیاز آموزشی، تکمیل برنامه‌ها و تعداد روزهای فعال روی آن اثر دارند.',
  q: 'چند درصد از تست‌ها و تمرین‌هایی را که برنامه داشتی حل کردی؟ اگر برای درس‌ها هدفی تعیین نکرده باشی، این شاخص در امتیاز آموزشی اثر ندارد.',
  t: 'چند درصد از زمان برنامه‌ات را درس خواندی؟ اگر زمان درس‌ها را مشخص نکرده باشی، هدف زمانی روز در نظر گرفته می‌شود.',
  control: 'سهم سرگرمی از وقت آزاد روز عادی ۲۰٪ و روز سبک ۳۰٪ است. اگر برنامه از سقف بیشتر باشد، کمتر بازی کردن امتیاز اضافه ندارد. مجوز والدین فقط زمان اضافه همان ثبت را معاف می‌کند.',
  missions: 'عدد اول تعداد کارهایی است که کامل کردی و عدد دوم همهٔ کارهای برنامه‌ات است. کار نیمه‌تمام هنوز کامل حساب نمی‌شود.',
  planned: 'مجموع زمانی است که برای درس‌های این روز در نظر گرفتی. آن را با زمان واقعی مطالعه‌ات مقایسه کن.',
  e: 'این امتیاز از ۱۰۰ نشان می‌دهد چقدر به هدف زمان و تمرین رسیدی و یادگیری‌ات چطور بود. هر بخشی که دادهٔ کافی نداشته باشد از محاسبه کنار می‌رود.',
  ds: 'امتیاز آموزشی (E) از زمان، تمرین و کیفیت یادگیری به دست می‌آید و با امتیاز کنترل تفریح (C) ترکیب می‌شود. بدون C همان E را می‌بینی و بدون E امتیاز روز نداری.',
};

export type HelpKey = keyof typeof tips;
const formulas: Partial<Record<HelpKey, string>> = {
  completion: 'جلسه‌های کامل ÷ کل جلسه‌های برنامه × ۱۰۰',
  q: 'تعداد حل‌شده ÷ تعداد هدف × ۱۰۰',
  t: 'زمان مطالعه ÷ زمان هدف × ۱۰۰',
  share: 'زمان مطالعه ÷ زمان در دسترس × ۱۰۰',
  coverage: 'فصل‌های مطالعه‌شده ÷ کل فصل‌ها × ۱۰۰',
};

type Props = { label: string; topic?: HelpKey; extra?: string; text?: string; children?: ReactNode; className?: string };

export function MetricHelp({ label, topic, extra, text, children, className = '' }: Props) {
  const id = useId();
  const anchor = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<'hover' | 'pinned' | null>(null);
  const open = mode !== null;

  useLayoutEffect(() => {
    if (!open) return;
    document.dispatchEvent(new Event('mp:open-help'));
    const button = anchor.current!;
    const box = popup.current!;
    const rect = button.getBoundingClientRect();
    const gap = 10;
    const left = Math.max(gap, Math.min(innerWidth - box.offsetWidth - gap, rect.left + (rect.width - box.offsetWidth) / 2));
    const top = rect.top - box.offsetHeight - gap;
    box.style.left = left + 'px';
    box.style.top = Math.max(gap, top > 60 ? top : Math.min(innerHeight - box.offsetHeight - gap, rect.bottom + gap)) + 'px';
    const close = () => setMode(null);
    const outside = (e: Event) => {
      if (!button.contains(e.target as Node) && !box.contains(e.target as Node)) close();
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
    };
    document.addEventListener('mp:open-help', close);
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', escape, true);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    return () => {
      document.removeEventListener('mp:open-help', close);
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('keydown', escape, true);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [open]);

  return (
    <>
      <button ref={anchor} type="button" className={'mp-help ' + className}
        aria-label={'راهنمای ' + label} aria-expanded={open} aria-describedby={open ? id : undefined}
        onPointerEnter={e => { if (e.pointerType === 'mouse') setMode(m => m ?? 'hover'); }}
        onPointerLeave={() => setMode(m => m === 'hover' ? null : m)}
        onFocus={e => { if (e.currentTarget.matches(':focus-visible')) setMode('hover'); }}
        onBlur={() => setMode(null)}
        onClick={e => { e.stopPropagation(); setMode(m => m === 'pinned' ? null : 'pinned'); }}>
        {children ?? <CircleHelp aria-hidden size={15} strokeWidth={2.2} />}
      </button>
      {open && createPortal(
        <div id={id} role="tooltip" dir="rtl" ref={popup} className="mp-metric-tip" onClick={e => e.stopPropagation()}>
          <strong>{label}</strong>
          <div>{text ?? (topic && tips[topic])}</div>
          {extra && <div className="mp-tip-math">{extra}</div>}
      {topic && formulas[topic] && <div className="mp-tip-math">{formulas[topic]}
          {(topic === 'q' || topic === 't') && <div>سقف امتیاز ۱۰۰٪ است.</div>}
        </div>}
        </div>, document.body
      )}
    </>
  );
}
