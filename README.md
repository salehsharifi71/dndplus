# DND Plus — مدیریت هوشمند تماس‌های ورودی در زمان خواب و DND

یک اپلیکیشن اندرویدی رایگان، سبک و متن‌باز برای مدیریت کامل تماس‌های ورودی هنگام خواب یا در وضعیت **مزاحم‌نشوید (Do Not Disturb)**.

تمام قوانین برنامه — از انتخاب سیم‌کارت و شرط DND گرفته تا گروه‌های مجاز تماس، صدای آلارم، بلندی زنگ و مدت پخش — مستقیماً از داخل برنامه توسط کاربر قابل شخصی‌سازی هستند و **دسترسی‌ها (Permissions) دقیقاً بر اساس گزینه‌های فعال‌شده توسط شما درخواست می‌شوند.**

> **نکته امنیتی و نصب آسان:** برای جلوگیری از مسدودسازی نصب توسط **Google Play Protect** هنگام نصب مستقیم APK، این برنامه هیچ دسترسی حساسی به پیامک (`RECEIVE_SMS` / `READ_SMS`)، دسترسی‌پذیری یا خواندن اعلان‌ها درخواست نمی‌کند. *(برای استثنای پیامک‌های مهم در زمان خواب می‌توانید از بخش تنظیمات بومی اندروید: `Settings → Do Not Disturb → People → Messages` استفاده کنید.)*

---

## 📥 دانلود آخرین نسخه (فایل نصب APK)

برای استفاده از برنامه نیازی به کامپایل یا نصب Android Studio ندارید. آخرین نسخه آماده نصب همیشه از بخش **Actions** گیت‌هاب قابل دانلود است:

1. در همین صفحه گیت‌هاب، وارد تب **[Actions](../../actions)** در نوار بالا شوید.
2. روی آخرین اجرای موفق (دارای تیک سبز ✅) با عنوان **Build Android APK** کلیک کنید.
3. به پایین صفحه بروید و در بخش **Artifacts** فایل **`DndPlus-debug-apk`** را دانلود کنید.
4. فایل زیپ دانلودشده را استخراج (Extract) کرده و فایل **`app-debug.apk`** را روی گوشی اندرویدی خود نصب کنید.

> **نکته:** برای دانلود فایل‌ها از بخش Actions در گیت‌هاب، باید با حساب کاربری خود وارد GitHub (Sign in) شده باشید.

---

## ✨ امکانات و تنظیمات قابل شخصی‌سازی

### ۱. کنترل یک‌کلیکی خواب و فیلتر سیم‌کارت
- **دکمه سریع در نوار بالای گوشی (Quick Settings Tile):** بدون اجرای بی‌مورد در طول روز؛ هنگام خواب از منوی کشویی بالای گوشی (کنار Wi-Fi و DND) یک‌بار روی دکمه **DND Plus** بزنید تا پایش فعال شود (و با فعال بودن گزینه هماهنگ‌سازی، DND گوشی هم خودکار روشن/خاموش شود).
- **انتخاب سیم‌کارت:** قابلیت تعیین پایش برای **هر دو سیم‌کارت**، **فقط سیم‌کارت ۱** یا **فقط سیم‌کارت ۲**.
- **شرط فعال‌سازی هشدار:** انتخاب بین «فقط در حالت DND گوشی»، «فقط Priority و Alarms (به‌جز سکوت کامل Total Silence)» یا «همیشه فعال (حتی وقتی DND روشن نیست)».

### ۲. قوانین پیشرفته برای تماس‌های ورودی
می‌توانید دقیقاً تعیین کنید هنگام خواب یا DND، تماس چه گروه‌هایی صفحه را روشن کند و آلارم بیدارکننده پخش کند:
- **شماره‌های Private / مخفی** (تماس‌های بدون شماره با پشتیبانی از `PHONE_STATE` + `READ_CALL_LOG`)
- **موبایل‌های ناشناس** (شماره‌های همراه ذخیره‌نشده مثل `09...`)
- **تلفن‌های ثابت ناشناس** (شماره‌های شهری و بین‌شهری ذخیره‌نشده)
- **شماره‌های خدماتی / بین‌الملل** (سرشماره‌های خاص و تماس‌های خارج از کشور)
- **مخاطبین برگزیده (Starred):** اگر بخواهید فقط مخاطبین ستاره‌دار در حالت خواب زنگ بخورند
- **همه مخاطبین ذخیره‌شده:** قابل روشن/خاموش کردن (به‌صورت پیش‌فرض خاموش تا مخاطبین عادی مزاحم خواب نشوند)

### ۳. دسترسی‌های هوشمند بر اساس تنظیمات شما (Settings-Driven Permissions)
برنامه هیچ مجوزی را بی‌دلیل درخواست نمی‌کند؛ لیست دسترسی‌های مورد نیاز به‌صورت لحظه‌ای بر اساس گزینه‌های انتخابی شما محاسبه می‌شود:
- مجوز **تماس و گزارش تماس (`READ_PHONE_STATE` / `READ_CALL_LOG`)** فقط در صورت فعال بودن پایش تماس درخواست می‌شود.
- مجوز **مخاطبین (`READ_CONTACTS`)** تنها زمانی لازم است که قوانین شما نیاز به تفکیک مخاطب از شماره ناشناس داشته باشد.

