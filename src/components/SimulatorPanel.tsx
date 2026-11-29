import { useEffect, useState } from 'react';
import { PhoneCall, PhoneOff, ShieldAlert, Smartphone, Volume2, VolumeX } from 'lucide-react';
import { ProjectConfig } from '../data/androidProjectFiles';
import { fairylandAlarmPlayer } from '../utils/audioAlert';

interface SimulatorPanelProps {
  config: ProjectConfig;
}

type DndMode = 'ALL' | 'PRIORITY' | 'ALARMS' | 'NONE';
type CallerPreset = 'saved' | 'non_contact' | 'private' | 'duplicate_pair';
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
    isSaved: boolean,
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

    if (config.simFilter === 'sim1_only' && slot !== 0) {
      steps.push({
        step: '۲. فیلتر سیم‌کارت',
        api: 'SubscriptionManager',
        detail: 'تماس روی سیم‌کارت ۲ است و تنظیمات روی SIM 1 قفل شده است.',
        passed: false,
      });
      return {
        triggered: false,
        steps,
        logMsg: `PHONE_STATE (RINGING) [SIM ${slot + 1}] → رد شد به دلیل فیلتر سیم‌کارت ۱`,
      };
    }

    steps.push({
      step: '۲. فیلتر سیم‌کارت',
      api: 'SubscriptionManager',
      detail:
        config.simFilter === 'sim1_only'
          ? 'سیم‌کارت ۱ تایید شد (مطابق MacroDroid).'
          : `سیم‌کارت ${slot + 1} مجاز است.`,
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
      config.dndScope === 'not_allow_all'
        ? dndMode !== 'ALL'
        : dndMode === 'PRIORITY' || dndMode === 'ALARMS';

    steps.push({
      step: '۴. بررسی وضعیت DND',
      api: 'NotificationManager',
      detail: dndPass
        ? `حالت فعلی (${dndMode}) شرط DND را برآورده می‌کند.`
        : `حالت فعلی (${dndMode}) با شرط DND مطابقت ندارد؛ زنگ عادی گوشی فعال است.`,
      passed: dndPass,
    });

    if (!dndPass) {
      return {
        triggered: false,
        steps,
        logMsg: `DND=${dndMode} → آلارم سفارشی اجرا نشد (گوشی در حالت سکوت نیست)`,
      };
    }

    const isPrivate = rawNumber === null || rawNumber.trim() === '';
    const shouldAlert = isPrivate || !isSaved;

    steps.push({
      step: '۵. تشخیص مخاطب / Private',
      api: 'ContactsContract',
      detail: isPrivate
        ? 'شماره Private / مخفی است → شرط isPrivateNumber برقرار است.'
        : isSaved
          ? `شماره ${rawNumber} در مخاطبین ذخیره شده است → گوشی ساکت می‌ماند.`
          : `شماره ${rawNumber} در مخاطبین یافت نشد → تماس ناشناس است.`,
      passed: shouldAlert,
    });

    if (shouldAlert) {
      steps.push({
        step: '۶. اجرای آلارم و بیدارسازی',
        api: 'MediaPlayer · PowerManager',
        detail: `پخش ${config.soundResourceName} با USAGE_ALARM و روشن ماندن صفحه به مدت ${config.wakeDurationSeconds} ثانیه.`,
        passed: true,
      });
    }

    return {
      triggered: shouldAlert,
      steps,
      logMsg: shouldAlert
        ? `اجرای آلارم (${rawNumber ?? 'Private Number'}) + WakeLock`
        : `سکوت حفظ شد (مخاطب ذخیره‌شده: ${rawNumber})`,
    };
  };

  const handleSimulateCall = () => {
    fairylandAlarmPlayer.stop();
    setBroadcastLog([]);

    if (callerPreset === 'duplicate_pair') {
      // Simulate Android's real dual-broadcast behavior
      const first = evaluateCall(false, null, false, simSlot, false);
      const second = evaluateCall(true, '09358142210', false, simSlot, false);
      const thirdDuplicate = evaluateCall(true, '09358142210', false, simSlot, true);

      setBroadcastLog([first.logMsg, second.logMsg, thirdDuplicate.logMsg]);
      setTrace(second.steps);
      setCallState('RINGING');
      setActiveCallerLabel('09358142210 (ناشناس)');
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
          : '09358142210';
    const isSaved = callerPreset === 'saved';

    const result = evaluateCall(true, rawNumber, isSaved, simSlot, false);
    setBroadcastLog([result.logMsg]);
    setTrace(result.steps);
    setCallState('RINGING');
    setActiveCallerLabel(
      callerPreset === 'private'
        ? 'Private Number'
        : callerPreset === 'saved'
          ? 'علی رضایی (مخاطب)'
          : '09358142210 (ناشناس)'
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
      {/* Left: Controls & MacroDroid Reference */}
      <div className="lg:col-span-5 border border-slate-200 rounded-xl bg-white p-5 space-y-5">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
          <div>
            <h2 className="text-base font-bold text-slate-900">تست زنده منطق تماس</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              شبیه‌سازی رفتار دقیق BroadcastReceiver و CallStateTracker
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
                id: 'non_contact',
                title: 'شماره ناشناس (غیرمخاطب)',
                desc: '09358142210 — در ContactsContract یافت نمی‌شود',
              },
              {
                id: 'saved',
                title: 'مخاطب ذخیره‌شده',
                desc: '09123456789 — علی رضایی (در DND باید ساکت بماند)',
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
                className={`w-full text-right px-3.5 py-2.5 rounded-lg border transition-colors cursor-pointer ${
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

        {/* SIM Slot */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-700">۳. اسلات سیم‌کارت</label>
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

        {/* Reference Macro Screenshot */}
        <div className="pt-4 border-t border-slate-200">
          <div className="text-xs font-semibold text-slate-700 mb-2">
            تنظیمات مرجع MacroDroid شما (dnd plus)
          </div>
          <div className="border border-slate-200 rounded-lg overflow-hidden bg-slate-50 flex items-center gap-3 p-2.5">
            <img
              src="/assets/aistudio/image_bde76c0e.png"
              alt="تنظیمات MacroDroid dnd plus"
              referrerPolicy="no-referrer"
              className="w-20 h-32 object-cover rounded border border-slate-200 shrink-0"
            />
            <div className="text-xs text-slate-600 space-y-1.5 leading-relaxed">
              <div>
                <span className="font-semibold text-slate-900">Trigger:</span> Call Incoming (Non Contact, Unknown Caller · SIM 1)
              </div>
              <div>
                <span className="font-semibold text-slate-900">Actions:</span> Play: Fairyland + Screen On
              </div>
              <div>
                <span className="font-semibold text-slate-900">Constraint:</span> DND Not in mode: Allow All
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right: Phone State Mockup & Step-by-step Execution Trace */}
      <div className="lg:col-span-7 space-y-6">
        {/* Simulated Poco X3 Status */}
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
                  وضعیت شبیه‌ساز Poco X3 · SIM {simSlot + 1} · DND: {dndMode}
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
