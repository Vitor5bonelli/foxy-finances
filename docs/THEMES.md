# Themes

A theme is one file `src/themes/<id>.ts` exporting a `Theme` (`{ id, name, mode, tokens }`), registered in `src/themes/index.ts` (`THEMES` array). `applyTheme` writes every token as a CSS custom property `--<token>` on `<html>`, sets `color-scheme` from `mode`, and sets `<meta name="theme-color">` to `bg`. Components only use `var(--token)`; never hard-code colors.

## Tokens

| Token | Purpose |
|---|---|
| `bg` | App background (behind everything). Also the browser theme-color. |
| `surface` | Cards, sheets, dialogs. |
| `surface-2` | Inputs, chips, keypad keys, inactive segments, progress track. One step off `surface`. |
| `border` | Card borders, dividers, sheet grabber. |
| `text` | Primary text. Must be >= 4.5:1 on `bg` and `surface`. |
| `text-muted` | Secondary text, labels. >= 4.5:1 on `bg` and `surface`. |
| `primary` | Brand accent: main buttons, selected chips, active nav. |
| `primary-contrast` | Text/icon color on top of `primary`. >= 4.5:1 on `primary`. |
| `success` | Positive status (progress ok, success banner). |
| `warning` | Near-limit status. |
| `danger` | Errors, destructive buttons, over-limit progress. |
| `income` | Income amounts. >= 4.5:1 on `surface`. |
| `expense` | Expense amounts. >= 4.5:1 on `surface`. |
| `chart-1` .. `chart-8` | Category/series colors for donut and bars; keep them distinguishable from each other. |
| `radius-sm` / `radius-md` / `radius-lg` | Corner radii (small elements, buttons/inputs, cards/sheets). |
| `shadow` | Card and floating-element shadow (full `box-shadow` value). |
| `font` | Font-family stack. System fonts only (no web fonts). |

The unit test `src/themes/themes.test.ts` checks that every token is defined and that text/bg, text-muted/surface, primary-contrast/primary (plus income/expense on surface) meet WCAG AA (4.5:1).

## Template

```ts
// src/themes/meuTema.ts
import { FONT_STACK, type Theme } from './tokens';

export const meuTema: Theme = {
  id: 'meu-tema',
  name: 'Meu Tema',
  mode: 'dark', // or 'light'
  tokens: {
    bg: '#000000',
    surface: '#000000',
    'surface-2': '#000000',
    border: '#000000',
    text: '#ffffff',
    'text-muted': '#aaaaaa',
    primary: '#000000',
    'primary-contrast': '#ffffff',
    success: '#000000',
    warning: '#000000',
    danger: '#000000',
    income: '#000000',
    expense: '#000000',
    'chart-1': '#000000',
    'chart-2': '#000000',
    'chart-3': '#000000',
    'chart-4': '#000000',
    'chart-5': '#000000',
    'chart-6': '#000000',
    'chart-7': '#000000',
    'chart-8': '#000000',
    'radius-sm': '8px',
    'radius-md': '14px',
    'radius-lg': '22px',
    shadow: '0 6px 20px rgba(0,0,0,0.35)',
    font: FONT_STACK,
  },
};
```

Then in `src/themes/index.ts` add `import { meuTema } from './meuTema';` and append `meuTema` to `THEMES`. Colors must be 6-digit hex (the contrast test parses them).
