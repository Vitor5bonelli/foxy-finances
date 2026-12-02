import { useState } from 'preact/hooks';
import { AmountDisplay, Banner, Button, Card, Chip, ConfirmDialog, EmptyState, Field, ListItem, SegmentedControl, Sheet, Icon } from '../../ui';
import { AmountEntry, DayStepper } from '../more/forms';
import { ScreenHeader } from '../more/ScreenHeader';
import { deleteRecurring, upsertRecurring } from '../../state/actions';
import { data } from '../../state/store';
import { sortAccounts, sortCategories } from '../../state/selectors';
import { MAX_CENTS } from '../../domain/money';
import { newId } from '../../domain/ids';
import type { Method, Recurring } from '../../domain/types';
import { t } from '../../i18n/pt-BR';
import '../more/more.css';

const T = t.recurring;
type Kind = 'expense' | 'income';

const METHOD_LABEL: Record<Method, string> = { pix_debit: T.pix, credit: T.credit, cash: T.cash };

function RecurringForm({ item, onDone, onRemove }: { item: Recurring | null; onDone: () => void; onRemove: () => void }) {
  const d = data.value;
  const accounts = sortAccounts(d.accounts);
  const [type, setType] = useState<Kind>(item?.type ?? 'expense');
  const [amount, setAmount] = useState(item?.amount ?? 0);
  const [categoryId, setCategoryId] = useState(item?.categoryId ?? '');
  const [method, setMethod] = useState<Method>(item?.method ?? 'pix_debit');
  const [accountId, setAccountId] = useState(item?.accountId ?? accounts[0]?.id ?? '');
  const [cardId, setCardId] = useState(item?.cardId ?? d.cards[0]?.id ?? '');
  const [day, setDay] = useState(item?.dayOfMonth ?? 1);
  const [description, setDescription] = useState(item?.description ?? '');
  const [expected, setExpected] = useState(item?.expected ?? false);
  const [active, setActive] = useState(item?.active ?? true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const isIncome = type === 'income';
  const isCredit = !isIncome && method === 'credit';
  const cats = sortCategories(d.categories.filter((c) => !c.archived && c.kind === type));
  const accountList = isIncome ? accounts : accounts.filter((a) => a.type === (method === 'cash' ? 'cash' : 'bank'));
  const accountValue = accountList.some((a) => a.id === accountId) ? accountId : accountList[0]?.id ?? '';
  const cardMissing = isCredit && !d.cards.some((c) => c.id === cardId);
  const valid = amount > 0 && amount <= MAX_CENTS && categoryId !== '' && day >= 1 && day <= 31 && !cardMissing && (isCredit || accountValue !== '');

  const changeType = (next: Kind) => {
    setType(next);
    setCategoryId('');
    if (next === 'income') { setMethod('pix_debit'); } else { setExpected(false); }
  };

  const go = async () => {
    if (!valid || busy) return;
    setBusy(true);
    setError('');
    const account = accounts.find((a) => a.id === accountValue);
    const finalMethod: Method = isIncome ? (account?.type === 'cash' ? 'cash' : 'pix_debit') : method;
    try {
      await upsertRecurring({
        id: item?.id ?? newId(), type, amount, categoryId, method: finalMethod,
        accountId: isCredit ? undefined : accountValue, cardId: isCredit ? cardId : undefined,
        dayOfMonth: day, description: description.trim(), active, expected: isIncome && expected, skipped: item?.skipped ?? [],
      });
      onDone();
    } catch { setError(T.error); setBusy(false); }
  };

  return (
    <>
      <SegmentedControl<Kind> value={type} onChange={changeType} options={[{ value: 'expense', label: t.common.expense }, { value: 'income', label: t.common.income }]} />
      <Field label={T.amount}><AmountEntry value={amount} onChange={setAmount} testId="rec-amount" /></Field>
      <Field label={T.category}>
        <div class="f-cat-grid">
          {cats.map((c) => (
            <button type="button" key={c.id} class={`f-cat${c.id === categoryId ? ' sel' : ''}`} aria-pressed={c.id === categoryId} onClick={() => setCategoryId(c.id)}>
              <span style={{ color: c.color }}><Icon name={c.icon} size={24} /></span>
              <span class="f-cat-name">{c.name}</span>
            </button>
          ))}
        </div>
      </Field>
      {!isIncome && (
        <Field label={T.method}>
          <div class="f-chip-row">
            {(['pix_debit', 'credit', 'cash'] as Method[]).map((m) => (
              <Chip key={m} selected={method === m} onClick={() => setMethod(m)}>{METHOD_LABEL[m]}</Chip>
            ))}
          </div>
        </Field>
      )}
      {isCredit ? (
        d.cards.length === 0 ? <p class="fm-error">{T.noCard}</p> : (
          <Field label={T.card} id="rec-card">
            <select id="rec-card" value={cardId} onChange={(e) => setCardId(e.currentTarget.value)}>
              {d.cards.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
        )
      ) : (
        <Field label={T.account} id="rec-account">
          <select id="rec-account" value={accountValue} onChange={(e) => setAccountId(e.currentTarget.value)}>
            {accountList.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </Field>
      )}
      <Field label={T.dayField}>
        <DayStepper value={day} onChange={setDay} downLabel={T.dayDown} upLabel={T.dayUp} />
      </Field>
      <Field label={T.description} id="rec-desc">
        <input id="rec-desc" type="text" value={description} maxLength={60} onInput={(e) => setDescription(e.currentTarget.value)} />
      </Field>
      {isIncome && (
        <label class="fm-check"><input type="checkbox" checked={expected} onChange={(e) => setExpected(e.currentTarget.checked)} />{T.expected}</label>
      )}
      <label class="fm-check"><input type="checkbox" checked={active} onChange={(e) => setActive(e.currentTarget.checked)} />{T.active}</label>
      {error && <Banner tone="danger">{error}</Banner>}
      <div class="fm-form-actions">
        <Button block disabled={!valid || busy} onClick={go}>{t.common.save}</Button>
        {item && <Button block variant="danger" onClick={onRemove}>{t.common.delete}</Button>}
      </div>
    </>
  );
}

export function RecurringScreen() {
  const [form, setForm] = useState<{ item: Recurring | null } | null>(null);
  const [removing, setRemoving] = useState<Recurring | null>(null);
  const [error, setError] = useState('');
  const d = data.value;
  const list = [...d.recurring].sort((a, b) => a.dayOfMonth - b.dayOfMonth || a.description.localeCompare(b.description, 'pt-BR'));

  const remove = async () => {
    if (!removing) return;
    const r = removing;
    setRemoving(null);
    try { await deleteRecurring(r.id); setForm(null); } catch { setError(T.error); }
  };

  return (
    <div class="fm-screen">
      <ScreenHeader title={T.title} />
      {error && <Banner tone="danger">{error}</Banner>}
      <div class="fm-actions"><Button block onClick={() => setForm({ item: null })}>{T.add}</Button></div>
      {list.length === 0 ? <EmptyState icon="repeat" text={T.empty} /> : (
        <Card>
          {list.map((r) => {
            const cat = d.categories.find((c) => c.id === r.categoryId);
            const parts = [T.day(r.dayOfMonth), METHOD_LABEL[r.method], r.expected ? T.expectedTag : '', r.active ? '' : T.inactive].filter(Boolean);
            return (
              <ListItem
                key={r.id}
                icon={cat?.icon ?? 'repeat'} color={cat?.color}
                title={r.description || cat?.name || '—'}
                subtitle={parts.join(' · ')}
                right={<AmountDisplay cents={r.amount} tone={r.type === 'income' ? 'income' : 'expense'} />}
                onClick={() => setForm({ item: r })}
              />
            );
          })}
        </Card>
      )}
      <Sheet open={!!form} onClose={() => setForm(null)} title={form?.item ? T.editTitle : T.newTitle}>
        {form && <RecurringForm key={form.item?.id ?? 'new'} item={form.item} onDone={() => setForm(null)} onRemove={() => form.item && setRemoving(form.item)} />}
      </Sheet>
      <ConfirmDialog open={!!removing} text={T.removeConfirm} confirmLabel={t.common.delete} onConfirm={remove} onCancel={() => setRemoving(null)} />
    </div>
  );
}
