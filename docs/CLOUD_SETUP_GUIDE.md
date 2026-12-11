# راهنمای جامع راه‌اندازی، پیکربندی و نگهداری فضای ابری MartiaPlanner (Firebase و Supabase)

این سند تمام مراحل ساخت پروژه، ایجاد دیتابیس، تنظیمات احراز هویت (Anonymous Auth و پیوند اختیاری ایمیل/گوگل)، سیاست‌های امنیتی (RLS و Firestore Rules)، همگام‌سازی لحظه‌ای (Realtime) و رفع تمام خطاهای رایج را به‌تفکیک برای **Firebase** و **Supabase** مستند می‌کند.

---

## اصول معماری و امنیتی مشترک در هر دو موتور

1. **تفکیک زیرساخت از تجربه کاربری:**
   - تنظیمات فنی در ماژول `src/config/cloudInfrastructure.ts` و پنجره مجزای «تنظیمات فنی زیرساخت ابری» (`CloudInfrastructureDrawer.tsx`) نگهداری می‌شوند.
   - کاربر عادی (دانش‌آموز یا والدین) در منوی **«تنظیمات ← اتصال و فضای ابری»** فقط بین «استفاده شخصی» و «استفاده مشترک (فضای ابری)» انتخاب می‌کند و بدون وارد کردن URL یا کلید دیتابیس، فضای کاری می‌سازد یا با **کد دعوت اختصاصی (`MP-XXXX-XXXX-XXXX`)** می‌پیوندد.
   - در حالت «استفاده مشترک (فضای ابری)»، نشانگر بالای صفحه به‌طور شفاف موتور متصل (`موتور ابری: Firebase` یا `موتور ابری: Supabase`) و وضعیت همگام‌سازی لحظه‌ای را نمایش می‌دهد.
2. **احراز هویت ناشناس خودکار (Anonymous-First):**
   - هر دو سرویس بدون نیاز به ساخت حساب دستی، به‌محض استفاده از فضای ابری هویت فنی پایدار ایجاد می‌کنند.
   - پیوند به ایمیل/رمز عبور یا حساب گوگل کاملاً اختیاری است و صرفاً برای بازیابی فضاهای کاری هنگام تعویض دستگاه یا حذف برنامه استفاده می‌شود.
3. **ممنوعیت اکید کلیدهای محرمانه در کلاینت:**
   - هرگز `service_role`، `sb_secret_` یا Firebase Admin SDK را در کد کلاینت، `.env` عمومی، APK، نسخه دسکتاپ یا HTML تک‌فایل قرار ندهید. کلاینت به‌صورت خودکار کلیدهای `service_role` / `sb_secret_` را (حتی با Decode کردن JWT) رد می‌کند.
4. **کنترل دسترسی سمت سرور (RBAC):**
   - **مالک (Owner):** ایجاد و مدیریت فضای کاری، تولید/چرخش/لغو کد دعوت، مدیریت اعضا، اعطای مجوز ویرایش اختیاری به والدین/مشاور، انتقال مالکیت، بستن فضای کاری.
   - **دانش‌آموز (Student):** ایجاد/ویرایش/حذف دروس، برنامه‌های روزانه و عملکرد مطالعاتی و همگام‌سازی ابری (در صورت مالکیت فضای کاری، مدیریت دعوت و اعضا نیز فعال است؛ دسترسی به ضرایب و بکاپ مدیریتی فقط برای `manager` است).
   - **والدین (Parent):** مشاهده برنامه‌ها و گزارش‌های فرزند به‌صورت فقط‌خواندنی؛ امکان ویرایش فقط در صورتی فعال می‌شود که مالک صراحتاً گزینه «اجازه ویرایش» را برای آن عضو روشن کند.
