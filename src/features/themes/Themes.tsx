import { THEMES, applyTheme } from '../../themes';
import type { Theme } from '../../themes';
import { updateSettings } from '../../state/actions';
import { data } from '../../state/store';
import { Icon } from '../../ui';
import { t } from '../../i18n/pt-BR';

const dot = (color: string) => ({ width: '10px', height: '10px', borderRadius: '50%', background: color });

/** Mini mock drawn from the previewed theme's own tokens (not the active theme's). */
export function ThemePreview({ theme }: { theme: Theme }) {
  const k = theme.tokens;
  return (
    <div aria-hidden="true" style={{ background: k.bg, borderRadius: k['radius-md'], padding: '10px', border: `1px solid ${k.border}` }}>
      <div style={{ background: k.surface, borderRadius: k['radius-sm'], padding: '10px', display: 'grid', gap: '8px' }}>
        <div style={{ height: '6px', width: '60%', borderRadius: '3px', background: k['text-muted'] }} />
        <div style={{ height: '10px', width: '85%', borderRadius: '5px', background: k.text }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ background: k.primary, color: k['primary-contrast'], borderRadius: '999px', padding: '3px 12px', fontSize: '11px', fontWeight: 700 }}>Aa</span>
          <span style={dot(k.income)} />
          <span style={dot(k.expense)} />
        </div>
      </div>
    </div>
  );
}

export function Themes() {
  const active = data.value.settings.themeId;
  const pick = (theme: Theme) => {
    applyTheme(theme);
    void updateSettings({ themeId: theme.id });
  };
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
      {THEMES.map((theme) => {
        const on = theme.id === active;
        return (
          <button
            type="button"
            key={theme.id}
            class="f-card f-press"
            aria-pressed={on}
            onClick={() => pick(theme)}
            style={{ textAlign: 'left', display: 'grid', gap: '10px', outline: on ? '2px solid var(--primary)' : undefined }}
          >
            <ThemePreview theme={theme} />
            <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
              <span>
                <strong>{theme.name}</strong>
                <span style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)' }}>
                  {theme.mode === 'dark' ? t.themes.dark : t.themes.light}
                </span>
              </span>
              {on && (
                <span style={{ color: 'var(--primary)', display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px' }}>
                  <Icon name="check" size={16} />{t.themes.active}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
