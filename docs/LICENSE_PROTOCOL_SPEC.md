# استاندارد پروتکل لایسنس آفلاین وابسته به دستگاه — Martia-v1 (هماهنگ با Martia License Manager)

این سند قرارداد دقیق رمزنگاری میان **Martia License Manager** و **MartiaPlanner** را ثبت می‌کند.

---

## ۱. الگوریتم رمزنگاری و کلید عمومی متصل‌شده
- **الگوریتم امضا:** `Ed25519` (استاندارد RFC 8032)
- **کلید عمومی (۳۲ بایت خام به صورت Base64URL بدون padding — طول ۴۳ کاراکتر):**
  ```text
  0JIRnDNeJ5r6tkMt4G4GQo5L31PAiN7ocla3EbruVvY
  ```
- محل نگهداری در پروژه: [`src/config/licenseConfig.ts`](../src/config/licenseConfig.ts) (قابل Override با متغیر محیطی `VITE_LICENSE_PUBLIC_KEY`).
- کلید خصوصی هرگز وارد مخزن `MartiaPlanner` یا `MartiaPlanner-demo` نمی‌شود.

---

## ۲. فرمت شناسه اختصاصی دستگاه (`Device ID`)
```regex
/^MP1-[A-Za-z0-9_-]{43}$/
```
- پیشوند `MP1-` + دقیقاً ۴۳ کاراکتر Base64URL بدون padding (معادل ۳۲ بایت خام).
- در Tauri (ویندوز و اندروید) توسط `get_martia_device_id` در [`src-tauri/src/lib.rs`](../src-tauri/src/lib.rs) تولید و ذخیره می‌شود و به بزرگی/کوچکی حروف حساس است.

---

## ۳. فرمت فایل لایسنس (`.lic`) و رشته امضاشده
فایل `.lic` یک فایل JSON با ساختار زیر است:
```json
{
  "payload": "<base64url>",
  "signature": "<base64url>"
}
```
- **رشته امضاشده:** بایت‌های UTF-8 از `"Martia-v1." + payload`
- **فرمت Signature:** امضای خام ۶۴ بایتی Ed25519 به صورت Base64URL بدون padding (۸۶ کاراکتر)
- اعتبارسنجی در لایه بومی Rust (`verify_martia_license_signature` با `ed25519-dalek`) و در مرورگر با [`src/utils/ed25519Verify.ts`](../src/utils/ed25519Verify.ts) انجام می‌شود.

---

## ۴. ساختار JSON داخل `payload`
```json
{
  "version": 1,
  "order": "<uuid>",
  "license": "<uuid>",
  "product": "martia-planner",
  "role": "student",
  "device": "MP1-...",
  "issued": 1765580000000,
  "expires": 0
}
```
- `product`: باید دقیقاً `"martia-planner"` باشد.
- `role`: یکی از مقادیر `student` | `parent` | `advisor` | `user`.
- `expires`: مقدار `0` برای لایسنس دائمی، یا Timestamp میلی‌ثانیه برای لایسنس مدت‌دار.