5. **همگام‌سازی لحظه‌ای (Realtime) بدون نیاز به رفرش صفحه:**
   - تغییرات دستگاه اول با تاخیر ۵۰۰ میلی‌ثانیه به ابر ارسال می‌شوند و در دستگاه دوم بلافاصله (در Firebase از طریق `onSnapshot` و در Supabase از طریق `Realtime postgres_changes` به همراه Fallback هوشمند) دریافت، کش API پاک‌سازی (`invalidateCache('all', true)`) و تمام نماهای باز (برنامه‌ریزی، داشبورد، دروس، اهداف عددی، کارنامه و پروفایل) بدون رفرش صفحه به‌روزرسانی می‌شوند.

---

# بخش اول: راهنمای گام‌به‌گام راه‌اندازی Firebase

## ۱. ساخت پروژه و اپلیکیشن وب
1. وارد کنسول فایربیس شوید: https://console.firebase.google.com
2. روی **Create a project** کلیک کنید و نام پروژه را وارد نمایید (پروژه فعلی: `seventh-pad-7q7xb`).
3. در داشبورد پروژه، روی آیکون وب **`</>`** کلیک کرده و یک Web App ثبت کنید.
4. مقادیر عمومی زیر را در فایل `firebase-applet-config.json` (در ریشه پروژه) یا متغیرهای محیطی `VITE_FIREBASE_*` قرار دهید:
   - `projectId`
   - `appId`
   - `apiKey` (کلید عمومی Web API)
   - `authDomain`
   - `firestoreDatabaseId` (مقدار فعلی: `martiaplanner-cloud-db` یا `(default)`)
   - `storageBucket`
   - `messagingSenderId`

## ۲. ساخت دیتابیس Cloud Firestore
1. از منوی سمت چپ وارد **Build ← Firestore Database** شوید.
2. روی **Create database** کلیک کنید.
3. نام دیتابیس را `martiaplanner-cloud-db` (دقیقاً مطابق `firestoreDatabaseId` در `firebase-applet-config.json`) و موقعیت جغرافیایی مناسب (مثلاً `eur3` یا `nam5`) را انتخاب کنید.
4. حالت اولیه را **Start in production mode** بگذارید تا قبل از انتشار قوانین، هیچ دسترسی عمومی باز نباشد.

## ۳. تنظیم Authentication (فعال‌سازی Anonymous Auth و گزینه‌های بازیابی)
1. وارد **Build ← Authentication** شوید و روی **Get started** بزنید.
2. وارد تب **Sign-in method** شوید:
   - **الزامی — Anonymous:** روی **Add new provider** کلیک کنید، **Anonymous** را انتخاب، دکمه **Enable** را روشن و **Save** کنید.
     - *چرا الزامی است؟* بدون این گزینه، اتصال خودکار بدون ورود دستی با خطای `auth/operation-not-allowed` یا `auth/admin-restricted-operation` مواجه می‌شود.
   - **اختیاری (برای بازیابی حساب روی دسکتاپ/اندروید/وب) — Email/Password:** روی **Email/Password** کلیک، آن را **Enable** و **Save** کنید.
   - **اختیاری (فقط برای نسخه وب HTTPS/localhost) — Google:** روی **Google** کلیک، آن را **Enable**، ایمیل پشتیبانی پروژه را انتخاب و **Save** کنید.
3. **تنظیم Authorized Domains (برای جلوگیری از خطای `auth/unauthorized-domain`):**
   - وارد **Authentication ← Settings ← Authorized domains** شوید.
   - مطمئن شوید دامنه‌های زیر اضافه شده‌اند:
     - `localhost` (برای تست محلی)
     - دامنه انتشار وب (مثلاً `ehspgithub.github.io`)
   - *نکته مهم محیط Tauri/Android:* در WebViewهای `tauri.localhost` و فایل محلی `file://` پنجره Popup گوگل پشتیبانی نمی‌شود؛ برنامه به‌صورت خودکار این محیط‌ها را تشخیص می‌دهد، اتصال اصلی را با **Anonymous Auth** انجام می‌دهد و برای پشتیبان‌گیری هویت، گزینه **ایمیل و رمز عبور** را نمایش می‌دهد.

