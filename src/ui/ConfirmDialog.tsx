import { Button } from './Button';
import { t } from '../i18n/pt-BR';

interface Props { open: boolean; text: string; confirmLabel: string; onConfirm: () => void; onCancel: () => void }

export function ConfirmDialog({ open, text, confirmLabel, onConfirm, onCancel }: Props) {
  if (!open) return null;
  return (
    <div class="f-dialog-root">
      <div class="f-overlay show" onClick={onCancel} />
      <div class="f-dialog" role="alertdialog" aria-modal="true">
        <p class="f-dialog-text">{text}</p>
        <div class="f-dialog-actions">
          <Button variant="ghost" onClick={onCancel}>{t.common.cancel}</Button>
          <Button variant="danger" onClick={onConfirm}>{confirmLabel}</Button>
        </div>
      </div>
    </div>
  );
}
