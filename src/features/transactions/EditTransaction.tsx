import { useState } from 'preact/hooks';
import { AmountDisplay, Banner, Button, ConfirmDialog, Field, Icon, Keypad, Sheet } from '../../ui';
import { deleteTransaction, updateTransaction } from '../../state/actions';
import { data, today } from '../../state/store';
import { sortCategories } from '../../state/selectors';
import { billStatus } from '../../domain/bills';
import { MAX_CENTS, isValidAmount } from '../../domain/money';
import type { Cents, Transaction } from '../../domain/types';
import { t } from '../../i18n/pt-BR';

type Scope = 'one' | 'all';
type Ask = 'save' | 'delete' | null;

/** Closed sheet when nothing is selected; otherwise a form keyed by transaction so state starts from the data. */
export function EditTransaction({ tx, onClose }: { tx: Transaction | null; onClose: () => void }) {
  if (!tx) return <Sheet open={false} onClose={onClose}>{null}</Sheet>;
  return <EditForm key={tx.id} tx={tx} onClose={onClose} />;
}

/** Installments of the group whose bill is already paid (kept untouched by a group edit). */
function paidInGroup(tx: Transaction): { paidSum: Cents; unpaid: number; selfPaid: boolean } {
  const d = data.value;
  const card = d.cards.find((c) => c.id === tx.cardId);
  const group = d.transactions.filter((x) => x.installment?.groupId === tx.installment?.groupId);
  const isPaid = (x: Transaction) => !!card && !!x.billMonth && billStatus(d.transactions, card, x.billMonth, today.value) === 'paga';
  const paid = group.filter(isPaid);
  return { paidSum: paid.reduce((s, x) => s + x.amount, 0), unpaid: group.length - paid.length, selfPaid: isPaid(tx) };
}

function EditForm({ tx, onClose }: { tx: Transaction; onClose: () => void }) {
  const [amount, setAmount] = useState<Cents>(tx.amount);
  const [categoryId, setCategoryId] = useState(tx.categoryId ?? '');
  const [description, setDescription] = useState(tx.description ?? '');
  const [date, setDate] = useState(tx.date);
  const [error, setError] = useState('');
  const [ask, setAsk] = useState<Ask>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const isTransfer = tx.type === 'transfer';
  const categories = sortCategories(data.value.categories.filter((c) => c.kind === tx.type && (!c.archived || c.id === tx.categoryId)));
  const valid = isValidAmount(amount) && !!date && (isTransfer || !!categoryId);
  const tone = tx.type === 'income' ? 'income' : tx.type === 'expense' ? 'expense' : 'neutral';
  const amountChanged = amount !== tx.amount;
  const blockAll = ask === 'save' && !!tx.installment && amountChanged && paidInGroup(tx).selfPaid;

  const run = async (job: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await job();
      onClose();
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : t.transactions.saveError);
      setBusy(false);
      setAsk(null);
      setConfirmDelete(false);
    }
  };

  const save = (scope: Scope) => run(async () => {
    const patch: Partial<Transaction> = { description: description.trim() };
    if (!isTransfer) patch.categoryId = categoryId;
    if (scope === 'all' && tx.installment) {
      // The action reads `amount` as the new group total: paid installments stay, every open one gets `amount`.
      if (amountChanged) {
        const { paidSum, unpaid } = paidInGroup(tx);
        const total = paidSum + amount * unpaid;
        if (total > MAX_CENTS) throw new Error(t.transactions.totalTooBig);
        patch.amount = total;
      }
    } else {
      patch.amount = amount;
      patch.date = date;
    }
    await updateTransaction(tx.id, patch, scope);
  });
  const remove = (scope: Scope) => run(() => deleteTransaction(tx.id, scope));

  const onSave = () => (tx.installment ? setAsk('save') : void save('one'));
  const onDelete = () => (tx.installment ? setAsk('delete') : setConfirmDelete(true));
  const choose = (scope: Scope) => (ask === 'save' ? save(scope) : remove(scope));

  return (
    <>
      <Sheet open onClose={onClose} title={t.transactions.edit}>
        <div class="f-qa-amount"><AmountDisplay cents={amount} tone={tone} big /></div>
        <Keypad valueCents={amount} onChange={setAmount} />

        {!isTransfer && (
          <Field label={t.transactions.category} id="et-cat">
            <div class="f-cat-grid">
              {categories.map((c) => (
                <button type="button" key={c.id} class={`f-cat${categoryId === c.id ? ' sel' : ''}`} aria-pressed={categoryId === c.id} onClick={() => setCategoryId(c.id)}>
                  <span class="f-cat-icon" style={{ color: c.color }}><Icon name={c.icon} size={22} /></span>
                  <span class="f-cat-name">{c.name}</span>
                </button>
              ))}
            </div>
          </Field>
        )}
        <Field label={t.transactions.date} id="et-date">
          <input id="et-date" type="date" value={date} onChange={(e) => e.currentTarget.value && setDate(e.currentTarget.value)} />
        </Field>
        <Field label={t.transactions.description} id="et-desc">
          <input id="et-desc" type="text" maxLength={80} value={description} onInput={(e) => setDescription(e.currentTarget.value)} />
        </Field>

        {error && <Banner tone="danger">{error}</Banner>}
        {ask ? (
          <div class="f-scope">
            <p>{ask === 'save' ? t.transactions.installmentSaveAsk : t.transactions.installmentDeleteAsk}</p>
            {blockAll && <p class="f-muted">{t.transactions.paidAllBlocked}</p>}
            <div class="f-scope-actions">
              <Button variant="ghost" disabled={busy} onClick={() => choose('one')}>{t.transactions.onlyThis}</Button>
              <Button variant={ask === 'delete' ? 'danger' : 'primary'} disabled={busy || blockAll} onClick={() => choose('all')}>{t.transactions.allInstallments}</Button>
              <Button variant="ghost" onClick={() => setAsk(null)}>{t.common.cancel}</Button>
            </div>
          </div>
        ) : (
          <div class="f-qa-save f-edit-actions">
            <Button variant="ghost" onClick={onDelete}>{t.transactions.remove}</Button>
            <Button disabled={!valid || busy} onClick={onSave}>{t.common.save}</Button>
          </div>
        )}
      </Sheet>
      <ConfirmDialog open={confirmDelete} text={t.transactions.deleteConfirm} confirmLabel={t.transactions.remove} onConfirm={() => remove('one')} onCancel={() => setConfirmDelete(false)} />
    </>
  );
}