## ۴. انتشار قوانین امنیتی Firestore (`firestore.rules`)
1. در **Firebase Console ← Build ← Firestore Database**، دیتابیس `martiaplanner-cloud-db` را انتخاب و وارد تب **Rules** شوید.
2. **روش مطمئن کپی کامل (برای جلوگیری از قطع‌شدن فایل در خط ۴۱):**
   - یا از داخل برنامه (`تنظیمات ← اتصال و فضای ابری ← تنظیمات فنی زیرساخت ابری ← Firebase`) دکمه **«کپی کامل firestore.rules»** را بزنید؛
   - یا در PowerShell دستور زیر را اجرا کنید:
     ```powershell
     Get-Content -Raw -Encoding UTF8 d:\MartiaPlanner\MartiaPlanner\firestore.rules | Set-Clipboard
     ```
3. در تب **Rules** کل محتوای قبلی را پاک (`Ctrl+A` ← `Delete`)، متن کامل را Paste (`Ctrl+V`) کنید (باید بیش از ۸۴۰ خط باشد و با `}` تمام شود) و روی **Publish** بزنید.
4. *(روش جایگزین با CLI):* `firebase deploy --only firestore:rules`

### ویژگی‌های کلیدی قوانین منتشرشده در `firestore.rules`
- رد پیش‌فرض سراسری (`match /{document=**} { allow read, write: if false; }`).
- استفاده از `isAuthenticated()` (`request.auth != null`) به جای `email_verified == true` تا کاربران Anonymous و Linked هر دو پشتیبانی شوند.
- کالکشن غیرقابل‌شمارش `/workspaceInvites/{inviteCode}` (`allow list: if false`) با اعتبارسنجی اتمیک کد دعوت (بررسی فعال‌بودن، عدم لغو، عدم انقضا، سقف استفاده، افزایش اجباری `usedCount + 1` و تطابق دقیق `role` و `canEditPlans` هنگام ایجاد عضویت).
- ایزوله‌سازی کامل `/workspaces/{workspaceId}` (فقط اعضای فعال همان فضای کاری حق خواندن دارند).
- پشتیبانی از `isOwner == true` در کنار نقش `student`، و اجازه ویرایش برای `parent`/`counselor` صرفاً در صورت `canEditPlans == true`.
- خروج امن عضو (`allow delete` فقط روی سند عضویت خودش وقتی `isOwner == false`) بدون اجازه حذف فضای کاری (`allow delete: if false` روی `workspaces`).
- غیرقابل‌تغییر بودن گزارش رویدادها (`auditLogs`).

## ۵. تنظیمات اضافی Google Cloud (فقط در صورت استفاده از Google OAuth)
- در https://console.cloud.google.com ← **APIs & Services ← OAuth consent screen**: وضعیت برنامه را تنظیم کنید و در صورت حالت Testing ایمیل‌های تست را اضافه نمایید.
- در **Credentials ← OAuth 2.0 Client IDs (Web client)**: در بخش **Authorized JavaScript origins** دامنه‌های وب (مثل `http://localhost:3000` و `https://ehspgithub.github.io`) و در **Authorized redirect URIs** آدرس `https://seventh-pad-7q7xb.firebaseapp.com/__/auth/handler` را بررسی کنید.

---

# بخش دوم: راهنمای گام‌به‌گام راه‌اندازی Supabase

## ۱. ساخت پروژه و دریافت کلیدهای عمومی کلاینت
1. وارد https://supabase.com/dashboard شوید و روی **New project** کلیک کنید.
2. نام پروژه، رمز دیتابیس PostgreSQL و Region مناسب را انتخاب و صبر کنید پروژه آماده شود.
3. از منوی سمت چپ وارد **Project Settings ← API** (یا **Data API / API Keys**) شوید و فقط دو مقدار عمومی زیر را بردارید:
   - **Project URL:** مثلاً `https://xxxxx.supabase.co`
   - **Publishable / Anon Key:** کلید عمومی با پیشوند `sb_publishable_...` یا JWT با `"role": "anon"`
   - **هشدار:** هرگز کلید `service_role` یا `sb_secret_...` را استفاده نکنید.

