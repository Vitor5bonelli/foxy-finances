import { MAX_CENTS } from '../domain/money';
import { t } from '../i18n/pt-BR';
import type { Cents } from '../domain/types';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0'];

export function Keypad({ valueCents, onChange }: { valueCents: Cents; onChange: (c: Cents) => void }) {
  const press = (k: string) => {
    const next = valueCents * 10 ** k.length + Number(k);
    if (next <= MAX_CENTS) onChange(next);
  };
  return (
    <div class="f-keypad">
      {KEYS.map((k) => (
        <button type="button" key={k} onClick={() => press(k)}>{k}</button>
      ))}
      <button type="button" aria-label={t.common.backspace} onClick={() => onChange(Math.floor(valueCents / 10))}>
        <span aria-hidden="true">⌫</span>
      </button>
    </div>
  );
}
