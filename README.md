# DND Plus — زنگ هشدار تماس‌های ناشناس و Private در حالت مزاحم‌نشوید (DND)

یک اپلیکیشن اندرویدی رایگان و متن‌باز (جایگزین کامل و سبک برای MacroDroid) جهت مدیریت تماس‌های ورودی در زمان خواب یا استراحت.

وقتی حالت **مزاحم‌نشوید (Do Not Disturb)** و **DND Plus** فعال باشد:
- تماس از **مخاطبین ذخیره‌شده** همچنان بی‌صدا می‌ماند و مزاحم خواب شما نمی‌شود.
- تماس از **شماره‌های ناشناس (ذخیره‌نشده)** یا **Private / Hidden** بلافاصله صفحه گوشی را روشن کرده و صدای آلارم دلخواه را پخش می‌کند.

---

## 📥 دانلود آخرین نسخه (فایل نصب APK)

برای نصب برنامه نیازی به کامپایل یا نصب Android Studio ندارید. آخرین نسخه آماده نصب همیشه از بخش **Actions** گیت‌هاب قابل دانلود است:

1. در همین صفحه گیت‌هاب، وارد تب **[Actions](../../actions)** در نوار بالا شوید.
2. روی آخرین اجرای موفق (دارای تیک سبز ✅) با عنوان **Build Android APK** کلیک کنید.
3. به پایین صفحه بروید و در بخش **Artifacts** فایل **`DndPlus-debug-apk`** را دانلود کنید.
4. فایل زیپ دانلودشده را استخراج (Extract) کرده و فایل **`app-debug.apk`** را روی گوشی اندرویدی خود نصب کنید.

> **نکته:** برای دانلود فایل‌ها از بخش Actions در گیت‌هاب، باید با حساب کاربری خود وارد GitHub (Sign in) شده باشید.

---

## ✨ امکانات کلیدی

- **دکمه سریع در نوار بالای گوشی (Quick Settings Tile):** بدون اجرای الکی در طول روز؛ کافیست هنگام خواب از منوی کشویی بالای گوشی (کنار Wi-Fi و DND) یک‌بار روی دکمه **DND Plus** بزنید تا هم DND گوشی روشن شود و هم پایش تماس فعال گردد، و پس از بیدار شدن با یک لمس هر دو خاموش شوند.
- **تنظیم خودکار بلندی صدای زنگ:** هنگام روشن کردن حالت خواب، بلندی زنگ به‌صورت خودکار روی درصد دلخواه (پیش‌فرض **۴۰٪**) تنظیم می‌شود و پس از خاموش کردن دوباره به **۱۰۰٪** بازمی‌گردد.
- **پشتیبانی کامل از شماره‌های Private / Hidden:** استفاده از `BroadcastReceiver` روی `PHONE_STATE` همراه با دسترسی `READ_CALL_LOG` (زیرا `CallScreeningService` تماس‌های Private را دریافت نمی‌کند).
- **انتخاب استاندارد صدای آلارم:** امکان انتخاب زنگ‌های سیستم از پنجره استاندارد اندروید/شیائومی یا انتخاب فایل صوتی دلخواه (MP3).
- **قطع سریع آلارم با دکمه‌های سخت‌افزاری:** هنگام زنگ خوردن، با فشردن دکمه **پاور (Power)** یا **کلیدهای کم/زیاد کردن صدا (Volume)** یا دکمه روی صفحه، آلارم بلافاصله قطع می‌شود.
- **فیلتر سیم‌کارت:** قابلیت محدود کردن پایش به سیم‌کارت ۱ یا فعال بودن روی هر دو سیم‌کارت.
- **سازگار با همه گوشی‌های اندرویدی:** قابل نصب و اجرا روی تمام برندها (سامسونگ، شیائومی/پوکو/ردمی، گوگل پیکسل، وان‌پلاس و...) از **اندروید ۸.۰ تا اندروید ۱۴+**.

---

## 📱 راهنمای راه‌اندازی اولیه روی گوشی

پس از نصب و باز کردن برنامه، این مراحل را یک‌بار انجام دهید:

1. **دسترسی تماس، گزارش تماس و مخاطبین:** گزینه اول در بخش دسترسی‌ها را لمس و تمام مجوزها را تایید کنید.
2. **مجوز تغییر خودکار DND:** گزینه *«اجازه روشن/خاموش کردن خودکار DND»* را بزنید و دسترسی را برای **DND Plus** فعال کنید (برای کارکرد یک‌پارچه دکمه بالا و تنظیم خودکار صدا ضروری است).
3. **نمایش روی برنامه‌های دیگر (Overlay):** این مجوز را فعال کنید تا صفحه گوشی هنگام تماس ناشناس روشن شود. *(در اندروید ۱۴+ مجوز «اعلان تمام‌صفحه / Full Screen» را هم فعال کنید).*
4. **افزودن دکمه به نوار بالای گوشی:** دکمه *«افزودن دکمه DND Plus به منوی کشویی بالای گوشی»* را بزنید (یا منوی بالای گوشی را پایین بکشید، دکمه Edit/ویرایش را بزنید و آیکون `DND Plus` را به بالا اضافه کنید).

### تنظیمات تکمیلی مخصوص گوشی‌های شیائومی / Poco / Redmi (MIUI / HyperOS)
اگر از گوشی شیائومی استفاده می‌کنید، از داخل برنامه روی گزینه **«مجوزهای ویژه شیائومی»** بزنید و این موارد را فعال کنید تا صفحه در حالت قفل حتماً روشن شود:
- **Autostart (شروع خودکار):** روشن
- **Battery saver (مصرف باتری):** روی **No restrictions (بدون محدودیت)**
- **Show on Lock screen (نمایش روی صفحه قفل):** همیشه مجاز (Always allow)
- **Display pop-up windows while running in the background:** همیشه مجاز (Always allow)

---

## 🛠 ساختار پروژه و بیلد از سورس

- `android-app/` — سورس کامل پروژه بومی اندروید با زبان Kotlin و طراحی Material 3 (`minSdk = 26`, `targetSdk = 34`)
- `.github/workflows/build-apk.yml` — ورک‌فلوی ساخت خودکار APK در GitHub Actions با JDK 17 و Gradle 8.7
- `src/` — پنل وب تعاملی برای شبیه‌سازی منطق تماس و شخصی‌سازی سورس پروژه

### بیلد دستی با Android Studio / Gradle
```bash
cd android-app
gradle assembleDebug
```
فایل خروجی در مسیر `android-app/app/build/outputs/apk/debug/app-debug.apk` ساخته می‌شود.

---

## English Overview

**DND Plus** is a free, open-source Android app (built as a lightweight replacement for MacroDroid macros) for Android 8.0+ (`minSdk 26`, `targetSdk 34`).

- **Core behavior:** While Do Not Disturb (DND) is enabled, calls from saved contacts stay silent, whereas calls from **unsaved/unknown numbers** or **Private/Hidden numbers** wake the screen and play an alarm sound.
- **Quick Settings Tile:** Enable sleep mode with a single tap from your Quick Settings shade (optionally toggling system DND and lowering ring volume to 40%, then restoring both to normal / 100% when turned off).
- **Hardware key dismiss:** Press Power or Volume Up/Down to stop the alarm immediately.
- **Download APK:** Go to the **[Actions](../../actions)** tab, open the latest successful **Build Android APK** run, and download the **`DndPlus-debug-apk`** artifact.