## ۲. فعال‌سازی Anonymous Authentication و تنظیم Redirect URLs
1. وارد **Authentication ← Sign In / Providers** (در داشبورد جدید: **Authentication ← Providers** و بخش **User Signups**) شوید:
   - **الزامی — Allow anonymous sign-ins:** را **روشن (ON)** کرده و **Save** بزنید.
     - *نکته مهم:* کاربران Anonymous در Supabase با نقش PostgreSQL `authenticated` و یک `auth.uid()` یکتای UUID اجرا می‌شوند، بنابراین تمام Policyهای `TO authenticated` و `auth.uid()` به‌درستی برای آن‌ها کار می‌کنند و نقش `anon` همچنان هیچ دسترسی ندارد.
   - **اختیاری — Email Provider:** برای پیوند/بازیابی حساب با ایمیل فعال بماند.
   - **اختیاری — Google Provider:** در صورت نیاز به بازیابی با گوگل در وب، Client ID و Client Secret از Google Cloud را وارد و Callback URL نمایش‌داده‌شده توسط Supabase (`https://<PROJECT_REF>.supabase.co/auth/v1/callback`) را در Google Cloud ثبت کنید.
   - **اختیاری — Enable Manual Linking:** در **Authentication ← Settings** گزینه **Enable Manual Linking** را روشن کنید تا کاربر بتواند هویت ناشناس فعلی خود را بدون تغییر UID به گوگل پیوند دهد.
2. **تنظیم URL Configuration (رفع قطعی خطای لینک تأیید ایمیل نامعتبر):**
   - وارد **Authentication ← URL Configuration** شوید.
   - در **Site URL** آدرس اصلی وب‌اپ خود را بگذارید (مثلاً `https://ehspgithub.github.io/MartiaPlanner`).
   - در **Redirect URLs** آدرس‌های زیر را اضافه و **Save** کنید:
     - `http://localhost:3000/**`
     - `https://ehspgithub.github.io/MartiaPlanner/**`

## ۳. اجرای Migration SQL (رفع ریشه‌ای `Permission denied for table workspace_members` + فعال‌سازی Realtime)
فایل‌های Migration نسخه‌بندی‌شده و کاملاً Idempotent در پوشه `supabase/migrations/` قرار دارند و به دو بخش کوتاه تقسیم شده‌اند تا در **Supabase SQL Editor** هرگز دچار خطای قطع‌شدن کپی/پیست (`ERROR 42601`) نشوند:

1. در Supabase Dashboard وارد **SQL Editor ← New query** شوید.
2. **اجرای بخش ۱ — جداول، `GRANT`های صریح، RLS، Triggerها و فعال‌سازی Realtime:**
   - فایل: `supabase/migrations/001a_tables_grants_rls.sql`
   - از داخل برنامه دکمه **«کپی بخش ۱ (جداول و RLS)»** را بزنید یا در PowerShell اجرا کنید:
     ```powershell
     Get-Content -Raw -Encoding UTF8 d:\MartiaPlanner\MartiaPlanner\supabase\migrations\001a_tables_grants_rls.sql | Set-Clipboard
     ```
   - در SQL Editor پیست کنید، مطمئن شوید هیچ خطی Highlight نشده و **Run** بزنید (`Success. No rows returned`).
3. **اجرای بخش ۲ — توابع RPC اتمیک، Rate Limiting کد دعوت و `GRANT EXECUTE`:**
   - فایل: `supabase/migrations/001b_atomic_rpcs.sql`
   - ادیتور را پاک کنید (`Ctrl+A` ← `Delete`)، دکمه **«کپی بخش ۲ (توابع RPC)»** را بزنید یا در PowerShell اجرا کنید:
     ```powershell
     Get-Content -Raw -Encoding UTF8 d:\MartiaPlanner\MartiaPlanner\supabase\migrations\001b_atomic_rpcs.sql | Set-Clipboard
     ```
   - پیست کنید و **Run** بزنید (`Success. No rows returned`).

