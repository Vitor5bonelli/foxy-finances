import type { ISODate, YearMonth } from './types';

const pad = (n: number) => String(n).padStart(2, '0');
const MONTHS_SHORT = ['jan.', 'fev.', 'mar.', 'abr.', 'mai.', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'];
const MONTHS_LONG = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

function parts(d: ISODate): [number, number, number] {
  const [y, m, day] = d.split('-').map(Number);
  return [y, m, day];
}
function monthParts(m: YearMonth): [number, number] {
  const [y, mo] = m.split('-').map(Number);
  return [y, mo];
}

export function todayISO(now: Date = new Date()): ISODate {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function ym(d: ISODate): YearMonth {
  return d.slice(0, 7);
}

export function addMonths(m: YearMonth, n: number): YearMonth {
  const [y, mo] = monthParts(m);
  const idx = y * 12 + (mo - 1) + n;
  return `${Math.floor(idx / 12)}-${pad((idx % 12 + 12) % 12 + 1)}`;
}

export function daysInMonth(m: YearMonth): number {
  const [y, mo] = monthParts(m);
  return new Date(y, mo, 0).getDate();
}

export function clampDay(m: YearMonth, day: number): ISODate {
  return `${m}-${pad(Math.min(Math.max(day, 1), daysInMonth(m)))}`;
}

export function lastNMonths(end: YearMonth, n: number): YearMonth[] {
  return Array.from({ length: n }, (_, i) => addMonths(end, i - (n - 1)));
}

export function formatDateBR(d: ISODate): string {
  const [y, m, day] = parts(d);
  return `${pad(day)}/${pad(m)}/${y}`;
}

export function formatShortBR(d: ISODate): string {
  const [, m, day] = parts(d);
  return `${day} de ${MONTHS_SHORT[m - 1]}`;
}

export function formatMonthBR(m: YearMonth): string {
  const [y, mo] = monthParts(m);
  return `${MONTHS_LONG[mo - 1]} de ${y}`;
}

/** Full month name, e.g. "março". */
export function monthName(m: YearMonth): string {
  return MONTHS_LONG[monthParts(m)[1] - 1];
}

/** Short month label, e.g. "mar." (or "mar" with withDot=false). */
export function monthShortLabel(m: YearMonth, withDot = true): string {
  const s = MONTHS_SHORT[monthParts(m)[1] - 1];
  return withDot || s === undefined ? s : s.replace('.', '');
}

export function dayOfMonth(d: ISODate): number {
  return parts(d)[2];
}
