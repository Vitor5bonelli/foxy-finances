import { describe, it, expect } from 'vitest';
import {
  todayISO, ym, addMonths, daysInMonth, clampDay, lastNMonths,
  formatDateBR, formatShortBR, formatMonthBR, dayOfMonth, monthName, monthShortLabel,
} from './dates';

describe('dates', () => {
  it('todayISO uses local components', () => {
    expect(todayISO(new Date(2026, 11, 31, 22, 30))).toBe('2026-12-31');
  });
  it('ym and dayOfMonth', () => {
    expect(ym('2026-12-05')).toBe('2026-12');
    expect(dayOfMonth('2026-12-05')).toBe(5);
  });
  it('addMonths', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2027-01', -1)).toBe('2026-12');
    expect(addMonths('2026-01', -13)).toBe('2024-12');
  });
  it('daysInMonth and clampDay', () => {
    expect(daysInMonth('2028-02')).toBe(29);
    expect(daysInMonth('2027-02')).toBe(28);
    expect(clampDay('2027-02', 31)).toBe('2027-02-28');
    expect(clampDay('2027-03', 5)).toBe('2027-03-05');
  });
  it('lastNMonths', () => {
    expect(lastNMonths('2027-02', 3)).toEqual(['2026-12', '2027-01', '2027-02']);
  });
  it('formatters', () => {
    expect(formatDateBR('2026-12-05')).toBe('05/12/2026');
    expect(formatShortBR('2026-12-05')).toBe('5 de dez.');
    expect(formatMonthBR('2026-12')).toBe('dezembro de 2026');
    expect(monthName('2026-03')).toBe('março');
    expect(monthShortLabel('2026-12')).toBe('dez.');
    expect(monthShortLabel('2026-12', false)).toBe('dez');
  });
});
