import React, { useState } from 'react';
import {
  BookOpen,
  Compass,
  Award,
  Activity,
  BarChart2,
  Brain,
  ShieldAlert,
  TrendingUp,
  Layers,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Scale,
  Library,
  ChevronLeft,
  ArrowUp,
  Lightbulb,
  Info,
  HelpCircle,
  Target,
  Zap,
  Clock,
  Sliders,
  Download,
  Printer,
  Eye,
  X,
} from 'lucide-react';
import { useBackHandler } from '../utils/backNavigationManager.ts';

const MathFormula: React.FC<{ tex: string; inline?: boolean; className?: string }> = ({
  tex,
  inline = false,
  className = '',
}) => {
  const cleaned = tex
    .replace(/\\text\{([^}]*)\}/g, '$1')
    .replace(/\\bar\{([^}]*)\}/g, '$1̄')
    .replace(/\\Delta/g, 'Δ')
    .replace(/\\Sigma|\\sum/g, 'Σ')
    .replace(/\\sigma/g, 'σ')
    .replace(/\\mu/g, 'μ')
    .replace(/\\ge/g, '≥')
    .replace(/\\le/g, '≤')
    .replace(/\\times/g, '×')
    .replace(/\\dots/g, '…')
    .replace(/\\in/g, '∈')
    .replace(/\\;/g, ' ')
    .replace(/\\,/g, ' ')
    .replace(/\\%/g, '%')
    .replace(/\\{/g, '{')
    .replace(/\\}/g, '}');

  if (inline) {
    return (
      <code
        dir="ltr"
        className={`inline-block px-1.5 py-0.5 mx-0.5 rounded-md bg-slate-800/90 border border-slate-700 font-mono text-[11px] font-bold text-amber-300 ${className}`}
      >
        {cleaned}
      </code>
    );
  }

  return (
    <code
      dir="ltr"
      className={`inline-block px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 font-mono text-xs font-bold text-emerald-300 ${className}`}
    >
      {cleaned}
    </code>
  );
};

interface ChapterMeta {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  badgeColor: string;
}

