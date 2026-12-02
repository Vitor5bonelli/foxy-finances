import { useEffect, useRef, useState } from 'preact/hooks';
import { AmountDisplay, Banner, Button, Chip, Field, Icon, Keypad, SegmentedControl, Sheet } from '../../ui';
import { quickAddOpen, quickAddPrefill } from '../../app/router';
import { addExpense, addIncome, addTransfer } from '../../state/actions';
import { data, refreshToday, today } from '../../state/store';
import { sortAccounts, sortCategories } from '../../state/selectors';
import { MAX_CENTS, formatBRL, splitInstallments } from '../../domain/money';
import { billMonthFor } from '../../domain/bills';
import { findMatchingRecurring } from '../../domain/recurring';
import { formatShortBR } from '../../domain/dates';
import type { Cents, Method, TxType } from '../../domain/types';
import { t } from '../../i18n/pt-BR';

const TYPES: { value: TxType; label: string }[] = [
  { value: 'expense', label: t.add.expense },
  { value: 'income', label: t.add.income },
  { value: 'transfer', label: t.add.transfer },
];

interface Form {
  type: TxType; amount: Cents; categoryId: string; method: Method; installments: number;
  date: string; description: string; accountId: string; toAccountId: string; payAccountId: string;
}

function initialForm(): Form {
  refreshToday();
  const accounts = sortAccounts(data.value.accounts);
  const p = quickAddPrefill.value ?? {};
  const accountId = p.accountId ?? accounts[0]?.id ?? '';
  return {
    type: p.type ?? 'expense', amount: p.amount ?? 0, categoryId: p.categoryId ?? '', method: p.method ?? 'pix_debit',
    installments: p.installments ?? 1, date: p.date ?? today.value, description: p.description ?? '',
    accountId, toAccountId: accounts.find((a) => a.id !== accountId)?.id ?? '', payAccountId: '',
  };
}

const monthLabel = (billMonth: string) => formatShortBR(`${billMonth}-01`).split(' de ')[1] ?? billMonth;

