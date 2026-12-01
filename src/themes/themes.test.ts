import { describe, expect, it } from 'vitest';
import { TOKEN_KEYS, applyTheme } from './tokens';
import { THEMES, getTheme } from './index';

function lum(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
function contrast(a: string, b: string): number {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

describe('themes', () => {
  it('applyTheme sets css vars on the root', () => {
    applyTheme(getTheme('papel'));
    expect(document.documentElement.style.getPropertyValue('--bg')).toBe('#faf6ef');
    expect(document.documentElement.style.colorScheme).toBe('light');
  });
  it('getTheme falls back to raposa', () => {
    expect(getTheme('nope').id).toBe('raposa');
  });
  it('ships 3 themes', () => {
    expect(THEMES.map((t) => t.id)).toEqual(['raposa', 'aurora', 'papel']);
  });
  for (const th of THEMES) {
    it(`${th.id} defines every token`, () => {
      for (const k of TOKEN_KEYS) expect(th.tokens[k], k).toBeTruthy();
    });
    it(`${th.id} meets WCAG AA contrast`, () => {
      const t = th.tokens;
      expect(contrast(t.text, t.bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.text, t.surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t['text-muted'], t.bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t['text-muted'], t.surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t['primary-contrast'], t.primary)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.income, t.surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.expense, t.surface)).toBeGreaterThanOrEqual(4.5);
    });
  }
});
