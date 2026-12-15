import { EarningRecord } from '../types/earnings';
import {
  fromScaledUnits,
  getLocalDateString,
  isValidDateString,
  MAX_AMOUNT_IQD,
  toScaledUnits,
} from './money';

export interface BackupEntry {
  amount: number;
  date: string;
}

export interface BackupFilePayload {
  app: 'arbah-mashrooei';
  version: 1;
  exportedAt: string;
  count: number;
  records: BackupEntry[];
}

export const MAX_BACKUP_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_BACKUP_RECORDS = 1000;

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function buildBackupPayload(records: EarningRecord[]): BackupFilePayload {
  const safeRecords: BackupEntry[] = records.map((item) => ({
    amount: fromScaledUnits(toScaledUnits(item.amount)),
    date: item.date,
  }));

  return {
    app: 'arbah-mashrooei',
    version: 1,
    exportedAt: new Date().toISOString(),
    count: safeRecords.length,
    records: safeRecords,
  };
}

export function downloadBackupFile(records: EarningRecord[]): string {
  const payload = buildBackupPayload(records);
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const filename = `arbah-mashrooei-backup-${getLocalDateString()}.json`;

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}

export function parseAndValidateBackupJson(rawText: string): {
  entries: BackupEntry[];
  skippedCount: number;
} {
  if (!rawText || rawText.length > MAX_BACKUP_BYTES) {
    throw new Error('حجم ملف النسخة الاحتياطية غير صالح أو يتجاوز الحد المسموح (2 ميجابايت).');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText, (key, value) => {
      if (FORBIDDEN_KEYS.has(key)) {
        return undefined;
      }
      return value;
    });
  } catch {
    throw new Error('تعذر قراءة الملف. تأكد من اختيار ملف نسخة احتياطية بصيغة JSON صحيحة.');
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('تنسيق النسخة الاحتياطية غير صحيح.');
  }

  const root = parsed as Record<string, unknown>;
  if (root.app !== 'arbah-mashrooei' || root.version !== 1 || !Array.isArray(root.records)) {
    throw new Error('هذا الملف ليس نسخة احتياطية صالحة لتطبيق أرباح مشروعي.');
  }

  if (root.records.length > MAX_BACKUP_RECORDS) {
    throw new Error(`الحد الأقصى للاستعادة في المرة الواحدة هو ${MAX_BACKUP_RECORDS} مبلغ.`);
  }

  const entries: BackupEntry[] = [];
  let skippedCount = 0;

  for (const item of root.records) {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) {
      skippedCount += 1;
      continue;
    }

    const row = item as Record<string, unknown>;
    const amountRaw = row.amount;
    const dateRaw = row.date;

    if (typeof amountRaw !== 'number' || !Number.isFinite(amountRaw)) {
      skippedCount += 1;
      continue;
    }
    const safeAmount = fromScaledUnits(toScaledUnits(amountRaw));
    if (safeAmount <= 0 || safeAmount > MAX_AMOUNT_IQD) {
      skippedCount += 1;
      continue;
    }

    if (typeof dateRaw !== 'string' || !isValidDateString(dateRaw)) {
      skippedCount += 1;
      continue;
    }

    entries.push({ amount: safeAmount, date: dateRaw });
  }

  if (entries.length === 0) {
    throw new Error('لا توجد مبالغ صالحة للاستعادة داخل هذا الملف.');
  }

  return { entries, skippedCount };
}
