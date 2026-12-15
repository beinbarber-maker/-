export const MAX_AMOUNT_IQD = 1_000_000_000_000;
export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Converts a numeric IQD value to integer scaled units (x100)
 * to eliminate IEEE-754 floating point drift during summation.
 */
export function toScaledUnits(amount: number): number {
  return Math.round(amount * 100);
}

export function fromScaledUnits(units: number): number {
  return units / 100;
}

export function sumAmounts(amounts: number[]): number {
  const totalUnits = amounts.reduce((acc, val) => {
    if (!Number.isFinite(val)) return acc;
    return acc + toScaledUnits(val);
  }, 0);
  return fromScaledUnits(totalUnits);
}

/**
 * Normalizes Arabic-Indic numerals (٠-٩) and Persian numerals (۰-۹)
 * plus common thousands separators into a clean numeric value.
 */
export function parseAmountInput(raw: string): number | null {
  const normalized = raw
    .trim()
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[,،\s]/g, '');

  if (!normalized || !/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > MAX_AMOUNT_IQD) {
    return null;
  }

  return fromScaledUnits(toScaledUnits(parsed));
}

const iqdFormatter = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatIQD(amount: number): string {
  const safe = Number.isFinite(amount) ? fromScaledUnits(toScaledUnits(amount)) : 0;
  return `${iqdFormatter.format(safe)} د.ع`;
}

export function formatNumber(amount: number): string {
  const safe = Number.isFinite(amount) ? fromScaledUnits(toScaledUnits(amount)) : 0;
  return iqdFormatter.format(safe);
}

export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getMonthKey(dateString: string): string {
  return dateString.slice(0, 7);
}

export function isValidDateString(dateString: string): boolean {
  if (!DATE_PATTERN.test(dateString)) return false;
  const [y, m, d] = dateString.split('-').map(Number);
  if (y < 1900 || y > 2100) return false;
  const candidate = new Date(y, m - 1, d);
  return (
    candidate.getFullYear() === y &&
    candidate.getMonth() === m - 1 &&
    candidate.getDate() === d
  );
}

export function formatArabicDate(dateString: string): string {
  if (!isValidDateString(dateString)) return dateString;
  const [y, m, d] = dateString.split('-').map(Number);
  const dateObj = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('ar-IQ', {
    weekday: 'short',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    numberingSystem: 'latn',
  }).format(dateObj);
}

export function formatCurrentMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  const dateObj = new Date(y, m - 1, 1);
  return new Intl.DateTimeFormat('ar-IQ', {
    year: 'numeric',
    month: 'long',
    numberingSystem: 'latn',
  }).format(dateObj);
}

export function getArabicMonthName(year: number, monthIndex1Based: number): string {
  const dateObj = new Date(year, monthIndex1Based - 1, 1);
  return new Intl.DateTimeFormat('ar-IQ', {
    month: 'long',
    numberingSystem: 'latn',
  }).format(dateObj);
}
