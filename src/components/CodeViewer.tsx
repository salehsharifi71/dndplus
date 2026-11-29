import { useState } from 'react';
import { Check, Copy, Download, FileCode2, FolderOpen } from 'lucide-react';
import { AndroidProjectFile } from '../data/androidProjectFiles';

interface CodeViewerProps {
  files: AndroidProjectFile[];
  selectedFileId: string;
  onSelectFile: (id: string) => void;
}

export function CodeViewer({ files, selectedFileId, onSelectFile }: CodeViewerProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const activeFile = files.find((f) => f.id === selectedFileId) ?? files[0];
  const lines = activeFile.content.split('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopiedId(activeFile.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard fallback ignored if blocked
    }
  };

  const handleDownloadSingle = () => {
    const blob = new Blob([activeFile.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeFile.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[290px_minmax(0,1fr)] border border-slate-200 rounded-xl bg-white overflow-hidden">
      {/* File Explorer Sidebar */}
      <aside className="border-b lg:border-b-0 lg:border-l border-slate-200 bg-slate-50/70 flex flex-col">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <FolderOpen className="w-4 h-4 text-teal-700 shrink-0" />
            <span>ساختار پروژه Android Studio</span>
          </div>
          <span className="text-xs text-slate-500 tabular-nums">{files.length} فایل</span>
        </div>

        <div className="divide-y divide-slate-200/70 max-h-[340px] lg:max-h-[680px] overflow-y-auto">
          {files.map((file) => {
            const isSelected = file.id === activeFile.id;
            return (
              <button
                key={file.id}
                type="button"
                onClick={() => onSelectFile(file.id)}
                className={`w-full text-right px-4 py-2.5 transition-colors flex flex-col gap-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-600 ${
                  isSelected
                    ? 'bg-teal-50 text-teal-950'
                    : 'hover:bg-slate-100/80 text-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    dir="ltr"
                    className={`font-mono text-xs truncate ${
                      isSelected ? 'font-semibold text-teal-800' : 'font-medium text-slate-900'
                    }`}
                  >
                    {file.name}
                  </span>
                  <FileCode2
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isSelected ? 'text-teal-700' : 'text-slate-400'
                    }`}
                  />
                </div>
                <span className="text-[11px] text-slate-500 truncate">{file.apiTag}</span>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Code Pane */}
      <section className="flex flex-col min-w-0 bg-white">
        {/* File Header & Explanation */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div dir="ltr" className="font-mono text-xs font-semibold text-slate-900 truncate text-right">
              {activeFile.path}
            </div>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              {activeFile.summaryFa}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadSingle}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>دانلود فایل</span>
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedId === activeFile.id ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>کپی شد</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>کپی کد</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Monospace Source Viewer (LTR) */}
        <div
          dir="ltr"
          className="bg-slate-950 text-slate-100 overflow-auto max-h-[600px] text-[12.5px] leading-[1.65] font-mono"
        >
          <table className="w-full border-collapse">
            <tbody>
              {lines.map((line, index) => (
                <tr key={index} className="hover:bg-slate-900/70">
                  <td className="select-none text-right pr-4 pl-3 py-0 text-slate-500 border-r border-slate-800/80 w-12 align-top tabular-nums">
                    {index + 1}
                  </td>
                  <td className="pl-4 pr-5 py-0 whitespace-pre text-slate-100 align-top">
                    {line === '' ? ' ' : line}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
