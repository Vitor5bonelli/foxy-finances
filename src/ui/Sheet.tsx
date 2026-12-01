import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { Icon } from './Icon';
import { t } from '../i18n/pt-BR';

interface Props { open: boolean; onClose: () => void; title?: string; children: ComponentChildren }

const CLOSE_MS = 300;

export function Sheet({ open, onClose, title, children }: Props) {
  // Keep children mounted until the close transition has finished.
  const [mounted, setMounted] = useState(open);
  useEffect(() => {
    if (open) { setMounted(true); return; }
    const id = setTimeout(() => setMounted(false), CLOSE_MS);
    return () => clearTimeout(id);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const hidden = !open && !mounted;
  return (
    <div class={`f-sheet-root${open ? ' open' : ''}${hidden ? ' hidden' : ''}`} aria-hidden={!open} inert={hidden}>
      <div class="f-overlay" data-testid="sheet-overlay" onClick={onClose} />
      <div class="f-sheet" role="dialog" aria-modal="true" aria-label={title}>
        <div class="f-grabber" />
        <header class="f-sheet-head">
          {title ? <h2 class="f-card-title">{title}</h2> : <span />}
          <button type="button" class="f-icon-btn" aria-label={t.common.close} onClick={onClose}>
            <Icon name="close" size={20} />
          </button>
        </header>
        <div class="f-sheet-body">{open || mounted ? children : null}</div>
      </div>
    </div>
  );
}