### چه تنظیمات امنیتی و اصلاحی در این Migration اعمال می‌شود؟
- **رفع ریشه‌ای `Permission denied for table workspace_members` (کد `42501`):**
  - `GRANT USAGE ON SCHEMA public TO authenticated;`
  - `REVOKE ALL ON TABLE ... FROM anon, public;` روی هر ۷ جدول (مسدودسازی کامل کاربران احراز هویت‌نشده).
  - `GRANT SELECT, INSERT, UPDATE, DELETE` صریح به `authenticated` برای جداول فضای کاری و اعضا (و فقط `SELECT, INSERT` برای `martia_workspace_audit_logs` جهت حفظ تغییرناپذیری لاگ‌ها).
  - سلب کامل دسترسی کلاینت از `martia_invite_attempts` (فقط از داخل توابع `SECURITY DEFINER` قابل دسترس است).
- **فعال‌سازی همگام‌سازی لحظه‌ای (Realtime Publication):**
  - افزودن خودکار و Idempotent جداول `public.martia_workspaces` و `public.martia_workspace_members` به `supabase_realtime`.
  - *(بررسی دستی اختیاری در داشبورد:* در **Database ← Publications ← `supabase_realtime`** می‌توانید تأیید کنید که تیک دو جدول `martia_workspaces` و `martia_workspace_members` روشن باشد.)
- **محدودیت نرخ تلاش کد دعوت (Server-Side Rate Limiting):**
  - تابع `martia_redeem_invite_code_atomic` حداکثر ۵ تلاش ناموفق در هر ۱۵ دقیقه برای هر کاربر را مجاز می‌داند و کدهای لغوشده، منقضی‌شده یا تکمیل‌ظرفیت را در سمت سرور رد می‌کند.
- **کنترل هم‌زمانی خوش‌بینانه (CAS):**
  - تابع `martia_sync_workspace_payload_cas` از بازنویسی بی‌خبر تغییرات هم‌زمان دو دستگاه جلوگیری کرده و در صورت تعارض، پنل Smart Merge را باز می‌کند.

## ۴. اتصال کلاینت MartiaPlanner به Supabase
- **برای بیلد و انتشار نهایی (توصیه‌شده تا کاربران عادی هیچ تنظیمی وارد نکنند):**
  در فایل `.env` یا GitHub Actions Secrets/Variables مقادیر زیر را قرار دهید:
  ```env
  VITE_CLOUD_PROVIDER="supabase"
  VITE_SUPABASE_URL="https://xxxxx.supabase.co"
  VITE_SUPABASE_ANON_KEY="sb_publishable_..."
  VITE_PUBLIC_APP_URL="https://ehspgithub.github.io/MartiaPlanner"
  ```
- **برای تغییر سریع توسط مدیر فنی داخل برنامه:**
  در **تنظیمات ← اتصال و فضای ابری ← تنظیمات فنی زیرساخت ابری** گزینه **Supabase** را انتخاب کرده، `Project URL` و `Publishable / Anon Key` را وارد و ذخیره کنید.

---

# بخش سوم: جدول خطاهای شناخته‌شده و علت/راه‌حل هرکدام