export function QuickAdd() {
  const open = quickAddOpen.value;
  const [form, setForm] = useState<Form>(initialForm);
  const [toast, setToast] = useState(false);
  const [error, setError] = useState(false);
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);
  const patch = (p: Partial<Form>) => setForm((f) => ({ ...f, ...p }));

  // Fresh form (honouring any prefill) every time the sheet opens.
  useEffect(() => { if (open) { setForm(initialForm()); setError(false); } }, [open]);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(false), 2000);
    return () => clearTimeout(id);
  }, [toast]);

  const { type, amount } = form;
  const d = data.value;
  const accounts = sortAccounts(d.accounts);
  const categories = sortCategories(d.categories.filter((c) => !c.archived && c.kind === type));
  const card = d.cards.find((c) => c.id === quickAddPrefill.value?.cardId) ?? d.cards[0];
  const payType = form.method === 'cash' ? 'cash' : 'bank';
  const payAccounts = type === 'expense' && form.method !== 'credit' ? accounts.filter((a) => a.type === payType) : [];
  const preferred = payType === 'bank' ? payAccounts.find((a) => a.id === card?.payFromAccountId) : undefined;
  const expenseAccountId = payAccounts.some((a) => a.id === form.payAccountId) ? form.payAccountId : (preferred ?? payAccounts[0])?.id;
  const isCredit = type === 'expense' && form.method === 'credit' && !!card;

  const amountOk = amount > 0 && amount <= MAX_CENTS;
  const valid = amountOk && (type === 'transfer'
    ? !!form.accountId && !!form.toAccountId && form.accountId !== form.toAccountId
    : !!form.categoryId && (type === 'expense' ? form.method !== 'credit' || !!card : !!form.accountId));

  const close = () => { quickAddOpen.value = false; };

  const save = async () => {
    if (!valid || inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    setError(false);
    const description = form.description.trim() || undefined;
    try {
      const recurringId = type === 'transfer' ? undefined
        : findMatchingRecurring(d.recurring, type, form.categoryId, form.date, d.transactions)?.id;
      if (type === 'expense') {
        await addExpense({
          amount, date: form.date, categoryId: form.categoryId, description, method: form.method, recurringId,
          ...(isCredit ? { cardId: card!.id, installments: form.installments } : { accountId: expenseAccountId }),
        });
      } else if (type === 'income') {
        await addIncome({ amount, date: form.date, categoryId: form.categoryId, accountId: form.accountId, description, recurringId });
      } else {
        await addTransfer({ amount, date: form.date, accountId: form.accountId, toAccountId: form.toAccountId, description });
      }
      navigator.vibrate?.(15);
      close();
      setForm(initialForm());
      setToast(true);
    } catch {
      setError(true);
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  };

  const tone = type === 'income' ? 'income' : type === 'expense' ? 'expense' : 'neutral';
  const each = splitInstallments(amount, form.installments)[0] ?? 0;

  return (
    <>
      <Sheet open={open} onClose={close} title={t.add.title}>
        <SegmentedControl options={TYPES} value={type} onChange={(v) => patch({ type: v, categoryId: '', method: 'pix_debit', installments: 1 })} />
        <div class="f-qa-amount" data-testid="qa-amount"><AmountDisplay cents={amount} tone={tone} big /></div>
        <Keypad valueCents={amount} onChange={(c) => patch({ amount: c })} />

        {type !== 'transfer' && (
          <Field label={t.add.category} id="qa-cat">
            <div class="f-cat-grid">
              {categories.map((c) => (
                <button
                  type="button" key={c.id} class={`f-cat${form.categoryId === c.id ? ' sel' : ''}`}
                  aria-pressed={form.categoryId === c.id} onClick={() => patch({ categoryId: c.id })}
                >
                  <span class="f-cat-icon" style={{ color: c.color }}><Icon name={c.icon} size={22} /></span>
                  <span class="f-cat-name">{c.name}</span>
                </button>
              ))}
            </div>
          </Field>
        )}

        {type === 'expense' && (
          <Field label={t.add.method} id="qa-method">
            <div class="f-chip-row">
              <Chip selected={form.method === 'pix_debit'} onClick={() => patch({ method: 'pix_debit', installments: 1 })}>{t.add.pix}</Chip>
              {card && <Chip selected={form.method === 'credit'} onClick={() => patch({ method: 'credit' })}>{t.add.credit}</Chip>}
              <Chip selected={form.method === 'cash'} onClick={() => patch({ method: 'cash', installments: 1 })}>{t.add.cash}</Chip>
            </div>
          </Field>
        )}

        {isCredit && (
          <Field label={t.add.installments} id="qa-inst">
            <div class="f-stepper">
              <button type="button" class="f-icon-btn" aria-label={t.add.decrease} disabled={form.installments <= 1} onClick={() => patch({ installments: Math.max(1, form.installments - 1) })}>−</button>
              <strong class="f-stepper-value">{form.installments}x</strong>
              <button type="button" class="f-icon-btn" aria-label={t.add.increase} disabled={form.installments >= 24} onClick={() => patch({ installments: Math.min(24, form.installments + 1) })}>+</button>
              <span class="f-stepper-preview">
                <span>{amount > 0 ? t.add.installmentCount(form.installments, formatBRL(each)) : '—'}</span>
                <small>{t.add.billOn(monthLabel(billMonthFor(form.date, card!)))}</small>
              </span>
            </div>
          </Field>
        )}

        {payAccounts.length > 1 && (
          <Field label={t.add.account} id="qa-pay">
            <select id="qa-pay" value={expenseAccountId} onChange={(e) => patch({ payAccountId: e.currentTarget.value })}>
              {payAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </Field>
        )}

        {type === 'transfer' ? (
          <>
            <Field label={t.add.from} id="qa-from">
              <select id="qa-from" value={form.accountId} onChange={(e) => patch({ accountId: e.currentTarget.value })}>
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </Field>
            <Field label={t.add.to} id="qa-to">
              <select id="qa-to" value={form.toAccountId} onChange={(e) => patch({ toAccountId: e.currentTarget.value })}>
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </Field>
          </>
        ) : type === 'income' && (
          <Field label={t.add.account} id="qa-acc">
            <select id="qa-acc" value={form.accountId} onChange={(e) => patch({ accountId: e.currentTarget.value })}>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </Field>
        )}

        <Field label={t.add.date} id="qa-date">
          <input id="qa-date" type="date" value={form.date} onChange={(e) => e.currentTarget.value && patch({ date: e.currentTarget.value })} />
        </Field>
        <Field label={t.add.description} id="qa-desc">
          <input id="qa-desc" type="text" maxLength={80} value={form.description} onInput={(e) => patch({ description: e.currentTarget.value })} />
        </Field>

        {error && <Banner tone="danger">{t.add.saveError}</Banner>}
        <div class="f-qa-save">
          <Button block disabled={!valid || saving} onClick={save}>{t.common.save}</Button>
        </div>
      </Sheet>
      {toast && <div class="f-toast"><Banner tone="success">{t.add.saved}</Banner></div>}
    </>
  );
}
