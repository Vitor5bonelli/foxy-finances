import { useState } from 'preact/hooks';
import { THEMES, applyTheme } from '../../themes';
import type { Theme } from '../../themes';
import type { Settings } from '../../domain/types';
import { newId } from '../../domain/ids';
import { updateSettings } from '../../state/actions';
import { data } from '../../state/store';
import { Banner, ConfirmDialog, Icon } from '../../ui';
import { t } from '../../i18n/pt-BR';
import { DEFAULT_LOGO_SRC, MAX_LOGOS, imageFileToLogo, rememberSplashLogo } from './logos';
import './themes.css';

const T = t.themes;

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
  return (
    <>
      <ThemeGrid />
      <LogoPicker />
    </>
  );
}

const DEFAULT_ID = 'fox';

/** Logo choice: default fox + images the owner uploads (downscaled, stored in settings → included in backups). */
export function LogoPicker() {
  const s = data.value.settings;
  const logos = s.logos ?? [];
  const selected = logos.some((l) => l.id === s.logoId) ? s.logoId! : DEFAULT_ID;
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async (patch: Partial<Settings>) => {
    await updateSettings(patch);
    rememberSplashLogo(data.value.settings);
  };

  const onFile = async (e: Event) => {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || busy) return;
    setError(null);
    if (logos.length >= MAX_LOGOS) { setError(T.logoLimit(MAX_LOGOS)); return; }
    setBusy(true);
    try {
      const dataUrl = await imageFileToLogo(file);
      const id = newId();
      await save({ logos: [...logos, { id, dataUrl }], logoId: id });
    } catch {
      setError(T.logoInvalid);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    setRemoving(null);
    await save({ logos: logos.filter((l) => l.id !== id), logoId: selected === id ? undefined : s.logoId });
  };

  const options = [{ id: DEFAULT_ID, src: DEFAULT_LOGO_SRC, label: T.logoDefault }, ...logos.map((l, i) => ({ id: l.id, src: l.dataUrl, label: T.logoCustom(i + 1) }))];

  return (
    <section class="f-logos">
      <h2 class="f-logos-title">{T.logoTitle}</h2>
      <p class="f-logos-hint">{T.logoHint}</p>
      {error && <Banner tone="danger">{error}</Banner>}
      <div class="f-logos-grid">
        {options.map((o) => (
          <div key={o.id} class="f-logo-cell">
            <button
              type="button"
              class={`f-logo-opt f-press${o.id === selected ? ' sel' : ''}`}
              aria-pressed={o.id === selected}
              aria-label={o.label}
              onClick={() => void save({ logoId: o.id === DEFAULT_ID ? undefined : o.id })}
            >
              <img src={o.src} alt="" />
            </button>
            {o.id !== DEFAULT_ID && (
              <button type="button" class="f-logo-del" aria-label={`${T.logoRemove}: ${o.label}`} onClick={() => setRemoving(o.id)}>
                <Icon name="close" size={14} />
              </button>
            )}
          </div>
        ))}
        <label class={`f-logo-opt f-logo-add f-press${busy ? ' busy' : ''}`}>
          <Icon name="upload" size={22} />
          <span>{T.logoUpload}</span>
          <input type="file" accept="image/*" onChange={(e) => void onFile(e)} disabled={busy} />
        </label>
      </div>
      <ConfirmDialog
        open={removing !== null}
        text={T.logoRemoveConfirm}
        confirmLabel={T.logoRemove}
        onConfirm={() => void remove(removing!)}
        onCancel={() => setRemoving(null)}
      />
    </section>
  );
}

function ThemeGrid() {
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
