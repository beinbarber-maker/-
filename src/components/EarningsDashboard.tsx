import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CloudCheck,
  Lock,
  LogOut,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatArabicDate,
  formatIQD,
  getArabicMonthName,
  getLocalDateString,
  getMonthKey,
  isValidDateString,
  parseAmountInput,
  sumAmounts,
} from '../lib/money';
import {
  ActionReport,
  AppTab,
  EarningRecord,
  EarningsFilter,
  TotalsSummary,
} from '../types/earnings';
import { BackupPanel } from './BackupPanel';
import { PWAInstallButton } from './PWAInstallButton';
import { SummaryEmeraldCard } from './SummaryEmeraldCard';

interface EarningsDashboardProps {
  user: User;
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onSignOut: () => void;
  records: EarningRecord[];
  loading: boolean;
  reachedQueryLimit: boolean;
  aggregateFallback: { grandTotal: number; totalCount: number } | null;
  onAddEarning: (amount: number, date: string) => Promise<void>;
  onUpdateEarning: (id: string, amount: number, date: string) => Promise<void>;
  onDeleteEarning: (id: string) => Promise<void>;
}

function computeSummary(
  records: EarningRecord[],
  todayStr: string,
  monthKey: string,
  aggregateFallback: { grandTotal: number; totalCount: number } | null
): TotalsSummary {
  const dailyEntries = records.filter((item) => item.date === todayStr);
  const monthlyEntries = records.filter((item) => getMonthKey(item.date) === monthKey);

  const dailyTotal = sumAmounts(dailyEntries.map((item) => item.amount));
  const monthlyTotal = sumAmounts(monthlyEntries.map((item) => item.amount));
  const computedGrandTotal = sumAmounts(records.map((item) => item.amount));

  return {
    dailyTotal,
    monthlyTotal,
    grandTotal: aggregateFallback ? aggregateFallback.grandTotal : computedGrandTotal,
    dailyCount: dailyEntries.length,
    monthlyCount: monthlyEntries.length,
    totalCount: aggregateFallback ? aggregateFallback.totalCount : records.length,
  };
}

function getTimeLabel(): string {
  return new Intl.DateTimeFormat('ar-IQ', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    numberingSystem: 'latn',
  }).format(new Date());
}

