import { afterEach, describe, expect, it, vi } from 'vitest';
import { refreshToday, selectedMonth, today } from './store';

afterEach(() => vi.useRealTimers());

describe('refreshToday', () => {
  it('rolls today and moves selectedMonth when it followed the current month', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 0, 2, 9, 0, 0));
    today.value = '2026-12-31';
    selectedMonth.value = '2026-12';
    refreshToday();
    expect(today.value).toBe('2027-01-02');
    expect(selectedMonth.value).toBe('2027-01');
  });
  it('keeps a month the user navigated to', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 0, 2, 9, 0, 0));
    today.value = '2026-12-31';
    selectedMonth.value = '2026-08';
    refreshToday();
    expect(today.value).toBe('2027-01-02');
    expect(selectedMonth.value).toBe('2026-08');
  });
});
