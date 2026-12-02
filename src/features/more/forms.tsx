import { useState } from 'preact/hooks';
import { AmountDisplay, Banner, Button, Icon, Keypad, Sheet } from '../../ui';
import { PALETTE } from '../../storage/seed';
import type { Cents } from '../../domain/types';
import { t } from '../../i18n/pt-BR';
import './more.css';

/** Icon names offered by pickers (those used by the seeded categories plus a few generic ones). */
export const PICKER_ICONS = [
  'food', 'cart', 'bus', 'home', 'bolt', 'health', 'party', 'bag', 'repeat', 'book',
  'paw', 'gift', 'wallet', 'laptop', 'refund', 'card', 'target', 'tag', 'dots',
];

/** Big amount display plus keypad. */
export function AmountEntry({ value, onChange, testId }: { value: Cents; onChange: (c: Cents) => void; testId?: string }) {
  return (
    <>
      <div class="f-qa-amount" data-testid={testId}><AmountDisplay cents={value} tone="neutral" big /></div>
      <Keypad valueCents={value} onChange={onChange} />
    </>
  );
}

export function IconPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div class="fm-grid" role="group">
      {PICKER_ICONS.map((n) => (
        <button type="button" key={n} class={`fm-pick${n === value ? ' sel' : ''}`} aria-label={n} aria-pressed={n === value} onClick={() => onChange(n)}>
          <Icon name={n} size={22} />
        </button>
      ))}
    </div>
  );
}

export function ColorPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div class="fm-swatches" role="group">
      {PALETTE.map((c) => (
        <button
          type="button" key={c} class={`fm-swatch${c === value ? ' sel' : ''}`} style={{ background: c }}
          aria-label={c} aria-pressed={c === value} onClick={() => onChange(c)}
        />
      ))}
    </div>
  );
}

/** Integer stepper with min/max. */
export function DayStepper({ value, onChange, min = 1, max = 31, downLabel, upLabel }: {
  value: number; onChange: (n: number) => void; min?: number; max?: number; downLabel: string; upLabel: string;
}) {
  return (
    <div class="fm-stepper">
      <button type="button" class="f-icon-btn" aria-label={downLabel} disabled={value <= min} onClick={() => onChange(value - 1)}>−</button>
      <span class="fm-stepper-value">{value}</span>
      <button type="button" class="f-icon-btn" aria-label={upLabel} disabled={value >= max} onClick={() => onChange(value + 1)}>+</button>
    </div>
  );
}

function AmountSheetBody({ initial, onSave, onDone, hint, errorText }: {
  initial: Cents; onSave: (c: Cents) => Promise<void>; onDone: () => void; hint?: string; errorText?: string;
}) {
  const [amount, setAmount] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const go = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try { await onSave(amount); onDone(); } catch {
      setError(errorText ?? t.budgets.error);
      setBusy(false);
    }
  };
  return (
    <>
      {hint && <p class="fm-muted">{hint}</p>}
      <AmountEntry value={amount} onChange={setAmount} testId="amount-sheet" />
      {error && <Banner tone="danger">{error}</Banner>}
      <div class="f-qa-save"><Button block disabled={busy} onClick={go}>{t.common.save}</Button></div>
    </>
  );
}

/** Sheet with a keypad; `onSave` receives the cents (0 allowed — callers decide what 0 means). */
export function AmountSheet({ open, title, initial, hint, errorText, onClose, onSave, itemKey }: {
  open: boolean; title: string; initial: Cents; hint?: string; errorText?: string; onClose: () => void; onSave: (c: Cents) => Promise<void>; itemKey?: string;
}) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <AmountSheetBody key={itemKey} initial={initial} hint={hint} errorText={errorText} onSave={onSave} onDone={onClose} />
    </Sheet>
  );
}