const CHAPTERS: ChapterMeta[] = [
  {
    id: 'chapter-1-multidimensional',
    number: 'فصل اول',
    title: 'چرا به یک نظام ارزیابی چندبعدی نیاز داریم؟',
    subtitle: 'عبور از خطای «ساعت‌محوری صرف» و طراحی معماری ۷ بُعدی سنجش یادگیری',
    icon: <Layers className="w-4 h-4 text-indigo-400" />,
    badgeColor: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  },
  {
    id: 'chapter-2-indicators-philosophy',
    number: 'فصل دوم',
    title: 'منطق انتخاب شاخص‌ها و فلسفه هرکدام',
    subtitle: 'کالبدشکافی کامل ۵ خانواده شاخص‌ها بر اساس ۷ پرسش بنیادین طراحی',
    icon: <Compass className="w-4 h-4 text-emerald-400" />,
    badgeColor: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  {
    id: 'chapter-3-continuity-penalty',
    number: 'فصل سوم',
    title: 'استمرار، وقفه و منطق کسر امتیاز',
    subtitle: 'فلسفه ضد اهمال‌کاری، تفکیک روز استراحت مجاز از تعهد رهاشده و سقف‌های ایمنی روانی',
    icon: <ShieldAlert className="w-4 h-4 text-rose-400" />,
    badgeColor: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  },
  {
    id: 'chapter-4-subject-specific',
    number: 'فصل چهارم',
    title: 'ارزیابی اختصاصی هر درس؛ چرا عملکرد کلی کافی نیست؟',
    subtitle: 'پدیده پوشانندگی بین‌درسی (Inter-Subject Masking) و پایش استمرار مستقل هر درس',
    icon: <Target className="w-4 h-4 text-amber-400" />,
    badgeColor: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  {
    id: 'chapter-5-velocity-trends',
    number: 'فصل پنجم',
    title: 'سرعت کسب XP و روند پیشرفت هفتگی',
    subtitle: 'نرخ ترکیبی سه لایه (تقویمی، فعال، میانگین پیراسته) و پیش‌بینی واقع‌بینانه صعود',
    icon: <TrendingUp className="w-4 h-4 text-cyan-400" />,
    badgeColor: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  },
  {
    id: 'chapter-6-xp-educational-alignment',
    number: 'فصل ششم',
    title: 'هم‌سنجی XP با رشد واقعی تحصیلی',
    subtitle: 'کشف «رشد ظاهری و تورم امتیاز» و تفکیک شاخص عملیاتی E از سنجش‌های بیرونی',
    icon: <Scale className="w-4 h-4 text-purple-400" />,
    badgeColor: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  },
  {
    id: 'chapter-7-statistical-logic',
    number: 'فصل هفتم',
    title: 'منطق آماری پشت شاخص‌ها',
    subtitle: 'بررسی ۱۱ ابزار ریاضی و آماری به‌کاررفته در موتور تحلیلی، مزایا و محدودیت‌ها',
    icon: <BarChart2 className="w-4 h-4 text-blue-400" />,
    badgeColor: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
  },
  {
    id: 'chapter-8-psychological-analysis',
    number: 'فصل هشتم',
    title: 'تحلیل روان‌شناختی نظام پاداش و انگیزش',
    subtitle: 'نظریه خودتعیین‌گری (SDT)، خودتنظیمی زیمرمن، سنجش درون‌فردی و مهار اضطراب تنزل',
    icon: <Brain className="w-4 h-4 text-pink-400" />,
    badgeColor: 'bg-pink-500/15 text-pink-300 border-pink-500/30',
  },
  {
    id: 'chapter-9-critical-review',
    number: 'فصل نهم',
    title: 'ارزیابی انتقادی سیستم و پیشنهادهای اصلاحی',
    subtitle: 'نقد علمی ۱۰ چالش معماری فعلی و نقشه راه ارتقا در ۳ سطح عملیاتی',
    icon: <Sliders className="w-4 h-4 text-orange-400" />,
    badgeColor: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  },
  {
    id: 'chapter-10-conclusion-references',
    number: 'فصل دهم',
    title: 'جمع‌بندی، فلسفه نهایی Martia Planner و منابع علمی',
    subtitle: 'بیانیه معماری کلان برنامه و فهرست مراجع معتبر روان‌شناسی تربیتی و علوم شناختی',
    icon: <Library className="w-4 h-4 text-teal-400" />,
    badgeColor: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
  },
];

interface EvaluationPhilosophyArticleProps {
  onSwitchToDefinitionsTab?: () => void;
  onNavigateToDefinition?: (definitionId: string) => void;
  onNavigateToCoefficient?: (coeffKey: string) => void;
}

export const EvaluationPhilosophyArticle: React.FC<EvaluationPhilosophyArticleProps> = ({
  onSwitchToDefinitionsTab,
  onNavigateToDefinition,
}) => {
  const [activeChapterId, setActiveChapterId] = useState<string>(CHAPTERS[0].id);
  const [isHtmlModalOpen, setIsHtmlModalOpen] = useState<boolean>(false);
  const [standaloneHtmlContent, setStandaloneHtmlContent] = useState<string>('');

  useBackHandler(isHtmlModalOpen, 210, () => setIsHtmlModalOpen(false), true);

  const scrollToChapter = (id: string) => {
    setActiveChapterId(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const scrollToTop = () => {
    const topEl = document.getElementById('philosophy-article-top');
    if (topEl) {
      topEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const buildStandaloneArticleHtml = (): string => {
    const container = document.getElementById('martia-evaluation-philosophy-article');
    if (!container) return '';

    const clone = container.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('.no-export-btn').forEach((el) => el.remove());

    return `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>فلسفه علمی و روان‌شناختی نظام ارزیابی، انگیزش و سنجش پیشرفت تحصیلی در Martia Planner</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/Vazirmatn-font-face.css" rel="stylesheet" type="text/css" />
  <style>
    body {
      font-family: 'Vazirmatn', system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
      background-color: #020617;
      color: #f8fafc;
      margin: 0;
      padding: 24px;
    }
    html {
      scroll-behavior: smooth;
    }
    @media print {
      body {
        background-color: #020617 !important;
        color: #f8fafc !important;
        padding: 0 !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      .no-print {
        display: none !important;
      }
      section {
        break-inside: avoid-page;
        margin-bottom: 16px !important;
      }
    }
  </style>
</head>
<body>
  <div class="max-w-6xl mx-auto space-y-6">
    <div class="no-print flex flex-wrap items-center justify-between gap-3 bg-slate-900/95 border border-indigo-500/30 rounded-2xl px-4 py-3 shadow-lg sticky top-3 z-50 backdrop-blur-md">
      <div class="text-xs sm:text-sm font-black text-indigo-300">
        نسخه مستقل رساله علمی ۱۰ فصلی — Martia Planner
      </div>
      <button
        onclick="window.print()"
        class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold transition-colors cursor-pointer"
      >
        <span>چاپ / ذخیره به صورت PDF</span>
      </button>
    </div>
    <div id="philosophy-article-top" class="space-y-6">
      ${clone.innerHTML}
    </div>
  </div>
  <script>
    document.querySelectorAll('[data-chapter-target]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var targetId = btn.getAttribute('data-chapter-target');
        var el = targetId ? document.getElementById(targetId) : null;
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
    document.querySelectorAll('[data-scroll-top]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var topEl = document.getElementById('philosophy-article-top');
        if (topEl) topEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        else window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
  </script>
</body>
</html>`;
  };

  const handleDownloadStandaloneArticle = () => {
    const htmlContent = buildStandaloneArticleHtml();
    if (!htmlContent) return;
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'MartiaPlanner-Evaluation-Philosophy-Article.html';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleOpenHtmlPreview = () => {
    const htmlContent = buildStandaloneArticleHtml();
    if (!htmlContent) return;
    setStandaloneHtmlContent(htmlContent);
    setIsHtmlModalOpen(true);
  };

  const handlePrintArticle = () => {
    const htmlContent = buildStandaloneArticleHtml();
    if (!htmlContent) {
      window.print();
      return;
    }

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) {
      document.body.removeChild(iframe);
      window.print();
      return;
    }

    doc.open();
    doc.write(htmlContent);
    doc.close();

    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        window.print();
      } finally {
        setTimeout(() => {
          if (document.body.contains(iframe)) {
            document.body.removeChild(iframe);
          }
        }, 2000);
      }
    }, 650);
  };

  return (
    <div id="philosophy-article-top" className="space-y-4 pb-12" dir="rtl">
      {/* Top Action Bar (Matching Definitions Tab Poster & Table Controls) */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-100/90 dark:bg-slate-800/70 p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-700/70 print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-700 dark:text-indigo-300 text-xs font-extrabold">
            <BookOpen className="w-4 h-4 text-indigo-500 dark:text-indigo-400 shrink-0" />
            <span>خروجی مستقل و قابل چاپ رساله ۱۰ فصلی فلسفه علمی و روان‌شناختی</span>
          </div>

          <button
            type="button"
            onClick={handleOpenHtmlPreview}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black transition-colors cursor-pointer shadow-xs"
          >
            <Eye className="w-4 h-4 shrink-0" />
            <span>مشاهده و پیش‌نمایش HTML</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadStandaloneArticle}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition-colors cursor-pointer shadow-xs"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>دانلود فایل مقاله (HTML)</span>
          </button>
          <button
            type="button"
            onClick={handlePrintArticle}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 text-xs font-extrabold transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4 shrink-0" />
            <span>چاپ / PDF</span>
          </button>
        </div>
      </div>

      {/* Standalone HTML Viewer & Download Modal */}
      {isHtmlModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 print:hidden">
          <div className="bg-slate-900 border border-indigo-500/40 rounded-3xl w-full max-w-6xl h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 bg-slate-950 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <BookOpen className="w-5 h-5 text-indigo-400" />
                <div>
                  <h4 className="text-sm sm:text-base font-black text-white">
                    پیش‌نمایش زنده و دانلود فایل مستقل HTML رساله فلسفه ارزیابی
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    شامل هر ۱۰ فصل تحلیلی، فهرست تعاملی فصول، فرمول‌ها و منابع علمی — آماده مطالعه آفلاین و چاپ
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadStandaloneArticle}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black transition-all cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>دانلود فایل HTML مستقل</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrintArticle}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black transition-all cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>چاپ / PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsHtmlModalOpen(false)}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-all cursor-pointer"
                >
                  <X className="w-4 h-4" />
                  <span>بستن</span>
                </button>
              </div>
            </div>
            <div className="flex-1 bg-slate-950 p-2 sm:p-4 overflow-hidden">
              <iframe
                title="پیش‌نمایش رساله فلسفه علمی و روان‌شناختی در قالب HTML"
                srcDoc={standaloneHtmlContent}
                className="w-full h-full rounded-2xl border border-slate-800 bg-slate-900"
              />
            </div>
          </div>
        </div>
      )}

      {/* Main Exportable Article Container */}
      <div id="martia-evaluation-philosophy-article" className="space-y-6">
        {/* Hero Banner & Treatise Header */}
        <div className="bg-gradient-to-br from-slate-900 via-indigo-950/80 to-slate-900 border border-indigo-500/30 rounded-2xl p-6 sm:p-8 shadow-xl relative overflow-hidden">
          <div className="absolute -top-24 -left-24 w-72 h-72 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -right-24 w-72 h-72 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-xs font-bold">
                <BookOpen className="w-4 h-4 text-indigo-400" />
                <span>مرجع علمی، آماری و روان‌شناختی (۱۰ فصل تحلیلی)</span>
              </div>

              {onSwitchToDefinitionsTab && (
                <button
                  onClick={onSwitchToDefinitionsTab}
                  className="no-export-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold transition-all cursor-pointer"
                >
                  <span>انتقال به تب تعاریف، فرمول‌ها و جدول جامع</span>
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

          <h1 className="text-xl sm:text-2xl md:text-3xl font-black text-white leading-snug">
            فلسفه علمی و روان‌شناختی نظام ارزیابی، انگیزش و سنجش پیشرفت تحصیلی در Martia Planner
          </h1>
          <p className="text-sm sm:text-base font-bold text-indigo-300/90 leading-relaxed">
            از اندازه‌گیری عملکرد روزانه تا ارزیابی استمرار، عمق یادگیری و رشد واقعی تحصیلی
          </p>

          <p className="text-xs sm:text-sm text-slate-300 leading-7 text-justify pt-2 border-t border-slate-800/80">
            این نوشتار، سند مرجع معماری تحلیلی و انگیزشی برنامه <strong className="text-white">Martia Planner</strong> است. برخلاف راهنماهای فنیِ صرف که تنها به بیان «فرمولِ محاسبه» بسنده می‌کنند، هدف این مقاله پاسخ به پرسش <strong className="text-indigo-300">«چرا؟»</strong> است: چرا ارزیابی تک‌بعدی (صرفاً ساعت مطالعه یا تعداد تست) دانش‌آموز را به بیراهه می‌برد؟ هر شاخص دقیقاً چه بُعدی از رفتار شناختی و فراشناختی یادگیرنده را می‌سنجد؟ ضرایب تشویق و کسر امتیاز بر چه مبنای روان‌شناختی و آماری استوار شده‌اند و کجا باید میان «امتیاز انگیزشی (XP)» و «پیشرفت واقعی تحصیلی» مرز قائل شد؟
          </p>

          {/* 3-Layer Epistemological Separation Legend */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-3">
            <div className="bg-slate-900/90 border border-emerald-500/30 rounded-xl p-3.5 flex items-start gap-3">
              <div className="p-2 rounded-lg bg-emerald-500/15 text-emerald-400 shrink-0 mt-0.5">
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-black text-emerald-300 mb-1">الف) منطق محاسباتی واقعی برنامه</div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  آنچه هم‌اکنون در موتور محاسباتی (کد واقعی برنامه) پیاده‌سازی شده و نمرات، سطوح و هشدارها را تولید می‌کند.
                </p>
              </div>
            </div>

            <div className="bg-slate-900/90 border border-indigo-500/30 rounded-xl p-3.5 flex items-start gap-3">
              <div className="p-2 rounded-lg bg-indigo-500/15 text-indigo-400 shrink-0 mt-0.5">
                <Brain className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-black text-indigo-300 mb-1">ب) مبانی علمی، آماری و روان‌شناختی</div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  پشتوانه نظری در روان‌شناسی تربیتی، علوم شناختی و آمار توصیفی/مقاوم که چرایی انتخاب هر فرمول را تبیین می‌کند.
                </p>
              </div>
            </div>

            <div className="bg-slate-900/90 border border-amber-500/30 rounded-xl p-3.5 flex items-start gap-3">
              <div className="p-2 rounded-lg bg-amber-500/15 text-amber-400 shrink-0 mt-0.5">
                <Lightbulb className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-black text-amber-300 mb-1">ج) نقد علمی و پیشنهادهای اصلاحی</div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  مرزهای محدودیت مدل فعلی و راهکارهای ارتقای سیستم در نسخه‌های آینده، بدون تغییر پنهانی در فرمول‌های جاری.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Table of Contents (TOC) */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <Compass className="w-5 h-5 text-indigo-400" />
            <h2 className="text-sm sm:text-base font-black text-white">
              فهرست تعاملی فصول ده‌گانه مقاله (کلیک برای پرش سریع به هر فصل)
            </h2>
          </div>
          <span className="text-[11px] font-bold text-slate-400 bg-slate-800 px-2.5 py-1 rounded-lg border border-slate-700">
            ۱۰ فصل + پیوست منابع
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {CHAPTERS.map((chap) => {
            const isActive = activeChapterId === chap.id;
            return (
              <button
                key={chap.id}
                data-chapter-target={chap.id}
                onClick={() => scrollToChapter(chap.id)}
                className={`text-right p-3 rounded-xl border transition-all flex items-start gap-3 cursor-pointer ${
                  isActive
                    ? 'bg-indigo-950/60 border-indigo-500/50 shadow-md'
                    : 'bg-slate-950/60 border-slate-800/90 hover:bg-slate-800/60 hover:border-slate-700'
                }`}
              >
                <div className="p-2 rounded-xl bg-slate-900 border border-slate-800 shrink-0 mt-0.5">
                  {chap.icon}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`text-[10px] font-black px-2 py-0.5 rounded-md border ${chap.badgeColor}`}>
                      {chap.number}
                    </span>
                    <span className="text-xs font-black text-white truncate">{chap.title}</span>
                  </div>
                  <p className="text-[11px] text-slate-400 line-clamp-1">{chap.subtitle}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* CHAPTER 1: چرا به یک نظام ارزیابی چندبعدی نیاز داریم؟ */}
      {/* ===================================================================== */}
      <section
        id="chapter-1-multidimensional"
        className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-7 space-y-5 scroll-mt-20 shadow-lg"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <span className="px-3 py-1 rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-xs font-black">
              فصل اول
            </span>
            <h2 className="text-base sm:text-lg font-black text-white">
              چرا به یک نظام ارزیابی چندبعدی نیاز داریم؟
            </h2>
          </div>
          <button
            data-scroll-top="true"
            onClick={scrollToTop}
            className="text-[11px] text-slate-400 hover:text-indigo-300 flex items-center gap-1 cursor-pointer"
          >
            <ArrowUp className="w-3.5 h-3.5" />
            <span>بازگشت به فهرست</span>
          </button>
        </div>

        <div className="space-y-4 text-xs sm:text-sm text-slate-300 leading-7 text-justify">
          <p>
            در اغلب سیستم‌های سنتی برنامه‌ریزی تحصیلی، عملکرد دانش‌آموز تنها با یک متغیر خام سنجیده می‌شود: <strong className="text-white">«امروز چند ساعت درس خواندی؟»</strong> یا در حالت کمی پیشرفته‌تر، <strong className="text-white">«امروز چند تست زدی؟»</strong>. در روان‌شناسی تربیتی و علوم شناختی، این تقلیل‌گرایی را <strong className="text-rose-300">«مغالطه کمیت‌زدگی» (Quantification Fallacy)</strong> می‌نامند. زمانی که یک سیستم تنها ساعت حضور فیزیکی پشت میز را پاداش می‌دهد، یادگیرنده به‌طور ناخودآگاه به سمت رفتارهای شبه‌مطالعه (مطالعه سطحی بدون تمرکز، روزنامه‌خوانی مطالب ساده، یا ثبت ساعات طولانی بدون حل تمرین چالشی) سوق پیدا می‌کند؛ پدیده‌ای که در اقتصاد رفتاری به <strong className="text-amber-300">قانون گودهارت (Goodhart’s Law)</strong> شهرت دارد: <em>«هرگاه یک سنجهٔ خام به هدفِ نهایی تبدیل شود، دیگر سنجهٔ معتبری برای سنجش واقعیت نخواهد بود.»</em>
          </p>

          <div className="bg-rose-950/25 border border-rose-500/30 rounded-xl p-4 space-y-2">
            <div className="flex items-center gap-2 text-rose-300 font-black text-xs sm:text-sm">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>سه آسیب بزرگ ارزیابی تک‌بعدی (ساعت‌محور یا تست‌محورِ صرف):</span>
            </div>
            <ul className="list-disc list-inside space-y-1.5 text-xs text-slate-300 pr-2">
              <li>
                <strong className="text-white">توهم شایستگی (Illusion of Competence):</strong> دانش‌آموز ۸ ساعت کتاب را روخوانی می‌کند، احساس خستگی و تلاش فراوان دارد، اما چون بازیابی فعال (Active Recall) و حل تمرین نداشته، در جلسه آزمون دچار فراموشی می‌شود.
              </li>
              <li>
                <strong className="text-white">فرسودگی ناشی از نوسان‌های افراطی (Boom-and-Bust Burnout):</strong> مطالعه ۱۴ ساعته در یک روز و رها کردن کامل برنامه در ۳ روز بعدی، در میانگینِ ساعتِ هفتگی عددی قابل‌قبول نشان می‌دهد، اما از نظر تثبیت حافظه بلندمدت فاجعه‌بار است.
              </li>
              <li>
                <strong className="text-white">فرار به دروس امن (Comfort-Zone Bias):</strong> دانش‌آموز تمام ساعت مطالعه خود را صرف دروس مورد علاقه می‌کند و دروس چالشی را به تعویق می‌اندازد، در حالی که مجموع ساعت روزانه‌اش بالاست.
              </li>
            </ul>
          </div>

          <h3 className="text-sm sm:text-base font-black text-indigo-300 pt-2">
            معماری هفت‌بعدی سنجش در Martia Planner
          </h3>
          <p>
            برای غلبه بر این آسیب‌ها، موتور تحلیلی <strong className="text-white">Martia Planner</strong> یادگیری را نه یک عدد منفرد، بلکه یک <strong className="text-emerald-300">منشور هفت‌وجهی</strong> می‌بیند که هر بُعد آن توسط شاخص‌های اختصاصی پایش می‌شود:
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-indigo-300">۱. بُعد کمیت و حجم تلاش (Quantity)</span>
                <MathFormula tex="M_{\text{actual}},\; T,\; Q" className="text-[11px]" />
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                سنجش زمان واقعی مطالعه و تعداد تمرین‌های حل‌شده در قیاس با ظرفیت هدف‌گذاری‌شده روزانه، با اعمال سقف اشباع (۱۰۰ تا ۱۱۰) تا از ساعت‌سازی کاذب جلوگیری شود.
              </p>
            </div>

            <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-cyan-300">۲. بُعد تحقق برنامه و نظم اجرایی (Adherence)</span>
                <MathFormula tex="R_{\text{time}}\%,\; F_d,\; \Delta M" className="text-[11px]" />
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                سنجش میزان وفاداری به برنامه ازپیش‌تعیین‌شده (۶۰٪ تحقق زمان + ۴۰٪ تکمیل واقعی تسک‌ها) و تشخیص خطای بیش‌برنامه‌ریزی (Overplanning) یا کم‌برنامه‌ریزی.
              </p>
            </div>

            <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-emerald-300">۳. بُعد کیفیت شناختی یادگیری (Quality)</span>
                <MathFormula tex="q_i,\; Q_w,\; L" className="text-[11px]" />
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                ارزیابی تمرکز، درک مطلب و تسلط در حین هر جلسه مطالعه، همراه با وزن‌دهی زمانی (<MathFormula tex="Q_w" inline />) تا جلسات طولانی‌تر وزن متناسبی در میانگین کیفیت روزانه داشته باشند.
              </p>
            </div>

            <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-purple-300">۴. بُعد عمق یادگیری و تسلط (Learning Depth)</span>
                <MathFormula tex="M_{\text{depth}},\; \text{Mastery}_s" className="text-[11px]" />
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                سنجش اینکه آیا مطالعه به تثبیت عمیق انجامیده است؛ ترکیبی از کیفیت وزنی، امتیاز آموزشی، انطباق زمانی، نرخ اتمام کامل جلسات و پیوستگی.
              </p>
            </div>

            <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-amber-300">۵. بُعد استمرار و خودتنظیمی رفتاری (Continuity)</span>
                <MathFormula tex="C,\; B,\; r_d(k),\; M_d" className="text-[11px]" />
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                پایش مهار عوامل مخل تمرکز (موبایل و فعالیت‌های محدود)، حفظ زنجیره روزهای فعال مؤثر و اعمال بازدارندگی تدریجی در برابر وقفه‌های متوالی غیرمجاز.
              </p>
            </div>

            <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-pink-300">۶. بُعد عملکرد اختصاصی هر درس (Subject Balance)</span>
                <MathFormula tex="XP_{\text{net},s},\; E_s,\; r_s(k_s)" className="text-[11px]" />
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                جلوگیری از پنهان شدن ضعف یک درس در پشت میانگین کل؛ هر درس ترازنامه XP، مرحله (۱ تا ۳۹) و وضعیت استمرار مستقل خودش را دارد.
              </p>
            </div>

            <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5 space-y-1.5 md:col-span-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-teal-300">۷. بُعد پیشرفت واقعی تحصیلی و هم‌سنجی (Educational Alignment)</span>
                <MathFormula tex="E,\; DS,\; \text{Alignment}(XP, E)" className="text-[11px]" />
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                مقایسه مستمر رشد امتیاز انگیزشی (XP) با رشد شاخص آموزشی مستقیم (<MathFormula tex="E" inline />) در بازه‌های هفتگی تا مشخص شود آیا افزایش XP واقعاً با ارتقای کمیت، تمرین و کیفیت مطالعه همراه بوده یا صرفاً ناشی از ساعت‌سازی سطحی است.
              </p>
            </div>
          </div>

          {/* Educational Example Box */}
          <div className="bg-indigo-950/30 border border-indigo-500/30 rounded-xl p-4 space-y-2">
            <div className="flex items-center gap-2 text-indigo-300 font-black text-xs">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>مثال آموزشی: مقایسه دو دانش‌آموز با ساعت مطالعه یکسان</span>
            </div>
            <p className="text-xs text-slate-300 leading-6">
              فرض کنید «دانش‌آموز الف» و «دانش‌آموز ب» هر دو در طول هفته دقیقاً <strong className="text-white">۳۵ ساعت</strong> مطالعه ثبت کرده‌اند. در یک سیستم سنتی، هر دو نمره یکسانی می‌گیرند. اما در <strong className="text-white">Martia Planner</strong>:
              <br />
              • <strong className="text-emerald-300">دانش‌آموز الف</strong> این ۳۵ ساعت را در ۷ روز منظم (روزی ۵ ساعت)، با تکمیل ۹۵٪ جلسات، حل تست متناسب (<MathFormula tex="Q=92" inline />) و کیفیت تمرکز بالا (<MathFormula tex="L=90" inline />) در همه دروس توزیع کرده است. او هم در <MathFormula tex="E" inline />، هم در <MathFormula tex="DS" inline /> و هم در <MathFormula tex="XP_{\text{net}}" inline /> کل و تک‌درس رشد هم‌راستا دارد.
              <br />
              • <strong className="text-rose-300">دانش‌آموز ب</strong> در ۳ روز اول هر روز ۱۱.۵ ساعت فقط درس زیست‌شناسی را روخوانی کرده (بدون تست: <MathFormula tex="Q=15" inline /> و با خستگی و کیفیت پایین: <MathFormula tex="L=55" inline />) و ۴ روز بعدی برنامه خود را رها کرده و دروس ریاضی و فیزیک را اصلاً باز نکرده است. سیستم چندبعدی بلافاصله افت شاخص <MathFormula tex="Q" inline />، جریمه وقفه ۴ روزه، افت مرحله در دروس ریاضی/فیزیک و هشدار «عدم توازن سهم دروس» را برای او صادر می‌کند.
            </p>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* CHAPTER 2: منطق انتخاب شاخص‌ها و فلسفه هرکدام (ساختار ۹ بخشی) */}
      {/* ===================================================================== */}
      <section
        id="chapter-2-indicators-philosophy"
        className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-7 space-y-6 scroll-mt-20 shadow-lg"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <span className="px-3 py-1 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-black">
              فصل دوم
            </span>
            <h2 className="text-base sm:text-lg font-black text-white">
              منطق انتخاب شاخص‌ها و فلسفه هرکدام بر اساس ساختار ۹ بخشی (۷ پرسش بنیادی + کالبدشکافی ریاضی و اختصارات + مثال عددی گام‌به‌گام)
            </h2>
          </div>
          <button
            data-scroll-top="true"
            onClick={scrollToTop}
            className="text-[11px] text-slate-400 hover:text-indigo-300 flex items-center gap-1 cursor-pointer"
          >
            <ArrowUp className="w-3.5 h-3.5" />
            <span>بازگشت به فهرست</span>
          </button>
        </div>

        <p className="text-xs sm:text-sm text-slate-300 leading-7 text-justify">
          در مهندسی شاخص‌های آموزشی <strong className="text-white">Martia Planner</strong>، هیچ متغیری به‌صورت تصادفی وارد معادلات نشده است. در این فصل، هر ۵ خانواده اصلی شاخص‌های برنامه را بر اساس یک <strong className="text-emerald-300">چارچوب تحلیلی ۹ بخشی</strong> بررسی می‌کنیم: <strong className="text-white">بخش‌های ۱ تا ۷</strong> به هفت پرسش بنیادی طراحی و روان‌شناختی پاسخ می‌دهند؛ <strong className="text-amber-300">بخش هشتم</strong> تمام فرمول‌های ریاضی خانواده و کالبدشکافی کامل متغیرها، زیرشاخص‌ها و منشأ انگلیسی حروف اختصاری را ارائه می‌دهد؛ و <strong className="text-cyan-300">بخش نهم</strong> یک مثال عددی و کاربردی گام‌به‌گام از داده‌های خام تا خروجی نهایی نمایش می‌دهد.
        </p>

        {/* ================================================================= */}
        {/* FAMILY A: خانواده شاخص‌های تحقق عملکرد و زمان (T, Q, R_time%, F_d) */}
        {/* ================================================================= */}
        <div className="bg-slate-950/90 border border-indigo-500/35 rounded-2xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <h3 className="text-sm sm:text-base font-black text-indigo-300 flex items-center gap-2">
              <Clock className="w-4 h-4 text-indigo-400 shrink-0" />
              <span>الف) خانواده شاخص‌های تحقق عملکرد و زمان (T، Q، درصد تحقق زمان R_time% و نسبت تحقق روزانه F_d)</span>
            </h3>
            {onNavigateToDefinition && (
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => onNavigateToDefinition('metric-1-study-time-t')}
                  className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 hover:bg-indigo-500/25 cursor-pointer"
                >
                  تعریف شاخص T
                </button>
                <button
                  onClick={() => onNavigateToDefinition('metric-2-exercises-q')}
                  className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 hover:bg-indigo-500/25 cursor-pointer"
                >
                  تعریف شاخص Q
                </button>
                <button
                  onClick={() => onNavigateToDefinition('metric-8-plan-adherence-variance')}
                  className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 hover:bg-indigo-500/25 cursor-pointer"
                >
                  تعریف انطباق برنامه
                </button>
                <button
                  onClick={() => onNavigateToDefinition('metric-12-negative-xp-penalty-demotion')}
                  className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 hover:bg-indigo-500/25 cursor-pointer"
                >
                  تعریف نسبت تحقق F_d
                </button>
              </div>
            )}
          </div>

          {/* Sections 1 to 7: The 7 Fundamental Questions */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 text-xs text-slate-300 leading-6">
            <div className="bg-slate-900/85 p-3.5 rounded-xl border border-slate-800 space-y-1.5">
              <div className="font-black text-indigo-300">بخش ۱ (پرسش اول): این خانواده دقیقاً چه چیزی را اندازه‌گیری می‌کند؟</div>
              <p>
                • <strong className="text-white">شاخص زمان مطالعه (<MathFormula tex="T" inline />):</strong> نسبت زمان مطالعه واقعی (<MathFormula tex="M_{\text{actual}}" inline />) به زمان پیش‌بینی‌شده اولیه (<MathFormula tex="M_{\text{predicted}}" inline />) یا هدف پایه روزانه بر مقیاس ۰ تا ۱۰۰.
                <br />
                • <strong className="text-white">شاخص حل تمرین (<MathFormula tex="Q" inline />):</strong> نسبت تعداد تست و تمرین حل‌شده واقعی (<MathFormula tex="N_{\text{ex,actual}}" inline />) به هدف تمرین روزانه (<MathFormula tex="N_{\text{ex,target}}" inline />).
                <br />
                • <strong className="text-white">درصد تحقق زمانی کارت (<MathFormula tex="R_{\text{time}}\%" inline />):</strong> نسبت خام زمان واقعی به پیش‌بینی‌شده بدون سقف ۱۰۰٪ روی هر کارت فعالیت.
                <br />
                • <strong className="text-white">نسبت تحقق برنامه روز (<MathFormula tex="F_d" inline />):</strong> میزان اجرای واقعی تعهدات روزانه با ترکیب ۶۰٪ تحقق زمان و ۴۰٪ تکمیل تسک‌ها در بازه <MathFormula tex="[0, 1]" inline />.
              </p>
            </div>

            <div className="bg-slate-900/85 p-3.5 rounded-xl border border-slate-800 space-y-1.5">
              <div className="font-black text-indigo-300">بخش ۲ (پرسش دوم): چرا وجود این خانواده از نظر علمی و روان‌شناختی مهم است؟</div>
              <p>
                در روان‌شناسی یادگیری خودتنظیم (Self-Regulated Learning)، نخستین گام کالیبراسیون فراشناختی این است که یادگیرنده فاصله بین «قصد برنامه‌ریزی‌شده» (Intention) و «عملکرد اجراشده» (Action) را ببیند. جداسازی زمان مطالعه (<MathFormula tex="T" inline />)، برون‌داد تمرینی (<MathFormula tex="Q" inline />) و بستن پرونده فعالیت‌ها (<MathFormula tex="F_d" inline />) نشان می‌دهد آیا دانش‌آموز فقط ساعت پر کرده یا واقعاً تمرین حل کرده و ساختار برنامه روزانه را به پایان رسانده است.
              </p>
            </div>

            <div className="bg-slate-900/85 p-3.5 rounded-xl border border-slate-800 space-y-1.5">
              <div className="font-black text-indigo-300">بخش ۳ (پرسش سوم): در غیاب این شاخص‌ها چه خطای تحلیلی یا رفتاری رخ می‌دهد؟</div>
              <p>
                بدون <MathFormula tex="T" inline /> و <MathFormula tex="Q" inline />، کمیت تلاش روزانه قابل اندازه‌گیری نیست. اما اگر فقط <MathFormula tex="T" inline /> باشد و <MathFormula tex="F_d" inline /> نباشد، دانش‌آموز می‌تواند ۵ تسک ۳۰ دقیقه‌ای را نیمه‌کاره رها کند و فقط ۱ تسک مورد علاقه خود را ۳ ساعت طول بدهد؛ در این حالت ساعت مطالعه پر شده (<MathFormula tex="T=100" inline />)، اما ساختار برنامه روزانه متلاشی شده است. همچنین بدون <MathFormula tex="Q" inline />، مطالعه منفعل و روخوانی بدون حل تست همان امتیازِ مطالعه فعال و تست‌محور را می‌گیرد.
              </p>
            </div>

            <div className="bg-slate-900/85 p-3.5 rounded-xl border border-slate-800 space-y-1.5">
              <div className="font-black text-indigo-300">بخش ۴ (پرسش چهارم): منطق ترکیب و وزن‌دهی در این خانواده چیست؟</div>
              <p>
                در شاخص <MathFormula tex="F_d = 0.60 \times \text{TimeRatio} + 0.40 \times \text{CompletionRatio}" inline />، وزن تحقق زمانی <strong className="text-emerald-300">۶۰٪</strong> و وزن تکمیل فعالیت‌ها <strong className="text-emerald-300">۴۰٪</strong> تعیین شده است تا هم حجم زمان صرف‌شده و هم بستن پرونده تسک‌ها (Task Closure) سنجیده شود. در محاسبه <MathFormula tex="\text{CompletionRatio}" inline /> نیز هر فعالیت تکمیل‌شده (<code dir="ltr">completed</code>) وزن کامل <strong className="text-white">۱.۰</strong> و هر فعالیت ناقص (<code dir="ltr">partial</code>) وزن <strong className="text-amber-300">۰.۵۰</strong> می‌گیرد تا تلاش نیمه‌تمام نادیده گرفته نشود اما جای تکمیل کامل را هم نگیرد.
              </p>
            </div>

            <div className="bg-slate-900/85 p-3.5 rounded-xl border border-slate-800 space-y-1.5">
              <div className="font-black text-indigo-300">بخش ۵ (پرسش پنجم): دامنه، سقف و کف (Clamping) شاخص‌ها چقدر است و چرا؟</div>
              <p>
                شاخص‌های <MathFormula tex="T" inline /> و <MathFormula tex="Q" inline /> در لایه امتیاز روزانه در بازه <MathFormula tex="[0, 100]" inline /> مقید می‌شوند (و در مدل نظری XP سقف پاداش اضافه تا ۱۱۰٪ دارند). چرا سقف ۱۰۰٪؟ زیرا فراتر از زمان برنامه‌ریزی‌شده، بازده نهایی مطالعه به دلیل خستگی شناختی کاهش می‌یابد و نبودِ سقف باعث تشویق به کم‌برنامه‌ریزی عمدی (Sandbagging) یا جبران کمبود تست با ساعت‌سازی کاذب می‌شود. در مقابل، <MathFormula tex="R_{\text{time}}\%" inline /> روی کارت فعالیت سقف ۱۰۰٪ ندارد تا انحراف زمانی واقعی (مثلاً ۱۳۳٪) شفاف دیده شود.
              </p>
            </div>

            <div className="bg-slate-900/85 p-3.5 rounded-xl border border-slate-800 space-y-1.5">
              <div className="font-black text-indigo-300">بخش ۶ و ۷ (پرسش ششم و هفتم): زنجیره ورودی/خروجی و راهنمای تفسیر عملیاتی</div>
              <p>
                • <strong className="text-cyan-300">ورودی‌ها:</strong> دقایق واقعی مطالعه (<MathFormula tex="M_{\text{study}}" inline />)، دقایق پیش‌بینی اولیه قفل‌شده (<MathFormula tex="M_{\text{predicted}}" inline />)، تعداد تمرین‌های واقعی و هدف (<MathFormula tex="N_{\text{ex}}" inline />) و شمارنده‌های وضعیت جلسات (<MathFormula tex="N_{\text{comp}}, N_{\text{part}}, N_{\text{total}}" inline />).
                <br />
                • <strong className="text-cyan-300">خروجی‌ها:</strong> تغذیه مستقیم امتیاز آموزشی <MathFormula tex="E" inline />، امتیاز روزانه <MathFormula tex="DS" inline />، تراز <MathFormula tex="XP_{\text{pos}}" inline /> و تعیین نسبت تعهد انجام‌نشده (<MathFormula tex="M_d = 1 - F_d" inline />) در موتور جریمه وقفه.
                <br />
                • <strong className="text-cyan-300">تفسیر:</strong> <MathFormula tex="T \ge 85" inline /> و <MathFormula tex="F_d \ge 0.80" inline /> نشانه انضباط اجرایی استاندارد؛ شکاف بزرگ بین <MathFormula tex="\text{TimeRatio}" inline /> و <MathFormula tex="\text{CompletionRatio}" inline /> نشانه «کش دادن جلسات بدون بستن مباحث» (قانون پارکینسون) است.
              </p>
            </div>
          </div>

          {/* Section 8: Mathematical Formulas & Complete Variable / Acronym Etymology */}
          <div className="bg-indigo-950/25 border border-indigo-500/40 rounded-xl p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-500/30 pb-2.5">
              <div className="font-black text-indigo-300 text-xs sm:text-sm">
                بخش ۸: فرمول‌ها، روابط ریاضی و کالبدشکافی کامل متغیرها و اختصارات خانواده (الف)
              </div>
              <span className="text-[11px] font-mono text-indigo-200 bg-indigo-950/80 px-2.5 py-0.5 rounded-md border border-indigo-500/30" dir="ltr">
                analyticsEngine.ts :: T, Q, R_time%, TimeRatio, CompletionRatio, F_d
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <MathFormula tex="R_{\text{time}}\% = \text{round}\!\left(\frac{M_{\text{actual}}}{M_{\text{predicted}}} \times 100\right) , \quad \Delta M = M_{\text{actual}} - M_{\text{predicted}}" />
              <MathFormula tex="T = \min\!\left(100,\; \text{round}\!\left(\frac{M_{\text{study}}}{M_{\text{target}}} \times 100\right)\right)" />
              <MathFormula tex="Q = \min\!\left(100,\; \text{round}\!\left(\frac{N_{\text{ex,actual}}}{N_{\text{ex,target}}} \times 100\right)\right)" />
              <MathFormula tex="F_d = 0.60 \times \text{TimeRatio} + 0.40 \times \text{CompletionRatio}" />
              <MathFormula tex="\text{TimeRatio}\;(TR) = \min\!\left(1,\; \frac{M_{\text{study}}}{M_{\text{predicted,study}}}\right)" />
              <MathFormula tex="\text{CompletionRatio}\;(CR / \text{TaskRatio}) = \frac{N_{\text{comp}} + 0.50 \times N_{\text{part}}}{N_{\text{total}}}" />
            </div>

            <div className="space-y-2 text-xs text-slate-300 leading-6 bg-slate-950/90 p-3.5 rounded-xl border border-slate-800">
              <div className="font-black text-white">کالبدشکافی تک‌تک اجزای فرمول <MathFormula tex="F_d" inline />، <MathFormula tex="T" inline /> و <MathFormula tex="Q" inline /> و منشأ انگلیسی حروف:</div>
              <ul className="space-y-1.5 list-disc list-inside">
                <li>
                  <strong className="text-indigo-300">شاخص <code dir="ltr">T</code> (Study Time Fulfillment Index):</strong> حرف <code dir="ltr">T</code> برگرفته از واژه انگلیسی <strong>T</strong>ime (زمان مطالعه) است. از تقسیم مجموع دقایق مطالعه واقعی درسی (<code dir="ltr">M_study</code>) بر مجموع دقایق هدف/پیش‌بینی اولیه (<code dir="ltr">M_target</code>) ضرب در ۱۰۰ با سقف ۱۰۰ به دست می‌آید و با وزن ۴۰٪ وارد شاخص آموزشی <code dir="ltr">E</code> می‌شود.
                </li>
                <li>
                  <strong className="text-sky-300">شاخص <code dir="ltr">Q</code> (Questions &amp; Exercises Fulfillment Index):</strong> حرف <code dir="ltr">Q</code> برگرفته از واژه انگلیسی <strong>Q</strong>uestions (سؤالات، تست‌ها و تمرین‌ها) است. از تقسیم تعداد کل تمرین/تست حل‌شده واقعی (<code dir="ltr">N_ex,actual</code>) بر تعداد تمرین هدف (<code dir="ltr">N_ex,target</code>) ضرب در ۱۰۰ با سقف ۱۰۰ حاصل می‌شود و با وزن ۳۰٪ وارد <code dir="ltr">E</code> می‌گردد (اگر در روزی <code dir="ltr">N_ex,target = 0</code> باشد، مقدار <code dir="ltr">Q = null</code> شده و وزن آن خودکار بین <code dir="ltr">T</code> و <code dir="ltr">L</code> سرشکن می‌شود).
                </li>
                <li>
                  <strong className="text-amber-300">شاخص <code dir="ltr">F_d</code> (Daily Fulfillment Ratio — نسبت تحقق برنامه روز):</strong> حرف <code dir="ltr">F</code> برگرفته از <strong>F</strong>ulfillment (تحقق و ایفای تعهد) و زیرنویس <code dir="ltr">d</code> برگرفته از <strong>d</strong>aily / <strong>d</strong>ay (روزانه) است. عددی پیوسته در بازه <code dir="ltr">[0.00, 1.00]</code> (یا ۰٪ تا ۱۰۰٪) که مشخص می‌کند چه کسری از کل تعهد زمانی و فعالیتی روز به انجام رسیده است.
                </li>
                <li>
                  <strong className="text-emerald-300">مؤلفه اول <code dir="ltr">TimeRatio</code> یا <code dir="ltr">TR</code> چیست و چگونه محاسبه می‌شود؟</strong> <code dir="ltr">TR</code> مخفف <strong>T</strong>ime Fulfillment <strong>R</strong>atio (نسبت تحقق زمان در مقیاس ۰ تا ۱) است. فرمول آن <code dir="ltr">TimeRatio = min(1, M_study / M_predicted,study)</code> است؛ یعنی مجموع دقایق مطالعه واقعی تقسیم بر مجموع دقایق پیش‌بینی‌شده اولیه فعالیت‌های درسی همان روز، با سقف <code dir="ltr">1.0</code>. این مؤلفه با ضریب وزنی <code dir="ltr">w_F,time = 60%</code> (۰.۶۰) در <code dir="ltr">F_d</code> ضرب می‌شود.
                </li>
                <li>
                  <strong className="text-cyan-300">مؤلفه دوم <code dir="ltr">CompletionRatio</code> (یا <code dir="ltr">CR</code> / <code dir="ltr">TaskRatio</code>) چیست و از چه داده‌هایی تشکیل شده است؟</strong> <code dir="ltr">CR</code> مخفف Task <strong>C</strong>ompletion <strong>R</strong>atio (نسبت تکمیل فعالیت‌های برنامه‌ریزی‌شده، که در کد برنامه با نام <code dir="ltr">TaskRatio</code> یا <code dir="ltr">Adherence% ÷ 100</code> نیز شناخته می‌شود) است. فرمول آن <code dir="ltr">CompletionRatio = (N_comp + w_part × N_part) / N_total</code> است و از ۴ داده پایه تشکیل شده است:
                  <ul className="pr-5 mt-1 space-y-1 list-circle">
                    <li>
                      <code dir="ltr" className="text-emerald-300">N_comp</code> (<strong>N</strong>umber of <strong>comp</strong>leted tasks): تعداد فعالیت‌های درسی با وضعیت «تکمیل‌شده» که ضریب کامل <code dir="ltr">1.0</code> می‌گیرند.
                    </li>
                    <li>
                      <code dir="ltr" className="text-amber-300">N_part</code> (<strong>N</strong>umber of <strong>part</strong>ial tasks): تعداد فعالیت‌های درسی با وضعیت «ناقص / نیمه‌تمام».
                    </li>
                    <li>
                      <code dir="ltr" className="text-amber-300">w_part = 0.50</code> (<strong>w</strong>eight of <strong>part</strong>ial completion): ضریب اعتبار فعالیت ناقص که در تنظیمات برنامه پیش‌فرض <code dir="ltr">0.50</code> (۵۰٪ یک فعالیت کامل) است.
                    </li>
                    <li>
                      <code dir="ltr" className="text-indigo-300">N_total</code> (<strong>N</strong>umber of <strong>total</strong> planned tasks): کل فعالیت‌های درسی برنامه‌ریزی‌شده روز (<code dir="ltr">N_comp + N_part + N_pend</code> که در آن <code dir="ltr">N_pend</code> تعداد فعالیت‌های رهاشده با وزن <code dir="ltr">0</code> است). این نسبت با وزن <code dir="ltr">w_F,task = 40%</code> (۰.۴۰) در <code dir="ltr">F_d</code> مشارکت می‌کند.
                    </li>
                  </ul>
                </li>
              </ul>
            </div>
          </div>

          {/* Section 9: Step-by-Step Numerical Example */}
          <div className="bg-emerald-950/25 border border-emerald-500/40 rounded-xl p-4 space-y-2.5 text-xs text-slate-200 tabular-nums leading-6">
            <div className="flex items-center gap-2 font-black text-emerald-300 text-xs sm:text-sm">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>بخش ۹: مثال عددی و کاربردی گام‌به‌گام خانواده (الف) — از داده‌های خام تا خروجی نهایی</span>
            </div>
            <p className="text-slate-300">
              فرض کنید دانش‌آموزی برای روز دوشنبه <strong className="text-white">۴ فعالیت درسی</strong> با مجموع زمان پیش‌بینی اولیه <code dir="ltr">M_predicted = 200</code> دقیقه و هدف تمرین <code dir="ltr">N_ex,target = 50</code> تست برنامه‌ریزی کرده است. در پایان روز: <strong className="text-emerald-300">۲ فعالیت را کامل</strong> (<code dir="ltr">N_comp = 2</code>)، <strong className="text-amber-300">۱ فعالیت را ناقص</strong> (<code dir="ltr">N_part = 1</code>) و <strong className="text-rose-300">۱ فعالیت را رها</strong> (<code dir="ltr">N_pend = 1</code>) کرده، در مجموع <code dir="ltr">M_study = 150</code> دقیقه مطالعه واقعی داشته و <code dir="ltr">N_ex,actual = 40</code> تست حل کرده است:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 bg-slate-950/90 p-3 rounded-xl border border-slate-800">
              <div>
                <strong className="text-indigo-300">گام ۱ (محاسبه شاخص زمان T و انحراف زمانی):</strong>
                <br />
                <code dir="ltr">T = min(100, round((150 ÷ 200) × 100)) = 75%</code>
                <br />
                <code dir="ltr">ΔM = 150 - 200 = -50 دقیقه (کسری زمان)</code>
              </div>
              <div>
                <strong className="text-sky-300">گام ۲ (محاسبه شاخص تست و تمرین Q):</strong>
                <br />
                <code dir="ltr">Q = min(100, round((40 ÷ 50) × 100)) = 80%</code>
              </div>
              <div>
                <strong className="text-emerald-300">گام ۳ (محاسبه دو زیرشاخص TimeRatio و CompletionRatio):</strong>
                <br />
                <code dir="ltr">TimeRatio (TR) = min(1, 150 ÷ 200) = 0.75 (۷۵٪)</code>
                <br />
                <code dir="ltr">CompletionRatio (CR) = (2 + 0.50 × 1) ÷ 4 = 2.5 ÷ 4 = 0.625 (۶۲.۵٪)</code>
              </div>
              <div>
                <strong className="text-amber-300">گام ۴ (محاسبه نسبت تحقق روزانه F_d و تعهد انجام‌نشده M_d):</strong>
                <br />
                <code dir="ltr">F_d = (0.60 × 0.75) + (0.40 × 0.625) = 0.45 + 0.25 = 0.70 (۷۰٪)</code>
                <br />
                <code dir="ltr">M_d = 1 - 0.70 = 0.30</code> (چون <code dir="ltr">F_d = 0.70 ≥ 0.50</code> است، روز «فعال مؤثر» محسوب شده و جریمه وقفه صفر است!).
              </div>
            </div>
          </div>
        </div>

        {/* ================================================================= */}
        {/* FAMILY B: خانواده شاخص‌های کیفیت و عمق یادگیری (q_i, Q_w, L, Mastery_s, M_depth) */}
        {/* ================================================================= */}
        <div className="bg-slate-950/90 border border-emerald-500/35 rounded-2xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <h3 className="text-sm sm:text-base font-black text-emerald-300 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>ب) خانواده شاخص‌های کیفیت و عمق یادگیری (q_i، کیفیت وزنی Q_w، شاخص کیفیت L، تسلط درس Mastery_s و ضریب عمق M_depth)</span>
            </h3>
            {onNavigateToDefinition && (
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => onNavigateToDefinition('metric-3-learning-quality-l')}
                  className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25 cursor-pointer"
                >
                  تعریف شاخص L و Q_w
                </button>
                <button
                  onClick={() => onNavigateToDefinition('metric-14-subject-xp-continuity')}
                  className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25 cursor-pointer"
                >
                  تعریف تسلط و M_depth
                </button>
              </div>
            )}
          </div>

          {/* Sections 1 to 7: The 7 Fundamental Questions */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 text-xs text-slate-300 leading-6">
            <div className="bg-slate-900/85 p-3.5 rounded-xl border border-slate-800 space-y-1.5">
              <div className="font-black text-emerald-300">بخش ۱ (پرسش اول): این خانواده چه چیزی را اندازه‌گیری می‌کند؟</div>
              <p>
                این خانواده «عمق پردازش شناختی و تمرکز واقعی حین مطالعه» را می‌سنجد:
                <br />
                • <strong className="text-white">کیفیت جلسه (<MathFormula tex="q_i" inline />):</strong> نمره کیفیت تمرکز و فهم هر جلسه مطالعه بر مقیاس <code dir="ltr">0..10</code>.
                <br />
                • <strong className="text-white">کیفیت وزنی (<MathFormula tex="Q_w" inline />):</strong> میانگین وزنی کیفیت جلسات بر اساس مدت‌زمان مطالعه واقعی هر جلسه (<MathFormula tex="t_i" inline />) بر مقیاس ۰ تا ۱۰.
                <br />
                • <strong className="text-white">شاخص کیفیت یادگیری (<MathFormula tex="L" inline />):</strong> معادل صدگان کیفیت وزنی (<MathFormula tex="\text{round}(Q_w \times 10)" inline />) بر مقیاس ۰ تا ۱۰۰.
                <br />
                • <strong className="text-white">ضریب عمق یادگیری / اثربخشی درس (<MathFormula tex="M_{\text{depth}}" inline />):</strong> ضریبی که تلاش خام هر درس را بر پایه شاخص تسلط ترکیبی آن درس (<MathFormula tex="\text{Mastery}_s" inline />) تعدیل می‌کند.
              </p>
            </div>

            <div className="bg-slate-900/85 p-3.5 rounded-xl border border-slate-800 space-y-1.5">
              <div className="font-black text-emerald-300">بخش ۲ (پرسش دوم): چرا وزن‌دهی زمانی کیفیت (Q_w) از نظر علمی حیاتی است؟</div>
              <p>
                در میانگین حسابی ساده، یک جلسه مطالعه کوتاه ۱۰ دقیقه‌ای با کیفیت عالی (۱۰ از ۱۰) دقیقاً هم‌وزن یک جلسه سنگین ۱۵۰ دقیقه‌ای با کیفیت ضعیف (۴ از ۱۰) در نظر گرفته می‌شود و میانگین کاذب ۷ از ۱۰ می‌دهد! اما در <strong className="text-emerald-300">کیفیت وزنی (<MathFormula tex="Q_w" inline />)</strong>، هر دقیقه مطالعه واقعی به‌مثابه یک رأی مستقل عمل می‌کند؛ بنابراین کیفیتِ جلسه ۱۵۰ دقیقه‌ای ۱۵ برابرِ جلسه ۱۰ دقیقه‌ای در نمره کیفیت روز وزن دارد.
              </p>
            </div>

            <div className="bg-slate-900/85 p-3.5 rounded-xl border border-slate-800 space-y-1.5">
              <div className="font-black text-emerald-300">بخش ۳ (پرسش سوم): در غیاب Q_w و M_depth چه خطایی رخ می‌دهد؟</div>
              <p>
                بدون <MathFormula tex="Q_w" inline /> و <MathFormula tex="M_{\text{depth}}" inline />، مطالعه سطحی، خواب‌آلود و همراه با حواس‌پرتی دقیقاً همان قدر امتیاز روزانه و XP تولید می‌کند که مطالعه عمیق و متمرکز (Deep Work). این خطا باعث می‌شود دانش‌آموز به جای بهبود تمرکز و عمق یادگیری، صرفاً به «پر کردن ساعت با حضور فیزیکی پشت میز» روی بیاورد.
              </p>
            </div>

            <div className="bg-slate-900/85 p-3.5 rounded-xl border border-slate-800 space-y-1.5">
              <div className="font-black text-emerald-300">بخش ۴ (پرسش چهارم): منطق ترکیب چهارگانه در Mastery_s و M_depth چیست؟</div>
              <p>
                در موتور محاسباتی واقعی برنامه (<code dir="ltr">analyticsEngine.ts</code>)، شاخص تسلط هر درس (<MathFormula tex="\text{Mastery}_s \in [0, 1]" inline />) از ترکیب خطی ۴ ستون مکمل ساخته می‌شود: <strong className="text-emerald-300">۴۵٪ کیفیت وزنی درس (<MathFormula tex="Q_{w,s}/10" inline />)</strong> + <strong className="text-indigo-300">۳۵٪ امتیاز آموزشی مستقیم درس (<MathFormula tex="E_s/100" inline />)</strong> + <strong className="text-sky-300">۱۰٪ نسبت تکمیل جلسات درس (<MathFormula tex="\text{TaskRatio}_s" inline />)</strong> + <strong className="text-amber-300">۱۰٪ استمرار روزهای مطالعه درس با سقف ۲۵ روز (<MathFormula tex="\min(1, D_{\text{active},s}/25)" inline />)</strong>. سپس این شاخص تسلط به ضریب عمق یادگیری <MathFormula tex="M_{\text{depth}} = 0.28 + 0.97 \times \text{Mastery}_s" inline /> نگاشت می‌شود.
              </p>
            </div>

            <div className="bg-slate-900/85 p-3.5 rounded-xl border border-slate-800 space-y-1.5">
              <div className="font-black text-emerald-300">بخش ۵ (پرسش پنجم): دامنه، سقف و کف در M_depth چقدر است؟</div>
              <p>
                در تسلط کامل (<MathFormula tex="\text{Mastery}_s = 1.0" inline />)، ضریب <MathFormula tex="M_{\text{depth}}" inline /> به سقف <strong className="text-emerald-300">۱.۲۵× (+۲۵٪ پاداش عمق یادگیری)</strong> می‌رسد؛ در تسلط استاندارد (<MathFormula tex="\text{Mastery}_s \approx 0.74" inline />) برابر <strong className="text-white">۱.۰۰× (خنثی)</strong> است؛ در تسلط متوسط رو به پایین (<MathFormula tex="0.48" inline />) برابر <strong className="text-amber-300">۰.۷۵×</strong> می‌شود و اگر میانگین کیفیت درس بحرانی باشد (<MathFormula tex="Q_{w,s} < 4.0" inline /> از ۱۰)، ضریب جریمه مطالعه سطحی (<code dir="ltr">× 0.65</code>) نیز اعمال می‌گردد تا XP صوری مهار شود اما هرگز تلاش دانش‌آموز صفر مطلق نشود.
              </p>
            </div>

            <div className="bg-slate-900/85 p-3.5 rounded-xl border border-slate-800 space-y-1.5">
              <div className="font-black text-emerald-300">بخش ۶ و ۷ (پرسش ششم و هفتم): زنجیره اثرگذاری و راهنمای تفسیر علمی</div>
              <p>
                • <strong className="text-cyan-300">ورودی‌ها:</strong> نمره کیفیت هر جلسه (<MathFormula tex="q_i" inline />) و دقایق مطالعه واقعی هر جلسه (<MathFormula tex="t_i" inline />)، به همراه <MathFormula tex="E_s" inline />، <MathFormula tex="\text{TaskRatio}_s" inline /> و روزهای فعال درس (<MathFormula tex="D_{\text{active},s}" inline />).
                <br />
                • <strong className="text-cyan-300">خروجی‌ها:</strong> شاخص <MathFormula tex="L" inline /> با وزن ۳۰٪ وارد <MathFormula tex="E" inline /> می‌شود؛ <MathFormula tex="q_i" inline /> پاداش مستقیم XP کیفیت (<code dir="ltr">0.20 × q_i</code>) می‌سازد؛ و <MathFormula tex="M_{\text{depth}}" inline /> مستقیماً در <MathFormula tex="XP_{\text{raw},s}" inline /> ضرب شده و <MathFormula tex="XP_{\text{gross},s}" inline /> درس را تعیین می‌کند.
                <br />
                • <strong className="text-cyan-300">تفسیر:</strong> <MathFormula tex="M_{\text{depth}} \ge 1.05" inline /> ناحیه «تثبیت عمیق و تقویت XP»، بازه <MathFormula tex="[0.90, 1.04]" inline /> ناحیه «تعادل استاندارد»، و <MathFormula tex="M_{\text{depth}} < 0.90" inline /> هشدار «مطالعه سطحی یا رهاسازی جلسات درس» است.
              </p>
            </div>
          </div>

          {/* Section 8: Mathematical Formulas & Complete Variable / Acronym Etymology */}
          <div className="bg-emerald-950/25 border border-emerald-500/40 rounded-xl p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-500/30 pb-2.5">
              <div className="font-black text-emerald-300 text-xs sm:text-sm">
                بخش ۸: فرمول‌ها، روابط ریاضی و کالبدشکافی کامل متغیرها و اختصارات خانواده (ب)
              </div>
              <span className="text-[11px] font-mono text-emerald-200 bg-emerald-950/80 px-2.5 py-0.5 rounded-md border border-emerald-500/30" dir="ltr">
                analyticsEngine.ts :: q_i, Q_w, L, Mastery_s, M_depth
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <MathFormula tex="Q_w = \text{round}_1\!\left(\frac{\sum_{i=1}^{n} (t_i \times q_i)}{\sum_{i=1}^{n} t_i}\right) \in [0, 10]" />
              <MathFormula tex="L = \min\!\left(100,\; \max\!\left(0,\; \text{round}(Q_w \times 10)\right)\right) \in [0, 100]" />
              <MathFormula tex="\text{Mastery}_s = 0.45\left(\frac{Q_{w,s}}{10}\right) + 0.35\left(\frac{E_s}{100}\right) + 0.10\,\text{TaskRatio}_s + 0.10\,\min\!\left(1, \frac{D_{\text{active},s}}{25}\right)" />
              <MathFormula tex="M_{\text{depth}} = \text{round}_2\!\left(\left(0.28 + 0.97 \times \text{Mastery}_s\right) \times \begin{cases} 0.65 & Q_{w,s} < 4.0 \\ 1.00 & Q_{w,s} \ge 4.0 \end{cases}\right)" />
            </div>

            <div className="space-y-2 text-xs text-slate-300 leading-6 bg-slate-950/90 p-3.5 rounded-xl border border-slate-800">
              <div className="font-black text-white">کالبدشکافی کامل متغیرها، زیرشاخص‌ها و منشأ انگلیسی حروف اختصاری:</div>
              <ul className="space-y-1.5 list-disc list-inside">
                <li>
                  <strong className="text-emerald-300">متغیر <code dir="ltr">q_i</code> (Session Learning Quality Score):</strong> حرف کوچک <code dir="ltr">q</code> از واژه <strong>q</strong>uality (کیفیت) و زیرنویس <code dir="ltr">i</code> از <strong>i</strong>ndex (شمارنده جلسه <code dir="ltr">i</code>ام مطالعه در روز یا درس) گرفته شده است. عددی بین <code dir="ltr">0</code> تا <code dir="ltr">10</code> است که دانش‌آموز پس از مطالعه هر فعالیت ثبت می‌کند.
                </li>
                <li>
                  <strong className="text-emerald-300">متغیر <code dir="ltr">t_i</code> (Session Actual Study Time):</strong> حرف <code dir="ltr">t</code> از <strong>t</strong>ime (مدت‌زمان مطالعه واقعی به دقیقه در جلسه <code dir="ltr">i</code>ام) گرفته شده است و به عنوان وزن در صورت و مخرج <code dir="ltr">Q_w</code> قرار می‌گیرد.
                </li>
                <li>
                  <strong className="text-purple-300">شاخص <code dir="ltr">Q_w</code> (Time-Weighted Learning Quality — کیفیت یادگیری وزنی):</strong> حرف بزرگ <code dir="ltr">Q</code> از <strong>Q</strong>uality (کیفیت یادگیری) و زیرنویس <code dir="ltr">w</code> از <strong>w</strong>eighted (وزن‌دهی‌شده با زمان مطالعه واقعی) گرفته شده است. خروجی آن با ۱ رقم اعشار در بازه <code dir="ltr">0.0</code> تا <code dir="ltr">10.0</code> گزارش می‌شود.
                </li>
                <li>
                  <strong className="text-purple-300">شاخص <code dir="ltr">L</code> (Learning Quality Index — شاخص صدگان کیفیت یادگیری):</strong> حرف <code dir="ltr">L</code> برگرفته از واژه انگلیسی <strong>L</strong>earning Quality است. در کد برنامه دقیقاً از رابطه <code dir="ltr">L = round(Q_w × 10)</code> محاسبه می‌شود تا کیفیت وزنی از مقیاس ۰ تا ۱۰ به مقیاس استاندارد ۰ تا ۱۰۰ تبدیل شود و بتواند در کنار <code dir="ltr">T</code> و <code dir="ltr">Q</code> وارد معادله <code dir="ltr">E</code> گردد.
                </li>
                <li>
                  <strong className="text-cyan-300">شاخص <code dir="ltr">Mastery_s</code> (Subject Mastery Composite Index — شاخص ترکیبی تسلط درس):</strong> واژه <strong>Mastery</strong> به معنای تسلط و چیرگی علمی و زیرنویس <code dir="ltr">s</code> مخفف <strong>s</strong>ubject (درس خاص) است. از ۴ زیرشاخص نرمال‌شده در بازه ۰ تا ۱ تشکیل شده است: (۱) <code dir="ltr">Q_w,s / 10</code> با وزن ۴۵٪، (۲) <code dir="ltr">E_s / 100</code> با وزن ۳۵٪ (که تعریف کامل <code dir="ltr">E_s</code> در خانواده ج آمده است: <code dir="ltr">0.40 T_s + 0.30 Q_s + 0.30 L_s</code>)، (۳) <code dir="ltr">TaskRatio_s</code> با وزن ۱۰٪ (نسبت تکمیل جلسات همان درس)، و (۴) <code dir="ltr">min(1, D_active,s / 25)</code> با وزن ۱۰٪ (که <code dir="ltr">D_active,s</code> تعداد روزهای متمایز مطالعه آن درس و عدد <code dir="ltr">25</code> سقف اشباع استمرار روزهاست).
                </li>
                <li>
                  <strong className="text-cyan-300">ضریب <code dir="ltr">M_depth</code> (Learning Depth Multiplier / Effectiveness Multiplier — ضریب عمق یادگیری و اثربخشی درس):</strong> حرف <code dir="ltr">M</code> از <strong>M</strong>ultiplier (ضریب فزاینده/تعدیل‌گر) و زیرنویس <code dir="ltr">depth</code> به معنای «عمق یادگیری» است. در رابط کاربری برنامه با عنوان «ضریب اثربخشی» نیز نمایش داده می‌شود و مستقیماً در تلاش خام درس (<code dir="ltr">XP_raw,s</code>) ضرب می‌گردد.
                </li>
              </ul>
            </div>
          </div>

          {/* Section 9: Step-by-Step Numerical Example */}
          <div className="bg-emerald-950/25 border border-emerald-500/40 rounded-xl p-4 space-y-2.5 text-xs text-slate-200 tabular-nums leading-6">
            <div className="flex items-center gap-2 font-black text-emerald-300 text-xs sm:text-sm">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>بخش ۹: مثال عددی و کاربردی گام‌به‌گام خانواده (ب) — محاسبه Q_w، L، Mastery_s و M_depth</span>
            </div>
            <p className="text-slate-300">
              فرض کنید دانش‌آموزی در درس فیزیک طی دوره ۳ جلسه مطالعه ثبت کرده است: جلسه اول <code dir="ltr">t_1 = 90</code> دقیقه با کیفیت <code dir="ltr">q_1 = 9</code>، جلسه دوم <code dir="ltr">t_2 = 60</code> دقیقه با کیفیت <code dir="ltr">q_2 = 8</code>، و جلسه سوم <code dir="ltr">t_3 = 50</code> دقیقه با کیفیت <code dir="ltr">q_3 = 7</code> (مجموع زمان <code dir="ltr">200</code> دقیقه در <code dir="ltr">D_active,s = 3</code> روز مجزا؛ هر ۳ جلسه تکمیل‌شده <code dir="ltr">TaskRatio_s = 1.0</code> و امتیاز آموزشی درس <code dir="ltr">E_s = 88%</code>):
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 bg-slate-950/90 p-3 rounded-xl border border-slate-800">
              <div>
                <strong className="text-emerald-300">گام ۱ (محاسبه کیفیت وزنی Q_w و شاخص L):</strong>
                <br />
                <code dir="ltr">Σ(t_i × q_i) = (90×9) + (60×8) + (50×7) = 810 + 480 + 350 = 1640</code>
                <br />
                <code dir="ltr">Q_w = 1640 ÷ 200 = 8.2 از ۱۰</code> ← <code dir="ltr">L = round(8.2 × 10) = 82%</code>
              </div>
              <div>
                <strong className="text-cyan-300">گام ۲ (محاسبه شاخص تسلط درس Mastery_s و ضریب M_depth):</strong>
                <br />
                <code dir="ltr">Mastery_s = 0.45×(8.2/10) + 0.35×(88/100) + 0.10×(1.0) + 0.10×min(1, 3/25)</code>
                <br />
                <code dir="ltr">Mastery_s = 0.369 + 0.308 + 0.100 + 0.012 = 0.789</code>
                <br />
                <code dir="ltr">M_depth = round2(0.28 + 0.97 × 0.789) = round2(1.0453) = 1.05x (+۵٪ تقویت XP درس)</code>
              </div>
            </div>
          </div>
        </div>

        {/* ================================================================= */}
        {/* FAMILY C: خانواده شاخص‌های عملکرد ترکیبی آموزشی و خودتنظیمی (E, C_i, C, DS) */}
        {/* ================================================================= */}
        <div className="bg-slate-950/90 border border-purple-500/35 rounded-2xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <h3 className="text-sm sm:text-base font-black text-purple-300 flex items-center gap-2">
              <Activity className="w-4 h-4 text-purple-400 shrink-0" />
              <span>ج) خانواده شاخص‌های عملکرد ترکیبی آموزشی و خودتنظیمی دیجیتال (E، C_i، C و امتیاز نهایی روزانه DS / S)</span>
            </h3>
            {onNavigateToDefinition && (
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => onNavigateToDefinition('metric-4-educational-score-e')}
                  className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-purple-500/15 text-purple-300 border border-purple-500/30 hover:bg-purple-500/25 cursor-pointer"
                >
                  تعریف شاخص E
                </button>
                <button
                  onClick={() => onNavigateToDefinition('metric-5-restricted-control-c')}
                  className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-purple-500/15 text-purple-300 border border-purple-500/30 hover:bg-purple-500/25 cursor-pointer"
                >
                  تعریف شاخص C
                </button>
                <button
                  onClick={() => onNavigateToDefinition('metric-6-final-daily-score-ds')}
                  className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-purple-500/15 text-purple-300 border border-purple-500/30 hover:bg-purple-500/25 cursor-pointer"
                >
                  تعریف شاخص DS
                </button>
              </div>
            )}
          </div>

          {/* Sections 1 to 7: The 7 Fundamental Questions */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 text-xs text-slate-300 leading-6">
            <div className="bg-slate-900/85 p-3.5 rounded-xl border border-slate-800 space-y-1.5">
              <div className="font-black text-purple-300">بخش ۱ (پرسش اول): این خانواده دقیقاً چه چیزی را اندازه‌گیری می‌کند؟</div>
              <p>
                • <strong className="text-white">امتیاز مستقیم آموزشی روز (<MathFormula tex="E" inline />):</strong> سنتز سه‌بعدی عملکرد درسی روزانه از ترکیب تحقق زمان (<MathFormula tex="T" inline />)، تحقق تمرین (<MathFormula tex="Q" inline />) و کیفیت یادگیری (<MathFormula tex="L" inline />).
                <br />
                • <strong className="text-white">شاخص کنترل فعالیت‌های محدودشونده (<MathFormula tex="C" inline /> و <MathFormula tex="C_i" inline />):</strong> میزان پایبندی دانش‌آموز به سقف مجاز روزانه در فعالیت‌های پرریسک و حواس‌پرت‌کن (شبکه‌های اجتماعی، بازی ویدیویی، وب‌گردی غیرضروری).
                <br />
                • <strong className="text-white">امتیاز نهایی عملکرد روزانه (<MathFormula tex="DS" inline /> یا <MathFormula tex="S" inline />):</strong> نمره جامع ۰ تا ۱۰۰ روز که ۸۰٪ عملکرد آموزشی (<MathFormula tex="E" inline />) را با ۲۰٪ خودتنظیمی دیجیتال (<MathFormula tex="C" inline />) یکپارچه می‌سازد.
              </p>
            </div>

            <div className="bg-slate-900/85 p-3.5 rounded-xl border border-slate-800 space-y-1.5">
              <div className="font-black text-purple-300">بخش ۲ (پرسش دوم): چرا ترکیب عملکرد آموزشی (E) با کنترل محرک‌ها (C) ضروری است؟</div>
              <p>
                پژوهش‌های علوم اعصاب شناختی نشان می‌دهند که تثبیت حافظه بلندمدت (Memory Consolidation) در هیپوکامپ نه فقط در حین مطالعه، بلکه در ساعات پس از مطالعه رخ می‌دهد. بمباران مغز با محرک‌های دوپامینی سریع (اسکرول شبکه‌های اجتماعی و بازی‌های سنگین بیش از سقف مجاز) توجه پایدار را متلاشی کرده و تداخل پس‌نگر (Retroactive Interference) ایجاد می‌کند. بنابراین بهداشت دیجیتال بخشی جدایی‌ناپذیر از کیفیت روز تحصیلی است.
              </p>
            </div>

            <div className="bg-slate-900/85 p-3.5 rounded-xl border border-slate-800 space-y-1.5">
              <div className="font-black text-purple-300">بخش ۳ (پرسش سوم): در غیاب E، C یا DS چه خطایی رخ می‌دهد؟</div>
              <p>
                اگر شاخص ترکیبی <MathFormula tex="E" inline /> نباشد، کاربر با سه عدد پراکنده (<MathFormula tex="T, Q, L" inline />) روبه‌روست و نمی‌تواند برآیند آموزشی روز یا درس (<MathFormula tex="E_s" inline />) را در یک نگاه بسنجد. اگر شاخص <MathFormula tex="C" inline /> در <MathFormula tex="DS" inline /> حضور نداشته باشد، دانش‌آموزی که ۴ ساعت درس خوانده اما ۶ ساعت در شبکه‌های اجتماعی غرق شده و چرخه خواب و تمرکز خود را تخریب کرده، نمره روزانه کاذب ۱۰۰ دریافت می‌کند!
              </p>
            </div>

            <div className="bg-slate-900/85 p-3.5 rounded-xl border border-slate-800 space-y-1.5">
              <div className="font-black text-purple-300">بخش ۴ (پرسش چهارم): منطق وزن‌دهی ۴۰/۳۰/۳۰ در E و ۸۰/۲۰ در DS چیست؟</div>
              <p>
                • در <MathFormula tex="E = 0.40\,T + 0.30\,Q + 0.30\,L" inline />، زمان مطالعه (<MathFormula tex="T" inline /> با وزن ۴۰٪) بستر لازم برای یادگیری است؛ اما ۶۰٪ وزن به «خروجی تمرینی (<MathFormula tex="Q" inline />: ۳۰٪) و کیفیت تمرکز (<MathFormula tex="L" inline />: ۳۰٪)» داده شده تا کمیتِ صرف هرگز نتواند به تنهایی نمره آموزشی بالا بسازد. همچنین اگر در روزی هدف تست وجود نداشته باشد (<MathFormula tex="Q = \text{null}" inline />)، مخرج وزن‌ها به‌طور خودکار نرمال‌سازی شده (<MathFormula tex="0.40 + 0.30 = 0.70" inline />) تا دانش‌آموز ناعادلانه جریمه نشود.
                <br />
                • در <MathFormula tex="DS = 0.80\,E + 0.20\,C" inline />، هسته اصلی روز همچنان مطالعه است (۸۰٪)، اما ۲۰٪ وزن به کنترل سرگرمی‌ها اختصاص یافته تا نقش یک «تعدیل‌گر انضباطی» را ایفا کند.
              </p>
            </div>

            <div className="bg-slate-900/85 p-3.5 rounded-xl border border-slate-800 space-y-1.5">
              <div className="font-black text-purple-300">بخش ۵ (پرسش پنجم): دامنه، سقف و کف در E، C_i و DS چگونه تعریف شده است؟</div>
              <p>
                هر سه شاخص <MathFormula tex="E" inline />، <MathFormula tex="C" inline /> و <MathFormula tex="DS" inline /> در بازه استاندارد <MathFormula tex="[0, 100]" inline /> قرار دارند. در شاخص کنترل هر فعالیت محدودشونده (<MathFormula tex="C_i = \min(100, \text{round}((M_{\text{allowed},i} / M_{\text{actual},i}) \times 100))" inline />)، تا زمانی که زمان مصرفی واقعی کمتر یا مساوی سقف مجاز باشد (<MathFormula tex="M_{\text{actual},i} \le M_{\text{allowed},i}" inline />)، نمره کامل <strong className="text-emerald-300">۱۰۰٪</strong> اعطا می‌شود؛ و با عبور از سقف مجاز، نمره به صورت نسبت معکوس کاهش می‌یابد (مثلاً مصرف ۱۲۰ دقیقه در برابر سقف ۶۰ دقیقه ← <MathFormula tex="C_i = 50\%" inline />).
              </p>
            </div>

            <div className="bg-slate-900/85 p-3.5 rounded-xl border border-slate-800 space-y-1.5">
              <div className="font-black text-purple-300">بخش ۶ و ۷ (پرسش ششم و هفتم): زنجیره اثرگذاری و راهنمای تفسیر</div>
              <p>
                • <strong className="text-cyan-300">ورودی‌ها:</strong> شاخص‌های پایه <MathFormula tex="T, Q, L" inline />، وزن‌های قابل‌تنظیم <MathFormula tex="w_T, w_Q, w_L" inline />، دقایق مجاز (<MathFormula tex="M_{\text{allowed},i}" inline />) و دقایق واقعی (<MathFormula tex="M_{\text{actual},i}" inline />) فعالیت‌های محدودشونده و وزن‌های <MathFormula tex="w_E, w_C" inline />.
                <br />
                • <strong className="text-cyan-300">خروجی‌ها:</strong> تغذیه مستقیم میانگین عملکرد دوره (<MathFormula tex="\text{Period\_DS}" inline />)، شاخص تسلط درس (<MathFormula tex="E_s \to \text{Mastery}_s" inline />) و ماژول هم‌سنجی رشد XP با رشد آموزشی (<MathFormula tex="\Delta E" inline />).
                <br />
                • <strong className="text-cyan-300">تفسیر:</strong> <MathFormula tex="DS \ge 85" inline /> روز تراز اول؛ <MathFormula tex="E \ge 85" inline /> اما <MathFormula tex="C < 60" inline /> نشانه «مطالعه خوب اما نشت شدید تمرکز در سرگرمی‌های دیجیتال» است.
              </p>
            </div>
          </div>

          {/* Section 8: Mathematical Formulas & Complete Variable / Acronym Etymology */}
          <div className="bg-purple-950/25 border border-purple-500/40 rounded-xl p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-purple-500/30 pb-2.5">
              <div className="font-black text-purple-300 text-xs sm:text-sm">
                بخش ۸: فرمول‌ها، روابط ریاضی و کالبدشکافی کامل متغیرها و اختصارات خانواده (ج)
              </div>
              <span className="text-[11px] font-mono text-purple-200 bg-purple-950/80 px-2.5 py-0.5 rounded-md border border-purple-500/30" dir="ltr">
                analyticsEngine.ts :: E, E_s, C_i, C, DS (S)
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <MathFormula tex="E = \text{round}\!\left(\frac{w_T \cdot T + w_Q \cdot Q + w_L \cdot L}{\sum w_{\text{active}}}\right) = 0.40\,T + 0.30\,Q + 0.30\,L" />
              <MathFormula tex="C_i = \begin{cases} 100 & M_{\text{actual},i} = 0, M_{\text{allowed},i} > 0 \\ 0 & M_{\text{allowed},i} = 0, M_{\text{actual},i} > 0 \\ \min\!\left(100, \text{round}\!\left(\frac{M_{\text{allowed},i}}{M_{\text{actual},i}} \times 100\right)\right) & \text{otherwise} \end{cases}" />
              <MathFormula tex="C = \text{round}\!\left(\frac{\sum (C_i \times w_i)}{\sum w_i}\right) , \quad w_i = \max(1, M_{\text{allowed},i} \text{ or } M_{\text{actual},i}) \times \text{impactWeight}_i" />
              <MathFormula tex="DS\;\text{(یا } S\text{)} = \text{round}\!\left(\frac{w_E \cdot E + w_C \cdot C}{w_E + w_C}\right) = \text{round}(0.80\,E + 0.20\,C)" />
            </div>

            <div className="space-y-2 text-xs text-slate-300 leading-6 bg-slate-950/90 p-3.5 rounded-xl border border-slate-800">
              <div className="font-black text-white">کالبدشکافی کامل متغیرها، زیرشاخص‌ها و منشأ انگلیسی حروف اختصاری:</div>
              <ul className="space-y-1.5 list-disc list-inside">
                <li>
                  <strong className="text-indigo-300">شاخص <code dir="ltr">E</code> و <code dir="ltr">E_s</code> (Direct Educational Composite Score):</strong> حرف <code dir="ltr">E</code> برگرفته از واژه انگلیسی <strong>E</strong>ducational (آموزشی) است. <code dir="ltr">E</code> امتیاز مستقیم آموزشی کل روز و <code dir="ltr">E_s</code> امتیاز مستقیم آموزشی درس <code dir="ltr">s</code> است. از ۳ زیرشاخص <code dir="ltr">T</code> (تحقق زمان، تعریف‌شده در خانواده الف)، <code dir="ltr">Q</code> (تحقق تمرین، خانواده الف) و <code dir="ltr">L</code> (کیفیت یادگیری وزنی، خانواده ب) با ضرایب پیش‌فرض <code dir="ltr">w_T = 40%</code>، <code dir="ltr">w_Q = 30%</code> و <code dir="ltr">w_L = 30%</code> تشکیل شده است. <code dir="ltr">Σw_active</code> مجموع وزن مؤلفه‌هایی است که در آن روز مقدار غیرتهی (<code dir="ltr">non-null</code>) دارند.
                </li>
                <li>
                  <strong className="text-amber-300">شاخص <code dir="ltr">C_i</code> و <code dir="ltr">C</code> (Restricted Activities Control Index):</strong> حرف <code dir="ltr">C</code> برگرفته از واژه انگلیسی <strong>C</strong>ontrol (کنترل و مهار محرک‌های محدودشونده) است. در فرمول <code dir="ltr">C_i</code>، متغیر <code dir="ltr">M_allowed,i</code> سقف دقایق مجاز پیش‌بینی‌شده برای فعالیت محدودشونده <code dir="ltr">i</code>ام و <code dir="ltr">M_actual,i</code> دقایق مصرف‌شده واقعی است. شاخص کل <code dir="ltr">C</code> میانگین وزنی <code dir="ltr">C_i</code>ها بر اساس حجم زمانی و ضریب اثرگذاری (<code dir="ltr">impactWeight_i</code>) هر فعالیت محدودشونده است. (نکته تطبیقی: در پیاده‌سازی واقعی کد <code dir="ltr">analyticsEngine.ts</code> از فرمول نسبتی <code dir="ltr">min(100, (M_allowed / M_actual) × 100)</code> استفاده می‌شود که در مقادیر بسیار بزرگ نیز هرگز منفی نمی‌شود و به‌صورت مجانبی به ۰ میل می‌کند؛ در حالی که رابطه خطی «کسر ۱ امتیاز به ازای هر ۶ دقیقه مازاد» یک تقریب مفهومی حول نقطه سقف مجاز ۶۰ دقیقه‌ای است).
                </li>
                <li>
                  <strong className="text-emerald-300">شاخص <code dir="ltr">DS</code> یا <code dir="ltr">S</code> (Final Daily Score — امتیاز نهایی عملکرد روزانه):</strong> حروف <code dir="ltr">DS</code> برگرفته از <strong>D</strong>aily <strong>S</strong>core (و نماد تک‌حرفی <code dir="ltr">S</code> برگرفته از Final Daily <strong>S</strong>core) است. با ترکیب <code dir="ltr">w_E = 80%</code> از امتیاز آموزشی <code dir="ltr">E</code> و <code dir="ltr">w_C = 20%</code> از شاخص کنترل <code dir="ltr">C</code> محاسبه می‌شود (اگر در روزی فقط فعالیت درسی ثبت شده باشد و هیچ فعالیت محدودشونده‌ای تعریف نشده باشد، <code dir="ltr">C = null</code> بوده و <code dir="ltr">DS = E</code> خواهد بود).
                </li>
              </ul>
            </div>
          </div>

          {/* Section 9: Step-by-Step Numerical Example */}
          <div className="bg-emerald-950/25 border border-emerald-500/40 rounded-xl p-4 space-y-2.5 text-xs text-slate-200 tabular-nums leading-6">
            <div className="flex items-center gap-2 font-black text-emerald-300 text-xs sm:text-sm">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>بخش ۹: مثال عددی و کاربردی گام‌به‌گام خانواده (ج) — محاسبه E، C و امتیاز نهایی روزانه DS</span>
            </div>
            <p className="text-slate-300">
              در ادامه مثال روز دوشنبه (خانواده الف و ب)، دیدیم که دانش‌آموز به <code dir="ltr">T = 75%</code>، <code dir="ltr">Q = 80%</code> و <code dir="ltr">L = 82%</code> دست یافته است. حال فرض کنید او برای فعالیت محدودشونده «موبایل و شبکه اجتماعی» سقف مجاز <code dir="ltr">M_allowed = 60</code> دقیقه تعیین کرده اما در عمل <code dir="ltr">M_actual = 80</code> دقیقه در موبایل وقت گذرانده است:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 bg-slate-950/90 p-3 rounded-xl border border-slate-800">
              <div>
                <strong className="text-indigo-300">گام ۱ (محاسبه امتیاز مستقیم آموزشی E):</strong>
                <br />
                <code dir="ltr">E = round(0.40×75 + 0.30×80 + 0.30×82)</code>
                <br />
                <code dir="ltr">E = round(30.0 + 24.0 + 24.6) = round(78.6) = 79%</code>
              </div>
              <div>
                <strong className="text-amber-300">گام ۲ (محاسبه شاخص کنترل سرگرمی C):</strong>
                <br />
                <code dir="ltr">C = min(100, round((60 ÷ 80) × 100))</code>
                <br />
                <code dir="ltr">C = round(0.75 × 100) = 75%</code>
              </div>
              <div>
                <strong className="text-emerald-300">گام ۳ (محاسبه امتیاز نهایی عملکرد روزانه DS):</strong>
                <br />
                <code dir="ltr">DS = round((0.80 × 79) + (0.20 × 75))</code>
                <br />
                <code dir="ltr">DS = round(63.2 + 15.0) = round(78.2) = 78%</code>
              </div>
            </div>
          </div>
        </div>

        {/* ================================================================= */}
        {/* FAMILY D: خانواده شاخص‌های XP، پاداش عملکرد و جریمه وقفه (XP_pos, XP_raw,s, P_d, P_s, XP_net) */}
        {/* ================================================================= */}
        <div className="bg-slate-950/90 border border-amber-500/35 rounded-2xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <h3 className="text-sm sm:text-base font-black text-amber-300 flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-400 shrink-0" />
              <span>د) خانواده شاخص‌های امتیاز تجربه (XP)، پاداش ۵ منبعی، جریمه هوشمند وقفه (P_d, P_s) و تراز خالص (XP_net)</span>
            </h3>
            {onNavigateToDefinition && (
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => onNavigateToDefinition('metric-11-positive-xp-formula')}
                  className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30 hover:bg-amber-500/25 cursor-pointer"
                >
                  فرمول XP مثبت (۱۱)
                </button>
                <button
                  onClick={() => onNavigateToDefinition('metric-12-negative-xp-penalty-demotion')}
                  className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30 hover:bg-amber-500/25 cursor-pointer"
                >
                  فرمول جریمه وقفه (۱۲)
                </button>
                <button
                  onClick={() => onNavigateToDefinition('metric-18-net-global-level-balance')}
                  className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30 hover:bg-amber-500/25 cursor-pointer"
                >
                  تراز خالص XP کل (۱۸)
                </button>
              </div>
            )}
          </div>

          {/* Sections 1 to 7: The 7 Fundamental Questions */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 text-xs text-slate-300 leading-6">
            <div className="bg-slate-900/85 p-3.5 rounded-xl border border-slate-800 space-y-1.5">
              <div className="font-black text-amber-300">بخش ۱ (پرسش اول): این خانواده دقیقاً چه چیزی را اندازه‌گیری می‌کند؟</div>
              <p>
                این خانواده «سرمایه انباشتی تلاش، عمق یادگیری و استمرار تاریخی دانش‌آموز» را در قالب امتیاز تجربه (<strong className="text-amber-300">XP: eXperience Points</strong>) می‌سنجد:
                <br />
                • <strong className="text-white">XP مثبت روزانه (<MathFormula tex="XP_{\text{pos}}" inline />) و تلاش خام درس (<MathFormula tex="XP_{\text{raw},s}" inline />):</strong> مجموع پاداش حاصل از ۵ منبع رفتاری (تکمیل کامل، تکمیل ناقص، دقایق مطالعه، تعداد تست حل‌شده و کیفیت جلسات) به علاوه پاداش روز فعال در سطح تک‌درس.
                <br />
                • <strong className="text-white">جریمه وقفه روزانه (<MathFormula tex="P_d" inline />) و جریمه نوبت ازدست‌رفته درس (<MathFormula tex="P_s" inline />):</strong> کسر امتیاز هوشمند در روزها یا نوبت‌هایی که دانش‌آموز برنامه ثبت‌شده را رها کرده است.
                <br />
                • <strong className="text-white">تراز خالص (<MathFormula tex="XP_{\text{net}}" inline /> و <MathFormula tex="XP_{\text{net},s}" inline />):</strong> تفاضل XP ناخالص و مجموع جریمه‌ها با کف صفر.
              </p>
            </div>

            <div className="bg-slate-900/85 p-3.5 rounded-xl border border-slate-800 space-y-1.5">
              <div className="font-black text-amber-300">بخش ۲ (پرسش دوم): چرا جداسازی XP از نمره روزانه (DS) ضرورت دارد؟</div>
              <p>
                نمره روزانه (<MathFormula tex="DS \in [0, 100]" inline />) یک «شاخص وضعیت لحظه‌ای» (State Indicator) است که هر صبح از صفر شروع می‌شود؛ اگر دانش‌آموز با یک برنامه سبک ۶۰ دقیقه‌ای ۱۰۰٪ برنامه را اجرا کند، <MathFormula tex="DS=100" inline /> می‌گیرد. اما <strong className="text-amber-300">XP</strong> یک «دارایی تجمعی و حجم‌حساس» (Volume-Sensitive Cumulative Asset) است؛ کسی که ۳۰۰ دقیقه مطالعه عمیق و ۱۰۰ تست ثبت کرده، XP بسیار بیشتری نسبت به برنامه سبک ۶۰ دقیقه‌ای ذخیره می‌کند.
              </p>
            </div>

            <div className="bg-slate-900/85 p-3.5 rounded-xl border border-slate-800 space-y-1.5">
              <div className="font-black text-amber-300">بخش ۳ (پرسش سوم): در غیاب تراز دوطرفه (+XP و -XP) چه خطایی رخ می‌دهد؟</div>
              <p>
                اگر فقط XP مثبت وجود داشته باشد و جریمه وقفه (<MathFormula tex="P_d, P_s" inline />) وجود نداشته باشد، سطح دانش‌آموز هرگز در اثر رها کردن دوهفته‌ای درس کاهش نمی‌یابد و تراز XP به یک «عدد تاریخی راکد» تبدیل می‌شود که هیچ حساسیتی به قطع زنجیره مطالعه ندارد. برعکس، اگر جریمه بدون سقف و بدون شرط معافیت باشد، باعث دلسردی و رهاسازی کامل برنامه (What-the-Hell Effect) می‌گردد.
              </p>
            </div>

            <div className="bg-slate-900/85 p-3.5 rounded-xl border border-slate-800 space-y-1.5">
              <div className="font-black text-amber-300">بخش ۴ (پرسش چهارم): منطق ضرایب ۵ منبع XP مثبت و ۳ عامل جریمه چیست؟</div>
              <p>
                در موتور واقعی برنامه (<code dir="ltr">analyticsEngine.ts</code>)، مقیاس ۱/۱۰ کالیبره شده است: هر فعالیت کامل <strong className="text-emerald-300">+۵.۰ XP</strong>، هر فعالیت ناقص <strong className="text-emerald-300">+۲.۵ XP</strong>، هر ۵۰ دقیقه مطالعه <strong className="text-emerald-300">+۱.۰ XP</strong> (<code dir="ltr">0.02 XP/min</code>)، هر تست حل‌شده <strong className="text-emerald-300">+۰.۲۰ XP</strong> (هر ۵ تست = ۱ XP) و هر نمره کیفیت جلسه <strong className="text-emerald-300">+۰.۲۰ × q_i XP</strong> تولید می‌کند تا بین بستن تسک‌ها، حجم زمان، حجم تست و کیفیت تعادل برقرار شود. در جریمه <MathFormula tex="P_d = B \times r_d(k) \times M_d" inline /> نیز پایه جریمه (<MathFormula tex="B" inline />) درون‌فردی است، <MathFormula tex="r_d(k)" inline /> تکرار غیبت را تشدید می‌کند و <MathFormula tex="M_d = 1 - F_d" inline /> به اندازه بخش انجام‌شده برنامه تخفیف می‌دهد.
              </p>
            </div>

            <div className="bg-slate-900/85 p-3.5 rounded-xl border border-slate-800 space-y-1.5">
              <div className="font-black text-amber-300">بخش ۵ (پرسش پنجم): دامنه، سقف، کف و شروط معافیت (Grace Thresholds) چیست؟</div>
              <p>
                • <strong className="text-emerald-300">شرط معافیت روز فعال مؤثر:</strong> هرگاه در یک روز <MathFormula tex="F_d \ge 0.50" inline /> باشد <strong>یا</strong> حداقل ۳۰ دقیقه مطالعه واقعی با کیفیت <MathFormula tex="\ge 4" inline /> ثبت شود، جریمه آن روز <strong className="text-emerald-300">صفر (<MathFormula tex="P_d = 0" inline />)</strong> است و شمارنده غیبت متوالی (<MathFormula tex="k" inline />) صفر می‌شود.
                <br />
                • <strong className="text-rose-300">سقف و کف پایه جریمه و ضریب تکرار:</strong> در سطح کل، پایه جریمه <MathFormula tex="B = \text{clamp}(0.10 \times \text{AvgActiveXP}, 1.0, 10.0)" inline /> و ضریب تشدید <MathFormula tex="r_d(k) = \min(4.0, 1.0 + 0.50(k-1))" inline /> سقف دارد. در سطح تک‌درس نیز <MathFormula tex="B_s \in [0.60, 4.50]" inline /> و <MathFormula tex="r_s(k_s) \in [1.00, 2.50]" inline /> با گام <code dir="ltr">+0.35</code> مقید شده و <MathFormula tex="XP_{\text{net}} \ge 0" inline /> هرگز منفی نمی‌شود.
              </p>
            </div>

            <div className="bg-slate-900/85 p-3.5 rounded-xl border border-slate-800 space-y-1.5">
              <div className="font-black text-amber-300">بخش ۶ و ۷ (پرسش ششم و هفتم): زنجیره اثرگذاری و راهنمای تفسیر</div>
              <p>
                • <strong className="text-cyan-300">ورودی‌ها:</strong> شمارنده‌های فعالیت (<MathFormula tex="N_{\text{comp}}, N_{\text{part}}" inline />)، دقایق مطالعه (<MathFormula tex="M_{\text{study}}" inline />)، تعداد تست (<MathFormula tex="N_{\text{ex}}" inline />)، نمرات کیفیت (<MathFormula tex="q_i" inline />)، ضریب عمق درس (<MathFormula tex="M_{\text{depth}}" inline />) و نسبت تحقق (<MathFormula tex="F_d, F_s" inline />).
                <br />
                • <strong className="text-cyan-300">خروجی‌ها:</strong> تعیین مستقیم مرحله ۱ تا ۳۹ در سطح کل و سطح هر درس، تشخیص تنزل مرحله (Demotion) و محاسبه سرعت هفتگی کسب XP.
                <br />
                • <strong className="text-cyan-300">تفسیر:</strong> فاصله صفر بین <MathFormula tex="XP_{\text{gross}}" inline /> و <MathFormula tex="XP_{\text{net}}" inline /> نشانه پیوستگی کامل بدون روز ازدست‌رفته است؛ رشد <MathFormula tex="XP_{\text{neg}}" inline /> بیش از ۱۵٪ کل XP ناخالص نشانه الگوی مطالعه مقطعی و پرنوسان است.
              </p>
            </div>
          </div>

          {/* Section 8: Mathematical Formulas & Complete Variable / Acronym Etymology */}
          <div className="bg-amber-950/25 border border-amber-500/40 rounded-xl p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/30 pb-2.5">
              <div className="font-black text-amber-300 text-xs sm:text-sm">
                بخش ۸: فرمول‌ها، روابط ریاضی و کالبدشکافی کامل متغیرها و اختصارات خانواده (د)
              </div>
              <span className="text-[11px] font-mono text-amber-200 bg-amber-950/80 px-2.5 py-0.5 rounded-md border border-amber-500/30" dir="ltr">
                analyticsEngine.ts :: XP_pos, XP_raw,s, XP_gross,s, P_d, P_s, XP_net
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <MathFormula tex="XP_{\text{pos}} = 5.0\,N_{\text{comp}} + 2.5\,N_{\text{part}} + \frac{M_{\text{study}}}{50} + 0.20\,N_{\text{ex}} + \sum_{i} (0.20\,q_i)" />
              <MathFormula tex="XP_{\text{raw},s} = 5.0\,N_{\text{comp},s} + 2.5\,N_{\text{part},s} + \frac{M_{\text{study},s}}{50} + 0.20\,N_{\text{ex},s} + \sum_{i} (0.20\,q_{i,s}) + 1.0\,D_{\text{active},s}" />
              <MathFormula tex="XP_{\text{gross},s} = \text{round}_2\!\left(XP_{\text{raw},s} \times M_{\text{depth}}\right)" />
              <MathFormula tex="P_d = B \times r_d(k) \times M_d , \quad B = \text{clamp}(0.10\,\overline{XP}_{\text{active}}, 1.0, 10.0) , \quad M_d = 1 - F_d" />
              <MathFormula tex="r_d(k) = \min\!\left(4.0,\; 1.0 + 0.50\,(k - 1)\right) \in \{1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0\}" />
              <MathFormula tex="P_s = B_s \times r_s(k_s) \times M_s , \quad B_s = \text{clamp}(0.12\,\overline{XP}_{\text{session},s}, 0.60, 4.50) , \quad r_s(k_s) = \min(2.50, 1.0 + 0.35(k_s-1))" />
              <MathFormula tex="XP_{\text{net}} = \max\!\left(0,\; XP_{\text{gross}} - \sum P_d\right) , \quad XP_{\text{net},s} = \max\!\left(0,\; XP_{\text{gross},s} - \sum P_s\right)" />
            </div>

            <div className="space-y-2 text-xs text-slate-300 leading-6 bg-slate-950/90 p-3.5 rounded-xl border border-slate-800">
              <div className="font-black text-white">کالبدشکافی کامل متغیرها، زیرشاخص‌ها و منشأ انگلیسی حروف اختصاری:</div>
              <ul className="space-y-1.5 list-disc list-inside">
                <li>
                  <strong className="text-amber-300">نماد <code dir="ltr">XP</code> (eXperience Points):</strong> حروف <code dir="ltr">XP</code> اختصار جهانی <strong>eX</strong>perience <strong>P</strong>oints (امتیاز تجربه) است. زیرنویس‌های <code dir="ltr">pos</code> از <strong>pos</strong>itive (مثبت)، <code dir="ltr">raw</code> از <strong>raw</strong> (تلاش خام پیش از ضریب عمق)، <code dir="ltr">gross</code> از <strong>gross</strong> (ناخالص پیش از کسر جریمه وقفه) و <code dir="ltr">net</code> از <strong>net</strong> (خالص نهایی پس از کسر جریمه‌ها) گرفته شده‌اند.
                </li>
                <li>
                  <strong className="text-emerald-300">متغیر <code dir="ltr">D_active,s</code> (Active Study Days of Subject s):</strong> حرف <code dir="ltr">D</code> از <strong>D</strong>ays (روزها)، <code dir="ltr">active</code> به معنای فعال و <code dir="ltr">s</code> به معنای <strong>s</strong>ubject (درس) است. تعداد روزهای تقویمی متمایزی که درس <code dir="ltr">s</code> در آن‌ها مطالعه شده است؛ هر روز مجزا <code dir="ltr">+1.0 XP</code> پاداش توزیع زمانی به <code dir="ltr">XP_raw,s</code> اضافه می‌کند تا مطالعه درس در چند روز هفته به جای فشرده‌سازی در یک روز تشویق شود.
                </li>
                <li>
                  <strong className="text-rose-300">متغیرهای فرمول جریمه <code dir="ltr">P_d = B × r_d(k) × M_d</code> و همتای درسی <code dir="ltr">P_s = B_s × r_s(k_s) × M_s</code>:</strong>
                  <ul className="pr-5 mt-1 space-y-1 list-circle">
                    <li>
                      <code dir="ltr" className="text-rose-300">P_d / P_s</code> (<strong>P</strong>enalty of <strong>d</strong>ay / <strong>s</strong>ubject): مقدار XP کسرشده در روز غیرفعال یا نوبت ازدست‌رفته درس.
                    </li>
                    <li>
                      <code dir="ltr" className="text-rose-300">B / B_s</code> (<strong>B</strong>ase Penalty): پایه جریمه درون‌فردی؛ در سطح کل برابر ۱۰٪ میانگین XP روزهای فعال قبلی دانش‌آموز (<code dir="ltr">clamp(0.10 × AvgActiveXP, 1.0, 10.0)</code>) و در سطح تک‌درس برابر ۱۲٪ میانگین XP هر نوبت فعال همان درس (<code dir="ltr">clamp(0.12 × AvgSessionXP_s, 0.60, 4.50)</code>).
                    </li>
                    <li>
                      <code dir="ltr" className="text-rose-300">k / k_s</code> (Streak Counter of Consecutive Missed Days / Sessions): شمارنده تعداد روزهای متوالی وقفه در سطح کل (<code dir="ltr">k</code>) یا نوبت‌های برنامه‌ریزی‌شده ازدست‌رفته متوالی در درس (<code dir="ltr">k_s</code>).
                    </li>
                    <li>
                      <code dir="ltr" className="text-rose-300">r_d(k) / r_s(k_s)</code> (Escalation <strong>r</strong>ate): نرخ تشدید جریمه بر حسب تکرار وقفه؛ در سطح کل با گام <code dir="ltr">+0.50</code> تا سقف <code dir="ltr">4.0x</code> و در سطح درس با گام <code dir="ltr">+0.35</code> تا سقف <code dir="ltr">2.50x</code> افزایش می‌یابد.
                    </li>
                    <li>
                      <code dir="ltr" className="text-rose-300">M_d / M_s</code> (<strong>M</strong>issed / Unfulfilled Commitment Ratio): نسبت تعهد انجام‌نشده که دقیقاً از <code dir="ltr">M_d = 1 - F_d</code> و <code dir="ltr">M_s = 1 - F_s</code> به دست می‌آید (که در آن <code dir="ltr">F_d</code> همان نسبت تحقق برنامه روزانه تعریف‌شده در خانواده الف است).
                    </li>
                  </ul>
                </li>
                <li>
                  <strong className="text-indigo-300">یادداشت شفاف‌سازی و تطبیق فرمول موتور واقعی با مدل مفهومی:</strong> در کد اجرایی برنامه (<code dir="ltr">src/utils/analyticsEngine.ts</code> و <code dir="ltr">analyticsCoefficients.ts</code>)، محاسبه <code dir="ltr">XP_pos</code> دقیقاً بر اساس <strong className="text-white">مدل جمعی ۵ منبعی بالا</strong> (تکمیل، ناقص، زمان، تست و کیفیت) و جریمه با ضرایب <code dir="ltr">10%</code> پایه و گام <code dir="ltr">+0.50</code> (سقف ۴.۰) اجرا می‌شود تا کاربر بتواند به ازای هر دقیقه مطالعه و هر تست حل‌شده، افزایش لحظه‌ای XP خود را ببیند و در جدول ضرایب تنظیم کند. اشاره به صورت ضربی <code dir="ltr">S_core × M_plan × M_volume</code> یا پایه جریمه ۱۵٪ در مباحث نظری، بیانگر چارچوب مفهومی اولیه طراحی است، اما مبنای ۱۰۰٪ محاسبات برنامه در تمام صفحات همان فرمول‌های ۵ منبعیِ جدول بالا در <code dir="ltr">analyticsEngine.ts</code> است.
                </li>
              </ul>
            </div>
          </div>

          {/* Section 9: Step-by-Step Numerical Example */}
          <div className="bg-emerald-950/25 border border-emerald-500/40 rounded-xl p-4 space-y-2.5 text-xs text-slate-200 tabular-nums leading-6">
            <div className="flex items-center gap-2 font-black text-emerald-300 text-xs sm:text-sm">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>بخش ۹: مثال عددی و کاربردی گام‌به‌گام خانواده (د) — محاسبه XP مثبت، جریمه روز وقفه و XP خالص</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-slate-950/90 p-3 rounded-xl border border-slate-800">
              <div>
                <strong className="text-emerald-300">بخش الف) محاسبه XP مثبت روز دوشنبه (روز فعال):</strong>
                <br />
                داده‌های روز دوشنبه: <code dir="ltr">N_comp = 2</code>، <code dir="ltr">N_part = 1</code>، زمان مطالعه <code dir="ltr">M_study = 150</code> دقیقه، تعداد تست <code dir="ltr">N_ex = 40</code>، و ۳ جلسه با نمرات کیفیت <code dir="ltr">q = [9, 8, 7]</code> (مجموع کیفیت = ۲۴):
                <br />
                • پاداش تکمیل کامل: <code dir="ltr">2 × 5.0 = +10.00 XP</code>
                <br />
                • پاداش تکمیل ناقص: <code dir="ltr">1 × 2.5 = +2.50 XP</code>
                <br />
                • پاداش زمان مطالعه: <code dir="ltr">150 ÷ 50 = +3.00 XP</code>
                <br />
                • پاداش حل تست: <code dir="ltr">40 × 0.20 = +8.00 XP</code>
                <br />
                • پاداش کیفیت جلسات: <code dir="ltr">(9 + 8 + 7) × 0.20 = 24 × 0.20 = +4.80 XP</code>
                <br />
                • <strong className="text-amber-300">جمع XP مثبت روز دوشنبه:</strong> <code dir="ltr">10 + 2.5 + 3.0 + 8.0 + 4.8 = +28.30 XP</code>
              </div>
              <div>
                <strong className="text-rose-300">بخش ب) محاسبه جریمه روز سه‌شنبه (روز دارای تعهد رهاشده) و تراز خالص:</strong>
                <br />
                فرض کنید میانگین XP روزهای فعال قبلی دانش‌آموز <code dir="ltr">42.7 XP</code> بوده است (<code dir="ltr">B = clamp(0.10 × 42.7, 1, 10) = 4.27 XP</code>). در روز سه‌شنبه او برنامه ۱۸۰ دقیقه‌ای با ۳ فعالیت داشته اما فقط ۲۵ دقیقه در ۱ فعالیت ناقص درس خوانده است:
                <br />
                • نسبت تحقق سه‌شنبه: <code dir="ltr">TimeRatio = 25/180 = 0.1389</code> و <code dir="ltr">CompletionRatio = 0.5/3 = 0.1667</code>
                <br />
                • <code dir="ltr">F_d = round2(0.60×0.1389 + 0.40×0.1667) = 0.15 (۱۵٪)</code> ← چون <code dir="ltr">F_d &lt; 0.50</code> و زمان &lt; ۳۰ دقیقه است، روز غیرفعال محسوب می‌شود (<code dir="ltr">k = 1 → r_d(1) = 1.0</code>).
                <br />
                • نسبت انجام‌نشده: <code dir="ltr">M_d = 1 - 0.15 = 0.85</code>
                <br />
                • <strong className="text-rose-300">جریمه روز سه‌شنبه:</strong> <code dir="ltr">P_d = 4.27 × 1.0 × 0.85 = 3.63 XP</code>
                <br />
                • اگر کل XP مثبت هفته <code dir="ltr">262.40 XP</code> باشد، <strong className="text-emerald-300">تراز خالص نهایی:</strong> <code dir="ltr">XP_net = 262.40 - 3.63 = 258.77 XP</code> خواهد بود.
              </div>
            </div>
          </div>
        </div>

        {/* ================================================================= */}
        {/* FAMILY E: سیستم سطح‌بندی ۱۳ سطحی و ۳۹ مرحله‌ای، سرعت هفتگی و پیش‌بینی صعود */}
        {/* ================================================================= */}
        <div className="bg-slate-950/90 border border-cyan-500/35 rounded-2xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <h3 className="text-sm sm:text-base font-black text-cyan-300 flex items-center gap-2">
              <Award className="w-4 h-4 text-cyan-400 shrink-0" />
              <span>هـ) خانواده سیستم سطح‌بندی ۱۳ سطحی و ۳۹ مرحله‌ای (کل و دروس)، سرعت مؤثر هفتگی (Rate_7d,eff) و پیش‌بینی زمان صعود (ETA)</span>
            </h3>
            {onNavigateToDefinition && (
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => onNavigateToDefinition('metric-13-global-39-stages')}
                  className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 hover:bg-cyan-500/25 cursor-pointer"
                >
                  جدول ۳۹ مرحله کل (۱۳)
                </button>
                <button
                  onClick={() => onNavigateToDefinition('metric-15-xp-daily-velocity')}
                  className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 hover:bg-cyan-500/25 cursor-pointer"
                >
                  سرعت کسب XP (۱۵)
                </button>
                <button
                  onClick={() => onNavigateToDefinition('metric-17-next-level-prediction')}
                  className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 hover:bg-cyan-500/25 cursor-pointer"
                >
                  پیش‌بینی صعود ETA (۱۷)
                </button>
              </div>
            )}
          </div>

          {/* Sections 1 to 7: The 7 Fundamental Questions */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 text-xs text-slate-300 leading-6">
            <div className="bg-slate-900/85 p-3.5 rounded-xl border border-slate-800 space-y-1.5">
              <div className="font-black text-cyan-300">بخش ۱ (پرسش اول): این خانواده دقیقاً چه چیزی را اندازه‌گیری و مدل‌سازی می‌کند؟</div>
              <p>
                این خانواده «جایگاه تکاملی بلندمدت دانش‌آموز و شتاب حرکت او به سوی مراحل بالاتر» را مدل‌سازی می‌کند:
                <br />
                • <strong className="text-white">معماری ۱۳ سطح اصلی (<MathFormula tex="\text{Level} \in \{1..13\}" inline />) و ۳۹ مرحله (<MathFormula tex="\text{Stage} \in \{1..39\}" inline />):</strong> نگاشت غیرخطی <MathFormula tex="XP_{\text{net}}" inline /> کل (۰ تا ۱۵٬۰۰۰ XP) و <MathFormula tex="XP_{\text{net},s}" inline /> هر درس (۰ تا ۲٬۰۰۰ XP) به ۱۳ نماد فلزی/کیهانی که هرکدام ۳ پله (ساده، پلاس <code dir="ltr">+</code> و ستاره <code dir="ltr">★</code>) دارند.
                <br />
                • <strong className="text-white">نرخ مؤثر سرعت هفتگی (<MathFormula tex="\text{Rate}_{7d,\text{eff}}" inline />) و روزهای تخمینی تا پله بعد (<MathFormula tex="\text{ETA}" inline />):</strong> سنجش شتاب واقعی کسب XP و زمان باقی‌مانده تا ارتقای بعدی.
              </p>
            </div>

            <div className="bg-slate-900/85 p-3.5 rounded-xl border border-slate-800 space-y-1.5">
              <div className="font-black text-cyan-300">بخش ۲ (پرسش دوم): چرا ساختار ۱۳ سطح × ۳ پله با آستانه‌های تصاعدی طراحی شده است؟</div>
              <p>
                بر اساس «فرشته گرادیان هدف» (Goal-Gradient Hypothesis) در روان‌شناسی انگیزش، هرچه فرد به یک نقطه عطف (Milestone) نزدیک‌تر شود، تلاش خود را افزایش می‌دهد؛ اما اگر فاصله دو سطح بیش از حد طولانی باشد، «خستگی میانه مسیر» رخ می‌دهد. تقسیم هر سطح به ۳ پله کوتاه‌مدت (Micro-Stages) و کوچک گرفتن آستانه‌های اولیه (مثلاً ۰، ۱۰، ۲۰، ۳۵، ۵۵ XP در شروع) باعث می‌شود دانش‌آموز در هفته‌های اول سریعاً طعم ارتقا را بچشد و عادت ثبت برنامه در او تثبیت شود.
              </p>
            </div>

            <div className="bg-slate-900/85 p-3.5 rounded-xl border border-slate-800 space-y-1.5">
              <div className="font-black text-cyan-300">بخش ۳ (پرسش سوم): در غیاب سیستم ۳۹ پله‌ای دوگانه (کل + تک‌درس) و نرخ ترکیبی چه خطایی رخ می‌دهد؟</div>
              <p>
                بدون سطح‌بندی مجزای تک‌درس (۰ تا ۲٬۰۰۰ XP)، دانش‌آموز فقط یک سطح کل می‌بیند و متوجه نمی‌شود که در درس ادبیات در سطح «نقره» است اما در درس عربی هنوز در پله اول «سنگ» درجا می‌زند. همچنین اگر در پیش‌بینی روزهای صعود (<MathFormula tex="\text{ETA}" inline />) به جای نرخ ترکیبی از میانگین ساده روزهای فعال استفاده شود، غیبت‌های تقویمی نادیده گرفته شده و زمان صعود به‌طور کاذب کوتاه تخمین زده می‌شود.
              </p>
            </div>

            <div className="bg-slate-900/85 p-3.5 rounded-xl border border-slate-800 space-y-1.5">
              <div className="font-black text-cyan-300">بخش ۴ (پرسش چهارم): منطق ترکیب سه‌گانه در سرعت مؤثر هفتگی (Rate_7d,eff) چیست؟</div>
              <p>
                برای پیش‌بینی مقاوم و واقع‌بینانه، نرخ مؤثر ۷ روزه از ترکیب سه نماینده آماری با وزن‌های <strong className="text-cyan-300">۴۵٪، ۳۵٪ و ۲۰٪</strong> ساخته می‌شود: <strong className="text-white">۴۵٪ نرخ تقویمی (<MathFormula tex="\text{Rate}_{\text{cal}} = \Delta XP_{7d}/7" inline />)</strong> که اثر روزهای بدون مطالعه را لحاظ می‌کند + <strong className="text-white">۳۵٪ نرخ روزهای دارای مسئولیت (<MathFormula tex="\text{Rate}_{\text{acc}}" inline />)</strong> که توان تولید XP در روزهای برنامه‌دار را می‌سنجد + <strong className="text-white">۲۰٪ میانگین پیراسته (<MathFormula tex="\text{TrimmedMean}_{7d}" inline />)</strong> که با حذف بهترین و بدترین روز هفته، شوک‌های تک‌روزه را فیلتر می‌کند.
              </p>
            </div>

            <div className="bg-slate-900/85 p-3.5 rounded-xl border border-slate-800 space-y-1.5">
              <div className="font-black text-cyan-300">بخش ۵ (پرسش پنجم): دامنه، سقف و کف آستانه‌ها در سطح کل و تک‌درس چقدر است؟</div>
              <p>
                در <strong className="text-amber-300">سطح کل دانش‌آموز</strong>، آستانه ۳۹ پله از <code dir="ltr">0 XP</code> (پله ۱: سنگ ساده) آغاز شده و در پله ۳۹ (اسطوره مارتیا ★) به <code dir="ltr">15,000 XP</code> می‌رسد (معادل یک سال تحصیلی کامل مطالعه عمیق و پیوسته). در <strong className="text-emerald-300">سطح اختصاصی هر درس</strong>، آستانه ۳۹ پله از <code dir="ltr">0 XP</code> آغاز شده و در پله ۳۹ به <code dir="ltr">2,000 XP</code> می‌رسد (متناسب با سهم یک درس از سبد ۷ تا ۸ درسی سالانه). درصد پیشرفت داخل هر پله نیز مقید در بازه <MathFormula tex="[0, 100\%]" inline /> است.
              </p>
            </div>

            <div className="bg-slate-900/85 p-3.5 rounded-xl border border-slate-800 space-y-1.5">
              <div className="font-black text-cyan-300">بخش ۶ و ۷ (پرسش ششم و هفتم): زنجیره اثرگذاری و راهنمای تفسیر</div>
              <p>
                • <strong className="text-cyan-300">ورودی‌ها:</strong> تراز خالص <MathFormula tex="XP_{\text{net}}" inline /> کل و دروس، جدول آستانه‌های ۳۹ مرحله‌ای (<code dir="ltr">GLOBAL_39_STAGES</code> و <code dir="ltr">SUBJECT_39_STAGES</code>) و بردار XP خالص روزانه در ۱۴ روز اخیر.
                <br />
                • <strong className="text-cyan-300">خروجی‌ها:</strong> سطح فعلی (<code dir="ltr">1..13</code>)، شماره مرحله (<code dir="ltr">1..39</code>)، لقب افتخاری، درصد پر شدن نوار پله فعلی، <MathFormula tex="\text{ETA}_{\text{days}}" inline /> و شاخص شتاب هفتگی (<MathFormula tex="\Delta W\%" inline />).
                <br />
                • <strong className="text-cyan-300">تفسیر:</strong> <MathFormula tex="\Delta W\% \ge +10\%" inline /> نشان‌دهنده شتاب مثبت هفتگی؛ و <MathFormula tex="\text{Stage}_{\text{net}} < \text{Stage}_{\text{gross}}" inline /> نشان‌دهنده وقوع «تنزل پله (Demotion) در اثر غیبت‌های متوالی» است که با یک روز فعال مؤثر قابل بازیابی است.
              </p>
            </div>
          </div>

          {/* Section 8: Mathematical Formulas & Complete Variable / Acronym Etymology */}
          <div className="bg-cyan-950/25 border border-cyan-500/40 rounded-xl p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cyan-500/30 pb-2.5">
              <div className="font-black text-cyan-300 text-xs sm:text-sm">
                بخش ۸: فرمول‌ها، روابط ریاضی و کالبدشکافی کامل متغیرها و اختصارات خانواده (هـ)
              </div>
              <span className="text-[11px] font-mono text-cyan-200 bg-cyan-950/80 px-2.5 py-0.5 rounded-md border border-cyan-500/30" dir="ltr">
                analyticsEngine.ts :: Stage(1..39), Level(1..13), Progress%, Rate_7d,eff, ETA, ΔW%
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <MathFormula tex="\text{Level} = \left\lfloor \frac{\text{Stage} - 1}{3} \right\rfloor + 1 \in \{1..13\} , \quad \text{Step} = ((\text{Stage} - 1) \bmod 3) + 1 \in \{1, 2, 3\}" />
              <MathFormula tex="\text{Progress}\% = \text{round}\!\left(\frac{XP_{\text{net}} - XP_{\text{stage\_start}}}{XP_{\text{next\_stage}} - XP_{\text{stage\_start}}} \times 100\right)" />
              <MathFormula tex="\text{Rate}_{7d,\text{eff}} = \text{round}_1\!\left(0.45\,\text{Rate}_{\text{cal}} + 0.35\,\text{Rate}_{\text{acc}} + 0.20\,\text{TrimmedMean}_{7d}\right)" />
              <MathFormula tex="\text{Rate}_{\text{cal}} = \frac{\max(0, \Delta XP_{\text{net},7d})}{7} , \quad \text{Rate}_{\text{acc}} = \frac{\max(0, \Delta XP_{\text{net},7d})}{\max(1, D_{\text{active},7d} + D_{\text{missed},7d})}" />
              <MathFormula tex="\text{ETA}_{\text{days}} = \left\lceil \frac{XP_{\text{next\_stage}} - XP_{\text{net}}}{\text{Rate}_{7d,\text{eff}}} \right\rceil , \quad \Delta W\% = \text{round}\!\left(\frac{W_{\text{curr}} - W_{\text{prev}}}{\max(1, |W_{\text{prev}}|)} \times 100\right)" />
            </div>

            <div className="space-y-2 text-xs text-slate-300 leading-6 bg-slate-950/90 p-3.5 rounded-xl border border-slate-800">
              <div className="font-black text-white">کالبدشکافی کامل متغیرها، زیرشاخص‌ها و منشأ انگلیسی حروف اختصاری:</div>
              <ul className="space-y-1.5 list-disc list-inside">
                <li>
                  <strong className="text-cyan-300">متغیرهای <code dir="ltr">Stage</code>، <code dir="ltr">Level</code> و <code dir="ltr">Step</code>:</strong> <code dir="ltr">Stage</code> شماره پله سراسری از ۱ تا ۳۹ است؛ <code dir="ltr">Level</code> شماره سطح اصلی از ۱ تا ۱۳ (سنگ، چوب، مس، آهن، برنز، نقره، طلا، پلاتین، زمرد، یاقوت، الماس، استادی، اسطوره مارتیا) است که از تقسیم صحیح <code dir="ltr">(Stage - 1) ÷ 3 + 1</code> به دست می‌آید؛ و <code dir="ltr">Step</code> زیرپله ۱ (ساده)، ۲ (پلاس <code dir="ltr">+</code>) یا ۳ (ستاره <code dir="ltr">★</code>) در داخل همان سطح است.
                </li>
                <li>
                  <strong className="text-cyan-300">متغیرهای <code dir="ltr">XP_stage_start</code> و <code dir="ltr">XP_next_stage</code>:</strong> به ترتیب آستانه XP شروعِ پله فعلی و آستانه XP لازم برای ورود به پله بعدی در جدول ۳۹ مرحله‌ای هستند. تفاضل <code dir="ltr">XP_remaining = XP_next_stage - XP_net</code> مقدار XP باقی‌مانده تا ارتقای بعدی است.
                </li>
                <li>
                  <strong className="text-emerald-300">شاخص <code dir="ltr">Rate_7d,eff</code> و سه مؤلفه آن (<code dir="ltr">Rate_cal</code>، <code dir="ltr">Rate_acc</code>، <code dir="ltr">TrimmedMean_7d</code>):</strong>
                  <ul className="pr-5 mt-1 space-y-1 list-circle">
                    <li>
                      <code dir="ltr" className="text-cyan-300">Rate_7d,eff</code>: واژه <strong>Rate</strong> به معنای نرخ سرعت روزانه، زیرنویس <code dir="ltr">7d</code> از <strong>7</strong>-<strong>d</strong>ay (پنجره ۷ روز اخیر) و <code dir="ltr">eff</code> از <strong>eff</strong>ective (نرخ مؤثر ترکیبی) گرفته شده است.
                    </li>
                    <li>
                      <code dir="ltr" className="text-cyan-300">Rate_cal</code> (<strong>cal</strong>endar daily rate): سرعت تقویمی؛ مجموع XP خالص کسب‌شده در ۷ روز اخیر (<code dir="ltr">ΔXP_net,7d</code>) تقسیم بر عدد ثابت <code dir="ltr">7</code>.
                    </li>
                    <li>
                      <code dir="ltr" className="text-cyan-300">Rate_acc</code> (<strong>acc</strong>ountable days rate): سرعت روزهای دارای مسئولیت؛ تقسیم <code dir="ltr">ΔXP_net,7d</code> بر مجموع روزهای فعال (<code dir="ltr">D_active,7d</code>) و روزهای دارای برنامه اجرانشده (<code dir="ltr">D_missed,7d</code>) در آن ۷ روز (روزهای استراحت مجاز بدون برنامه از مخرج خارج می‌شوند).
                    </li>
                    <li>
                      <code dir="ltr" className="text-cyan-300">TrimmedMean_7d</code> (<strong>Trimmed Mean</strong> over 7 days): میانگین پیراسته ۷ روزه؛ پس از مرتب‌سازی مقادیر XP خالص ۷ روز اخیر از کم به زیاد، کمترین روز و بیشترین روز حذف شده و میانگین ۵ روز میانی محاسبه می‌شود.
                    </li>
                  </ul>
                </li>
                <li>
                  <strong className="text-amber-300">شاخص <code dir="ltr">ETA</code> یا <code dir="ltr">ETA_days</code> (Estimated Time of Arrival):</strong> حروف <code dir="ltr">ETA</code> سرواژه عبارت انگلیسی <strong>E</strong>stimated <strong>T</strong>ime of <strong>A</strong>rrival (زمان تخمینی رسیدن به مرحله/سطح بعدی بر حسب روز) است که با گرد کردن رو به بالا (<code dir="ltr">ceil</code>) از تقسیم XP باقی‌مانده بر <code dir="ltr">Rate_7d,eff</code> حاصل می‌شود.
                </li>
                <li>
                  <strong className="text-purple-300">شاخص <code dir="ltr">ΔW%</code> (Weekly Velocity Change Percentage):</strong> حرف یونانی <code dir="ltr">Δ</code> (Delta) نماد تفاضل و تغییرات، و حرف <code dir="ltr">W</code> برگرفته از <strong>W</strong>eekly XP (مجموع XP خالص هفتگی در هفته جاری <code dir="ltr">W_curr</code> در مقایسه با هفته قبل <code dir="ltr">W_prev</code>) است.
                </li>
              </ul>
            </div>
          </div>

          {/* Section 9: Step-by-Step Numerical Example */}
          <div className="bg-emerald-950/25 border border-emerald-500/40 rounded-xl p-4 space-y-2.5 text-xs text-slate-200 tabular-nums leading-6">
            <div className="flex items-center gap-2 font-black text-emerald-300 text-xs sm:text-sm">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>بخش ۹: مثال عددی و کاربردی گام‌به‌گام خانواده (هـ) — تعیین سطح ۳۹ پله‌ای، محاسبه Rate_7d,eff و پیش‌بینی ETA</span>
            </div>
            <p className="text-slate-300">
              در هفته نمونه (۱۶ تا ۲۲ آبان)، تراز خالص کل دانش‌آموز به <code dir="ltr">XP_net = 258.77 XP</code> رسیده است. مقادیر XP خالص روزانه او در ۷ روز هفته به ترتیب <code dir="ltr">[46.7, 36.1, 45.3, -3.63, 47.0, 56.1, 31.2]</code> بوده و ۶ روز فعال و ۱ روز وقفه (مجموعاً ۷ روز دارای مسئولیت) داشته است:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 bg-slate-950/90 p-3 rounded-xl border border-slate-800">
              <div>
                <strong className="text-amber-300">گام ۱ (تعیین مرحله، سطح و درصد پیشرفت پله):</strong>
                <br />
                در جدول ۳۹ مرحله کل، پله ۷ (آهن ساده) از <code dir="ltr">XP_stage_start = 175 XP</code> شروع شده و پله ۸ (آهن پلاس <code dir="ltr">+</code>) در <code dir="ltr">XP_next_stage = 270 XP</code> قرار دارد:
                <br />
                <code dir="ltr">Stage = 7 → Level = floor(6/3)+1 = 3 (یا سطح آهن در جدول)</code>
                <br />
                <code dir="ltr">Progress% = round(((258.77 - 175) ÷ (270 - 175)) × 100) = round(83.77 ÷ 95 × 100) = 88%</code>
              </div>
              <div>
                <strong className="text-cyan-300">گام ۲ (محاسبه سرعت مؤثر هفتگی Rate_7d,eff):</strong>
                <br />
                • <code dir="ltr">Rate_cal = 258.77 ÷ 7 = 36.97 XP/day</code>
                <br />
                • <code dir="ltr">Rate_acc = 258.77 ÷ 7 = 36.97 XP/day</code>
                <br />
                • با حذف کمترین (<code dir="ltr">-3.63</code>) و بیشترین (<code dir="ltr">56.1</code>)، میانگین ۵ روز میانی: <code dir="ltr">TrimmedMean_7d = 206.3 ÷ 5 = 41.26 XP/day</code>
                <br />
                • <code dir="ltr">Rate_7d,eff = round1(0.45×36.97 + 0.35×36.97 + 0.20×41.26) = 37.8 XP/day</code>
              </div>
              <div>
                <strong className="text-emerald-300">گام ۳ (محاسبه زمان تخمینی صعود ETA):</strong>
                <br />
                • XP باقی‌مانده تا پله ۸ (آهن پلاس): <code dir="ltr">270 - 258.77 = 11.23 XP</code>
                <br />
                • <code dir="ltr">ETA_days = ceil(11.23 ÷ 37.8) = ceil(0.297) = 1 روز</code>
                <br />
                • XP باقی‌مانده تا پله ۹ (آهن ستاره ★ با آستانه ۳۸۰): <code dir="ltr">ceil((380 - 258.77) ÷ 37.8) = 4 روز</code>.
              </div>
            </div>
          </div>
        </div>

        {/* ================================================================= */}
        {/* COMPREHENSIVE ACRONYM ETYMOLOGY & NOTATION RECONCILIATION TABLE    */}
        {/* ================================================================= */}
        <div className="bg-slate-950/95 border-2 border-indigo-500/40 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div className="space-y-1">
              <h3 className="text-sm sm:text-base font-black text-indigo-300 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-amber-400 shrink-0" />
                <span>فرهنگ جامع منشأ اختصارات انگلیسی، نمادهای ریاضی و جدول تطبیق نمادگذاری‌ها</span>
              </h3>
              <p className="text-xs text-slate-400">
                مرجع یکپارچه تمام نمادها و حروف اختصاری به‌کاررفته در Martia Planner (شامل: نماد، عبارت کامل انگلیسی، منشأ دقیق هر حرف، معنای فارسی، تعریف علمی/کاربردی، نقش در سایر شاخص‌ها و فرمول)
              </p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full text-right border-collapse text-xs">
              <thead>
                <tr className="bg-slate-900 text-slate-200 border-b border-slate-800 font-black">
                  <th className="p-2.5 w-28 text-center">۱. نماد</th>
                  <th className="p-2.5 w-48">۲. عبارت کامل انگلیسی</th>
                  <th className="p-2.5 w-52">۳. منشأ دقیق هر حرف اختصاری</th>
                  <th className="p-2.5 w-40">۴. معنای دقیق فارسی</th>
                  <th className="p-2.5">۵ و ۶. تعریف علمی/کاربردی و نقش در سایر شاخص‌ها</th>
                  <th className="p-2.5 w-56">۷. فرمول محاسباتی در کد</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-slate-300 bg-slate-950/70">
                <tr>
                  <td className="p-2.5 text-center font-mono font-black text-indigo-300" dir="ltr">T / T_s</td>
                  <td className="p-2.5 font-mono text-white" dir="ltr">Study Time Fulfillment Index</td>
                  <td className="p-2.5"><code dir="ltr">T</code> از <strong>T</strong>ime (زمان مطالعه)؛ زیرنویس <code dir="ltr">s</code> از <strong>s</strong>ubject (درس)</td>
                  <td className="p-2.5 font-bold text-indigo-200">شاخص تحقق زمان مطالعه (روز / درس)</td>
                  <td className="p-2.5">سنجش کمیت نسبی زمان مطالعه نسبت به هدف؛ با وزن ۴۰٪ در شاخص آموزشی <code dir="ltr">E</code> و <code dir="ltr">E_s</code> مشارکت می‌کند.</td>
                  <td className="p-2.5 font-mono text-[11px] text-emerald-300" dir="ltr">min(100, round((M_study / M_target)×100))</td>
                </tr>
                <tr>
                  <td className="p-2.5 text-center font-mono font-black text-sky-300" dir="ltr">Q / Q_s</td>
                  <td className="p-2.5 font-mono text-white" dir="ltr">Questions &amp; Exercises Index</td>
                  <td className="p-2.5"><code dir="ltr">Q</code> از <strong>Q</strong>uestions (سؤالات، تست‌ها و تمرین‌ها)</td>
                  <td className="p-2.5 font-bold text-sky-200">شاخص تحقق تست و تمرین</td>
                  <td className="p-2.5">سنجش برون‌داد تمرینی و بازیابی فعال؛ با وزن ۳۰٪ در شاخص آموزشی <code dir="ltr">E</code> و <code dir="ltr">E_s</code> نقش دارد.</td>
                  <td className="p-2.5 font-mono text-[11px] text-emerald-300" dir="ltr">min(100, round((N_ex,act / N_ex,target)×100))</td>
                </tr>
                <tr>
                  <td className="p-2.5 text-center font-mono font-black text-purple-300" dir="ltr">q_i / Q_w / L</td>
                  <td className="p-2.5 font-mono text-white" dir="ltr">Session Quality / Weighted Quality / Learning Quality Index</td>
                  <td className="p-2.5"><code dir="ltr">q_i</code> از <strong>q</strong>uality جلسه <strong>i</strong>ام؛ <code dir="ltr">Q_w</code> از <strong>Q</strong>uality <strong>w</strong>eighted؛ <code dir="ltr">L</code> از <strong>L</strong>earning Quality</td>
                  <td className="p-2.5 font-bold text-purple-200">کیفیت جلسه، کیفیت وزنی (۰ تا ۱۰) و شاخص کیفیت (۰ تا ۱۰۰)</td>
                  <td className="p-2.5">سنجش عمق تمرکز؛ <code dir="ltr">L</code> با وزن ۳۰٪ در <code dir="ltr">E</code>، <code dir="ltr">Q_w</code> با وزن ۴۵٪ در <code dir="ltr">Mastery_s</code> و <code dir="ltr">q_i</code> در پاداش کیفیت XP نقش دارد.</td>
                  <td className="p-2.5 font-mono text-[11px] text-emerald-300" dir="ltr">Q_w = Σ(t_i·q_i)/Σt_i , L = round(Q_w×10)</td>
                </tr>
                <tr>
                  <td className="p-2.5 text-center font-mono font-black text-indigo-300" dir="ltr">E / E_s</td>
                  <td className="p-2.5 font-mono text-white" dir="ltr">Direct Educational Composite Score</td>
                  <td className="p-2.5"><code dir="ltr">E</code> از <strong>E</strong>ducational (آموزشی)؛ <code dir="ltr">s</code> از <strong>s</strong>ubject (درس)</td>
                  <td className="p-2.5 font-bold text-indigo-200">امتیاز مستقیم آموزشی روز یا درس</td>
                  <td className="p-2.5">تلفیق کمیت، تمرین و کیفیت؛ با وزن ۸۰٪ در <code dir="ltr">DS</code> و با وزن ۳۵٪ در <code dir="ltr">Mastery_s</code> و در هم‌سنجی با XP (<code dir="ltr">ΔE</code>) نقش دارد.</td>
                  <td className="p-2.5 font-mono text-[11px] text-emerald-300" dir="ltr">round((0.40·T + 0.30·Q + 0.30·L) / Σw_act)</td>
                </tr>
                <tr>
                  <td className="p-2.5 text-center font-mono font-black text-amber-300" dir="ltr">C / C_i</td>
                  <td className="p-2.5 font-mono text-white" dir="ltr">Restricted Activities Control Index</td>
                  <td className="p-2.5"><code dir="ltr">C</code> از <strong>C</strong>ontrol (کنترل و مهار فعالیت‌های محدودشونده)</td>
                  <td className="p-2.5 font-bold text-amber-200">شاخص کنترل سرگرمی و فعالیت‌های محدود</td>
                  <td className="p-2.5">سنجش خودتنظیمی دیجیتال در برابر سقف مجاز؛ با وزن ۲۰٪ در امتیاز نهایی روزانه (<code dir="ltr">DS</code>) مشارکت می‌کند.</td>
                  <td className="p-2.5 font-mono text-[11px] text-emerald-300" dir="ltr">C_i = min(100, round((M_allow / M_act)×100))</td>
                </tr>
                <tr>
                  <td className="p-2.5 text-center font-mono font-black text-emerald-300" dir="ltr">DS (یا S)</td>
                  <td className="p-2.5 font-mono text-white" dir="ltr">Final Daily Score</td>
                  <td className="p-2.5"><code dir="ltr">D</code> از <strong>D</strong>aily (روزانه) و <code dir="ltr">S</code> از <strong>S</strong>core (امتیاز نهایی)</td>
                  <td className="p-2.5 font-bold text-emerald-200">امتیاز نهایی عملکرد روزانه</td>
                  <td className="p-2.5">نمره کل عملکرد روز (۰ تا ۱۰۰)؛ مبنای محاسبه میانگین دوره (<code dir="ltr">Period_DS</code>)، نمودارهای روند و مقایسه دو بازه است.</td>
                  <td className="p-2.5 font-mono text-[11px] text-emerald-300" dir="ltr">DS = round(0.80·E + 0.20·C)</td>
                </tr>
                <tr>
                  <td className="p-2.5 text-center font-mono font-black text-amber-300" dir="ltr">F_d / TR / CR</td>
                  <td className="p-2.5 font-mono text-white" dir="ltr">Daily Fulfillment Ratio / Time Ratio / Completion Ratio</td>
                  <td className="p-2.5"><code dir="ltr">F</code> از <strong>F</strong>ulfillment، <code dir="ltr">d</code> از <strong>d</strong>aily؛ <code dir="ltr">TR</code> از <strong>T</strong>ime <strong>R</strong>atio؛ <code dir="ltr">CR</code> از <strong>C</strong>ompletion <strong>R</strong>atio</td>
                  <td className="p-2.5 font-bold text-amber-200">نسبت تحقق برنامه روز، نسبت زمان و نسبت تکمیل</td>
                  <td className="p-2.5">سنجش وفاداری به برنامه روزانه؛ شرط روز فعال مؤثر (<code dir="ltr">F_d ≥ 0.50</code>) و تعیین‌کننده ضریب انجام‌نشده (<code dir="ltr">M_d = 1 - F_d</code>) در فرمول جریمه است.</td>
                  <td className="p-2.5 font-mono text-[11px] text-emerald-300" dir="ltr">F_d = 0.60·TR + 0.40·CR</td>
                </tr>
                <tr>
                  <td className="p-2.5 text-center font-mono font-black text-cyan-300" dir="ltr">Mastery_s &amp; M_depth</td>
                  <td className="p-2.5 font-mono text-white" dir="ltr">Subject Mastery Index &amp; Learning Depth Multiplier</td>
                  <td className="p-2.5"><code dir="ltr">M</code> از <strong>M</strong>ultiplier و <code dir="ltr">depth</code> از عمق یادگیری؛ <code dir="ltr">s</code> از <strong>s</strong>ubject</td>
                  <td className="p-2.5 font-bold text-cyan-200">شاخص تسلط درس و ضریب عمق یادگیری (اثربخشی)</td>
                  <td className="p-2.5">تعدیل‌گر کیفی تلاش خام هر درس؛ مستقیماً در <code dir="ltr">XP_raw,s</code> ضرب شده و <code dir="ltr">XP_gross,s</code> درس را می‌سازد.</td>
                  <td className="p-2.5 font-mono text-[11px] text-emerald-300" dir="ltr">M_depth = round2(0.28 + 0.97·Mastery_s)</td>
                </tr>
                <tr>
                  <td className="p-2.5 text-center font-mono font-black text-rose-300" dir="ltr">P_d = B × r_d × M_d</td>
                  <td className="p-2.5 font-mono text-white" dir="ltr">Daily Penalty = Base × Escalation Rate × Missed Ratio</td>
                  <td className="p-2.5"><code dir="ltr">P</code> از <strong>P</strong>enalty؛ <code dir="ltr">B</code> از <strong>B</strong>ase؛ <code dir="ltr">r</code> از Escalation <strong>r</strong>ate؛ <code dir="ltr">M</code> از <strong>M</strong>issed Ratio</td>
                  <td className="p-2.5 font-bold text-rose-200">جریمه وقفه روزانه (و همتای درسی P_s)</td>
                  <td className="p-2.5">کسر امتیاز هوشمند در روزها/نوبت‌های دارای برنامه رهاشده؛ از <code dir="ltr">XP_gross</code> کسر شده و <code dir="ltr">XP_net</code> را می‌سازد.</td>
                  <td className="p-2.5 font-mono text-[11px] text-emerald-300" dir="ltr">P_d = B · min(4, 1+0.5(k-1)) · (1-F_d)</td>
                </tr>
                <tr>
                  <td className="p-2.5 text-center font-mono font-black text-emerald-300" dir="ltr">XP (pos / raw / gross / net)</td>
                  <td className="p-2.5 font-mono text-white" dir="ltr">eXperience Points (Positive / Raw / Gross / Net)</td>
                  <td className="p-2.5"><code dir="ltr">X</code> از e<strong>X</strong>perience و <code dir="ltr">P</code> از <strong>P</strong>oints</td>
                  <td className="p-2.5 font-bold text-emerald-200">امتیاز تجربه مثبت، خام، ناخالص و خالص نهایی</td>
                  <td className="p-2.5">دارایی تجمعی پیشرفت؛ <code dir="ltr">XP_net</code> مستقیماً مرحله ۱ تا ۳۹ کل (۰ تا ۱۵٬۰۰۰) و هر درس (۰ تا ۲٬۰۰۰) را تعیین می‌کند.</td>
                  <td className="p-2.5 font-mono text-[11px] text-emerald-300" dir="ltr">XP_net = max(0, XP_gross - ΣP_d)</td>
                </tr>
                <tr>
                  <td className="p-2.5 text-center font-mono font-black text-teal-300" dir="ltr">B_day</td>
                  <td className="p-2.5 font-mono text-white" dir="ltr">Daily Time Budget</td>
                  <td className="p-2.5"><code dir="ltr">B</code> از <strong>B</strong>udget (بودجه/ظرف زمانی) و <code dir="ltr">day</code> از روزانه</td>
                  <td className="p-2.5 font-bold text-teal-200">ظرف زمانی هدف‌گذاری‌شده روزانه</td>
                  <td className="p-2.5">مخرج محاسبه درصد سهم زمان مطالعه (<code dir="ltr">StudyShare%</code>)، سرگرمی، فعالیت ضروری و زمان آزاد روزانه.</td>
                  <td className="p-2.5 font-mono text-[11px] text-emerald-300" dir="ltr">StudyShare% = round1((M_study / B_day)×100)</td>
                </tr>
                <tr>
                  <td className="p-2.5 text-center font-mono font-black text-cyan-300" dir="ltr">Rate_7d,eff &amp; ETA &amp; ΔW%</td>
                  <td className="p-2.5 font-mono text-white" dir="ltr">7-Day Effective Velocity &amp; Estimated Time of Arrival &amp; Weekly Delta</td>
                  <td className="p-2.5"><code dir="ltr">eff</code> از <strong>eff</strong>ective؛ <code dir="ltr">ETA</code> از <strong>E</strong>stimated <strong>T</strong>ime of <strong>A</strong>rrival؛ <code dir="ltr">W</code> از <strong>W</strong>eekly</td>
                  <td className="p-2.5 font-bold text-cyan-200">سرعت مؤثر ۷ روزه، روزهای تا صعود و شتاب هفتگی</td>
                  <td className="p-2.5">تعیین‌کننده روزهای تخمینی تا مرحله بعدی و تشخیص وضعیت شتاب‌دار، پایدار یا کندشونده در هفته جاری.</td>
                  <td className="p-2.5 font-mono text-[11px] text-emerald-300" dir="ltr">ETA = ceil((XP_next - XP_net) / Rate_7d,eff)</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Transparent Notation & Version Reconciliation Note (Section 10 Requirement) */}
          <div className="bg-slate-900/90 border border-amber-500/30 rounded-xl p-3.5 text-xs text-slate-300 leading-6 space-y-1.5">
            <div className="font-black text-amber-300">
              گزارش شفاف هم‌ارزی نمادها و تطبیق بخش‌های مختلف برنامه (Notation &amp; Formula Reconciliation):
            </div>
            <p>
              ۱. <strong className="text-white">نماد امتیاز نهایی روزانه (<code dir="ltr">DS</code> در برابر <code dir="ltr">S</code>):</strong> در کارت‌های تحلیلی، پوستر و جدول جامع از نماد دوحرفی <code dir="ltr">DS</code> (<strong>D</strong>aily <strong>S</strong>core) و در برخی معادلات فشرده از نماد تک‌حرفی <code dir="ltr">S</code> (Final Daily <strong>S</strong>core) استفاده شده است؛ هر دو دقیقاً یک شاخص واحد با فرمول <code dir="ltr">round(0.80 E + 0.20 C)</code> هستند.
              <br />
              ۲. <strong className="text-white">نسبت تکمیل فعالیت‌ها (<code dir="ltr">CompletionRatio / CR</code> در برابر <code dir="ltr">TaskRatio</code> و <code dir="ltr">Adherence%</code>):</strong> در فرمول <code dir="ltr">F_d</code> از عنوان <code dir="ltr">CompletionRatio (CR)</code> و در کد <code dir="ltr">analyticsEngine.ts</code> از نام متغیر <code dir="ltr">taskCompletionRatio (TaskRatio)</code> استفاده شده است؛ همچنین شاخص <code dir="ltr">Adherence%</code> روی کارت‌های روزانه دقیقاً معادل درصدی همین نسبت (<code dir="ltr">round(CompletionRatio × 100)</code>) است.
              <br />
              ۳. <strong className="text-white">مقیاس کیفیت جلسه (<code dir="ltr">q_i ∈ [0, 10]</code> در کد اجرایی در برابر مقیاس ۱ تا ۵ در مثال‌های کلاسیک):</strong> در موتور محاسباتی فعلی برنامه (<code dir="ltr">parseLearningQuality0To10</code>)، ورودی کیفیت یادگیری بر مقیاس دقیق‌ترِ <strong className="text-emerald-300">۰ تا ۱۰</strong> ثبت شده و با ضرب در ۱۰ به شاخص <code dir="ltr">L ∈ [0, 100]</code> تبدیل می‌شود (در فصل هفتم و نهم هنگام بحث نظری درباره روان‌سنجی مقیاس‌های لیکرت ۵ درجه‌ای <code dir="ltr">1..5</code>، نگاشت کلاسیک <code dir="ltr">q_i × 20</code> نیز نقد و بررسی شده است).
            </p>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* CHAPTER 3: استمرار، وقفه و منطق کسر امتیاز */}
      {/* ===================================================================== */}
      <section
        id="chapter-3-continuity-penalty"
        className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-7 space-y-5 scroll-mt-20 shadow-lg"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <span className="px-3 py-1 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-black">
              فصل سوم
            </span>
            <h2 className="text-base sm:text-lg font-black text-white">
              استمرار، وقفه و منطق کسر امتیاز (پشتوانه علمی جریمه‌های هوشمند)
            </h2>
          </div>
          <button
            data-scroll-top="true"
            onClick={scrollToTop}
            className="text-[11px] text-slate-400 hover:text-indigo-300 flex items-center gap-1 cursor-pointer"
          >
            <ArrowUp className="w-3.5 h-3.5" />
            <span>بازگشت به فهرست</span>
          </button>
        </div>

        <div className="space-y-4 text-xs sm:text-sm text-slate-300 leading-7 text-justify">
          <p>
            یکی از ظریف‌ترین چالش‌ها در طراحی سیستم‌های آموزشی، نحوه برخورد با <strong className="text-rose-300">«روزهای ازدست‌رفته و غیبت‌های متوالی»</strong> است. اگر سیستم هیچ واکنشی به رها کردن برنامه نشان ندهد، امتیاز انباشتی به یک «عدد راکد و بی‌معنا» تبدیل می‌شود که بین دانش‌آموزِ مستمر و دانش‌آموزی که دو هفته است درس نخوانده تفاوتی قائل نیست. از سوی دیگر، اگر جریمه‌ها خشن، نامحدود و ناعادلانه باشند، اثر روانی مخربی به نام <strong className="text-amber-300">«اثر چه فایده دارد!» (What-the-Hell Effect)</strong> ایجاد می‌کنند که باعث می‌شود دانش‌آموز پس از چند روز غیبت، کل برنامه را برای همیشه رها کند.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-slate-950/90 border border-rose-500/30 rounded-xl p-4 space-y-2.5">
              <div className="font-black text-rose-300 text-xs sm:text-sm flex items-center justify-between">
                <span>۱. منطق جریمه در سطح کل برنامه (Global Penalty)</span>
                <MathFormula tex="XP_{\text{neg}} = \sum B \times r_d(k) \times M_d" className="text-[11px]" />
              </div>
              <ul className="list-disc list-inside space-y-1.5 text-xs text-slate-300">
                <li>
                  <strong className="text-white">مقیاس‌پذیری درون‌فردی (<MathFormula tex="B" inline />):</strong> جریمه پایه عدد ثابتی برای همه نیست، بلکه <strong className="text-rose-300">۱۵٪ میانگین XP روزهای فعال خودِ دانش‌آموز</strong> (مقید در بازه <MathFormula tex="[1.5, 10]" inline />) است؛ یعنی از هر کس به اندازه ظرفیت خودش انتظار می‌رود.
                </li>
                <li>
                  <strong className="text-white">ضریب تشدید ملایم و سقف‌دار (<MathFormula tex="r_d(k)" inline />):</strong> در غیبت‌های متوالی، ضریب از <MathFormula tex="1.0" inline /> (روز اول) به <MathFormula tex="1.25" inline />، <MathFormula tex="1.5" inline />، <MathFormula tex="1.75" inline />، <MathFormula tex="2.0" inline /> و حداکثر <MathFormula tex="2.5" inline /> می‌رسد تا مانع شکل‌گیری عادت ترک مطالعه شود، اما در ۲.۵ متوقف می‌گردد تا سقوط آزاد رخ ندهد.
                </li>
                <li>
                  <strong className="text-white">تخفیف تلاش جزئی (<MathFormula tex="M_d" inline />):</strong> اگر دانش‌آموز در یک روز دشوار حتی ۱۰٪ تا ۲۵٪ برنامه را انجام دهد (<MathFormula tex="0.10 \le F_d < 0.25" inline />)، جریمه او <strong className="text-emerald-300">۴۰٪ تخفیف (<MathFormula tex="M_d = 0.60" inline />)</strong> می‌گیرد. این قاعده مستقیماً برگرفته از اصل روان‌شناختی <em>«هیچ روزی صفرِ مطلق نباشد» (No Zero Days)</em> است.
                </li>
              </ul>
            </div>

            <div className="bg-slate-950/90 border border-amber-500/30 rounded-xl p-4 space-y-2.5">
              <div className="font-black text-amber-300 text-xs sm:text-sm flex items-center justify-between">
                <span>۲. منطق جریمه اختصاصی هر درس (Subject Penalty)</span>
                <MathFormula tex="XP_{\text{neg},s} = \sum B_s \times r_s(k_s) \times M_{s,j}" className="text-[11px]" />
              </div>
              <ul className="list-disc list-inside space-y-1.5 text-xs text-slate-300">
                <li>
                  <strong className="text-white">پایش نوبت‌به‌نوبت هر درس:</strong> حتی اگر دانش‌آموز در طول روز فعال باشد اما نوبت برنامه‌ریزی‌شده درسِ <MathFormula tex="s" inline /> را رها کند (<MathFormula tex="F_{s,j} < 0.25" inline />)، شمارنده غیبت متوالی همان درس (<MathFormula tex="k_s" inline />) فعال می‌شود.
                </li>
                <li>
                  <strong className="text-white">چرا گام تشدید تک‌درس (<MathFormula tex="r_s(k_s) = 1.0, 1.4, 1.8, 2.2 \dots 3.0" inline />) تندتر از سطح کل است؟</strong> زیرا مطابق <strong className="text-amber-300">منحنی فراموشی ابینگهاوس (Ebbinghaus Forgetting Curve)</strong>، رها کردن یک درس خاص برای ۳ یا ۴ نوبت متوالی (که در برنامه هفتگی معادل ۲ تا ۳ هفته فاصله افتادن است) باعث محو شدن کامل ردپای حافظه آن درس می‌شود.
                </li>
                <li>
                  <strong className="text-white">شرط شکستن زنجیره غیبت (<MathFormula tex="k=0" inline />):</strong> تنها زمانی شمارنده غیبت متوالی صفر می‌شود که یک روز یا نوبت <strong className="text-emerald-300">فعالِ مؤثر</strong> (<MathFormula tex="F_d \ge 0.50" inline /> و در سطح کل حداقل ۳۰ دقیقه مطالعه واقعی) ثبت شود تا نتوان با ۲ دقیقه مطالعه صوری زنجیره غیبت را دور زد.
                </li>
              </ul>
            </div>
          </div>

          <div className="bg-emerald-950/25 border border-emerald-500/30 rounded-xl p-4 space-y-2">
            <div className="flex items-center gap-2 text-emerald-300 font-black text-xs sm:text-sm">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>تفکیک حیاتی: «روز استراحت مجاز» در برابر «روز دارای تعهد اجرانشده»</span>
            </div>
            <p className="text-xs text-slate-300 leading-6">
              در منطق واقعی <strong className="text-white">Martia Planner</strong>، جریمه <MathFormula tex="XP_{\text{neg}}" inline /> <strong className="text-emerald-300">فقط و فقط</strong> برای روزها یا نوبت‌هایی محاسبه می‌شود که دانش‌آموز در آن‌ها <strong className="text-white">برنامه و تعهد مشخصی ثبت کرده (<MathFormula tex="M_{\text{predicted}} > 0" inline /> یا تسک برنامه‌ریزی‌شده دارد)</strong> اما آن را رها کرده است. اگر دانش‌آموز روز جمعه را به‌عنوان روز استراحت و ریکاوری بدون هیچ تسک برنامه‌ریزی‌شده‌ای بگذارد، سیستم نه‌تنها هیچ جریمه‌ای کسر نمی‌کند، بلکه زنجیره استمرار او را نیز حفظ می‌نماید. بنابراین برنامه به «پیمان‌شکنی با برنامه خود» جریمه می‌دهد، نه به «استراحت سالم و برنامه‌ریزی‌شده».
            </p>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* CHAPTER 4: ارزیابی اختصاصی هر درس؛ چرا عملکرد کلی کافی نیست؟ */}
      {/* ===================================================================== */}
      <section
        id="chapter-4-subject-specific"
        className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-7 space-y-5 scroll-mt-20 shadow-lg"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <span className="px-3 py-1 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-black">
              فصل چهارم
            </span>
            <h2 className="text-base sm:text-lg font-black text-white">
              ارزیابی اختصاصی هر درس؛ چرا عملکرد کلی کافی نیست؟
            </h2>
          </div>
          <button
            data-scroll-top="true"
            onClick={scrollToTop}
            className="text-[11px] text-slate-400 hover:text-indigo-300 flex items-center gap-1 cursor-pointer"
          >
            <ArrowUp className="w-3.5 h-3.5" />
            <span>بازگشت به فهرست</span>
          </button>
        </div>

        <div className="space-y-4 text-xs sm:text-sm text-slate-300 leading-7 text-justify">
          <p>
            در آزمون‌های جامع و تحصیلات چنددرسی، موفقیت نهایی تابعِ <strong className="text-amber-300">«توازن سبد دروس»</strong> است، نه صرفاً مجموع ساعات مطالعه کل. یکی از خطاهای رایج شناختی در میان داوطلبان، <strong className="text-white">پدیده پوشانندگی بین‌درسی (Inter-Subject Masking)</strong> است: دانش‌آموز در درسی که به آن علاقه دارد و در آن احساس تسلط می‌کند (مثلاً زیست‌شناسی یا ادبیات)، ساعت‌ها مطالعه باکیفیت ثبت می‌کند؛ این عملکرد درخشان باعث می‌شود میانگین کل روزانه (<MathFormula tex="DS" inline />) و سطح کل (<MathFormula tex="XP_{\text{net}}" inline />) او پیوسته بالا برود، در حالی که درس دیگری (مثلاً فیزیک یا عربی) هفته‌هاست که رها شده یا جلسات آن نیمه‌کاره مانده است.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-2">
              <div className="font-black text-indigo-300 text-xs sm:text-sm">
                مکانیسم پایش مستقل هر درس در Martia Planner
              </div>
              <p className="text-xs text-slate-300 leading-6">
                برنامه برای هر درس <MathFormula tex="s" inline /> یک پرونده تحلیلی کاملاً مستقل تشکیل می‌دهد که شامل:
                <br />
                ۱. <strong className="text-white">امتیاز آموزشی مستقیم درس (<MathFormula tex="E_s" inline />):</strong> با ترکیب <MathFormula tex="0.40\,T_s + 0.30\,Q_s + 0.30\,L_s" inline /> در سطح کل دوره (که جلسات رهاشده مستقیماً مخرج زمان و تمرین کل دوره را بزرگ نگه داشته و <MathFormula tex="E_s" inline /> را به شکل واقعی تعدیل می‌کنند).
                <br />
                ۲. <strong className="text-white">ضریب عمق یادگیری درس (<MathFormula tex="M_{\text{depth}}" inline />):</strong> سنجش کیفیت وزنی و نرخ تکمیل کامل جلسات همان درس.
                <br />
                ۳. <strong className="text-white">تراز خالص <MathFormula tex="XP_{\text{net},s}" inline /> و جدول ۳۹ مرحله‌ای اختصاصی تک‌درس (۰ تا ۲٬۰۰۰ XP):</strong> هر درس مستقل از سطح کل می‌تواند صعود کند یا در اثر غیبت‌های متوالی (<MathFormula tex="k_s" inline />) دچار تنزل مرحله شود.
              </p>
            </div>

            <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-2">
              <div className="font-black text-amber-300 text-xs sm:text-sm">
                وضعیت چهارگانه استمرار درس (Subject Continuity Status)
              </div>
              <p className="text-xs text-slate-300 leading-6">
                موتور تحلیلی وضعیت هر درس را در یکی از ۴ ناحیه زیر طبقه‌بندی می‌کند:
                <br />
                • <strong className="text-emerald-300">پایدار (Stable):</strong> بدون غیبت متوالی (<MathFormula tex="k_s = 0" inline />) و دارای حداقل ۲ روز فعال مطالعه در بازه اخیر.
                <br />
                • <strong className="text-amber-300">هشدار وقفه (Warning):</strong> ثبت ۱ نوبت برنامه‌ریزی‌شده ازدست‌رفته (<MathFormula tex="k_s = 1" inline />) یا تنها ۱ جلسه مطالعه در کل دوره.
                <br />
                • <strong className="text-orange-300">در معرض افت (At Risk):</strong> ثبت ۲ نوبت متوالی رهاشده (<MathFormula tex="k_s = 2" inline />) یا نسبت جریمه به تلاش ناخالص بیش از ۲۰٪.
                <br />
                • <strong className="text-rose-300">افت سطح / بحرانی (Critical / Demoted):</strong> ۳ نوبت یا بیشتر غیبت متوالی (<MathFormula tex="k_s \ge 3" inline />) یا سقوط مرحله فعلی درس به پایین‌تر از مرحله ناخالص کسب‌شده.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* CHAPTER 5: سرعت کسب XP و روند پیشرفت هفتگی */}
      {/* ===================================================================== */}
      <section
        id="chapter-5-velocity-trends"
        className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-7 space-y-5 scroll-mt-20 shadow-lg"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <span className="px-3 py-1 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-xs font-black">
              فصل پنجم
            </span>
            <h2 className="text-base sm:text-lg font-black text-white">
              سرعت کسب XP و روند پیشرفت هفتگی (پیش‌بینی واقع‌بینانه صعود)
            </h2>
          </div>
          <button
            data-scroll-top="true"
            onClick={scrollToTop}
            className="text-[11px] text-slate-400 hover:text-indigo-300 flex items-center gap-1 cursor-pointer"
          >
            <ArrowUp className="w-3.5 h-3.5" />
            <span>بازگشت به فهرست</span>
          </button>
        </div>

        <div className="space-y-4 text-xs sm:text-sm text-slate-300 leading-7 text-justify">
          <p>
            وقتی دانش‌آموز می‌پرسد: <strong className="text-white">«چند روز دیگر به مرحله یا سطح بعدی می‌رسم؟»</strong>، استفاده از یک میانگین حسابی ساده می‌تواند به پیش‌بینی‌های کاملاً گمراه‌کننده منجر شود. اگر میانگین را فقط بر «روزهای فعال» تقسیم کنیم، غیبت‌های مکرر دانش‌آموز نادیده گرفته می‌شود و پیش‌بینی بیش از حد خوش‌بینانه خواهد بود؛ و اگر یک روز استثنایی (مثلاً کسب ۱۵ XP در یک روز تعطیل) یا یک روز بیماری در هفته وجود داشته باشد، میانگین ساده ۷ روزه به‌شدت دچار چولگی (Skewness) می‌شود.
          </p>

          <div className="bg-slate-950/90 border border-cyan-500/30 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs sm:text-sm font-black text-cyan-300">
                معماری نرخ مؤثر پیش‌بینی ۷ روزه در کد واقعی برنامه:
              </span>
              <MathFormula tex="\text{Rate}_{7d,\text{eff}} = 0.45\,\text{Rate}_{\text{cal}} + 0.35\,\text{Rate}_{\text{acc}} + 0.20\,\text{TrimmedMean}_{7d}" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-slate-300">
              <div className="bg-slate-900 p-3 rounded-lg border border-slate-800">
                <div className="font-bold text-white mb-1">۱. نرخ تقویمی ۷ روزه (وزن ۴۵٪)</div>
                <p className="text-slate-400 leading-relaxed">
                  مجموع XP خالص ۷ روز اخیر تقسیم بر ۷ روز تقویمی (<MathFormula tex="\text{Rate}_{\text{cal}} = \Delta XP_{\text{net},7d} / 7" inline />). این لایه واقعیتِ زمانِ تقویمی و روزهای بدون مطالعه را مستقیماً در سرعت صعود لحاظ می‌کند.
                </p>
              </div>
              <div className="bg-slate-900 p-3 rounded-lg border border-slate-800">
                <div className="font-bold text-white mb-1">۲. نرخ روزهای فعال (وزن ۳۵٪)</div>
                <p className="text-slate-400 leading-relaxed">
                  تقسیم بر تعداد روزهای فعال (<MathFormula tex="\text{Rate}_{\text{acc}}" inline />). این لایه توان تولید XP دانش‌آموز در روزهایی که واقعاً پای درس می‌نشیند را نمایندگی می‌کند.
                </p>
              </div>
              <div className="bg-slate-900 p-3 rounded-lg border border-slate-800">
                <div className="font-bold text-white mb-1">۳. میانگین پیراسته ۷ روزه (وزن ۲۰٪)</div>
                <p className="text-slate-400 leading-relaxed">
                  حذف بهترین روز (سقف کاذب) و ضعیف‌ترین روز (کف استثنایی) در هفته و میانگین‌گیری از ۵ روز میانی (<MathFormula tex="\text{TrimmedMean}_{7d}" inline />) برای حذف نویزهای آماری.
                </p>
              </div>
            </div>
          </div>

          <p>
            سپس با مقایسه سرعت هفته جاری (<MathFormula tex="W_{\text{curr}}" inline />) و هفته قبل (<MathFormula tex="W_{\text{prev}}" inline />)، شاخص تغییر روند هفتگی (<MathFormula tex="\Delta W\%" inline />) محاسبه شده و وضعیت حرکت دانش‌آموز در یکی از ۴ حالت <strong className="text-emerald-300">رشد شتاب‌دار (<MathFormula tex="\Delta W\% \ge +10\%" inline />)</strong>، <strong className="text-cyan-300">پایدار (<MathFormula tex="-10\% < \Delta W\% < +10\%" inline />)</strong>، <strong className="text-amber-300">کاهش سرعت (<MathFormula tex="\Delta W\% \le -10\%" inline />)</strong> یا <strong className="text-rose-300">عقب‌گرد خالص (<MathFormula tex="W_{\text{curr}} < 0" inline />)</strong> تشخیص داده می‌شود.
          </p>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* CHAPTER 6: هم‌سنجی XP با رشد واقعی تحصیلی */}
      {/* ===================================================================== */}
      <section
        id="chapter-6-xp-educational-alignment"
        className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-7 space-y-5 scroll-mt-20 shadow-lg"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <span className="px-3 py-1 rounded-xl bg-purple-500/15 border border-purple-500/30 text-purple-300 text-xs font-black">
              فصل ششم
            </span>
            <h2 className="text-base sm:text-lg font-black text-white">
              هم‌سنجی XP با رشد واقعی تحصیلی (تشخیص رشد ظاهری و تورم امتیاز)
            </h2>
          </div>
          <button
            data-scroll-top="true"
            onClick={scrollToTop}
            className="text-[11px] text-slate-400 hover:text-indigo-300 flex items-center gap-1 cursor-pointer"
          >
            <ArrowUp className="w-3.5 h-3.5" />
            <span>بازگشت به فهرست</span>
          </button>
        </div>

        <div className="space-y-4 text-xs sm:text-sm text-slate-300 leading-7 text-justify">
          <p>
            در هر سیستم بازی‌وارسازی (Gamification)، یک خطر ذاتی وجود دارد: <strong className="text-purple-300">«جدا شدن امتیازِ بازی از یادگیری واقعی»</strong>. دانش‌آموز ممکن است یاد بگیرد چگونه با ترفندهای کمّی (مثلاً ثبت روزانه جلسات طولانی در دروس ساده و بدون حل تمرین چالشی)، هر هفته XP جمع کند، در حالی که میانگین شاخص آموزشی مستقیم او (<MathFormula tex="E = 0.40\,T + 0.30\,Q + 0.30\,L" inline />) در حال افت است!
          </p>

          <div className="bg-slate-950/90 border border-purple-500/30 rounded-xl p-4 space-y-3">
            <div className="font-black text-purple-300 text-xs sm:text-sm">
              الف) منطق محاسباتی واقعی برنامه در ماژول هم‌سنجی (XpEducationalAlignment):
            </div>
            <p className="text-xs text-slate-300 leading-6">
              موتور تحلیلی برنامه در پایان هر بازه، درصد تغییرات هفتگی <MathFormula tex="\Delta W\%" inline /> (روند XP) را با تغییرات میانگین شاخص آموزشی هفته جاری نسبت به هفته قبل (<MathFormula tex="\Delta E = \bar{E}_{\text{curr}} - \bar{E}_{\text{prev}}" inline />) تلاقی می‌دهد و ۵ وضعیت تشخیصی تولید می‌کند:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
              <div className="bg-emerald-950/30 border border-emerald-500/30 p-3 rounded-lg">
                <strong className="text-emerald-300 block mb-1">۱. رشد واقعی و هم‌راستا (Aligned Growth):</strong>
                <span className="text-slate-300">
                  هم سرعت کسب XP افزایش یافته (<MathFormula tex="\Delta W\% \ge +5\%" inline />) و هم میانگین شاخص آموزشی <MathFormula tex="E" inline /> حداقل ۲ واحد رشد کرده است (<MathFormula tex="\Delta E \ge +2" inline />).
                </span>
              </div>
              <div className="bg-amber-950/30 border border-amber-500/30 p-3 rounded-lg">
                <strong className="text-amber-300 block mb-1">۲. هشدار رشد ظاهری XP (XP Inflation Warning):</strong>
                <span className="text-slate-300">
                  XP در حال افزایش است (<MathFormula tex="\Delta W\% \ge +5\%" inline />)، اما شاخص آموزشی <MathFormula tex="E" inline /> بیش از ۳ واحد افت کرده است (<MathFormula tex="\Delta E \le -3" inline />). این حالت نشان‌دهنده ساعت‌سازی بدون کیفیت یا بدون حل تمرین است.
                </span>
              </div>
              <div className="bg-cyan-950/30 border border-cyan-500/30 p-3 rounded-lg">
                <strong className="text-cyan-300 block mb-1">۳. رشد کیفی پنهان (Quality Gain Despite XP Drop):</strong>
                <span className="text-slate-300">
                  XP هفتگی به دلیل کاهش حجم یا یک روز غیبت کمتر شده (<MathFormula tex="\Delta W\% \le -5\%" inline />)، اما کیفیت و دقت آموزشی در روزهای مطالعه رشد چشمگیری داشته است (<MathFormula tex="\Delta E \ge +3" inline />).
                </span>
              </div>
              <div className="bg-rose-950/30 border border-rose-500/30 p-3 rounded-lg">
                <strong className="text-rose-300 block mb-1">۴ و ۵. افت هم‌زمان (Both Declining) یا ثبات متوازن (Stable):</strong>
                <span className="text-slate-300">
                  افت هم‌زمان هر دو شاخص (<MathFormula tex="\Delta W\% \le -5\%" inline /> و <MathFormula tex="\Delta E \le -2" inline />) که نیازمند بازنگری فوری در حجم برنامه است، یا حرکت پایدار در بازه تعادل.
                </span>
              </div>
            </div>
          </div>

          <div className="bg-indigo-950/25 border border-indigo-500/30 rounded-xl p-4 space-y-2">
            <div className="flex items-center gap-2 text-indigo-300 font-black text-xs sm:text-sm">
              <Info className="w-4 h-4 shrink-0" />
              <span>تفکیک معرفت‌شناختی: تفاوت شاخص عملیاتی E با سنجش بیرونی (External Assessment)</span>
            </div>
            <p className="text-xs text-slate-300 leading-6">
              از دیدگاه روان‌سنجی (Psychometrics)، لازم است با صداقت علمی به یک مرز مهم توجه کنیم: در نسخه فعلی برنامه، شاخص <MathFormula tex="E" inline /> یک <strong className="text-white">«شاخص عملکرد آموزشی فرایندمحور» (Process-Based Educational Performance Index)</strong> است که از ترکیب تحقق زمان (<MathFormula tex="T" inline />)، حجم حل تمرین (<MathFormula tex="Q" inline />) و خودارزیابی کیفیت یادگیری (<MathFormula tex="L" inline />) حاصل می‌شود. هرچند <MathFormula tex="E" inline /> تقریب بسیار دقیقی از تلاش باکیفیت آموزشی است، اما جایگزین <strong className="text-indigo-300">«سنجش بیرونی برون‌داد محور» (مانند درصد صحت تست‌های زمان‌دار یا تراز آزمون‌های آزمایشی استاندارد)</strong> نیست. در فصل نهم توضیح خواهیم داد که چگونه افزودن «درصد پاسخ صحیح تست‌ها» در آینده می‌تواند این حلقه را تکمیل کند.
            </p>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* CHAPTER 7: منطق آماری پشت شاخص‌ها */}
      {/* ===================================================================== */}
      <section
        id="chapter-7-statistical-logic"
        className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-7 space-y-5 scroll-mt-20 shadow-lg"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <span className="px-3 py-1 rounded-xl bg-blue-500/15 border border-blue-500/30 text-blue-300 text-xs font-black">
              فصل هفتم
            </span>
            <h2 className="text-base sm:text-lg font-black text-white">
              منطق آماری پشت شاخص‌ها (کالبدشکافی ۱۱ ابزار ریاضی و آماری موتور تحلیلی)
            </h2>
          </div>
          <button
            data-scroll-top="true"
            onClick={scrollToTop}
            className="text-[11px] text-slate-400 hover:text-indigo-300 flex items-center gap-1 cursor-pointer"
          >
            <ArrowUp className="w-3.5 h-3.5" />
            <span>بازگشت به فهرست</span>
          </button>
        </div>

        <p className="text-xs sm:text-sm text-slate-300 leading-7 text-justify">
          داده‌های رفتاری دانش‌آموزان در دنیای واقعی به‌شدت پرنوسان، دارای داده‌های پرت (Outliers) و مقیاس‌های ناهمگن (دقیقه، تعداد تست، امتیاز ۱ تا ۵) هستند. جدول تحلیلی زیر، ۱۱ ابزار آماری و ریاضی به‌کاررفته در موتور محاسباتی <strong className="text-white">Martia Planner</strong> را به همراه چرایی انتخاب، مزیت و محدودیت هرکدام نشان می‌دهد:
        </p>

        <div className="overflow-x-auto rounded-xl border border-slate-800">
          <table className="w-full text-right border-collapse text-xs">
            <thead>
              <tr className="bg-slate-950 text-slate-300 border-b border-slate-800">
                <th className="p-3 font-black w-48">ابزار آماری / ریاضی</th>
                <th className="p-3 font-black w-48">محل استفاده در برنامه</th>
                <th className="p-3 font-black">چرا انتخاب شده و چه مزیتی دارد؟</th>
                <th className="p-3 font-black w-64">محدودیت آماری و نحوه مهار آن</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-slate-300 bg-slate-900/60">
              <tr>
                <td className="p-3 font-bold text-indigo-300">۱. میانگین ساده (Simple Mean)</td>
                <td className="p-3">کیفیت ساده روزانه (<MathFormula tex="L" inline />) و میانگین حسابی دوره‌ای نمرات</td>
                <td className="p-3 leading-relaxed">سادگی محاسبه و درک شهودی بالا برای کاربر در مشاهده سطح کلی عملکرد در روزهای عادی.</td>
                <td className="p-3 leading-relaxed text-slate-400">حساسیت شدید به داده‌های پرت و نادیده گرفتن مدت‌زمان هر جلسه؛ که با افزودن <MathFormula tex="Q_w" inline /> و میانه جبران شده است.</td>
              </tr>
              <tr>
                <td className="p-3 font-bold text-emerald-300">۲. میانگین وزنی (Weighted Mean)</td>
                <td className="p-3">کیفیت وزنی (<MathFormula tex="Q_w" inline />)، <MathFormula tex="E" inline />، <MathFormula tex="DS" inline />، <MathFormula tex="F_d" inline /> و <MathFormula tex="S_{\text{core}}" inline /></td>
                <td className="p-3 leading-relaxed">اعطای ضریب اهمیت متناسب با وزن زمان یا اهمیت علمی هر مؤلفه (مثلاً وزن زمانی جلسات طولانی‌تر در <MathFormula tex="Q_w" inline />).</td>
                <td className="p-3 leading-relaxed text-slate-400">وابستگی به دقت ضرایب اولیه؛ که با قابلیت «تنظیم ضرایب» توسط مشاور/کاربر منعطف شده است.</td>
              </tr>
              <tr>
                <td className="p-3 font-bold text-cyan-300">۳. میانه (Median)</td>
                <td className="p-3">گزارش تجمیعی بازه‌ها (هفتگی، ماهانه و کل دوره)</td>
                <td className="p-3 leading-relaxed">شاخص مرکزی مقاوم (Robust) که اگر دانش‌آموز در ۱ روز از هفته بیمار شود و نمره صفر بگیرد، مرکز ثقل عملکرد هفته را تحریف نمی‌کند.</td>
                <td className="p-3 leading-relaxed text-slate-400">عدم حساسیت به بزرگیِ دقیق مقادیر در دو سر طیف؛ به همین دلیل همواره در کنار میانگین حسابی گزارش می‌شود.</td>
              </tr>
              <tr>
                <td className="p-3 font-bold text-purple-300">۴. دامنه میان‌چارکی (IQR = Q3 - Q1)</td>
                <td className="p-3">تحلیل پراکندگی ۵۰٪ میانی روزها در گزارش‌های دوره‌ای</td>
                <td className="p-3 leading-relaxed">اندازه‌گیری دامنه نوسانِ هسته مرکزی عملکرد بدون اثرپذیری از بهترین و بدترین روزهای استثنایی.</td>
                <td className="p-3 leading-relaxed text-slate-400">در بازه‌های بسیار کوتاه (کمتر از ۴ روز) دقت کافی ندارد؛ در بازه‌های هفتگی و ماهانه ایده‌آل است.</td>
              </tr>
              <tr>
                <td className="p-3 font-bold text-amber-300">۵. انحراف معیار و واریانس (<MathFormula tex="\sigma, \sigma^2" inline />)</td>
                <td className="p-3">سنجش نوسان روزانه در امتیازات <MathFormula tex="T, Q, L, E, C, DS" inline /></td>
                <td className="p-3 leading-relaxed">تشخیص «ثبات رفتاری»؛ دو دانش‌آموز با میانگین ۸۰، در صورت داشتن <MathFormula tex="\sigma=4" inline /> (باثبات) و <MathFormula tex="\sigma=28" inline /> (سینوسی) کاملاً از هم متمایز می‌شوند.</td>
                <td className="p-3 leading-relaxed text-slate-400">وابسته بودن به واحد مقیاس؛ که با تعریف ضریب تغییرات (<MathFormula tex="CV" inline />) بی‌مقیاس شده است.</td>
              </tr>
              <tr>
                <td className="p-3 font-bold text-pink-300">۶. ضریب تغییرات (<MathFormula tex="CV = \sigma / \mu" inline />)</td>
                <td className="p-3">سنجش بی‌ثباتی نسبی زمان و امتیازات در طول دوره</td>
                <td className="p-3 leading-relaxed">امکان مقایسه نوسان دو متغیر با واحدهای متفاوت (مثلاً مقایسه ثبات ساعت مطالعه با ثبات حل تمرین).</td>
                <td className="p-3 leading-relaxed text-slate-400">هنگامی که میانگین (<MathFormula tex="\mu" inline />) نزدیک به صفر باشد، <MathFormula tex="CV" inline /> بی‌نهایت یا ناپایدار می‌شود؛ در کد با شرط <MathFormula tex="\mu > 0" inline /> محافظت شده است.</td>
              </tr>
              <tr>
                <td className="p-3 font-bold text-teal-300">۷. میانگین پیراسته (Trimmed Mean)</td>
                <td className="p-3">محاسبه سرعت کسب XP در ۷ روز اخیر (<MathFormula tex="\text{TrimmedMean}_{7d}" inline />)</td>
                <td className="p-3 leading-relaxed">حذف ۱ داده بیشینه و ۱ داده کمینه در پنجره ۷ روزه، که پیش‌بینی زمان صعود را از شوک‌های تک‌روزه مصون می‌دارد.</td>
                <td className="p-3 leading-relaxed text-slate-400">تنها زمانی فعال می‌شود که حداقل ۵ روز داده در پنجره هفتگی موجود باشد.</td>
              </tr>
              <tr>
                <td className="p-3 font-bold text-rose-300">۸. محدودسازی بازه (Clamping / Bounding)</td>
                <td className="p-3">سقف ۱۰۰ و ۱۱۰ در <MathFormula tex="T, Q" inline />، بازه <MathFormula tex="M_{\text{depth}} \in [0.75, 1.25]" inline /> و <MathFormula tex="B \in [1.5, 10]" inline /></td>
                <td className="p-3 leading-relaxed">جلوگیری از انفجار ضرایب، مهار تقلبِ کم‌برنامه‌ریزی و تضمین امنیت روانی در جریمه‌ها.</td>
                <td className="p-3 leading-relaxed text-slate-400">اطلاعات مقادیر فراتر از سقف را فشرده می‌کند (اثر سقف/کف)؛ که با نمایش درصد خام تحقق زمان در کنار شاخص مقید شفاف شده است.</td>
              </tr>
              <tr>
                <td className="p-3 font-bold text-orange-300">۹. ضرایب تعدیل چندگانه (Multiplicative Modifiers)</td>
                <td className="p-3">فرمول <MathFormula tex="XP_{\text{pos}} = \text{ MaxXP} \times S_{\text{core}} \times M_{\text{plan}} \times M_{\text{vol}}" inline /></td>
                <td className="p-3 leading-relaxed">ایجاد «هم‌افزایی شرطی»؛ یعنی کیفیت بالا تنها زمانی XP حداکثری می‌دهد که با حجم و انطباق برنامه همراه باشد.</td>
                <td className="p-3 leading-relaxed text-slate-400">ضرب شدن چند ضریب کوچک می‌تواند عدد را بیش از حد کوچک کند؛ به همین دلیل هر ضریب دارای کف ایمن (مثلاً ۰.۸۵ و ۰.۶۰) است.</td>
              </tr>
              <tr>
                <td className="p-3 font-bold text-blue-300">۱۰. استانداردسازی مقیاس (0–100 Normalization)</td>
                <td className="p-3">تبدیل دقایق، تست‌ها، کیفیت (۱ تا ۵) و کنترل محدودها به مقیاس ۰ تا ۱۰۰</td>
                <td className="p-3 leading-relaxed">هم‌مقیاس کردن متغیرهای ناهمگن تا بتوان آن‌ها را در معادلات خطی (<MathFormula tex="E" inline /> و <MathFormula tex="DS" inline />) با هم ترکیب کرد.</td>
                <td className="p-3 leading-relaxed text-slate-400">در کیفیت <MathFormula tex="q_i \in \{1..5\}" inline />، ضرب در ۲۰ کفِ ۲۰ امتیازی ایجاد می‌کند که در فصل نهم نقد و بررسی شده است.</td>
              </tr>
              <tr>
                <td className="p-3 font-bold text-indigo-300">۱۱. مقایسه پنجره متحرک (Rolling Window Comparison)</td>
                <td className="p-3">مقایسه ۷ روز جاری با ۷ روز قبل در <MathFormula tex="\Delta W\%" inline /> و <MathFormula tex="\Delta E" inline /></td>
                <td className="p-3 leading-relaxed">حذف اثر چرخه‌های هفتگی (تفاوت طبیعی روزهای مدرسه و آخر هفته) در تشخیص روند پیشرفت.</td>
                <td className="p-3 leading-relaxed text-slate-400">نیازمند حداقل ۲ هفته سابقه داده برای مقایسه کاملاً متقارن است.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* CHAPTER 8: تحلیل روان‌شناختی نظام پاداش و انگیزش */}
      {/* ===================================================================== */}
      <section
        id="chapter-8-psychological-analysis"
        className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-7 space-y-5 scroll-mt-20 shadow-lg"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <span className="px-3 py-1 rounded-xl bg-pink-500/15 border border-pink-500/30 text-pink-300 text-xs font-black">
              فصل هشتم
            </span>
            <h2 className="text-base sm:text-lg font-black text-white">
              تحلیل روان‌شناختی نظام پاداش و انگیزش
            </h2>
          </div>
          <button
            data-scroll-top="true"
            onClick={scrollToTop}
            className="text-[11px] text-slate-400 hover:text-indigo-300 flex items-center gap-1 cursor-pointer"
          >
            <ArrowUp className="w-3.5 h-3.5" />
            <span>بازگشت به فهرست</span>
          </button>
        </div>

        <div className="space-y-4 text-xs sm:text-sm text-slate-300 leading-7 text-justify">
          <p>
            معماری انگیزشی <strong className="text-white">Martia Planner</strong> بر چهار نظریه کلاسیک و معاصر در روان‌شناسی تربیتی و علوم شناختی استوار است:
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-slate-950/90 border border-pink-500/30 rounded-xl p-4 space-y-2">
              <div className="font-black text-pink-300 text-xs sm:text-sm">
                ۱. نظریه خودتعیین‌گری دسی و رایان (Self-Determination Theory - SDT)
              </div>
              <p className="text-xs text-slate-300 leading-6">
                طبق نظریه SDT، انگیزش پایدار نیازمند ارضای سه نیاز بنیادین روان است:
                <br />
                • <strong className="text-white">خودمختاری (Autonomy):</strong> در Martia Planner، هدفِ زمانی (<MathFormula tex="M_{\text{predicted}}" inline />) و هدف تمرین توسط خودِ دانش‌آموز یا مشاور او متناسب با شرایط واقعی روز تعیین می‌شود، نه یک عدد دیکته‌شده یکسان برای همه.
                <br />
                • <strong className="text-white">شایستگی (Competence):</strong> بازخورد تفکیک‌شده در شاخص‌های <MathFormula tex="T, Q, L, E, C" inline /> و صعود پله‌به‌پله در ۳۹ مرحله، حس تسلط و پیشرفت ملموس ایجاد می‌کند.
              </p>
            </div>

            <div className="bg-slate-950/90 border border-indigo-500/30 rounded-xl p-4 space-y-2">
              <div className="font-black text-indigo-300 text-xs sm:text-sm">
                ۲. چرخه یادگیری خودتنظیم زیمرمن (Zimmerman’s SRL Model)
              </div>
              <p className="text-xs text-slate-300 leading-6">
                مدل زیمرمن یادگیری را شامل سه فاز <strong className="text-white">پیش‌اندیشی (Forethought)</strong>، <strong className="text-white">اجرا و پایش (Performance)</strong> و <strong className="text-white">بازتاب خود (Self-Reflection)</strong> می‌داند. ثبت زمان پیش‌بینی‌شده فاز اول، ثبت دقایق واقعی و کیفیت جلسات فاز دوم، و تحلیل واریانس زمان (<MathFormula tex="\Delta M" inline />) و هم‌سنجی <MathFormula tex="XP" inline /> با <MathFormula tex="E" inline /> دقیقاً فاز سوم (کالیبراسیون فراشناختی) را در ذهن دانش‌آموز فعال می‌سازد.
              </p>
            </div>

            <div className="bg-slate-950/90 border border-emerald-500/30 rounded-xl p-4 space-y-2">
              <div className="font-black text-emerald-300 text-xs sm:text-sm">
                ۳. سنجش درون‌فردی (Ipsative Assessment) به جای رقابت مخرب بیرونی
              </div>
              <p className="text-xs text-slate-300 leading-6">
                مقایسه مداوم دانش‌آموزان با یکدیگر در جدول‌های رتبه‌بندی عمومی (Leaderboards)، در دانش‌آموزان مضطرب یا دارای پایه ضعیف‌تر ایجاد درماندگی آموخته‌شده می‌کند. در <strong className="text-white">Martia Planner</strong>، مبنای مقایسه <strong className="text-emerald-300">«خودِ قبلیِ دانش‌آموز»</strong> است: سرعت هفته جاری نسبت به هفته گذشته (<MathFormula tex="\Delta W\%" inline />)، و جریمه پایه متناسب با میانگین روزهای فعالِ خود فرد (<MathFormula tex="B" inline />).
              </p>
            </div>

            <div className="bg-slate-950/90 border border-amber-500/30 rounded-xl p-4 space-y-2">
              <div className="font-black text-amber-300 text-xs sm:text-sm">
                ۴. مدیریت ریسک‌های روانی: «اثر توجیه بیش از حد» و «اضطراب تنزل سطح»
              </div>
              <p className="text-xs text-slate-300 leading-6">
                • <strong className="text-white">مهار اثر توجیه بیش از حد (Overjustification Effect):</strong> اگر پاداش صرفاً به کمیت خام داده شود، انگیزه درونی یادگیری جای خود را به «جمع‌آوری امتیاز به هر قیمت» می‌دهد. به همین دلیل <MathFormula tex="M_{\text{depth}}" inline /> و هم‌سنجی با <MathFormula tex="E" inline /> طراحی شده‌اند تا امتیاز بدون کیفیت بی‌ارزش شود.
                <br />
                • <strong className="text-white">مهار اضطراب تنزل (Demotion Anxiety):</strong> بر اساس <strong className="text-amber-300">نظریه چشم‌انداز کانمن و تورسکی (Prospect Theory / Loss Aversion)</strong>، دردِ از دست دادن یک دستاورد حدود ۲ برابر قوی‌تر از لذت کسب همان مقدار پاداش است. به همین دلیل تنزل سطح دارای سقف جریمه، تخفیف تلاش جزئی (<MathFormula tex="M_d=0.60" inline />) و نمایش شفافِ «بالاترین مرحله کسب‌شده تاکنون» در کنار «مرحله خالص فعلی» است تا حس دستاورد قبلی فرد نابود نشود.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* CHAPTER 9: ارزیابی انتقادی سیستم و پیشنهادهای اصلاحی */}
      {/* ===================================================================== */}
      <section
        id="chapter-9-critical-review"
        className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-7 space-y-6 scroll-mt-20 shadow-lg"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <span className="px-3 py-1 rounded-xl bg-orange-500/15 border border-orange-500/30 text-orange-300 text-xs font-black">
              فصل نهم
            </span>
            <h2 className="text-base sm:text-lg font-black text-white">
              ارزیابی انتقادی سیستم و پیشنهادهای اصلاحی (نقد علمی ۱۰ چالش و نقشه راه ارتقا)
            </h2>
          </div>
          <button
            data-scroll-top="true"
            onClick={scrollToTop}
            className="text-[11px] text-slate-400 hover:text-indigo-300 flex items-center gap-1 cursor-pointer"
          >
            <ArrowUp className="w-3.5 h-3.5" />
            <span>بازگشت به فهرست</span>
          </button>
        </div>

        <p className="text-xs sm:text-sm text-slate-300 leading-7 text-justify">
          هیچ مدل ریاضی در علوم رفتاری کامل و بی‌نقص نیست. یک سیستم علمی اصیل، محدودیت‌های معماری فعلی خود را با شفافیت نقد می‌کند تا مسیر تکامل نسخه‌های بعدی مشخص باشد. در ادامه، <strong className="text-orange-300">۱۰ چالش تحلیلی مدل فعلی</strong> را بررسی کرده و راهکارهای پیشنهادی را در <strong className="text-white">۳ سطح اولویت‌بندی‌شده</strong> ارائه می‌دهیم (توجه: این پیشنهادها نقشه راه توسعه آینده هستند و فرمول‌های جاری برنامه بدون تغییر حفظ شده‌اند):
        </p>

        {/* 10 Critical Challenges */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs text-slate-300 leading-6">
          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5 space-y-1">
            <div className="font-black text-orange-300">۱. چالش ذهنی بودن خودارزیابی کیفیت (<MathFormula tex="q_i" inline />)</div>
            <p className="text-slate-400">
              امتیاز کیفیت (۱ تا ۵) توسط خود دانش‌آموز ثبت می‌شود و در معرض «سوگیری خوش‌بینی» یا «کمال‌گرایی منفی» قرار دارد. همچنین تبدیل <MathFormula tex="q_i \times 20" inline /> باعث می‌شود کمترین کیفیت ثبت‌شده عدد ۲۰ باشد نه ۰ (در حالی که نگاشت خطی <MathFormula tex="(q_i-1)\times 25" inline /> کل بازه ۰ تا ۱۰۰ را پوشش می‌دهد).
            </p>
          </div>

          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5 space-y-1">
            <div className="font-black text-orange-300">۲. یکسان فرض شدن دشواری دروس و نوع فعالیت‌ها</div>
            <p className="text-slate-400">
              ۶۰ دقیقه حل تست زمان‌دار فیزیک با ۶۰ دقیقه روخوانی یک درس عمومی ساده، در فرمول پایه <MathFormula tex="T" inline /> وزن یکسانی دارد، در حالی که بار شناختی (Cognitive Load) آن‌ها کاملاً متفاوت است.
            </p>
          </div>

          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5 space-y-1">
            <div className="font-black text-orange-300">۳. خطر کم‌برنامه‌ریزی عمدی (Sandbagging)</div>
            <p className="text-slate-400">
              از آنجا که <MathFormula tex="T" inline /> و <MathFormula tex="F_d" inline /> به زمان پیش‌بینی‌شده وابسته‌اند، کاربر ممکن است برای گرفتن نمره ۱۰۰٪، زمان پیش‌بینی‌شده را بسیار کم ثبت کند (هرچند ضریب حجم <MathFormula tex="M_{\text{volume}}" inline /> در XP تا حد زیادی این ریسک را مهار کرده است، اما در خودِ <MathFormula tex="DS" inline /> هنوز اثرگذار است).
            </p>
          </div>

          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5 space-y-1">
            <div className="font-black text-orange-300">۴. ریسک خستگی تصمیم‌گیری (Logging Fatigue)</div>
            <p className="text-slate-400">
              ثبت دقیق دقایق واقعی، تعداد تمرین، وضعیت تکمیل، کیفیت هر جلسه و دقایق فعالیت‌های محدود، نیازمند انضباط ثبت بالاست و در دانش‌آموزان کم‌حوصله ممکن است به ثبت سرسری اعداد منجر شود.
            </p>
          </div>

          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5 space-y-1">
            <div className="font-black text-orange-300">۵. نبود ضریب صحت تمرین (Accuracy vs. Volume در شاخص Q)</div>
            <p className="text-slate-400">
              شاخص <MathFormula tex="Q" inline /> در حال حاضر «تعداد تمرین حل‌شده نسبت به هدف» را می‌سنجد، اما مشخص نمی‌کند چند درصد از این تست‌ها درست، غلط یا نزده بوده‌اند و آیا تحلیل تست انجام شده است یا خیر.
            </p>
          </div>

          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5 space-y-1">
            <div className="font-black text-orange-300">۶. هم‌پوشانی بخشی از متغیرها در ضریب عمق یادگیری (<MathFormula tex="M_{\text{depth}}" inline />)</div>
            <p className="text-slate-400">
              در فرمول <MathFormula tex="M_{\text{depth}}" inline />، هم کیفیت وزنی (<MathFormula tex="Q_w" inline />) حضور دارد و هم امتیاز آموزشی درس (<MathFormula tex="E_s" inline />) که خود شامل <MathFormula tex="0.30\,L_s" inline /> است؛ این هم‌خطی ملایم وزن کیفیت خوداظهاری را در ضریب عمق کمی بیش از ظاهر فرمول می‌کند.
            </p>
          </div>

          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5 space-y-1">
            <div className="font-black text-orange-300">۷. حساسیت جریمه تک‌درس در دروس کم‌تکرار هفتگی</div>
            <p className="text-slate-400">
              برای درسی که فقط هفته‌ای ۱ بار در برنامه قرار دارد، از دست رفتن ۲ نوبت متوالی یعنی ۲ هفته وقفه که به درستی بحرانی است؛ اما برای درسی که روزی ۲ نوبت دارد، از دست رفتن ۲ نوبت در یک روزِ خاص (مثلاً به علت سردرد) بلافاصله درس را وارد وضعیت «در معرض افت» می‌کند.
            </p>
          </div>

          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5 space-y-1">
            <div className="font-black text-orange-300">۸. نبود توکن مرخصی اضطراری (Streak Freeze / Grace Day)</div>
            <p className="text-slate-400">
              اگر دانش‌آموز در یک روز که قبلاً برنامه‌ریزی کرده، دچار بیماری ناگهانی یا حادثه پیش‌بینی‌نشده شود، در صورت عدم ویرایش برنامه، سیستم آن روز را غیبت تلقی کرده و زنجیره استمرار را می‌شکند.
            </p>
          </div>

          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5 space-y-1">
            <div className="font-black text-orange-300">۹. وابستگی شاخص کنترل محدودها (C) به خوداظهاری</div>
            <p className="text-slate-400">
              دقایق صرف‌شده در فعالیت‌های محدود (<MathFormula tex="M_{\text{restricted}}" inline />) دستی وارد می‌شود؛ در روزهایی که کاربر اصلاً این بخش را ثبت نمی‌کند، مقدار صفر فرض شده و <MathFormula tex="C=100" inline /> داده می‌شود که می‌تواند امتیاز <MathFormula tex="DS" inline /> را تا ۲۰ واحد به‌طور پیش‌فرض بالا نگه دارد.
            </p>
          </div>

          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5 space-y-1">
            <div className="font-black text-orange-300">۱۰. خلأ حلقه بازخورد آزمون‌های استاندارد بیرونی</div>
            <p className="text-slate-400">
              هم‌سنجی فعلی بین <MathFormula tex="XP" inline /> و <MathFormula tex="E" inline /> کاملاً درون‌سیستمی است و هنوز با نمرات امتحانات مدرسه یا تراز آزمون‌های آزمایشی دوهفته‌یک‌بار کالیبره نمی‌شود.
            </p>
          </div>
        </div>

        {/* 3-Tier Actionable Roadmap */}
        <div className="space-y-4 pt-2">
          <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
            <Lightbulb className="w-4 h-4 text-amber-400" />
            <span>طبقه‌بندی پیشنهادهای اصلاحی در سه سطح توسعه</span>
          </h3>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
            <div className="bg-rose-950/20 border border-rose-500/30 rounded-xl p-4 space-y-2.5">
              <div className="inline-block px-2.5 py-1 rounded-md bg-rose-500/20 text-rose-300 font-black">
                سطح اول: اصلاحات ضروری (Essential Fixes)
              </div>
              <ul className="list-disc list-inside space-y-2 text-slate-300 leading-relaxed">
                <li>
                  <strong className="text-white">روبرونی‌سازی مقیاس کیفیت (<MathFormula tex="q_i" inline />):</strong> افزودن راهنمای عینی برای هر عدد (مثلاً ۱=حواس‌پرتی کامل، ۳=درک مطلب بدون تسلط تستی، ۵=تسلط کامل و توانایی توضیح به دیگران) برای کاهش سوگیری ذهنی.
                </li>
                <li>
                  <strong className="text-white">تفکیک «عدم ثبت فعالیت محدود» از «مصرف صفر»:</strong> افزودن تیک تأیید «امروز فعالیت‌های محدود را پایش کردم» تا پاداش ۲۰ درصدی <MathFormula tex="C" inline /> فقط در صورت ثبت آگاهانه اعطا شود.
                </li>
                <li>
                  <strong className="text-white">افزودن وضعیت «مرخصی اضطراری / بیماری»:</strong> امکان علامت‌گذاری حداکثر ۲ روز در ماه به‌عنوان مرخصی موجه بدون شکستن زنجیره استمرار (<MathFormula tex="k" inline />).
                </li>
              </ul>
            </div>

            <div className="bg-amber-950/20 border border-amber-500/30 rounded-xl p-4 space-y-2.5">
              <div className="inline-block px-2.5 py-1 rounded-md bg-amber-500/20 text-amber-300 font-black">
                سطح دوم: بهبودهای پیشنهادی (Recommended Enhancements)
              </div>
              <ul className="list-disc list-inside space-y-2 text-slate-300 leading-relaxed">
                <li>
                  <strong className="text-white">ضریب سختی درس و نوع تسک:</strong> امکان تعیین ضریب سختی پایه (<MathFormula tex="0.9" inline /> تا <MathFormula tex="1.2" inline />) برای دروس تخصصی در برابر عمومی، و وزن متفاوت برای «تست آموزشی»، «تست زمان‌دار» و «مرور».
                </li>
                <li>
                  <strong className="text-white">کیفیت‌سنجی حل تمرین در شاخص <MathFormula tex="Q" inline />:</strong> افزودن فیلد اختیاری «تعداد پاسخ صحیح و تحلیل‌شده» تا دقت تست‌زنی در کنار تعداد تست سنجیده شود.
                </li>
                <li>
                  <strong className="text-white">تعدیل ضریب حجم در <MathFormula tex="DS" inline />:</strong> اعمال یک ضریب سقف ملایم زمانی در <MathFormula tex="DS" inline /> مشابه <MathFormula tex="M_{\text{volume}}" inline /> در XP برای بستن کامل راه کم‌برنامه‌ریزی.
                </li>
              </ul>
            </div>

            <div className="bg-indigo-950/20 border border-indigo-500/30 rounded-xl p-4 space-y-2.5">
              <div className="inline-block px-2.5 py-1 rounded-md bg-indigo-500/20 text-indigo-300 font-black">
                سطح سوم: قابلیت‌های توسعه آینده (Future Capabilities)
              </div>
              <ul className="list-disc list-inside space-y-2 text-slate-300 leading-relaxed">
                <li>
                  <strong className="text-white">ماژول هم‌سنجی با آزمون‌های آزمایشی (External Exam Calibration):</strong> ثبت درصد و تراز آزمون‌های دوهفته‌یک‌بار برای هر درس و مقایسه همبستگی پیرسون بین <MathFormula tex="XP_{\text{net},s}" inline /> و درصد آزمون واقعی.
                </li>
                <li>
                  <strong className="text-white">الگوریتم مرور با فاصله (Spaced Repetition Trigger):</strong> پیشنهاد خودکار زمان مرور هر مبحث بر اساس شاخص تسلط (<MathFormula tex="\text{Mastery}_s" inline />) و منحنی فراموشی.
                </li>
                <li>
                  <strong className="text-white">پروفایل‌های آماده تنظیم ضرایب:</strong> ارائه پریست‌های علمی (مثلاً «پروفایل کنکوری تست‌محور»، «پروفایل امتحانات تشریحی»، «پروفایل شروع مجدد برای دانش‌آموزان کم‌انگیزه»).
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* CHAPTER 10: جمع‌بندی، فلسفه نهایی و منابع علمی */}
      {/* ===================================================================== */}
      <section
        id="chapter-10-conclusion-references"
        className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-7 space-y-6 scroll-mt-20 shadow-lg"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <span className="px-3 py-1 rounded-xl bg-teal-500/15 border border-teal-500/30 text-teal-300 text-xs font-black">
              فصل دهم
            </span>
            <h2 className="text-base sm:text-lg font-black text-white">
              جمع‌بندی، فلسفه نهایی Martia Planner و فهرست منابع علمی
            </h2>
          </div>
          <button
            data-scroll-top="true"
            onClick={scrollToTop}
            className="text-[11px] text-slate-400 hover:text-indigo-300 flex items-center gap-1 cursor-pointer"
          >
            <ArrowUp className="w-3.5 h-3.5" />
            <span>بازگشت به فهرست</span>
          </button>
        </div>

        <div className="space-y-4 text-xs sm:text-sm text-slate-300 leading-7 text-justify">
          <div className="bg-gradient-to-r from-teal-950/40 via-slate-900 to-indigo-950/40 border border-teal-500/30 rounded-2xl p-5 space-y-3">
            <h3 className="text-sm sm:text-base font-black text-teal-300">
              بیانیه فلسفه نهایی سیستم ارزیابی Martia Planner
            </h3>
            <p>
              فلسفه بنیادین <strong className="text-white">Martia Planner</strong> بر این اصل استوار است که <strong className="text-teal-300">«موفقیت تحصیلی پایدار، حاصل ضربِ کمیتِ هدفمند، کیفیتِ متمرکز، تمرینِ فعال، خودتنظیمیِ دیجیتال و استمرارِ متوازن در همه دروس است.»</strong> در این معماری، هیچ تک‌شاخصی به تنهایی حاکم مطلق نیست: زمان مطالعه بدون تمرین و کیفیت، امتیاز آموزشی (<MathFormula tex="E" inline />) را بالا نمی‌برد؛ امتیاز آموزشی بدون مهار حواس‌پرتی دیجیتال (<MathFormula tex="C" inline />)، امتیاز نهایی روز (<MathFormula tex="DS" inline />) را کامل نمی‌کند؛ تلاش مقطعی بدون پیوستگی، در برابر ضریب وقفه (<MathFormula tex="r_d(k)" inline />) دوام نمی‌آورد؛ و پیشرفت در یک درس، عقب‌ماندگی در درس دیگر را پنهان نمی‌سازد. هدف نهایی این نظام عددی، مچ‌گیری یا ایجاد اضطراب نیست، بلکه تبدیل شدن به یک <strong className="text-white">«آینه فراشناختی صادق و منصف»</strong> است که به یادگیرنده نشان می‌دهد هر ساعت از عمر و انرژی ذهنی او با چه بازدهی به رشد واقعی تبدیل شده است.
            </p>
          </div>

          {/* Scientific References */}
          <div className="bg-slate-950/90 border border-slate-800 rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-indigo-300 font-black text-sm border-b border-slate-800 pb-2.5">
              <Library className="w-4 h-4 text-indigo-400" />
              <span>منابع و مطالعات پیشنهادی (References & Further Reading)</span>
            </div>
            <p className="text-xs text-slate-400">
              مبانی نظری، روان‌شناختی و آماری مطرح‌شده در این مقاله برگرفته از پژوهش‌ها و آثار کلاسیک زیر در حوزه روان‌شناسی تربیتی، علوم شناختی و آمار مقاوم است:
            </p>
            <ul className="space-y-2 text-xs text-slate-300 dir-ltr text-left font-mono bg-slate-900/90 p-4 rounded-xl border border-slate-800/80 leading-relaxed" dir="ltr">
              <li>
                1. <strong>Zimmerman, B. J. (2002).</strong> Becoming a Self-Regulated Learner: An Overview. <em>Theory Into Practice</em>, 41(2), 64–70. (مبنای چرخه سه‌گانه پیش‌اندیشی، اجرا و بازتاب در پایش برنامه روزانه)
              </li>
              <li>
                2. <strong>Ryan, R. M., & Deci, E. L. (2000).</strong> Self-Determination Theory and the Facilitation of Intrinsic Motivation, Social Development, and Well-Being. <em>American Psychologist</em>, 55(1), 68–78. (مبنای نیازهای خودمختاری و شایستگی در هدف‌گذاری شخصی و بازخورد چندبعدی)
              </li>
              <li>
                3. <strong>Locke, E. A., & Latham, G. P. (2002).</strong> Building a Practically Useful Theory of Goal Setting and Task Motivation: A 35-Year Odyssey. <em>American Psychologist</em>, 57(9), 705–717. (مبنای خرد کردن اهداف کلان به ۳۹ مرحله دست‌یافتنی و مشخص)
              </li>
              <li>
                4. <strong>Dunlosky, J., Rawson, K. A., Marsh, E. J., Nathan, M. J., & Willingham, D. T. (2013).</strong> Improving Students’ Learning With Effective Learning Techniques: Promising Directions From Cognitive and Educational Psychology. <em>Psychological Science in the Public Interest</em>, 14(1), 4–58. (مبنای وزن‌دهی بالا به حل تمرین فعال Q و توزیع مطالعه در طول زمان به جای انباشت شب امتحان)
              </li>
              <li>
                5. <strong>Ebbinghaus, H. (1885/1913).</strong> <em>Memory: A Contribution to Experimental Psychology</em>. Teachers College, Columbia University. (مبنای منحنی فراموشی و تشدید ضریب وقفه در رها کردن متوالی یک درس خاص)
              </li>
              <li>
                6. <strong>Kahneman, D., & Tversky, A. (1979).</strong> Prospect Theory: An Analysis of Decision under Risk. <em>Econometrica</em>, 47(2), 263–291. (مبنای زیان‌گریزی، مهار اضطراب تنزل سطح و ضرورت سقف‌گذاری روی جریمه‌ها)
              </li>
              <li>
                7. <strong>Wilcox, R. R. (2012).</strong> <em>Introduction to Robust Estimation and Hypothesis Testing</em> (3rd ed.). Academic Press. (مبنای استفاده از آماره‌های مقاوم شامل میانه، دامنه میان‌چارکی IQR و میانگین پیراسته Trimmed Mean در داده‌های رفتاری پرنوسان)
              </li>
              <li>
                8. <strong>Strathern, M. (1997).</strong> “Improving Ratings”: Audit in the British University System. <em>European Review</em>, 5(3), 305–321. [Goodhart’s Law in Educational Measurement] (مبنای نقد ارزیابی تک‌بعدی ساعت‌محور و طراحی سیستم هم‌سنجی XP با شاخص آموزشی E)
              </li>
            </ul>
          </div>
        </div>
      </section>
      </div>
    </div>
  );
};
