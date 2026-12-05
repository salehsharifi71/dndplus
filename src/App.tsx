import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { CodeViewer } from './components/CodeViewer';
import { PocoGuidePanel } from './components/PocoGuidePanel';
import { SimulatorPanel } from './components/SimulatorPanel';
import {
  DEFAULT_PROJECT_CONFIG,
  DndScope,
  ProjectConfig,
  SimFilter,
  generateAndroidProjectFiles,
} from './data/androidProjectFiles';
import { createZipBlob } from './utils/zipBuilder';

type ActiveTab = 'code' | 'simulator' | 'poco' | 'comparison';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('code');
  const [config, setConfig] = useState<ProjectConfig>(DEFAULT_PROJECT_CONFIG);
  const [selectedFileId, setSelectedFileId] = useState<string>('call_receiver');

  const files = useMemo(() => generateAndroidProjectFiles(config), [config]);

  const handleDownloadZip = () => {
    const blob = createZipBlob(
      files.map((f) => ({
        path: `DndPlusCallAlert/${f.path}`,
        content: f.content,
      }))
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'DndPlusCallAlert-AndroidStudio.zip';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Three-Zone Top Bar Contract */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('code');
            }}
            className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            DND Plus Builder
          </a>

          {/* Zone 2: 4 Single-line Nav Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            {[
              { id: 'code', label: 'کد پروژه اندروید' },
              { id: 'simulator', label: 'شبیه‌ساز تماس' },
              { id: 'poco', label: 'راهنمای دستگاه‌ها' },
              { id: 'comparison', label: 'تحلیل فنی APIها' },
            ].map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id as ActiveTab)}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 cursor-pointer ${
                    isActive
                      ? 'text-teal-800 border-teal-700 font-semibold'
                      : 'text-slate-600 border-transparent hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleDownloadZip}
              className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>دانلود پروژه (.zip)</span>
            </button>
          </div>
        </div>

        {/* Mobile Tab Bar */}
        <div className="md:hidden border-t border-slate-200 px-3 py-2 flex items-center gap-2 overflow-x-auto">
          {[
            { id: 'code', label: 'کد پروژه' },
            { id: 'simulator', label: 'شبیه‌ساز' },
            { id: 'poco', label: 'تنظیمات دستگاه' },
            { id: 'comparison', label: 'مقایسه API' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id as ActiveTab)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === item.id
                  ? 'bg-teal-50 text-teal-900 font-semibold'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Content */}
      <main id="top" className="flex-1 max-w-[1320px] w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Compact Intro + Live Project Configurator */}
        <section className="border border-slate-200 rounded-xl bg-white p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div className="space-y-1 max-w-3xl">
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 [text-wrap:balance]">
                اپلیکیشن اندروید مدیریت تماس‌های ورودی در حالت DND
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                ساخته شده با معماری بومی اندروید شامل{' '}
                <span dir="ltr" className="font-mono text-xs text-slate-800">
                  PHONE_STATE + READ_CALL_LOG + ContactsContract
                </span>{' '}
                و دسترسی‌های پویا بر اساس تنظیمات کاربر به همراه پخش آلارم روی{' '}
                <span dir="ltr" className="font-mono text-xs text-slate-800">
                  USAGE_ALARM
                </span>
                .
              </p>
            </div>
            <div className="text-xs text-slate-500 flex items-center gap-2 shrink-0 tabular-nums">
              <span>Kotlin 1.9</span>
              <span aria-hidden="true">·</span>
              <span>minSdk 26</span>
              <span aria-hidden="true">·</span>
              <span>targetSdk 34</span>
            </div>
          </div>

          {/* Interactive Configurator Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label htmlFor="pkgInput" className="block text-xs font-semibold text-slate-700 mb-1.5">
                نام پکیج (Package Name)
              </label>
              <input
                id="pkgInput"
                type="text"
                dir="ltr"
                value={config.packageName}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    packageName: e.target.value.replace(/[^a-zA-Z0-9._]/g, '') || 'com.dndplus.callalert',
                  }))
                }
                className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label htmlFor="dndScope" className="block text-xs font-semibold text-slate-700 mb-1.5">
                شرط پیش‌فرض Do Not Disturb
              </label>
              <select
                id="dndScope"
                value={config.dndScope}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, dndScope: e.target.value as DndScope }))
                }
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="not_allow_all">هر حالتی غیر از Allow All (در حالت DND)</option>
                <option value="priority_and_alarms">فقط Priority و Alarms (به‌جز سکوت کامل)</option>
                <option value="always">همیشه فعال در حالت خواب (بی‌شرط)</option>
              </select>
            </div>

            <div>
              <label htmlFor="simFilter" className="block text-xs font-semibold text-slate-700 mb-1.5">
                فیلتر پیش‌فرض سیم‌کارت
              </label>
              <select
                id="simFilter"
                value={config.simFilter}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, simFilter: e.target.value as SimFilter }))
                }
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="all">هر دو سیم‌کارت (SIM 1 و SIM 2)</option>
                <option value="sim1">فقط سیم‌کارت ۱ (SIM 1)</option>
                <option value="sim2">فقط سیم‌کارت ۲ (SIM 2)</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="soundName" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  نام فایل صوتی
                </label>
                <input
                  id="soundName"
                  type="text"
                  dir="ltr"
                  value={config.soundResourceName}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, soundResourceName: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label htmlFor="wakeSec" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  مدت آلارم پیش‌فرض
                </label>
                <select
                  id="wakeSec"
                  value={config.wakeDurationSeconds}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      wakeDurationSeconds: Number(e.target.value),
                    }))
                  }
                  className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600 tabular-nums"
                >
                  <option value={30}>۳۰ ثانیه</option>
                  <option value={45}>۴۵ ثانیه</option>
                  <option value={60}>۶۰ ثانیه</option>
                  <option value={90}>۹۰ ثانیه</option>
                </select>
              </div>
            </div>
          </div>
        </section>

        {/* Active View Content */}
        {activeTab === 'code' && (
          <CodeViewer
            files={files}
            selectedFileId={selectedFileId}
            onSelectFile={setSelectedFileId}
          />
        )}

        {activeTab === 'simulator' && <SimulatorPanel config={config} />}

        {activeTab === 'poco' && <PocoGuidePanel mode="poco" />}

        {activeTab === 'comparison' && <PocoGuidePanel mode="comparison" />}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-8">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <span>DND Plus Android Builder — پروژه آماده کامپایل برای اندروید ۸ تا ۱۴+</span>
          <span>پشتیبانی از مدیریت تماس‌های ورودی، فیلتر سیم‌کارت و دسترسی‌های پویا</span>
        </div>
      </footer>
    </div>
  );
}