| خطا | علت واقعی | راه‌حل پیاده‌سازی‌شده / اقدام لازم |
|---|---|---|
| `Permission denied for table workspace_members` (`42501`) | نبود `GRANT USAGE ON SCHEMA public` و `GRANT` سطح جدول برای نقش `authenticated` یا ارسال کوئری پیش از آماده شدن JWT | اضافه شدن `GRANT`های صریح در `001a_tables_grants_rls.sql` + بررسی `client.auth.getSession()` پیش از هر کوئری PostgREST |
| `RangeError: Maximum call stack size exceeded` در Firebase | چرخه بازگشتی `mapFirebaseUserToCloudUser` ← `getActorMeta` ← `getActiveCloudUser` ← `mapFirebaseUserToCloudUser` هنگام `displayName === null` کاربر ناشناس | جداسازی تابع برگ `getLocalFallbackDisplayName()` بدون هیچ فراخوانی به `getActorMeta`/`getActiveCloudUser` |
| `Invalid login credentials` در Supabase | اجبار کاربر عادی به ورود با ایمیل/رمز عبور ثبت‌نشده یا تأییدنشده | جایگزینی مسیر اصلی با **Anonymous Auth** خودکار + ترجمه دقیق پیام خطا به فارسی در بخش بازیابی اختیاری |
| لینک تأیید ایمیل به آدرس نامعتبر (`localhost:3000`) | ارسال نشدن `emailRedirectTo` در `signUp`/`updateUser` | افزودن `getSafePublicRedirectUrl()` با پشتیبانی از `VITE_PUBLIC_APP_URL` و تنظیم `Site URL` + `Redirect URLs` در Supabase |
| `ERROR: 42601: syntax error at end of input` در Supabase SQL Editor | کپی ناقص فایل بلند یا انتخاب بخشی از متن در SQL Editor یا مشکل تگ‌های ساده `$$` | تبدیل همه بلوک‌ها به `$fn$ ... $fn$` + تقسیم به `001a` و `001b` + افزودن دکمه‌های کپی جداگانه و دانلود `.sql` |
| `Line 41: Unexpected '<EOF>'` در Firebase Console Rules | کپی دستی فقط خطوط قابل مشاهده از پنجره کد به‌جای کل فایل ۸۴۶ خطی | افزودن دکمه یک‌کلیک **«کپی کامل firestore.rules»** و **«دانلود firestore.rules»** در پنجره تنظیمات فنی + دستور `Set-Clipboard` |
| `auth/unauthorized-domain` یا مسدودی Popup گوگل در دسکتاپ/اندروید | محدودیت WebView (`tauri.localhost` / `file://`) برای OAuth Popup | استفاده از Anonymous Auth به‌عنوان مسیر اصلی در تمام پلتفرم‌ها + نمایش هوشمند دکمه گوگل فقط در وب HTTPS/localhost و ایمیل/رمز عبور برای بازیابی روی دسکتاپ/اندروید |

---

# بخش چهارم: چک‌لیست تست نهایی دو دستگاه (بدون رفرش صفحه)

1. **دستگاه ۱ (دانش‌آموز):**
   - وارد **تنظیمات ← اتصال و فضای ابری** شوید و **استفاده مشترک (فضای ابری)** را انتخاب کنید.
   - مطمئن شوید نشانگر **«موتور ابری: Firebase»** یا **«موتور ابری: Supabase»** با نقطه سبز و وضعیت **«متصل و همگام‌سازی فعال»** نمایش داده می‌شود.
   - یک فضای کاری جدید ایجاد کنید و کد دعوت `MP-XXXX-XXXX-XXXX` را کپی کنید.
2. **دستگاه ۲ (والدین — مرورگر دوم یا حالت Incognito):**
   - وارد **تنظیمات ← اتصال و فضای ابری** شوید، **استفاده مشترک (فضای ابری)** را انتخاب کنید و فقط کد دعوت را در **«پیوستن به فضای کاری با کد دعوت»** وارد نمایید.
   - وارد تب **برنامه‌ریزی** یا **عملکرد دانش‌آموز** شوید و صفحه را باز نگه دارید.
3. **آزمایش همگام‌سازی لحظه‌ای (Realtime):**
   - در **دستگاه ۱ (دانش‌آموز)** یک درس جدید اضافه کنید یا یک برنامه روزانه/عملکرد ثبت کنید.
   - بدون فشردن دکمه رفرش در **دستگاه ۲ (والدین)**، ظرف ۱ تا ۲ ثانیه تغییر جدید باید به‌صورت خودکار در لیست برنامه‌ها، دروس و نمودارهای دستگاه ۲ ظاهر شود.
4. **آزمایش امنیت و مجوزها:**
   - در **دستگاه ۲ (والدین)** تلاش برای ویرایش/حذف باید مسدود باشد مگر اینکه مالک از بخش «اعضای فضای کاری» تیک **«اجازه ویرایش»** را برای آن والد فعال کند.
   - در **دستگاه ۱** کد دعوت را لغو کنید؛ استفاده مجدد از آن کد در یک مرورگر ناشناس سوم باید با پیام فارسی «این کد دعوت لغو شده است» رد شود.
