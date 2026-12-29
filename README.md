# DND Plus — مدیریت هوشمند تماس‌های ورودی در زمان خواب و DND

یک اپلیکیشن اندرویدی رایگان، سبک و متن‌باز برای مدیریت کامل تماس‌های ورودی هنگام خواب یا در وضعیت **مزاحم‌نشوید (Do Not Disturb)**.

تمام قوانین برنامه — از پروفایل‌های آماده، زمان‌بندی خودکار شبانه و تماس تکراری اضطراری گرفته تا انتخاب سیم‌کارت، لیست شماره‌های VIP/مسدود، صدای آلارم، افکت صعودی (Fade-in) و تم تیره — مستقیماً از داخل برنامه قابل شخصی‌سازی هستند و **دسترسی‌ها (Permissions) دقیقاً بر اساس گزینه‌های فعال‌شده توسط شما درخواست می‌شوند.**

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

### ۱. پروفایل‌های یک‌لمسی، تایمر خواب و زمان‌بندی خودکار شبانه
- **پروفایل‌های آماده (Quick Profiles):** با یک لمس بین حالت‌های **خواب شب**، **چرت کوتاه (پخش خودکار تایمر ۱ ساعته)**، **جلسه (بدون بیدار کردن صفحه و ویبره سبک)** یا تنظیمات **سفارشی** جابه‌جا شوید.
- **تایمر خواب (Sleep Timer):** فعال‌سازی شمارنده خاموشی خودکار (**۳۰ دقیقه**، **۱ ساعت** یا **۲ ساعت**) برای چرت‌های کوتاه تا پس از پایان زمان، حالت خواب و DND به‌صورت خودکار خاموش شوند.
- **زمان‌بندی خودکار شبانه (Nightly Schedule):** تعیین ساعت شروع و پایان دلخواه و انتخاب روزهای هفته تا برنامه به‌طور خودکار در زمان خواب روشن و صبح خاموش شود *(سازگار با اندروید ۸ تا ۱۴+ بدون نیاز به مجوز خاص Extra Exact Alarm در اندروید ۱۳ و ۱۴)*.
- **دکمه سریع در نوار بالای گوشی (Quick Settings Tile):** بدون اجرای بی‌مورد در طول روز؛ با یک لمس از منوی کشویی بالای گوشی (کنار Wi-Fi و DND) حالت خواب و DND سیستم را همگام کنترل کنید.

### ۲. فیلتر سیم‌کارت و شرط DND
- **انتخاب سیم‌کارت:** قابلیت تعیین پایش برای **هر دو سیم‌کارت**، **فقط سیم‌کارت ۱** یا **فقط سیم‌کارت ۲**.
- **شرط فعال‌سازی هشدار:** انتخاب بین «فقط در حالت DND گوشی»، «فقط Priority و Alarms (به‌جز سکوت کامل Total Silence)» یا «همیشه فعال در حالت خواب».

### ۳. تماس تکراری اضطراری + پیش‌شماره‌های مجاز/غیرمجاز + لیست VIP و مسدود
- **فهرست پیش‌شماره‌های مجاز و غیرمجاز (Prefix Rules):** تعریف دلخواه پیش‌شماره‌هایی که همیشه آلارم بزنند یا همیشه بی‌صدا بمانند (پشتیبانی از اعداد فارسی و انگلیسی، پیش‌شماره‌های ایران مثل `0942` و `02188` و پیش‌شماره‌های بین‌المللی مثل `+44`). پیش‌شماره موبایل‌های تبلیغاتی ایران (**`0942`**) به‌صورت پیش‌فرض در لیست غیرمجاز قرار دارد تا حتی در صورت فعال بودن تماس‌های ناشناس یا تماس تکراری، مزاحم خواب نشود و هر زمان قابل حذف یا ویرایش است. *(در صورت هم‌پوشانی، پیش‌شماره طولانی‌تر/دقیق‌تر برنده است.)*
- **عبور اضطراری تماس تکراری (Repeat Caller Bypass):** اگر شماره‌ای که در حالت عادی سایلنت است ظرف **۳، ۵ یا ۱۰ دقیقه** دو بار پشت‌سرهم زنگ بزند، آلارم اضطراری فعال می‌شود تا تماس‌های واقعی اضطراری از دست نروند.
- **فهرست VIP (همیشه آلارم بزند):** افزودن شماره‌ها یا پیش‌شماره‌های خاص (مثلاً اعضای خانواده) که حتی در صورت سایلنت بودن همه تماس‌ها یا مسدود بودن پیش‌شماره، همیشه آلارم بزنند.
- **فهرست مسدود خواب (همیشه ساکت بماند):** افزودن شماره‌های مزاحم که حتی در صورت فعال بودن تماس تکراری یا سایر قوانین، در زمان خواب آلارم نزنند.
- **گروه‌های مجاز تماس:** روشن/خاموش کردن جداگانه برای:
  - **شماره‌های Private / مخفی**
  - **موبایل‌های ناشناس** (شماره‌های همراه ذخیره‌نشده مثل `09...`)
  - **تلفن‌های ثابت ناشناس** (شماره‌های شهری و بین‌شهری)
  - **شماره‌های خدماتی / بین‌الملل**
  - **مخاطبین برگزیده (Starred)**
  - **همه مخاطبین ذخیره‌شده**

