export const TOKEN_KEYS = ['bg','surface','surface-2','border','text','text-muted','primary','primary-contrast','success','warning','danger','income','expense','chart-1','chart-2','chart-3','chart-4','chart-5','chart-6','chart-7','chart-8','radius-sm','radius-md','radius-lg','shadow','font'] as const;
export type ThemeTokens = Record<(typeof TOKEN_KEYS)[number], string>;
export interface Theme { id: string; name: string; mode: 'dark' | 'light'; tokens: ThemeTokens }

export const FONT_STACK = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

export function applyTheme(t: Theme): void {
  const root = document.documentElement;
  for (const k of TOKEN_KEYS) root.style.setProperty(`--${k}`, t.tokens[k]);
  root.style.colorScheme = t.mode;
  root.dataset.theme = t.id;
  let meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute('name', 'theme-color');
    document.head.appendChild(meta);
  }
  meta.setAttribute('content', t.tokens.bg);
  // Remembered so the static splash screen (index.html) can paint in this theme before JS loads.
  try {
    localStorage.setItem('foxy-splash', JSON.stringify({
      bg: t.tokens.bg, text: t.tokens.text, muted: t.tokens['text-muted'], primary: t.tokens.primary,
    }));
  } catch { /* storage unavailable: splash falls back to Raposa colors */ }
}
