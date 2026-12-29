import { useEffect, useState } from 'react';
import { PhoneCall, PhoneOff, ShieldAlert, Smartphone, Volume2, VolumeX } from 'lucide-react';
import { ProjectConfig } from '../data/androidProjectFiles';
import { fairylandAlarmPlayer } from '../utils/audioAlert';

interface SimulatorPanelProps {
  config: ProjectConfig;
}

type DndMode = 'ALL' | 'PRIORITY' | 'ALARMS' | 'NONE';
type CallerPreset = 'saved' | 'starred' | 'non_contact_mobile' | 'ad_0942' | 'non_contact_landline' | 'private' | 'duplicate_pair';
type SimSlot = 0 | 1;

interface TraceStep {
  step: string;
  api: string;
  detail: string;
  passed: boolean;
}

export function SimulatorPanel({ config }: SimulatorPanelProps) {
  const [dndMode, setDndMode] = useState<DndMode>('PRIORITY');
  const [callerPreset, setCallerPreset] = useState<CallerPreset>('private');
  const [simSlot, setSimSlot] = useState<SimSlot>(0);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [allowStarred, setAllowStarred] = useState<boolean>(false);
  const [allowLandline, setAllowLandline] = useState<boolean>(true);
  const [blockedPrefixesText, setBlockedPrefixesText] = useState<string>('0942');
  const [allowedPrefixesText, setAllowedPrefixesText] = useState<string>('');

  const [isScreenOn, setIsScreenOn] = useState<boolean>(false);
  const [isAlarmPlaying, setIsAlarmPlaying] = useState<boolean>(false);
  const [activeCallerLabel, setActiveCallerLabel] = useState<string>('در انتظار تماس...');
  const [callState, setCallState] = useState<'IDLE' | 'RINGING'>('IDLE');
  const [trace, setTrace] = useState<TraceStep[]>([]);
  const [broadcastLog, setBroadcastLog] = useState<string[]>([]);

  useEffect(() => {
    return () => {
      fairylandAlarmPlayer.stop();
    };
  }, []);

  const evaluateCall = (
    hasExtraNumber: boolean,
    rawNumber: string | null,
    contactStatus: 'none' | 'saved' | 'starred',
    slot: SimSlot,
    existingSession: boolean
  ): { triggered: boolean; steps: TraceStep[]; logMsg: string } => {
    const steps: TraceStep[] = [];

    if (!hasExtraNumber) {
      steps.push({
        step: '۱. بررسی کلید Intent',
        api: 'BroadcastReceiver',
        detail: 'Broadcast فاقد EXTRA_INCOMING_NUMBER تشخیص داده شد و نادیده گرفته شد.',
        passed: false,
      });
      return {
        triggered: false,
        steps,
        logMsg: 'PHONE_STATE (RINGING) [بدون EXTRA_INCOMING_NUMBER] → رد شد (جلوگیری از تکرار)',
      };
    }

    steps.push({
      step: '۱. دریافت PHONE_STATE',
      api: 'BroadcastReceiver',
      detail: `کلید EXTRA_INCOMING_NUMBER وجود دارد (${rawNumber === null ? 'null / Private' : rawNumber}).`,
      passed: true,
    });

    const simBlocked =
      (config.simFilter === 'sim1' && slot !== 0) ||
      (config.simFilter === 'sim2' && slot !== 1);

    if (simBlocked) {
      steps.push({
        step: '۲. فیلتر سیم‌کارت',
        api: 'SimUtils · SubscriptionManager',
        detail: `تماس روی سیم‌کارت ${slot + 1} است و با فیلتر انتخابی (${config.simFilter}) مطابقت ندارد.`,
        passed: false,
      });
      return {
        triggered: false,
        steps,
        logMsg: `PHONE_STATE (RINGING) [SIM ${slot + 1}] → رد شد به دلیل فیلتر سیم‌کارت`,
      };
    }

    steps.push({
      step: '۲. فیلتر سیم‌کارت',
      api: 'SimUtils · SubscriptionManager',
      detail: `سیم‌کارت ${slot + 1} مطابق تنظیمات کاربر مجاز است.`,
      passed: true,
    });

    if (existingSession) {
      steps.push({
        step: '۳. مدیریت تکرار',
        api: 'CallStateTracker',
        detail: 'جلسه RINGING از قبل فعال است؛ رویداد تکراری مسدود شد.',
        passed: false,
      });
      return {
        triggered: false,
        steps,
        logMsg: 'PHONE_STATE (RINGING تکراری) → توسط CallStateTracker متوقف شد',
      };
    }

    steps.push({
      step: '۳. مدیریت تکرار',
      api: 'CallStateTracker',
      detail: 'اولین رویداد معتبر این تماس ثبت شد.',
      passed: true,
    });

    const dndPass =
      config.dndScope === 'always'
        ? true
        : config.dndScope === 'not_allow_all'
          ? dndMode !== 'ALL'
          : dndMode === 'PRIORITY' || dndMode === 'ALARMS';

    steps.push({
      step: '۴. بررسی شرط DND',
      api: 'DndUtils · NotificationManager',
      detail: dndPass
        ? `حالت فعلی (${dndMode}) شرط فعال‌سازی (${config.dndScope}) را برآورده می‌کند.`
        : `حالت فعلی (${dndMode}) با شرط فعال‌سازی مطابقت ندارد؛ زنگ عادی گوشی فعال است.`,
      passed: dndPass,
    });

    if (!dndPass) {
      return {
        triggered: false,
        steps,
        logMsg: `DND=${dndMode} → آلارم سفارشی اجرا نشد`,
      };
    }

    const normalizePrefix = (raw: string) => {
      const ascii = raw
        .trim()
        .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - '۰'.charCodeAt(0)))
        .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - '٠'.charCodeAt(0)));
      const hasPlus = ascii.startsWith('+');
      const digits = ascii.replace(/\D/g, '');
      if (!digits) return '';
      if (hasPlus && digits.startsWith('98') && digits.length >= 3) return '0' + digits.slice(2);
      if (digits.startsWith('0098') && digits.length >= 5) return '0' + digits.slice(4);
      if (hasPlus) return '00' + digits;
      if (digits.startsWith('00')) return digits;
      if (digits.startsWith('98') && digits.length >= 11) return '0' + digits.slice(2);
      return digits;
    };

    const findBestPrefix = (num: string | null, rawList: string): string | null => {
      if (!num) return null;
      const caller = normalizePrefix(num);
      if (!caller) return null;
      const items = rawList.split(/[,\n،]+/).map((s) => s.trim()).filter(Boolean);
      let best: string | null = null;
      for (const item of items) {
        const p = normalizePrefix(item);
        if (p.length < 2) continue;
        const direct = caller.startsWith(p);
        const mobileNoZero = !direct && p.startsWith('9') && p.length >= 3 && p.length <= 9 && !p.startsWith('900') && !p.startsWith('909') && caller.startsWith('0' + p);
        if (direct || mobileNoZero) {
          const eff = direct ? p : '0' + p;
          if (!best || eff.length > best.length) best = eff;
        }
      }
      return best;
    };

    const allowedMatch = findBestPrefix(rawNumber, allowedPrefixesText);
    const blockedMatch = findBestPrefix(rawNumber, blockedPrefixesText);

    if (blockedMatch && (!allowedMatch || blockedMatch.length >= allowedMatch.length)) {
      steps.push({
        step: '۵. بررسی پیش‌شماره‌های مجاز / غیرمجاز',
        api: 'ContactUtils.findBestPrefixMatch',
        detail: `شماره با پیش‌شماره غیرمجاز «${blockedMatch}» تطبیق داشت و حتی در صورت فعال بودن دسته تماس یا تماس تکراری بی‌صدا ماند.`,
        passed: false,
      });
      return {
        triggered: false,
        steps,
        logMsg: `CALL MUTED -> ${rawNumber} [Prefix ${blockedMatch}]`,
      };
    }

    if (allowedMatch) {
      steps.push({
        step: '۵. بررسی پیش‌شماره‌های مجاز / غیرمجاز',
        api: 'ContactUtils.findBestPrefixMatch',
        detail: `شماره با پیش‌شماره مجاز «${allowedMatch}» تطبیق داشت و هشدار فعال می‌شود.`,
        passed: true,
      });
      steps.push({
        step: '۶. اجرای آلارم و بیدارسازی',
        api: 'MediaPlayer · PowerManager',
        detail: `پخش ${config.soundResourceName} با USAGE_ALARM و حداکثر مدت ${config.wakeDurationSeconds} ثانیه.`,
        passed: true,
      });
      return {
        triggered: true,
        steps,
        logMsg: `اجرای آلارم (${rawNumber} · پیش‌شماره مجاز ${allowedMatch})`,
      };
    }

    const isPrivate = rawNumber === null || rawNumber.trim() === '';
    const isLandline = rawNumber === '02188776655';

    let categoryLabel = 'موبایل ناشناس';
    let shouldAlert = true;

    if (isPrivate) {
      categoryLabel = 'شماره Private / مخفی';
      shouldAlert = true;
    } else if (contactStatus === 'starred') {
      categoryLabel = 'مخاطب برگزیده (Starred)';
      shouldAlert = allowStarred;
    } else if (contactStatus === 'saved') {
      categoryLabel = 'مخاطب ذخیره‌شده';
      shouldAlert = false;
    } else if (isLandline) {
      categoryLabel = 'تلفن ثابت ناشناس';
      shouldAlert = allowLandline;
    }

    steps.push({
      step: '۵. دسته‌بندی تماس‌گیرنده',
      api: 'ContactUtils · AppPrefs',
      detail: shouldAlert
        ? `دسته «${categoryLabel}» در تنظیمات برای پخش آلارم فعال است.`
        : `دسته «${categoryLabel}» در حالت خواب بی‌صدا باقی می‌ماند.`,
      passed: shouldAlert,
    });

    if (shouldAlert) {
      steps.push({
        step: '۶. اجرای آلارم و بیدارسازی',
        api: 'MediaPlayer · PowerManager',
        detail: `پخش ${config.soundResourceName} با USAGE_ALARM و حداکثر مدت ${config.wakeDurationSeconds} ثانیه.`,
        passed: true,
      });
    }

    return {
      triggered: shouldAlert,
      steps,
      logMsg: shouldAlert
        ? `اجرای آلارم (${rawNumber ?? 'Private'} · ${categoryLabel})`
        : `سکوت حفظ شد (${categoryLabel}: ${rawNumber})`,
    };
  };

  const handleSimulateCall = () => {
    fairylandAlarmPlayer.stop();
    setBroadcastLog([]);

    if (callerPreset === 'duplicate_pair') {
      const first = evaluateCall(false, null, 'none', simSlot, false);
      const second = evaluateCall(true, '09358142210', 'none', simSlot, false);
      const thirdDuplicate = evaluateCall(true, '09358142210', 'none', simSlot, true);

      setBroadcastLog([first.logMsg, second.logMsg, thirdDuplicate.logMsg]);
      setTrace(second.steps);
      setCallState('RINGING');
      setActiveCallerLabel('09358142210 (موبایل ناشناس)');
      if (second.triggered) {
        setIsScreenOn(true);
        setIsAlarmPlaying(true);
        if (soundEnabled) fairylandAlarmPlayer.start();
      } else {
        setIsScreenOn(false);
        setIsAlarmPlaying(false);
      }
      return;
    }

    const rawNumber =
      callerPreset === 'private'
        ? null
        : callerPreset === 'saved'
          ? '09123456789'
          : callerPreset === 'starred'
            ? '09121112233'
            : callerPreset === 'ad_0942'
              ? '+989421234567'
              : callerPreset === 'non_contact_landline'
                ? '02188776655'
                : '09358142210';

    const contactStatus: 'none' | 'saved' | 'starred' =
      callerPreset === 'saved'
        ? 'saved'
        : callerPreset === 'starred'
          ? 'starred'
          : 'none';

    const result = evaluateCall(true, rawNumber, contactStatus, simSlot, false);
    setBroadcastLog([result.logMsg]);
    setTrace(result.steps);
    setCallState('RINGING');
    setActiveCallerLabel(
      callerPreset === 'private'
        ? 'شماره Private / مخفی'
        : callerPreset === 'saved'
          ? 'علی رضایی (مخاطب عادی)'
          : callerPreset === 'starred'
            ? 'خانواده (مخاطب برگزیده)'
            : callerPreset === 'ad_0942'
              ? '+989421234567 (تبلیغاتی 0942)'
              : callerPreset === 'non_contact_landline'
                ? '02188776655 (تلفن ثابت ناشناس)'
                : '09358142210 (موبایل ناشناس)'
    );

    if (result.triggered) {
      setIsScreenOn(true);
      setIsAlarmPlaying(true);
      if (soundEnabled) fairylandAlarmPlayer.start();
    } else {
      setIsScreenOn(false);
      setIsAlarmPlaying(false);
    }
  };

  const handleEndCall = () => {
    fairylandAlarmPlayer.stop();
    setIsAlarmPlaying(false);
    setIsScreenOn(false);
    setCallState('IDLE');
    setActiveCallerLabel('در انتظار تماس...');
    setBroadcastLog((prev) => [...prev, 'PHONE_STATE (IDLE / OFFHOOK) → ریست CallStateTracker و توقف سرویس']);
  };

  const toggleSoundMute = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    if (!next) {
      fairylandAlarmPlayer.stop();
    } else if (isAlarmPlaying) {
      fairylandAlarmPlayer.start();
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Controls */}
      <div className="lg:col-span-5 border border-slate-200 rounded-xl bg-white p-5 space-y-5">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
          <div>
            <h2 className="text-base font-bold text-slate-900">تست زنده منطق فیلترینگ</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              شبیه‌سازی CallReceiver، دسته‌بندی مخاطب و فیلتر سیم‌کارت
            </p>
          </div>
          <button
            type="button"
            onClick={toggleSoundMute}
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-teal-700" /> : <VolumeX className="w-3.5 h-3.5 text-slate-400" />}
            <span>{soundEnabled ? 'صدای تست باز' : 'صدای تست بسته'}</span>
          </button>
        </div>

        {/* DND Selector */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-700">
            ۱. وضعیت Do Not Disturb گوشی (NotificationManager)
          </label>
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: 'ALL', label: 'Allow All (خاموش)' },
              { id: 'PRIORITY', label: 'Priority Only' },
              { id: 'ALARMS', label: 'Alarms Only' },
              { id: 'NONE', label: 'Total Silence' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setDndMode(item.id as DndMode)}
                className={`px-3 py-2 text-xs font-medium rounded-lg border text-right transition-colors cursor-pointer ${
                  dndMode === item.id
                    ? 'border-teal-700 bg-teal-50 text-teal-900'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Caller Preset */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-700">
            ۲. نوع تماس ورودی
          </label>
          <div className="space-y-1.5">
            {[
              {
                id: 'private',
                title: 'شماره Private / مخفی',
                desc: 'EXTRA_INCOMING_NUMBER موجود است اما مقدار آن null است',
              },
              {
                id: 'non_contact_mobile',
                title: 'موبایل ناشناس (غیرمخاطب)',
                desc: '09358142210 — در ContactsContract یافت نمی‌شود',
              },
              {
                id: 'ad_0942',
                title: 'موبایل تبلیغاتی (0942)',
                desc: '+989421234567 — بررسی پیش‌شماره غیرمجاز پیش‌فرض',
              },
              {
                id: 'non_contact_landline',
                title: 'تلفن ثابت ناشناس',
                desc: '02188776655 — شماره شهری ذخیره‌نشده',
              },
              {
                id: 'starred',
                title: 'مخاطب برگزیده (Starred)',
                desc: '09121112233 — ستاره‌دار در دفترچه تلفن',
              },
              {
                id: 'saved',
                title: 'مخاطب ذخیره‌شده عادی',
                desc: '09123456789 — علی رضایی',
              },
              {
                id: 'duplicate_pair',
                title: 'تست دریافت تکراری PHONE_STATE',
                desc: 'ارسال همزمان Broadcast بدون Extra + دو بار RINGING متوالی',
              },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setCallerPreset(opt.id as CallerPreset)}
                className={`w-full text-right px-3.5 py-2 rounded-lg border transition-colors cursor-pointer ${
                  callerPreset === opt.id
                    ? 'border-teal-700 bg-teal-50/70'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="text-xs font-semibold text-slate-900">{opt.title}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">{opt.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Quick rule toggles */}
        <div className="grid grid-cols-2 gap-2 text-xs">
          <button
            type="button"
            onClick={() => setAllowLandline((v) => !v)}
            className={`px-3 py-2 rounded-lg border text-right cursor-pointer ${
              allowLandline ? 'border-teal-700 bg-teal-50 text-teal-900' : 'border-slate-200 text-slate-600'
            }`}
          >
            آلارم ثابت ناشناس: {allowLandline ? 'روشن' : 'خاموش'}
          </button>
          <button
            type="button"
            onClick={() => setAllowStarred((v) => !v)}
            className={`px-3 py-2 rounded-lg border text-right cursor-pointer ${
              allowStarred ? 'border-teal-700 bg-teal-50 text-teal-900' : 'border-slate-200 text-slate-600'
            }`}
          >
            آلارم مخاطب برگزیده: {allowStarred ? 'روشن' : 'خاموش'}
          </button>
        </div>

        {/* Allowed / Blocked Prefixes */}
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div>
            <label htmlFor="blockedPrefixes" className="block font-semibold text-slate-700 mb-1">
              پیش‌شماره‌های غیرمجاز
            </label>
            <input
              id="blockedPrefixes"
              type="text"
              dir="ltr"
              value={blockedPrefixesText}
              onChange={(e) => setBlockedPrefixesText(e.target.value)}
              placeholder="0942, 02191"
              className="w-full px-2.5 py-1.5 font-mono text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
          <div>
            <label htmlFor="allowedPrefixes" className="block font-semibold text-slate-700 mb-1">
              پیش‌شماره‌های مجاز
            </label>
            <input
              id="allowedPrefixes"
              type="text"
              dir="ltr"
              value={allowedPrefixesText}
              onChange={(e) => setAllowedPrefixesText(e.target.value)}
              placeholder="02188, 0912"
              className="w-full px-2.5 py-1.5 font-mono text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
        </div>

        {/* SIM Slot */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-700">۳. اسلات سیم‌کارت ورودی</label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setSimSlot(0)}
              className={`px-3 py-2 text-xs font-medium rounded-lg border cursor-pointer ${
                simSlot === 0
                  ? 'border-teal-700 bg-teal-50 text-teal-900'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              سیم‌کارت ۱ (SIM 1)
            </button>
            <button
              type="button"
              onClick={() => setSimSlot(1)}
              className={`px-3 py-2 text-xs font-medium rounded-lg border cursor-pointer ${
                simSlot === 1
                  ? 'border-teal-700 bg-teal-50 text-teal-900'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              سیم‌کارت ۲ (SIM 2)
            </button>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="pt-2 flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleSimulateCall}
            className="flex-1 px-4 py-2.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <PhoneCall className="w-4 h-4" />
            <span>شبیه‌سازی تماس ورودی</span>
          </button>
          <button
            type="button"
            onClick={handleEndCall}
            disabled={callState === 'IDLE' && !isAlarmPlaying}
            className="px-4 py-2.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-45 rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <PhoneOff className="w-4 h-4" />
            <span>قطع / پاسخ</span>
          </button>
        </div>
      </div>

      {/* Right: Phone State Mockup & Step-by-step Execution Trace */}
      <div className="lg:col-span-7 space-y-6">
        <div
          className={`border rounded-xl p-5 transition-colors ${
            isScreenOn
              ? 'bg-slate-900 border-slate-800 text-white'
              : 'bg-white border-slate-200 text-slate-900'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center ${
                  isAlarmPlaying
                    ? 'bg-red-600 text-white'
                    : isScreenOn
                      ? 'bg-teal-600 text-white'
                      : 'bg-slate-100 text-slate-600'
                }`}
              >
                {isAlarmPlaying ? <ShieldAlert className="w-5 h-5" /> : <Smartphone className="w-5 h-5" />}
              </div>
              <div>
                <div className="text-xs opacity-75">
                  وضعیت گوشی شبیه‌سازی‌شده · SIM {simSlot + 1} · DND: {dndMode}
                </div>
                <div className="text-base font-bold mt-0.5">{activeCallerLabel}</div>
              </div>
            </div>

            <div className="flex items-center gap-4 text-xs tabular-nums">
              <div>
                <span className="opacity-65">صفحه نمایش: </span>
                <span className="font-semibold">
                  {isScreenOn ? `روشن (${config.wakeDurationSeconds}s WakeLock)` : 'خاموش'}
                </span>
              </div>
              <span aria-hidden="true" className="opacity-30">|</span>
              <div>
                <span className="opacity-65">MediaPlayer: </span>
                <span className={`font-semibold ${isAlarmPlaying ? 'text-red-400' : ''}`}>
                  {isAlarmPlaying ? `در حال پخش (${config.soundResourceName})` : 'متوقف'}
                </span>
              </div>
            </div>
          </div>

          {broadcastLog.length > 0 && (
            <div
              dir="ltr"
              className={`mt-4 pt-3 border-t text-xs font-mono space-y-1 text-left ${
                isScreenOn ? 'border-slate-800 text-slate-300' : 'border-slate-200 text-slate-600'
              }`}
            >
              {broadcastLog.map((line, i) => (
                <div key={i}>{line}</div>
              ))}
            </div>
          )}
        </div>

        {/* Execution Trace Table */}
        <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">مسیر تصمیم‌گیری کد اندروید</h3>
            <span className="text-xs text-slate-500">ترتیب اجرای شرط‌ها در CallReceiver</span>
          </div>

          {trace.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              یک سناریو از ستون کناری انتخاب کنید و دکمه «شبیه‌سازی تماس ورودی» را بزنید تا مسیر دقیق اجرای APIهای اندروید نمایش داده شود.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {trace.map((item, idx) => (
                <div key={idx} className="px-5 py-3 flex items-start justify-between gap-4">
                  <div className="space-y-0.5">
                    <div className="text-xs font-semibold text-slate-900">{item.step}</div>
                    <div className="text-xs text-slate-600 leading-relaxed">{item.detail}</div>
                  </div>
                  <div className="text-left shrink-0 space-y-1">
                    <div dir="ltr" className="font-mono text-[11px] text-slate-500">
                      {item.api}
                    </div>
                    <div
                      className={`text-[11px] font-semibold ${
                        item.passed ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {item.passed ? 'عبور موفق' : 'متوقف شد'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