export function EarningsDashboard({
  user,
  activeTab,
  onSelectTab,
  onSignOut,
  records,
  loading,
  reachedQueryLimit,
  aggregateFallback,
  onAddEarning,
  onUpdateEarning,
  onDeleteEarning,
}: EarningsDashboardProps) {
  const [todayStr, setTodayStr] = useState(() => getLocalDateString());
  const currentMonthKey = getMonthKey(todayStr);
  const currentMonthName = useMemo(() => {
    const [y, m] = currentMonthKey.split('-').map(Number);
    return y && m ? getArabicMonthName(y, m) : '';
  }, [currentMonthKey]);

  // Entry form state (Strictly Amount + Date only)
  const [amountInput, setAmountInput] = useState('');
  const [dateInput, setDateInput] = useState(todayStr);

  useEffect(() => {
    const syncCalendarDay = () => {
      const latestDay = getLocalDateString();
      if (latestDay !== todayStr) {
        setTodayStr(latestDay);
        setDateInput((prev) => (prev === todayStr ? latestDay : prev));
      }
    };

    const intervalId = window.setInterval(syncCalendarDay, 30_000);
    window.addEventListener('focus', syncCalendarDay);
    document.addEventListener('visibilitychange', syncCalendarDay);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', syncCalendarDay);
      document.removeEventListener('visibilitychange', syncCalendarDay);
    };
  }, [todayStr]);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // History filter state
  const [activeFilter, setActiveFilter] = useState<EarningsFilter>('all');
  const [dateFilter, setDateFilter] = useState('');
  const [monthFilter, setMonthFilter] = useState('');

  // Inline edit & delete state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editAmountInput, setEditAmountInput] = useState('');
  const [editDateInput, setEditDateInput] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [busyRowId, setBusyRowId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Automatic action report
  const [report, setReport] = useState<ActionReport | null>(null);

  const summary = useMemo(
    () => computeSummary(records, todayStr, currentMonthKey, aggregateFallback),
    [records, todayStr, currentMonthKey, aggregateFallback]
  );

  const parsedPreviewAmount = useMemo(() => parseAmountInput(amountInput), [amountInput]);

  const filteredRecords = useMemo(() => {
    return records.filter((item) => {
      if (dateFilter && item.date !== dateFilter) {
        return false;
      }
      if (monthFilter && getMonthKey(item.date) !== monthFilter) {
        return false;
      }
      if (activeFilter === 'today') {
        return item.date === todayStr;
      }
      if (activeFilter === 'month') {
        return getMonthKey(item.date) === currentMonthKey;
      }
      return true;
    });
  }, [records, activeFilter, dateFilter, monthFilter, todayStr, currentMonthKey]);

  const filteredSum = useMemo(
    () => sumAmounts(filteredRecords.map((item) => item.amount)),
    [filteredRecords]
  );

  const currentYear = Number(todayStr.slice(0, 4));
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);

  const monthsInSelectedYear = useMemo(() => {
    const byMonth = new Map<string, { amounts: number[]; count: number }>();
    for (const item of records) {
      const mKey = getMonthKey(item.date);
      if (!mKey.startsWith(`${selectedYear}-`)) continue;
      const existing = byMonth.get(mKey);
      if (existing) {
        existing.amounts.push(item.amount);
        existing.count += 1;
      } else {
        byMonth.set(mKey, { amounts: [item.amount], count: 1 });
      }
    }

    return Array.from({ length: 12 }, (_, idx) => {
      const monthNum = idx + 1;
      const monthPadded = String(monthNum).padStart(2, '0');
      const monthKey = `${selectedYear}-${monthPadded}`;
      const bucket = byMonth.get(monthKey);
      return {
        monthKey,
        monthPadded,
        name: getArabicMonthName(selectedYear, monthNum),
        total: bucket ? sumAmounts(bucket.amounts) : 0,
        count: bucket ? bucket.count : 0,
        isCurrentMonth: monthKey === currentMonthKey,
      };
    });
  }, [records, selectedYear, currentMonthKey]);

  const selectedYearTotal = useMemo(
    () => sumAmounts(monthsInSelectedYear.map((m) => m.total)),
    [monthsInSelectedYear]
  );

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsed = parseAmountInput(amountInput);
    if (parsed === null) {
      setFormError('يرجى إدخال مبلغ صحيح أكبر من صفر بالدينار العراقي.');
      return;
    }

    if (!isValidDateString(dateInput)) {
      setFormError('يرجى اختيار تاريخ صحيح.');
      return;
    }

    setSubmitting(true);
    try {
      await onAddEarning(parsed, dateInput);

      const nextRecords: EarningRecord[] = [
        {
          id: 'pending-local',
          ownerId: user.uid,
          amount: parsed,
          date: dateInput,
          createdAtMs: Date.now(),
          updatedAtMs: Date.now(),
        },
        ...records,
      ];
      const nextSummary = computeSummary(nextRecords, todayStr, currentMonthKey, null);
      const grandTotalForReport = aggregateFallback
        ? sumAmounts([aggregateFallback.grandTotal, parsed])
        : nextSummary.grandTotal;

      setReport({
        id: String(Date.now()),
        type: 'add',
        title: `تمت إضافة مبلغ ${formatIQD(parsed)} بتاريخ ${formatArabicDate(dateInput)}`,
        details: `إجمالي المبلغ: ${formatIQD(grandTotalForReport)} · الوارد الشهري: ${formatIQD(nextSummary.monthlyTotal)} · الوارد اليومي: ${formatIQD(nextSummary.dailyTotal)}`,
        timestampLabel: getTimeLabel(),
      });

      setAmountInput('');
      setDateInput(todayStr);
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : 'تعذر حفظ المبلغ. يرجى المحاولة مرة أخرى.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const startEditing = (record: EarningRecord) => {
    setConfirmDeleteId(null);
    setEditError(null);
    setEditingId(record.id);
    setEditAmountInput(String(record.amount));
    setEditDateInput(record.date);
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditAmountInput('');
    setEditDateInput('');
    setEditError(null);
  };

  const handleSaveEdit = async (record: EarningRecord) => {
    setEditError(null);
    const parsed = parseAmountInput(editAmountInput);
    if (parsed === null) {
      setEditError('يرجى إدخال مبلغ صحيح أكبر من صفر.');
      return;
    }
    if (!isValidDateString(editDateInput)) {
      setEditError('يرجى اختيار تاريخ صحيح.');
      return;
    }

    if (parsed === record.amount && editDateInput === record.date) {
      cancelEditing();
      return;
    }

    setBusyRowId(record.id);
    try {
      await onUpdateEarning(record.id, parsed, editDateInput);

      const nextRecords = records.map((item) =>
        item.id === record.id ? { ...item, amount: parsed, date: editDateInput } : item
      );
      const nextSummary = computeSummary(nextRecords, todayStr, currentMonthKey, null);
      const diff = parsed - record.amount;
      const grandTotalForReport = aggregateFallback
        ? sumAmounts([aggregateFallback.grandTotal, diff])
        : nextSummary.grandTotal;

      setReport({
        id: String(Date.now()),
        type: 'edit',
        title: `تم تعديل المبلغ من ${formatIQD(record.amount)} إلى ${formatIQD(parsed)}`,
        details: `إجمالي المبلغ: ${formatIQD(grandTotalForReport)} · الوارد الشهري: ${formatIQD(nextSummary.monthlyTotal)} · الوارد اليومي: ${formatIQD(nextSummary.dailyTotal)}`,
        timestampLabel: getTimeLabel(),
      });

      cancelEditing();
    } catch (error) {
      setEditError(error instanceof Error ? error.message : 'تعذر تعديل المبلغ.');
    } finally {
      setBusyRowId(null);
    }
  };

  const handleConfirmDelete = async (record: EarningRecord) => {
    setBusyRowId(record.id);
    try {
      await onDeleteEarning(record.id);

      const nextRecords = records.filter((item) => item.id !== record.id);
      const nextSummary = computeSummary(nextRecords, todayStr, currentMonthKey, null);
      const grandTotalForReport = aggregateFallback
        ? sumAmounts([aggregateFallback.grandTotal, -record.amount])
        : nextSummary.grandTotal;

      setReport({
        id: String(Date.now()),
        type: 'delete',
        title: `تم حذف مبلغ ${formatIQD(record.amount)} (${formatArabicDate(record.date)})`,
        details: `إجمالي المبلغ: ${formatIQD(grandTotalForReport)} · الوارد الشهري: ${formatIQD(nextSummary.monthlyTotal)} · الوارد اليومي: ${formatIQD(nextSummary.dailyTotal)}`,
        timestampLabel: getTimeLabel(),
      });

      setConfirmDeleteId(null);
    } finally {
      setBusyRowId(null);
    }
  };

  const renderHistoryTable = () => (
    <section
      id="history"
      className="bg-[#FCFBF8] border border-[#E5DEC9] rounded-2xl text-slate-900 overflow-hidden"
    >
      <div className="p-5 sm:p-6 border-b border-slate-200/80 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg sm:text-xl font-extrabold font-display text-slate-900">
            سجل جميع المبالغ السابقة مع تواريخها
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 tabular-nums">
            المعروض: {filteredRecords.length} {filteredRecords.length === 1 ? 'مبلغ' : 'مبالغ'}
            <span aria-hidden="true" className="mx-2">·</span>
            مجموع القائمة: <strong className="text-emerald-800">{formatIQD(filteredSum)}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setActiveFilter('all');
                setMonthFilter('');
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeFilter === 'all' && !monthFilter
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              الكل
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveFilter('today');
                setMonthFilter('');
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeFilter === 'today'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              اليوم
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveFilter('month');
                setMonthFilter('');
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeFilter === 'month' && !monthFilter
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              هذا الشهر
            </button>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="filter-date" className="sr-only">
              تصفية حسب تاريخ محدد
            </label>
            <input
              id="filter-date"
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="h-9 px-2.5 bg-white border border-slate-200 rounded-lg text-xs tabular-nums text-slate-700 focus:outline-none focus:border-emerald-700"
            />
            {dateFilter || monthFilter ? (
              <button
                type="button"
                onClick={() => {
                  setDateFilter('');
                  setMonthFilter('');
                }}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 rounded-lg cursor-pointer whitespace-nowrap"
              >
                إلغاء التصفية
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {reachedQueryLimit ? (
        <div className="px-6 py-3 bg-amber-50 border-b border-amber-200 text-xs text-amber-900">
          يتم عرض أحدث 1000 عملية في الجدول للحفاظ على السرعة، بينما يتم احتساب المجموع الكلي لجميع عملياتك بدقة كاملة من الخادم.
        </div>
      ) : null}

      {loading ? (
        <div className="divide-y divide-slate-100">
          {[1, 2, 3, 4].map((row) => (
            <div key={row} className="px-6 py-4 flex items-center justify-between gap-4">
              <div className="h-5 w-40 bg-slate-100 rounded animate-pulse" />
              <div className="h-5 w-28 bg-slate-100 rounded animate-pulse" />
            </div>
          ))}
        </div>
      ) : filteredRecords.length === 0 ? (
        <div className="p-10 text-center space-y-3">
          <p className="text-base font-bold font-display text-slate-800">
            {records.length === 0
              ? 'لم تقم بتسجيل أي أرباح بعد'
              : 'لا توجد مبالغ مطابقة للتصفية الحالية'}
          </p>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            {records.length === 0
              ? 'انتقل إلى الرئيسية لإضافة أول مبلغ كسبته من مشروعك.'
              : 'جرّب اختيار عرض الكل أو إزالة تصفية التاريخ.'}
          </p>
          {records.length === 0 ? (
            <button
              type="button"
              onClick={() => onSelectTab('home')}
              className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors cursor-pointer"
            >
              إضافة أول مبلغ
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setActiveFilter('all');
                setDateFilter('');
                setMonthFilter('');
              }}
              className="px-4 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors cursor-pointer"
            >
              عرض جميع المبالغ
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                <th className="py-3 px-3 sm:px-4">الشهر</th>
                <th className="py-3 px-3 sm:px-4">اليوم</th>
                <th className="py-3 px-3 sm:px-4">المبلغ</th>
                <th className="py-3 px-3 sm:px-5 text-left">تعديل / حذف</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredRecords.map((record) => {
                const isEditing = editingId === record.id;
                const isConfirmingDelete = confirmDeleteId === record.id;
                const isBusy = busyRowId === record.id;
                const [, monthPart = '', dayPart = ''] = record.date.split('-');

                return (
                  <tr key={record.id} className="hover:bg-slate-50/70 transition-colors">
                    {isEditing ? (
                      <td colSpan={2} className="py-3 px-3 sm:px-4 whitespace-nowrap">
                        <input
                          type="date"
                          aria-label="تعديل التاريخ"
                          value={editDateInput}
                          onChange={(e) => setEditDateInput(e.target.value)}
                          className="h-10 px-2.5 bg-white border border-slate-300 rounded-lg text-xs tabular-nums text-slate-900 focus:outline-none focus:border-emerald-700"
                        />
                      </td>
                    ) : (
                      <>
                        <td className="py-3.5 px-3 sm:px-4 whitespace-nowrap font-mono tabular-nums text-slate-700">
                          {monthPart}
                        </td>
                        <td className="py-3.5 px-3 sm:px-4 whitespace-nowrap font-mono tabular-nums text-slate-800 font-semibold">
                          {dayPart}
                        </td>
                      </>
                    )}

                    <td className="py-3.5 px-3 sm:px-4 whitespace-nowrap">
                      {isEditing ? (
                        <div className="space-y-1">
                          <input
                            type="text"
                            inputMode="decimal"
                            dir="ltr"
                            aria-label="تعديل المبلغ"
                            value={editAmountInput}
                            onChange={(e) => setEditAmountInput(e.target.value)}
                            className="w-32 sm:w-40 h-10 px-3 bg-white border border-slate-300 rounded-lg text-sm tabular-nums text-slate-900 focus:outline-none focus:border-emerald-700"
                          />
                          {editError ? <p className="text-xs text-red-700">{editError}</p> : null}
                        </div>
                      ) : (
                        <span className="font-mono tabular-nums font-bold text-emerald-800 text-sm sm:text-base">
                          {formatIQD(record.amount)}
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-3 sm:px-5 whitespace-nowrap text-left">
                      {isEditing ? (
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleSaveEdit(record)}
                            disabled={isBusy}
                            className="inline-flex items-center gap-1 px-2.5 py-2 bg-emerald-700 text-white text-xs font-semibold rounded-lg hover:bg-emerald-800 transition-colors cursor-pointer disabled:opacity-60"
                          >
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{isBusy ? 'حفظ...' : 'حفظ'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={cancelEditing}
                            disabled={isBusy}
                            className="inline-flex items-center gap-1 px-2.5 py-2 bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-200 transition-colors cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>إلغاء</span>
                          </button>
                        </div>
                      ) : isConfirmingDelete ? (
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleConfirmDelete(record)}
                            disabled={isBusy}
                            className="px-2.5 py-2 bg-red-600 text-white text-xs font-semibold rounded-lg hover:bg-red-700 transition-colors cursor-pointer disabled:opacity-60"
                          >
                            {isBusy ? 'حذف...' : 'تأكيد'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            disabled={isBusy}
                            className="px-2.5 py-2 bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-200 transition-colors cursor-pointer"
                          >
                            إلغاء
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => startEditing(record)}
                            aria-label="تعديل المبلغ"
                            className="inline-flex items-center gap-1 px-2 py-1.5 sm:px-2.5 sm:py-2 text-[11px] sm:text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>تعديل</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(null);
                              setConfirmDeleteId(record.id);
                            }}
                            aria-label="حذف المبلغ"
                            className="inline-flex items-center gap-1 px-2 py-1.5 sm:px-2.5 sm:py-2 text-[11px] sm:text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>حذف</span>
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );

  return (
    <main
      id="top"
      className="max-w-5xl mx-auto px-3 sm:px-6 py-4 sm:py-8 pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-12 space-y-4 sm:space-y-6"
    >
      {/* Automatic Action Notification Report */}
      {report ? (
        <div
          role="status"
          aria-live="polite"
          className="bg-emerald-950/90 border border-emerald-600/50 rounded-2xl px-5 py-4 flex items-start justify-between gap-4 text-white"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-x-2 text-sm font-bold text-white">
                <span>{report.title}</span>
                <span aria-hidden="true" className="text-emerald-400 font-normal">·</span>
                <span className="text-xs font-normal text-emerald-200">
                  إبلاغ تلقائي ({report.timestampLabel})
                </span>
              </div>
              <p className="text-xs sm:text-sm text-emerald-100/90 tabular-nums">{report.details}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setReport(null)}
            aria-label="إغلاق الإشعار"
            className="p-2 text-emerald-200 hover:bg-emerald-900/70 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {activeTab === 'home' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Emerald Summary Card */}
          <div className="lg:col-span-5 space-y-5">
            <SummaryEmeraldCard
              grandTotal={summary.grandTotal}
              monthlyTotal={summary.monthlyTotal}
              dailyTotal={summary.dailyTotal}
              monthLabel={currentMonthName}
              loading={loading}
            />

            {/* Quick Recent Entries Preview on Desktop */}
            {!loading && records.length > 0 ? (
              <div className="hidden lg:block bg-[#06251A] border border-emerald-900/70 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-emerald-100">أحدث المبالغ المسجلة</h2>
                  <button
                    type="button"
                    onClick={() => onSelectTab('history')}
                    className="text-xs font-semibold text-emerald-300 hover:text-emerald-200 cursor-pointer"
                  >
                    عرض السجل الكامل
                  </button>
                </div>
                <div className="divide-y divide-emerald-900/60">
                  {records.slice(0, 4).map((item) => (
                    <div key={item.id} className="py-2.5 flex items-center justify-between text-xs">
                      <span className="text-emerald-100/75 font-mono tabular-nums">{item.date}</span>
                      <span className="font-mono tabular-nums font-bold text-emerald-200">
                        {formatIQD(item.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          {/* Pearl White Entry Card (Strictly Amount + Date only) */}
          <section
            id="add-earning"
            className="lg:col-span-7 bg-[#FCFBF8] border border-[#E5DEC9] rounded-2xl p-4 sm:p-5 text-slate-900 space-y-3"
          >
            <div className="space-y-0.5">
              <h1 className="text-base sm:text-lg font-extrabold font-display text-slate-900">
                تسجيل وارد اليوم
              </h1>
              <p className="text-[11px] sm:text-xs text-slate-500">
                أدخل المبلغ الذي حصلت عليه اليوم وسيتم حفظه وجمعه تلقائياً
              </p>
            </div>

            <form onSubmit={handleAddSubmit} className="space-y-2.5">
              <div className="space-y-1">
                <label htmlFor="new-amount" className="block text-xs font-semibold text-slate-700">
                  المبلغ اليومي (د.ع)
                </label>
                <input
                  id="new-amount"
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={amountInput}
                  onChange={(e) => {
                    setAmountInput(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="0"
                  className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-lg text-sm tabular-nums text-slate-900 text-center placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20"
                  required
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="new-date" className="block text-xs font-semibold text-slate-700">
                  التاريخ
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="new-date"
                    type="date"
                    value={dateInput}
                    onChange={(e) => {
                      setDateInput(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    className="flex-1 h-10 px-3 bg-slate-50 border border-slate-200 rounded-lg text-xs sm:text-sm tabular-nums text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setDateInput(todayStr)}
                    className="h-10 px-3.5 bg-slate-100 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    اليوم
                  </button>
                </div>
              </div>

              {formError ? (
                <p role="alert" className="text-xs text-red-700 font-medium">
                  {formError}
                </p>
              ) : parsedPreviewAmount !== null ? (
                <p className="text-xs text-emerald-800 font-medium tabular-nums">
                  المبلغ المحدد: {formatIQD(parsedPreviewAmount)}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-10 inline-flex items-center justify-center gap-1.5 px-4 bg-gradient-to-r from-[#19A168] to-[#117A4E] text-white text-xs sm:text-sm font-bold rounded-lg hover:brightness-105 transition-all cursor-pointer disabled:opacity-60"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>{submitting ? 'جاري الحفظ...' : 'إضافة وارد جديد'}</span>
              </button>
            </form>

            <div className="border-t border-slate-200/80 pt-2.5 flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
              <CloudCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
              <span>
                يحفظ تلقائياً في بريدك{' '}
                <strong className="font-mono text-slate-700">{user.email}</strong>
              </span>
            </div>
          </section>
        </div>
      ) : null}

      {activeTab === 'history' ? renderHistoryTable() : null}

      {activeTab === 'months' ? (
        <section className="space-y-4">
          <div className="rounded-2xl border border-emerald-700/50 bg-gradient-to-br from-[#0F6445] via-[#0B4D35] to-[#063222] p-4 sm:p-5 text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-emerald-200 text-xs font-medium">
                <CalendarDays className="w-4 h-4" aria-hidden="true" />
                <span>أرباح سنة {selectedYear} مرتبة حسب كل شهر</span>
              </div>
              <p className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums text-white">
                {formatIQD(selectedYearTotal)}
              </p>
            </div>

            <div className="inline-flex items-center gap-1.5 self-start sm:self-center bg-emerald-950/50 border border-emerald-700/60 rounded-xl p-1">
              <button
                type="button"
                onClick={() => setSelectedYear((y) => y - 1)}
                aria-label="السنة السابقة"
                className="w-8 h-8 flex items-center justify-center rounded-lg text-emerald-100 hover:bg-emerald-800/60 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <span className="px-2.5 text-xs sm:text-sm font-mono font-bold tabular-nums text-white">
                {selectedYear}
              </span>
              <button
                type="button"
                onClick={() => setSelectedYear((y) => y + 1)}
                aria-label="السنة التالية"
                className="w-8 h-8 flex items-center justify-center rounded-lg text-emerald-100 hover:bg-emerald-800/60 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3">
            {monthsInSelectedYear.map((month) => (
              <div
                key={month.monthKey}
                className={`bg-[#FCFBF8] rounded-xl p-3 sm:p-3.5 text-slate-900 flex flex-col justify-between gap-2 border ${
                  month.isCurrentMonth
                    ? 'border-emerald-600 ring-1 ring-emerald-500/30'
                    : 'border-[#E5DEC9]'
                }`}
              >
                <div className="flex items-baseline justify-between gap-1.5">
                  <h2 className="text-xs sm:text-sm font-extrabold font-display text-slate-900 truncate">
                    {month.name}
                  </h2>
                  <span className="text-[10px] sm:text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                    {month.isCurrentMonth ? `الحالي · ${month.monthPadded}` : month.monthPadded}
                  </span>
                </div>

                <div>
                  <p
                    className={`text-sm sm:text-base font-extrabold font-mono tabular-nums truncate ${
                      month.total > 0 ? 'text-emerald-800' : 'text-slate-400'
                    }`}
                  >
                    {formatIQD(month.total)}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between gap-1.5">
                  <span className="text-[10px] sm:text-[11px] text-slate-500 tabular-nums truncate">
                    {month.count === 0
                      ? 'لا توجد مبالغ'
                      : `${month.count} ${month.count === 1 ? 'مبلغ' : 'مبالغ'}`}
                  </span>

                  {month.count > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveFilter('all');
                        setDateFilter('');
                        setMonthFilter(month.monthKey);
                        onSelectTab('history');
                      }}
                      className="px-2 py-1 text-[10px] sm:text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      عرض
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {activeTab === 'account' ? (
        <section className="max-w-2xl mx-auto bg-[#FCFBF8] border border-[#E5DEC9] rounded-2xl p-6 sm:p-8 text-slate-900 space-y-6">
          <div className="space-y-1 border-b border-slate-200 pb-4">
            <h2 className="text-xl font-extrabold font-display text-slate-900">
              بيانات الحساب والحفظ التلقائي
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              مبالغك مرتبطة مباشرة ببريدك الإلكتروني لاسترجاعها عند تغيير الهاتف
            </p>
          </div>

          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">البريد الإلكتروني المرتبط</span>
              <span className="font-mono font-semibold text-slate-900">{user.email}</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">عدد المبالغ المحفوظة</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                {summary.totalCount}
              </span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">إجمالي المبلغ المحفوظ</span>
              <span className="font-mono tabular-nums font-bold text-emerald-800">
                {formatIQD(summary.grandTotal)}
              </span>
            </div>
          </div>

          <BackupPanel records={records} onImportEntry={onAddEarning} />

          <PWAInstallButton variant="card" />

          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-start gap-3 text-xs sm:text-sm text-emerald-950">
            <Lock className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1 leading-relaxed">
              <p className="font-bold">خصوصية وحماية كاملة لبياناتك</p>
              <p>
                جميع أرباحك محفوظة بشكل دائم في Firebase ومحصورة بحسابك الشخصي الموثّق فقط، ولا يمكن لأي شخص آخر الوصول إليها أو مشاهدتها. عند تغيير الهاتف، سجل الدخول بنفس هذا البريد الإلكتروني وستعود جميع أرباحك وسجلاتك فوراً.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            className="w-full h-11 inline-flex items-center justify-center gap-2 px-5 bg-slate-900 text-white text-sm font-semibold rounded-xl hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>تسجيل الخروج</span>
          </button>
        </section>
      ) : null}
    </main>
  );
}
