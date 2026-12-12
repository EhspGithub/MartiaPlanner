# استاندارد پروتکل لایسنس آفلاین وابسته به دستگاه — Martia License Protocol v1 (`MP1`)

این سند قرارداد دقیق رمزنگاری میان **Martia License Manager** (نرم‌افزار صدور لایسنس) و **MartiaPlanner** (و تمام محصولات آینده شما) را مشخص می‌کند تا هر دو طرف ۱۰۰٪ بدون نیاز به اینترنت و با امنیت `Ed25519` با هم کار کنند.

---

## ۱. الگوریتم رمزنگاری و کلیدها
- **الگوریتم امضا:** `Ed25519` (استاندارد RFC 8032)
- **کلید خصوصی (Private Key — ۳۲ بایت):** صرفاً در نرم‌افزار **Martia License Manager** نگهداری می‌شود و هرگز وارد مخزن اپلیکیشن‌ها نمی‌شود.
- **کلید عمومی (Public Key — ۳۲ بایت خام به فرمت Base64):** در فایل [`src/config/licenseConfig.ts`](../src/config/licenseConfig.ts) (یا متغیر محیطی بیلد `VITE_LICENSE_PUBLIC_KEY`) قرار می‌گیرد.

---

## ۲. فرمت شناسه اختصاصی دستگاه (`Device ID`)
```text
MP-XXXX-XXXX-XXXX
```
- شامل پیشوند `MP-` و ۳ گروه ۴کاراکتری هگزادسیمال با حروف بزرگ (مثال: `MP-8F29-A71C-964B`).
- در نسخه ویندوز و اندروید (Tauri) در لایه Rust (`get_martia_device_id`) تولید و داخل `app_data_dir` ذخیره می‌شود تا در آپدیت‌های درجا (In-Place Upgrade) ثابت بماند.

---

## ۳. ساختار Payload (JSON)
```json
{
  "v": 1,
  "productId": "martiaplanner",
  "licenseId": "LIC-2026-0001",
  "customerName": "نام مشتری",
  "customerPhone": "09120000000",
  "tier": "family",
  "role": "student",
  "maxDevices": 2,
  "deviceId": "MP-8F29-A71C-964B",
  "issuedAt": "2026-12-12T10:00:00Z",
  "expiresAt": null,
  "notes": "بسته خانوادگی - دستگاه دانش‌آموز"
}
```
- `tier`: یکی از مقادیر `student` | `family` | `family_plus` | `professional`
- `role`: یکی از مقادیر `student` | `parent` | `counselor` | `admin`
- `expiresAt`: `null` برای لایسنس دائمی، یا تاریخ ISO-8601 (مانند `"2027-12-12T23:59:59Z"`) برای لایسنس مدت‌دار (۷ / ۳۰ / ۹۰ / ۳۶۵ روزه)

---

## ۴. ساختار کد فعال‌سازی و فایل `.mplic`
### کد متنی (مناسب ارسال در تلگرام / واتساپ / ایتا):
```text
MP1.<base64url(UTF8(JSON_Payload))>.<base64url(Ed25519_Sign(PrivateKey, UTF8(base64urlPayload)))>
```
- **نکته بسیار مهم:** امضای `Ed25519` دقیقاً روی بایت‌های UTF-8 رشته **`base64urlPayload`** انجام می‌شود (مشابه استاندارد JWS)، بنابراین تفاوت ترتیب کلیدها یا فاصله‌گذاری JSON در زبان‌های مختلف (Rust، Node.js، Python، TypeScript) هیچ‌گاه باعث خطای امضا نمی‌شود.

### فایل لایسنس (`.mplic`):
فایل `.mplic` می‌تواند دقیقاً خود رشته `MP1....` یا JSON زیر باشد:
```json
{
  "licenseKey": "MP1.<payloadB64>.<signatureB64>",
  "productId": "martiaplanner",
  "deviceId": "MP-8F29-A71C-964B",
  "customerName": "نام مشتری"
}
```

---

## ۵. نحوه اتصال کلید عمومی واقعی از Martia License Manager
پس از تولید جفت‌کلید `Ed25519` در **Martia License Manager**:
1. کلید عمومی خام ۳۲ بایتی را به Base64 تبدیل کنید (۴۴ کاراکتر).
2. در [`src/config/licenseConfig.ts`](../src/config/licenseConfig.ts) مقدار `DEFAULT_MARTIA_LICENSE_PUBLIC_KEY_B64` را با آن جایگزین کنید (یا در GitHub Actions به‌عنوان متغیر محیطی `VITE_LICENSE_PUBLIC_KEY` تنظیم نمایید).
