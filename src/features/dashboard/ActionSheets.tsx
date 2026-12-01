import { useState } from 'preact/hooks';
import { AmountDisplay, Banner, Button, Field, Keypad, Sheet } from '../../ui';
import { confirmRecurringFor, payBill } from '../../state/actions';
import { daysInMonth, formatShortBR } from '../../domain/dates';
import { MAX_CENTS } from '../../domain/money';
import type { Cents, CreditCard, ISODate, Recurring, YearMonth } from '../../domain/types';
import { t } from '../../i18n/pt-BR';

export interface PayTarget { card: CreditCard; billMonth: YearMonth; remaining: Cents }
export interface ConfirmTarget { item: Recurring; month: YearMonth; date: ISODate }

/** Shared amount + date form; `submit` throwing shows a pt-BR error instead of crashing. */
function AmountForm({ initial, date: initialDate, min, max, label, onDone, submit, testId }: {
  initial: Cents; date: ISODate; min?: ISODate; max?: ISODate; label: string; onDone: () => void;
  submit: (amount: Cents, date: ISODate) => Promise<void>; testId?: string;
}) {
  const [amount, setAmount] = useState(initial);
  const [date, setDate] = useState(initialDate);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const valid = amount > 0 && amount <= MAX_CENTS && !!date && (!min || date >= min) && (!max || date <= max);
  const go = async () => {
    if (!valid || busy) return;
    setBusy(true);
    setError('');
    try {
      await submit(amount, date);
      onDone();
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : t.dashboard.actionError);
      setBusy(false);
    }
  };
  return (
    <>
      <div class="f-qa-amount" data-testid={testId}><AmountDisplay cents={amount} tone="neutral" big /></div>
      <Keypad valueCents={amount} onChange={setAmount} />
      <Field label={t.dashboard.date} id="as-date">
        <input id="as-date" type="date" min={min} max={max} value={date} onChange={(e) => e.currentTarget.value && setDate(e.currentTarget.value)} />
      </Field>
      {error && <Banner tone="danger">{error}</Banner>}
      <div class="f-qa-save"><Button block disabled={!valid || busy} onClick={go}>{label}</Button></div>
    </>
  );
}

export function PaySheet({ target, today, onClose }: { target: PayTarget | null; today: ISODate; onClose: () => void }) {
  return (
    <Sheet open={!!target} onClose={onClose} title={t.dashboard.payTitle}>
      {target && (
        <AmountForm
          key={`${target.card.id}${target.billMonth}`}
          testId="pay-amount" initial={target.remaining} date={today} label={t.dashboard.pay} onDone={onClose}
          submit={(amount, date) => payBill(target.card.id, target.billMonth, amount, date)}
        />
      )}
    </Sheet>
  );
}

export function ConfirmSheet({ target, onClose }: { target: ConfirmTarget | null; onClose: () => void }) {
  return (
    <Sheet open={!!target} onClose={onClose} title={t.dashboard.confirmTitle}>
      {target && (
        <>
          <p class="f-sheet-sub">{target.item.description} · {formatShortBR(target.date)}</p>
          <AmountForm
            key={target.item.id}
            initial={target.item.amount} date={target.date} label={t.dashboard.confirm} onDone={onClose}
            min={`${target.month}-01`} max={`${target.month}-${String(daysInMonth(target.month)).padStart(2, '0')}`}
            submit={(amount, date) => confirmRecurringFor(target.item.id, target.month, { amount, date })}
          />
        </>
      )}
    </Sheet>
  );
}