### ۴. صدا، ولوم خودکار و دکمه‌های سخت‌افزاری
- **انتخاب استاندارد صدای آلارم:** انتخاب از زنگ‌های سیستم اندروید/شیائومی یا انتخاب مستقیم فایل صوتی (MP3).
- **تنظیم خودکار بلندی صدای زنگ:** کاهش خودکار صدا هنگام شروع خواب (مثلاً **۴۰٪**) و بازگشت خودکار به مقدار دلخواه (مثلاً **۱۰۰٪**) پس از خاموش کردن.
- **مدت زمان آلارم قابل تنظیم:** بین **۱۰ تا ۱۲۰ ثانیه**.
- **کنترل رفتار هشدار:** روشن/خاموش کردن بیدارسازی صفحه، ویبره و قابلیت **قطع سریع آلارم با دکمه پاور یا ولوم**.
- **سازگار با همه گوشی‌های اندرویدی:** قابل اجرا روی تمام برندها (سامسونگ، شیائومی/پوکو/ردمی، پیکسل، وان‌پلاس و...) از **اندروید ۸.۰ تا اندروید ۱۴+**.

---

## 📱 راهنمای راه‌اندازی اولیه روی گوشی

1. برنامه را باز کرده و قوانین **سیم‌کارت** و **تماس** را مطابق سلیقه خود تنظیم کنید (دسترسی‌های لازم به‌صورت خودکار درخواست می‌شوند).
2. در بخش دسترسی‌ها، **اجازه تغییر خودکار DND** را تایید کنید تا دکمه سریع بالای گوشی و تغییر خودکار بلندی صدا کار کنند.
3. مجوز **نمایش روی برنامه‌های دیگر (Overlay)** (و در اندروید ۱۴+ مجوز **اعلان تمام‌صفحه / Full Screen**) را فعال کنید تا صفحه در حالت قفل روشن شود.
4. دکمه **«افزودن دکمه DND Plus به منوی کشویی بالای گوشی»** را بزنید تا از نوار ابزار بالای گوشی به آن دسترسی داشته باشید.

### تنظیمات تکمیلی مخصوص گوشی‌های شیائومی / Poco / Redmi (MIUI / HyperOS)
روی گوشی‌های شیائومی، از داخل برنامه گزینه **«تنظیمات پس‌زمینه و باتری دستگاه»** را لمس کرده و این موارد را فعال کنید:
- **Autostart (شروع خودکار):** روشن
- **Battery saver (مصرف باتری):** روی **No restrictions (بدون محدودیت)**
- **Show on Lock screen (نمایش روی صفحه قفل):** همیشه مجاز
- **Display pop-up windows while running in the background:** همیشه مجاز

---

## 🛠 ساختار پروژه و بیلد از سورس

- `android-app/` — سورس کامل پروژه بومی اندروید با زبان Kotlin و طراحی Material 3 (`minSdk = 26`, `targetSdk = 34`)
- `.github/workflows/build-apk.yml` — ورک‌فلوی ساخت خودکار APK در GitHub Actions با JDK 17 و Gradle 8.7
- `src/` — پنل وب برای شبیه‌سازی منطق تماس و پیش‌نمایش سورس کد

### بیلد دستی با Android Studio / Gradle
```bash
cd android-app
gradle assembleDebug
```
فایل خروجی در مسیر `android-app/app/build/outputs/apk/debug/app-debug.apk` ساخته می‌شود.

---

## English Overview

**DND Plus** is a free, open-source native Android app (`minSdk 26` / Android 8.0+, `targetSdk 34` / Android 14+) that gives you granular control over incoming call alerts while sleeping or in Do Not Disturb mode—without requesting Play Protect-blocked SMS/Accessibility permissions.

- **Configurable SIM & DND scope:** Filter by **SIM 1**, **SIM 2**, or **Both SIMs**, and choose whether rules apply while DND is on, Priority/Alarms only, or always when Sleep Mode is enabled.
- **Granular call filtering:** Independently allow alarms + screen wake for **Private/Hidden**, **Unknown Mobile**, **Unknown Landline**, **Service/International**, **Starred Contacts**, or **Saved Contacts**.
- **Settings-driven runtime permissions:** Permissions such as `READ_PHONE_STATE`, `READ_CALL_LOG`, and `READ_CONTACTS` are computed and requested dynamically based on the rules you enable (with no `RECEIVE_SMS` so sideloading installs cleanly under Google Play Protect).
- **Quick Settings Tile & hardware controls:** Toggle Sleep Mode, system DND, and automatic ring-volume lowering (`sleep %` ↔ `awake %`) with one tap from the Quick Settings shade, customize alarm duration (`10–120s`), vibration, screen wake, and dismiss alarms using the **Power** or **Volume** keys.
- **Download APK:** Open the **[Actions](../../actions)** tab, select the latest green **Build Android APK** run, and download **`DndPlus-debug-apk`** from **Artifacts**.
