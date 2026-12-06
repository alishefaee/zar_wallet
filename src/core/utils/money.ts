// src/utils/money.ts
import Big from 'big.js';

export const MAX_DECIMALS = 3;

// Financial standard: Banker's Rounding (Round Half to Even).
// Switch to Big.roundHalfUp if you prefer always rounding .005 upward.
Big.RM = Big.roundHalfEven;

const ZERO_DECIMAL_CURRENCIES = new Set(['IRR', 'IRT', 'JPY', 'KRW']);

/**
 * Strips currency symbols, commas, spaces, and non-English characters.
 * Keeps ASCII digits 0-9 and at most one decimal point (capped at 3 decimals).
 */
export function sanitizeAmountInput(raw: string): string {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  const firstDot = cleaned.indexOf('.');
  if (firstDot === -1) return cleaned;

  const whole = cleaned.slice(0, firstDot);
  const frac = cleaned
    .slice(firstDot + 1)
    .replace(/\./g, '')
    .slice(0, MAX_DECIMALS);

  return `${whole}.${frac}`;
}

/**
 * Converts user input into a canonical decimal string for DB storage.
 * Example: "0012.500" -> "12.5", "12.567" -> "12.567", "" -> "0"
 */
export function normalizeAmountString(raw: string): string {
  const sanitized = sanitizeAmountInput(raw);
  if (!sanitized || sanitized === '.') return '0';
  return new Big(sanitized).toFixed();
}

export function isPositiveAmount(amount: string): boolean {
  try {
    return new Big(amount).gt(0);
  } catch {
    return false;
  }
}

export function addAmounts(a: string, b: string): string {
  return new Big(a || '0').plus(b || '0').toFixed();
}

export function subAmounts(a: string, b: string): string {
  return new Big(a || '0').minus(b || '0').toFixed();
}

export function negateAmount(a: string): string {
  return new Big(a || '0').times(-1).toFixed();
}

export function absAmount(a: string): string {
  return new Big(a || '0').abs().toFixed();
}

export function maxZero(a: string): string {
  const val = new Big(a || '0');
  return val.lt(0) ? '0' : val.toFixed();
}

export function cmpAmounts(a: string, b: string): -1 | 0 | 1 {
  return new Big(a || '0').cmp(b || '0') as -1 | 0 | 1;
}

/**
 * Returns the exact stored decimal string for edit fields (no rounding).
 */
export function formatExactAmount(amount: string): string {
  try {
    return new Big(amount || '0').toFixed();
  } catch {
    return '0';
  }
}

/**
 * Rounds ONLY for UI rendering using Big.RM (Banker's Rounding),
 * then formats with thousand separators and strict English digits (0-9).
 */
export function formatDisplayAmount(
  amount: string,
  currency = 'USD',
  numberFormat = '1,234.56'
): string {
  const decimals = ZERO_DECIMAL_CURRENCIES.has(currency) ? 0 : 2;
  const roundedStr = new Big(amount || '0').toFixed(decimals);
  const [intPart, fracPart] = roundedStr.split('.');

  const isNegative = intPart.startsWith('-');
  const unsignedInt = isNegative ? intPart.slice(1) : intPart;

  const thousandsSep = numberFormat === '1.234,56' ? '.' : ',';
  const decimalSep = numberFormat === '1.234,56' ? ',' : '.';
  const groupedInt = unsignedInt.replace(/\B(?=(\d{3})+(?!\d))/g, thousandsSep);

  const sign = isNegative ? '-' : '';
  const formatted = fracPart ? `${sign}${groupedInt}${decimalSep}${fracPart}` : `${sign}${groupedInt}`;

  if (currency === 'USD') return `${sign}$${groupedInt}${fracPart ? `${decimalSep}${fracPart}` : ''}`;
  if (currency === 'EUR') return `${sign}€${groupedInt}${fracPart ? `${decimalSep}${fracPart}` : ''}`;
  return `${formatted} ${currency}`;
}

/**
 * Formats a Unix timestamp in Gregorian or Jalali calendar with English digits (0-9).
 */
export function formatDisplayDate(
  epochMs: number,
  calendarType = 'gregorian',
  dateFormat = 'YYYY-MM-DD'
): string {
  const locale =
    calendarType === 'jalali' ? 'en-US-u-ca-persian-nu-latn' : 'en-US-u-nu-latn';

  const parts = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(epochMs));

  const year = parts.find((p) => p.type === 'year')?.value ?? '0000';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';

  if (dateFormat === 'YYYY/MM/DD') return `${year}/${month}/${day}`;
  if (dateFormat === 'DD/MM/YYYY') return `${day}/${month}/${year}`;
  return `${year}-${month}-${day}`;
}