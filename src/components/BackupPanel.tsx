import React, { useRef, useState } from 'react';
import { CheckCircle2, Download, ShieldCheck, Upload } from 'lucide-react';
import {
  BackupEntry,
  downloadBackupFile,
  MAX_BACKUP_BYTES,
  parseAndValidateBackupJson,
} from '../lib/backup';
import { formatIQD, sumAmounts } from '../lib/money';
import { EarningRecord } from '../types/earnings';

interface BackupPanelProps {
  records: EarningRecord[];
  onImportEntry: (amount: number, date: string) => Promise<void>;
}

export function BackupPanel({ records, onImportEntry }: BackupPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pendingEntries, setPendingEntries] = useState<BackupEntry[] | null>(null);
  const [pendingSkipped, setPendingSkipped] = useState(0);
  const [importing, setImporting] = useState(false);

  const handleExport = () => {
    setErrorMessage(null);
    setStatusMessage(null);
    if (records.length === 0) {
      setErrorMessage('لا توجد مبالغ مسجلة لتنزيل نسخة احتياطية منها بعد.');
      return;
    }
    const filename = downloadBackupFile(records);
    setStatusMessage(`تم تنزيل النسخة الاحتياطية بنجاح (${filename}).`);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMessage(null);
    setStatusMessage(null);
    setPendingEntries(null);
    setPendingSkipped(0);

    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const lowerName = file.name.toLowerCase();
    const isJsonExt = lowerName.endsWith('.json');
    const isAllowedMime =
      !file.type || file.type === 'application/json' || file.type === 'text/json';
    if (!isJsonExt || !isAllowedMime) {
      setErrorMessage('يُسمح فقط برفع ملفات النسخة الاحتياطية بصيغة JSON.');
      return;
    }

    if (file.size > MAX_BACKUP_BYTES) {
      setErrorMessage('حجم الملف يتجاوز الحد المسموح (2 ميجابايت).');
      return;
    }

    try {
      const text = await file.text();
      const { entries, skippedCount } = parseAndValidateBackupJson(text);
      setPendingEntries(entries);
      setPendingSkipped(skippedCount);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'تعذر التحقق من ملف النسخة الاحتياطية.'
      );
    }
  };

  const handleConfirmImport = async () => {
    if (!pendingEntries || pendingEntries.length === 0) return;

    setImporting(true);
    setErrorMessage(null);
    setStatusMessage(null);

    const existingKeys = new Set(
      records.map((r) => `${r.date}|${Math.round(r.amount * 100)}`)
    );

    let addedCount = 0;
    let duplicateCount = 0;

    try {
      for (const entry of pendingEntries) {
        const key = `${entry.date}|${Math.round(entry.amount * 100)}`;
        if (existingKeys.has(key)) {
          duplicateCount += 1;
          continue;
        }
        await onImportEntry(entry.amount, entry.date);
        existingKeys.add(key);
        addedCount += 1;
      }

      setPendingEntries(null);
      setPendingSkipped(0);
      setStatusMessage(
        `تمت الاستعادة بنجاح: أُضيف ${addedCount} مبلغ${
          duplicateCount > 0 ? ` (تم تخطي ${duplicateCount} مكرر)` : ''
        }.`
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'حدث خطأ أثناء استعادة النسخة الاحتياطية.'
      );
    } finally {
      setImporting(false);
    }
  };

  const pendingTotal = pendingEntries ? sumAmounts(pendingEntries.map((e) => e.amount)) : 0;

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3.5 text-slate-900">
      <div className="space-y-1">
        <h3 className="text-sm sm:text-base font-bold font-display text-slate-900 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
          <span>النسخ الاحتياطي للبيانات</span>
        </h3>
        <p className="text-xs text-slate-600 leading-relaxed">
          بياناتك محفوظة تلقائياً في السحابة، ويمكنك أيضاً تنزيل نسخة احتياطية خاصة على جهازك أو استعادتها بأمان دون كلمات مرور.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={handleExport}
          disabled={importing}
          className="h-10 inline-flex items-center justify-center gap-2 px-4 bg-[#0F6445] text-white text-xs sm:text-sm font-semibold rounded-lg hover:bg-[#0B4D35] transition-colors cursor-pointer disabled:opacity-60"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          <span>تنزيل نسخة احتياطية</span>
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={importing}
          className="h-10 inline-flex items-center justify-center gap-2 px-4 bg-white border border-slate-300 text-slate-800 text-xs sm:text-sm font-semibold rounded-lg hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-60"
        >
          <Upload className="w-4 h-4" aria-hidden="true" />
          <span>استعادة من ملف</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={(e) => void handleFileChange(e)}
          className="hidden"
          aria-label="اختيار ملف نسخة احتياطية بصيغة JSON"
        />
      </div>

      {pendingEntries ? (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3.5 space-y-2.5 text-xs text-amber-950">
          <p className="font-semibold">
            تم التحقق من الملف: {pendingEntries.length} مبلغ بإجمالي{' '}
            <span className="font-mono tabular-nums">{formatIQD(pendingTotal)}</span>
            {pendingSkipped > 0 ? ` (سيتم تجاهل ${pendingSkipped} سجل غير صالح)` : ''}.
          </p>
          <p className="text-amber-900">
            سيتم إضافة المبالغ الجديدة فقط وتخطي المبالغ المكررة بنفس التاريخ والقيمة.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleConfirmImport()}
              disabled={importing}
              className="px-3.5 py-2 bg-emerald-700 text-white font-semibold rounded-lg hover:bg-emerald-800 transition-colors cursor-pointer disabled:opacity-60"
            >
              {importing ? 'جاري الاستعادة...' : 'تأكيد الاستعادة'}
            </button>
            <button
              type="button"
              onClick={() => {
                setPendingEntries(null);
                setPendingSkipped(0);
              }}
              disabled={importing}
              className="px-3.5 py-2 bg-white border border-slate-300 text-slate-700 font-semibold rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            >
              إلغاء
            </button>
          </div>
        </div>
      ) : null}

      {statusMessage ? (
        <p role="status" className="flex items-center gap-1.5 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{statusMessage}</span>
        </p>
      ) : null}

      {errorMessage ? (
        <p role="alert" className="text-xs font-medium text-red-700">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
