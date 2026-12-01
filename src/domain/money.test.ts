import { describe, it, expect } from 'vitest';
import { formatBRL, parseBRL, splitInstallments, MAX_CENTS } from './money';

const n = (s: string) => s.replace(/\s/g, ' ');

describe('formatBRL', () => {
  it('formats positive, negative and zero', () => {
    expect(n(formatBRL(123456))).toBe('R$ 1.234,56');
    expect(n(formatBRL(-500))).toBe('-R$ 5,00');
    expect(n(formatBRL(0))).toBe('R$ 0,00');
  });
});

describe('parseBRL', () => {
  it('parses valid inputs', () => {
    expect(parseBRL('1.234,56')).toBe(123456);
    expect(parseBRL('12')).toBe(1200);
    expect(parseBRL('12,5')).toBe(1250);
    expect(parseBRL('R$ 7,00')).toBe(700);
  });
  it('rejects invalid inputs', () => {
    expect(parseBRL('')).toBeNull();
    expect(parseBRL('abc')).toBeNull();
    expect(parseBRL('1,234')).toBeNull();
    expect(parseBRL('-5')).toBeNull();
  });
  it('exposes MAX_CENTS', () => {
    expect(MAX_CENTS).toBe(999_999_999);
  });
});

describe('splitInstallments', () => {
  it('splits evenly', () => {
    expect(splitInstallments(120000, 6)).toEqual(Array(6).fill(20000));
  });
  it('puts remainder on first', () => {
    expect(splitInstallments(100001, 6)).toEqual([16671, 16666, 16666, 16666, 16666, 16666]);
  });
  it('sum equals total', () => {
    for (const [t, c] of [[1, 3], [99999, 7], [100, 12]]) {
      expect(splitInstallments(t, c).reduce((a, b) => a + b, 0)).toBe(t);
    }
  });
});
