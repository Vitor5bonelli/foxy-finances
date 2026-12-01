import { useEffect, useState } from 'preact/hooks';
import { AmountDisplay, Banner, Button, ConfirmDialog, Field, Icon, Keypad, Sheet } from '../../ui';
import { deleteTransaction, updateTransaction } from '../../state/actions';
import { data } from '../../state/store';
import { sortCategories } from '../../state/selectors';
import { MAX_CENTS } from '../../domain/money';
import type { Cents, Transaction } from '../../domain/types';
import { t } from '../../i18n/pt-BR';

type Scope = 'one' | 'all';
type Ask = 'save' | 'delete' | null;

export function EditTransaction({ tx, onClose }: { tx: Transaction | null; onClose: () => void }) {
  const [amount, setAmount] = useState<Cents>(0);
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState('');
  const [error, setError] = useState('');
  const [ask, setAsk] = useState<Ask>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!tx) return;
    setAmount(tx.amount);
    setCategoryId(tx.categoryId ?? '');
    setDescription(tx.description ?? '');
    setDate(tx.date);
    setError('');
    setAsk(null);
    setConfirmDelete(false);
  }, [tx?.id]);

  if (!tx) return <Sheet open={false} onClose={onClose}>{null}</Sheet>;

  const isTransfer = tx.type === 'transfer';
  const categories = sortCategories(data.value.categories.filter((c) => c.kind === tx.type && (!c.archived || c.id === tx.categoryId)));
  const valid = amount > 0 && amount <= MAX_CENTS && !!date && (isTransfer || !!categoryId);
  const tone = tx.type === 'income' ? 'income' : tx.type === 'expense' ? 'expense' : 'neutral';

  const run = async (job: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await job();
      onClose();
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : t.transactions.saveError);
    } finally {
      setBusy(false);
      setAsk(null);
      setConfirmDelete(false);
    }
  };

  const save = (scope: Scope) => run(() => {
    const patch: Partial<Transaction> = { description: description.trim(), date };
    if (!isTransfer) patch.categoryId = categoryId;
    // "Todas": the action reads `amount` as the new group total, so scale the edited installment value.
    if (scope === 'all' && tx.installment) {
      if (amount !== tx.amount) patch.amount = amount * tx.installment.count;
    } else {
      patch.amount = amount;
    }
    return updateTransaction(tx.id, patch, scope);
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
            <p>{t.transactions.installmentAsk}</p>
            <div class="f-scope-actions">
              <Button variant="ghost" disabled={busy} onClick={() => choose('one')}>{t.transactions.onlyThis}</Button>
              <Button variant={ask === 'delete' ? 'danger' : 'primary'} disabled={busy} onClick={() => choose('all')}>{t.transactions.allInstallments}</Button>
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
