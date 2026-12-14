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
    subtitle: 'از زمان مطالعه تا نتیجه',
    icon: <Layers className="w-4 h-4 text-indigo-400" />,
    badgeColor: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  },
  {
    id: 'chapter-2-indicators-philosophy',
    number: 'فصل دوم',
    title: 'منطق انتخاب شاخص‌ها و فلسفه هرکدام',
    subtitle: 'از کجا علت افت نمره را پیدا کنیم؟',
    icon: <Compass className="w-4 h-4 text-emerald-400" />,
    badgeColor: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  {
    id: 'chapter-3-continuity-penalty',
    number: 'فصل سوم',
    title: 'استمرار، وقفه و منطق کسر امتیاز',
    subtitle: 'چه زمانی وقفه مهم است؟',
    icon: <ShieldAlert className="w-4 h-4 text-rose-400" />,
    badgeColor: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  },
  {
    id: 'chapter-4-subject-specific',
    number: 'فصل چهارم',
    title: 'ارزیابی اختصاصی هر درس؛ چرا عملکرد کلی کافی نیست؟',
    subtitle: 'چرا نمرهٔ کل کافی نیست؟',
    icon: <Target className="w-4 h-4 text-amber-400" />,
    badgeColor: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  {
    id: 'chapter-5-velocity-trends',
    number: 'فصل پنجم',
    title: 'سرعت کسب XP و روند پیشرفت هفتگی',
    subtitle: 'چرا سرعت‌ها فرق دارند؟',
    icon: <TrendingUp className="w-4 h-4 text-cyan-400" />,
    badgeColor: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  },
  {
    id: 'chapter-6-xp-educational-alignment',
    number: 'فصل ششم',
    title: 'هم‌سنجی XP با رشد واقعی تحصیلی',
    subtitle: 'رشد سکه چه می‌گوید؟',
    icon: <Scale className="w-4 h-4 text-purple-400" />,
    badgeColor: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  },
  {
    id: 'chapter-7-statistical-logic',
    number: 'فصل هفتم',
    title: 'منطق آماری پشت شاخص‌ها',
    subtitle: 'چرا میانگین وزنی؟',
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
    <div class="no-print flex flex-wrap items-center justify-between gap-3 bg-slate-900/95 border border-indigo-500/30 rounded-2xl px-4 py-3  sticky top-3 z-50 ">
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
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black transition-colors cursor-pointer"
          >
            <Eye className="w-4 h-4 shrink-0" />
            <span>مشاهده و پیش‌نمایش HTML</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadStandaloneArticle}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition-colors cursor-pointer"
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
        <div className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-3 sm:p-6 print:hidden">
          <div className="bg-slate-900 border border-indigo-500/40 rounded-3xl w-full max-w-6xl h-[90vh] flex flex-col overflow-hidden">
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
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black transition-colors duration-150 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>دانلود فایل HTML مستقل</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrintArticle}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black transition-colors duration-150 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>چاپ / PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsHtmlModalOpen(false)}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-colors duration-150 cursor-pointer"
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
        <div className="bg-gradient-to-br from-slate-900 via-indigo-950/80 to-slate-900 border border-indigo-500/30 rounded-2xl p-6 sm:p-8 relative overflow-hidden">
          <div className="absolute -top-24 -left-24 w-72 h-72 bg-indigo-500/10 rounded-full pointer-events-none" />
          <div className="absolute -bottom-24 -right-24 w-72 h-72 bg-purple-500/10 rounded-full pointer-events-none" />

          <div className="relative z-10 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-xs font-bold">
                <BookOpen className="w-4 h-4 text-indigo-400" />
                <span>مرجع علمی، آماری و روان‌شناختی (۱۰ فصل تحلیلی)</span>
              </div>

              {onSwitchToDefinitionsTab && (
                <button
                  onClick={onSwitchToDefinitionsTab}
                  className="no-export-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold transition-colors duration-150 cursor-pointer"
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
            یک نمره به‌تنهایی نمی‌گوید فردا چه چیزی را تغییر بدهی. در این فصل‌ها با مثال می‌بینی چطور زمان، تمرین، کیفیت و استمرار را کنار هم بخوانی. وزن‌ها و آستانه‌ها پیشنهادهای قابل تنظیم برنامه‌اند. منابع انتهای متن مبانی عمومی را توضیح می‌دهند و مقدار دقیق ضرایب را تأیید نمی‌کنند.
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
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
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
                className={`text-right p-3 rounded-xl border transition-colors duration-150 flex items-start gap-3 cursor-pointer ${
 isActive
 ? 'bg-indigo-950/60 border-indigo-500/50 '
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

      {CHAPTERS.slice(0, 7).map((chapter, i) => {
        const lesson = [
          { copy: 'دو نفر هر کدام یک ساعت خوانده‌اند. یکی ده مسئله حل کرده و دیگری یک فصل تازه را مرور کرده است. هدف جلسه را کنار زمان ببین. برای سنجش یادگیری، فردا بدون کتاب یک نکته را توضیح بده.', links: [['metric-1-study-time-t','۱. شاخص تحقق زمان مطالعه (T)'], ['metric-2-exercises-q','۲. شاخص تحقق تست و تمرین (Q)'], ['metric-3-learning-quality-l','۳. شاخص کیفیت یادگیری وزنی (L و Q_w)']] },
          { copy: 'اگر DS افت کرد، اول E و کنترل سرگرمی را جدا ببین. با وزن‌های اولیه، آموزش ۸۵ و کنترل ۸۰ نمرهٔ ۸۴ می‌دهند. اگر آموزش ثابت بماند و کنترل به ۶۰ برسد، نمره ۸۰ می‌شود. این چهار نمره افت از سرگرمی آمده است.', links: [['metric-4-educational-score-e','۴. امتیاز مستقیم آموزشی (E)'], ['metric-5-restricted-control-c','۵. شاخص کنترل فعالیت‌های محدودشونده / سرگرمی (C)'], ['metric-6-final-daily-score-ds','۶. امتیاز نهایی روز (DS)'], ['metric-7-daily-time-budget','۷. ظرف زمانی روز و سهم‌بندی فعالیت‌ها'], ['metric-8-plan-adherence-variance','۸. شاخص انطباق برنامه‌ریزی و انحراف زمانی (Variance)']] },
          { copy: 'روز استراحتِ بدون برنامهٔ درسی جریمه ندارد. در یک روز برنامه‌دارِ گذشته، هم تحقق هدف و هم مسیر جایگزین زمان بررسی می‌شوند. اگر هیچ‌کدام کافی نباشند، بخش انجام‌شده از جریمه کم می‌کند. مثلاً با پایهٔ ۲ و ضریب تکرار ۱، تحقق ۳۰٪ به کسر حداکثر ۱٫۴ سکه می‌رسد.', links: [['metric-11-positive-xp-formula','۱۱. امتیاز تجربه مثبت (XP پایه و پاداش عملکرد)'], ['metric-12-negative-xp-penalty-demotion','۱۲. مکانیسم هوشمند کسر امتیاز (XP منفی) و تنزل سطح/پله'], ['metric-18-net-global-level-balance','۱۸. تراز خالص سطح کل و دفتر کل تجمعی امتیاز تجربه']] },
          { copy: 'ممکن است زمان علوم بیشتر شده باشد و افت ریاضی در جمع هفته دیده نشود. سهم زمان، تمرین و کیفیت ریاضی را با هفتهٔ قبل خودش مقایسه کن. تسلط تخمینی به کیفیت ثبت‌شده هم مستقیم و هم از راه امتیاز آموزشی وابسته است. برای تصمیم دربارهٔ یک فصل، چند سؤال تازه از همان فصل حل کن.', links: [['metric-10-subject-share-comparison','۱۰. سهم درس از کل مطالعه و شاخص‌های مقایسه بین دروس'], ['metric-14-subject-xp-continuity','۱۴. سیستم XP، ضریب عمق یادگیری و پیوستگی اختصاصی هر درس'], ['metric-19-subject-net-xp-and-continuity-status','۱۹. تراز XP اختصاصی و وضعیت چهارگانه استمرار هر درس']] },
          { copy: 'اگر در چهار روز فعال و بدون برنامهٔ عقب‌افتاده ۷۰ سکه بگیری، میانگین کل هفته ۱۰ و میانگین روزهای مسئولیت ۱۷٫۵ است. میانگین پیراسته هم کمترین و بیشترین مقدار روزانه را کنار می‌گذارد. تخمین زمان صعود با تغییر این سرعت‌ها عوض می‌شود.', links: [['metric-13-global-39-stages','۱۳. سیستم سطح‌بندی کل ۱۳ سطحی و ۳۹ مرحله‌ای (Global Level)'], ['metric-15-xp-daily-velocity','۱۵. سرعت روزانه کسب XP (۷، ۱۴ و ۳۰ روزه)'], ['metric-17-next-level-prediction','۱۷. پیش‌بینی هوشمند زمان صعود به سطح / پله بعد']] },
          { copy: 'حل تمرین بیشتر می‌تواند سکه را بالا ببرد، حتی اگر اشتباه‌ها بیشتر شده باشند. برای بررسی پیشرفت، تعداد پاسخ‌های درست به سؤال‌های هم‌سطح را هم مقایسه کن. وقتی دادهٔ کمی داری، یک هفتهٔ دیگر ثبت کن.', links: [['metric-9-period-aggregation','۹. شاخص‌های تجمیعی و مقایسه‌ای بازه‌ای (هفتگی، ماهانه و دلخواه)'], ['metric-16-xp-weekly-trend-alignment','۱۶. روند سرعت پیشرفت هفتگی و هم‌سنجی XP با رشد واقعی تحصیلی (E)']] },
          { copy: 'کیفیت ۸ در ۴۵ دقیقه و ۴ در ۱۵ دقیقه، میانگین سادهٔ ۶ و میانگین زمانی ۷ می‌دهد. وزن‌دهی یعنی جلسهٔ طولانی‌تر سهم بیشتری دارد. اگر نمرهٔ جلسهٔ دوم ثبت نشود، فقط جلسهٔ اول در میانگین می‌آید. ثبت ناقص می‌تواند تصویر هفته را تغییر دهد.', links: [['metric-3-learning-quality-l','۳. شاخص کیفیت یادگیری وزنی (L و Q_w)'], ['metric-9-period-aggregation','۹. شاخص‌های تجمیعی و مقایسه‌ای بازه‌ای (هفتگی، ماهانه و دلخواه)']] },
        ][i];
        return <section id={chapter.id} key={chapter.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-7 space-y-4 scroll-mt-20">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-black text-white">{chapter.number} · {chapter.title}</h2>
            <button data-scroll-top="true" onClick={scrollToTop} className="text-xs text-indigo-300">بازگشت به فهرست</button>
          </div>
          <p className="text-sm text-slate-200 leading-8">{lesson.copy}</p>
          {onNavigateToDefinition && <div className="no-export-btn flex flex-wrap gap-2">{lesson.links.map(([id, title]) =>
            <button key={id} onClick={() => onNavigateToDefinition(id)} className="text-xs text-right rounded-xl bg-indigo-500/15 px-3 py-2 text-indigo-200 hover:bg-indigo-500/30">{title}</button>
          )}</div>}
        </section>;
      })}

      {/* ===================================================================== */}
      {/* CHAPTER 8: تحلیل روان‌شناختی نظام پاداش و انگیزش */}
      {/* ===================================================================== */}
      <section
        id="chapter-8-psychological-analysis"
        className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-7 space-y-5 scroll-mt-20"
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
        className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-7 space-y-6 scroll-mt-20"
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
        className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-7 space-y-6 scroll-mt-20"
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