### ۴. تم تیره، دوزبانه بودن، ولوم صعودی و کنترل‌های سخت‌افزاری
- **تم تیره و روشن (Dark Mode):** دکمه سریع تغییر ظاهر در بالای صفحه بین حالت **خودکار (سیستم)**، **تیره (مخصوص شب)** و **روشن**.
- **پشتیبانی دوزبانه (فارسی / English):** تغییر فوری زبان تمام رابط کاربری، اعلان‌ها و کاشی Quick Settings از داخل برنامه با دکمه بالای صفحه (`فا / EN`).
- **صدای زنگ تدریجی / صعودی (Ascending Fade-in):** شروع ملایم صدای آلارم و افزایش نرم طی ۱۲ ثانیه تا از شوک بیدار شدن ناگهانی جلوگیری شود (قابل روشن/خاموش کردن).
- **انتخاب استاندارد صدای آلارم:** انتخاب از زنگ‌های سیستم اندروید/شیائومی یا انتخاب مستقیم فایل صوتی (MP3).
- **تنظیم خودکار بلندی صدای زنگ:** کاهش خودکار صدا هنگام شروع خواب (مثلاً **۴۰٪**) و بازگشت خودکار به مقدار دلخواه (مثلاً **۱۰۰٪**) پس از خاموش کردن.
- **مدت زمان و رفتار هشدار:** مدت آلارم قابل تنظیم (**۱۰ تا ۱۲۰ ثانیه**)، بیدارسازی صفحه، ویبره و قابلیت **قطع سریع آلارم با دکمه پاور یا ولوم**.
- **سازگار با همه گوشی‌های اندرویدی:** قابل اجرا روی تمام برندها (سامسونگ، شیائومی/پوکو/ردمی، پیکسل، وان‌پلاس و...) از **اندروید ۸.۰ تا اندروید ۱۴+**.

### ۵. دسترسی‌های هوشمند بر اساس تنظیمات شما (Settings-Driven Permissions)
برنامه هیچ مجوزی را بی‌دلیل درخواست نمی‌کند؛ لیست دسترسی‌های مورد نیاز به‌صورت لحظه‌ای بر اساس گزینه‌های انتخابی شما محاسبه می‌شود:
- مجوز **تماس و گزارش تماس (`READ_PHONE_STATE` / `READ_CALL_LOG`)** فقط در صورت فعال بودن پایش تماس درخواست می‌شود.
- مجوز **مخاطبین (`READ_CONTACTS`)** تنها زمانی لازم است که قوانین شما نیاز به تفکیک مخاطب از شماره ناشناس داشته باشد.

---

## 📱 راهنمای راه‌اندازی اولیه روی گوشی

1. برنامه را باز کرده و در صورت نیاز یکی از **پروفایل‌های آماده** یا قوانین **سیم‌کارت، تماس، زمان‌بندی و لیست VIP** را تنظیم کنید (دسترسی‌های لازم به‌صورت خودکار درخواست می‌شوند).
2. در بخش دسترسی‌ها، **اجازه تغییر خودکار DND** را تایید کنید تا دکمه سریع بالای گوشی، زمان‌بندی خودکار و تغییر خودکار بلندی صدا کار کنند.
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

**DND Plus** is a free, open-source native Android app (`minSdk 26` / Android 8.0+, `targetSdk 34` / Android 14+) that gives you granular control over incoming call alerts while sleeping or in Do Not Disturb mode—without requesting Play Protect-blocked SMS or Accessibility permissions.

- **Quick Profiles, Sleep Timer & Nightly Schedule:** Switch between **Night Sleep**, **Power Nap** (auto 1h sleep timer), **Meeting**, or **Custom** presets with one tap, start countdown timers (`30m / 1h / 2h`), or configure automatic nightly start/end times per weekday.
- **Emergency Repeat Caller Bypass:** Automatically trigger an urgent alarm if a silent caller calls twice within a configurable `3`, `5`, or `10` minute window.
- **Allowed & Blocked Prefixes (0942 default):** Define custom allowed or blocked number prefixes (supports Persian/English digits, Iranian formats like `0942`/`+98942`/`02188`, and international `+`/`00` prefixes). `0942` advertising mobiles are blocked by default and can be removed or edited anytime; longest matching prefix wins.
- **VIP Whitelist & Sleep Blocklist:** Always ring for VIP numbers/prefixes (overrides prefix blocklists), or silence unwanted blocklist numbers during sleep (blocklist overrides repeat bypass).
- **Dark Mode & Bilingual UI (FA / EN):** Switch between Auto/Dark/Light themes and Persian/English instantly from the header bar.
- **Ascending Fade-in Alarm & Volume Automation:** Gently ramp alarm volume over 12 seconds, auto-lower system ringtone while sleeping (`sleep %` ↔ `awake %`), pick system ringtones or MP3 files, wake the lock screen, and dismiss alarms with **Power** or **Volume** keys.
- **Granular SIM & Caller Rules + Settings-Driven Permissions:** Filter **SIM 1 / SIM 2 / Both**, toggle **Private/Hidden**, **Unknown Mobile**, **Unknown Landline**, **Service/International**, **Starred Contacts**, and **Saved Contacts**; runtime permissions (`READ_PHONE_STATE`, `READ_CALL_LOG`, `READ_CONTACTS`) are requested strictly based on enabled rules.
- **Download APK:** Open the **[Actions](../../actions)** tab, select the latest green **Build Android APK** run, and download **`DndPlus-debug-apk`** from **Artifacts**.
