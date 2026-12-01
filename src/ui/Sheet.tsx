import type { ComponentChildren } from 'preact';
import { Icon } from './Icon';
import { t } from '../i18n/pt-BR';

interface Props { open: boolean; onClose: () => void; title?: string; children: ComponentChildren }

export function Sheet({ open, onClose, title, children }: Props) {
  return (
    <div class={`f-sheet-root${open ? ' open' : ''}`} aria-hidden={!open}>
      <div class="f-overlay" data-testid="sheet-overlay" onClick={onClose} />
      <div class="f-sheet" role="dialog" aria-modal="true" aria-label={title}>
        <div class="f-grabber" />
        <header class="f-sheet-head">
          <h2 class="f-card-title">{title}</h2>
          <button type="button" class="f-icon-btn" aria-label={t.common.close} onClick={onClose}>
            <Icon name="close" size={20} />
          </button>
        </header>
        <div class="f-sheet-body">{open ? children : null}</div>
      </div>
    </div>
  );
}
