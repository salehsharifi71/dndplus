import { useState } from 'react';
import { CheckSquare, Square } from 'lucide-react';

interface ChecklistItem {
  id: string;
  title: string;
  path: string;
  reason: string;
}

const POCO_CHECKLIST: ChecklistItem[] = [
  {
    id: 'autostart',
    title: 'فعال کردن شروع خودکار (Autostart)',
    path: 'Settings → Apps → Manage apps → DND Plus → Autostart',
    reason: 'در MIUI / HyperOS گوشی Poco X3 اگر Autostart خاموش باشد، سیستم بعد از چند دقیقه BroadcastReceiver را در پس‌زمینه بیدار نمی‌کند.',
  },
  {
    id: 'battery',
    title: 'برداشتن محدودیت باتری (No Restrictions)',
    path: 'App info → Battery saver → No restrictions',
    reason: 'حالت پیش‌فرض Battery saver (MIUI) سرویس پخش صدای AlertForegroundService را حین قفل بودن صفحه متوقف می‌کند.',
  },
  {
    id: 'permissions',
    title: 'تایید هر سه دسترسی Phone، Call Logs و Contacts',
    path: 'App info → App permissions → Allow all three',
    reason: 'بدون دسترسی Call Logs، اندروید مقدار EXTRA_INCOMING_NUMBER را ارسال نمی‌کند و برنامه نمی‌تواند شماره مخاطب را از شماره ناشناس تفکیک کند.',
  },
  {
    id: 'lockscreen',
    title: 'اجازه نمایش روی صفحه قفل و پنجره بازشو',
    path: 'App info → Other permissions → Display pop-up windows while running in background + Show on Lock screen',
    reason: 'برای اینکه PowerManager و اعلان فوری سرویس در صفحه قفل شیائومی بدون تاخیر ظاهر شوند، فعال کردن این دو گزینه ضروری است.',
  },
  {
    id: 'recents',
    title: 'قفل کردن برنامه در حافظه (اختیاری ولی مفید)',
    path: 'صفحه Recents → نگه داشتن دست روی کارت برنامه → آیکون قفل',
    reason: 'باعث می‌شود با زدن دکمه ضربدر بستن برنامه‌ها، پردازش سرویس در ظهرها بسته نشود.',
  },
];

const API_COMPARISON = [
  {
    criterion: 'تشخیص تماس Private / Restricted / Hidden',
    phoneState: 'ارسال می‌شود (hasExtra=true و مقدار null یا خالی)',
    callScreening: 'در بسیاری از رام‌ها و اپراتورها تماس Private به CallScreeningService ارسال نمی‌شود',
  },
  {
    criterion: 'شماره‌های ناشناس (Non-Contact)',
    phoneState: 'شماره کامل در EXTRA_INCOMING_NUMBER دریافت می‌شود',
    callScreening: 'دریافت می‌شود مگر اینکه دستگاه برنامه Caller ID پیش‌فرض دیگری داشته باشد',
  },
  {
    criterion: 'نیاز به تغییر برنامه پیش‌فرض تلفن / Caller ID',
    phoneState: 'ندارد (به عنوان اپ مستقل کنار شماره‌گیر اصلی شیائومی کار می‌کند)',
    callScreening: 'نیاز دارد کاربر برنامه را به عنوان Default Caller ID & Spam App انتخاب کند',
  },
  {
    criterion: 'مدیریت رویداد تکراری',
    phoneState: 'نیاز به بررسی hasExtra(EXTRA_INCOMING_NUMBER) و CallStateTracker دارد (در کد پیاده‌سازی شده)',
    callScreening: 'یک بار به ازای هر تماس فراخوانی می‌شود',
  },
];

export function PocoGuidePanel({ mode }: { mode: 'poco' | 'comparison' }) {
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({
    autostart: true,
    battery: true,
  });

  const toggle = (id: string) => {
    setCheckedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  if (mode === 'comparison') {
    return (
      <div className="space-y-6">
        <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-bold text-slate-900">
              مقایسه فنی PHONE_STATE + Call Log در برابر CallScreeningService
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              دلیل انتخاب معماری BroadcastReceiver در این پروژه و نحوه حل باگ رویداد تکراری اندروید
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">
                  <th className="px-5 py-3">معیار فنی</th>
                  <th className="px-5 py-3">PHONE_STATE + READ_CALL_LOG (روش این پروژه)</th>
                  <th className="px-5 py-3">CallScreeningService</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs text-slate-700">
                {API_COMPARISON.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-semibold text-slate-900">{row.criterion}</td>
                    <td className="px-5 py-3.5 leading-relaxed text-emerald-900 bg-emerald-50/30">
                      {row.phoneState}
                    </td>
                    <td className="px-5 py-3.5 leading-relaxed text-slate-600">{row.callScreening}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="border border-slate-200 rounded-xl bg-white p-6 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">
            جدول نگاشت ۶ API اندرویدی به تنظیمات MacroDroid شما
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-1">
            {[
              { api: 'BroadcastReceiver', role: 'گوش دادن به android.intent.action.PHONE_STATE حتی وقتی برنامه بسته است' },
              { api: 'TelephonyManager', role: 'بررسی EXTRA_STATE_RINGING / IDLE / OFFHOOK و استخراج شماره' },
              { api: 'ContactsContract', role: 'تطبیق شماره با دفترچه تلفن از طریق PhoneLookup (حذف مخاطبین در DND)' },
              { api: 'NotificationManager', role: 'خواندن currentInterruptionFilter برای اطمینان از فعال بودن DND' },
              { api: 'MediaPlayer', role: 'پخش فایل صوتی دلخواه با AudioAttributes.USAGE_ALARM برای عبور از سکوت DND' },
              { api: 'PowerManager', role: 'روشن کردن فوری صفحه خاموش با ACQUIRE_CAUSES_WAKEUP' },
            ].map((item) => (
              <div key={item.api} className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/50">
                <div dir="ltr" className="font-mono text-xs font-semibold text-teal-800 text-right">
                  {item.api}
                </div>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{item.role}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const completedCount = POCO_CHECKLIST.filter((c) => checkedIds[c.id]).length;

  return (
    <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            چک‌لیست راه‌اندازی پایدار روی Poco X3 (MIUI / HyperOS)
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            پس از نصب APK ساخته شده از کدهای این پروژه، این تنظیمات را انجام دهید تا MIUI سرویس را در ظهرها نبندد.
          </p>
        </div>
        <div className="text-xs font-semibold text-teal-800 tabular-nums">
          {completedCount} از {POCO_CHECKLIST.length} مرحله انجام شده
        </div>
      </div>

      <div className="divide-y divide-slate-200">
        {POCO_CHECKLIST.map((item) => {
          const isChecked = !!checkedIds[item.id];
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => toggle(item.id)}
              className="w-full text-right px-6 py-4 hover:bg-slate-50 transition-colors flex items-start gap-3.5 cursor-pointer"
            >
              <span className="mt-0.5 shrink-0 text-teal-700">
                {isChecked ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4 text-slate-400" />}
              </span>
              <div className="space-y-1 flex-1">
                <div className={`text-sm font-semibold ${isChecked ? 'line-through text-slate-400' : 'text-slate-900'}`}>
                  {item.title}
                </div>
                <div dir="ltr" className="font-mono text-[11px] text-teal-800 text-right">
                  {item.path}
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{item.reason}</p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
