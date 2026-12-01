import { aurora } from './aurora';
import { papel } from './papel';
import { raposa } from './raposa';
import type { Theme } from './tokens';

export const THEMES: Theme[] = [raposa, aurora, papel];

export function getTheme(id: string): Theme {
  return THEMES.find((t) => t.id === id) ?? raposa;
}

export { applyTheme, TOKEN_KEYS } from './tokens';
export type { Theme, ThemeTokens } from './tokens';
