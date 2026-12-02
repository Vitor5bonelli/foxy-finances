import { useState } from 'preact/hooks';
import { AmountDisplay, Banner, Button, Card, Field, ListItem, SegmentedControl, Sheet } from '../../ui';
import { AmountEntry } from '../more/forms';
import { ScreenHeader } from '../more/ScreenHeader';
import { openQuickAdd } from '../../app/router';
import { upsertAccount } from '../../state/actions';
import { data, today } from '../../state/store';
import { sortAccounts } from '../../state/selectors';
import { accountBalance } from '../../domain/cashflow';
import { MAX_CENTS, formatBRL } from '../../domain/money';
import { newId } from '../../domain/ids';
import type { Account } from '../../domain/types';
import { t } from '../../i18n/pt-BR';
import '../more/more.css';

const T = t.accounts;

function AccountForm({ account, onDone }: { account: Account | null; onDone: () => void }) {
  const [name, setName] = useState(account?.name ?? '');
  const [type, setType] = useState<Account['type']>(account?.type ?? 'bank');
  const [initial, setInitial] = useState(account?.initialBalance ?? 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const valid = name.trim() !== '' && initial >= 0 && initial <= MAX_CENTS;
  const go = async () => {
    if (!valid || busy) return;
    setBusy(true);
    setError('');
    try {
      await upsertAccount({ id: account?.id ?? newId(), name: name.trim(), type, initialBalance: initial });
      onDone();
    } catch { setError(T.error); setBusy(false); }
  };
  return (
    <>
      <Field label={T.name} id="acc-name">
        <input id="acc-name" type="text" value={name} maxLength={30} onInput={(e) => setName(e.currentTarget.value)} />
      </Field>
      {!account && (
        <Field label={T.type}>
          <SegmentedControl<Account['type']> value={type} onChange={setType} options={[{ value: 'bank', label: T.bank }, { value: 'cash', label: T.cash }]} />
        </Field>
      )}
      <Field label={T.initialBalance}><AmountEntry value={initial} onChange={setInitial} testId="acc-initial" /></Field>
      {error && <Banner tone="danger">{error}</Banner>}
      <div class="f-qa-save"><Button block disabled={!valid || busy} onClick={go}>{t.common.save}</Button></div>
    </>
  );
}

export function AccountsScreen() {
  const [form, setForm] = useState<{ account: Account | null } | null>(null);
  const d = data.value;
  const accounts = sortAccounts(d.accounts);
  return (
    <div class="fm-screen">
      <ScreenHeader title={T.title} />
      <div class="fm-actions">
        <Button onClick={() => setForm({ account: null })}>{T.add}</Button>
        {accounts.length >= 2 && <Button variant="ghost" onClick={() => openQuickAdd({ type: 'transfer' })}>{T.transfer}</Button>}
      </div>
      <Card>
        {accounts.map((a) => (
          <ListItem
            key={a.id}
            icon={a.type === 'cash' ? 'wallet' : 'card'}
            title={a.name}
            subtitle={T.initial(formatBRL(a.initialBalance))}
            right={<AmountDisplay cents={accountBalance(a, d.transactions, today.value)} />}
            onClick={() => setForm({ account: a })}
          />
        ))}
      </Card>
      <Sheet open={!!form} onClose={() => setForm(null)} title={form?.account ? T.editTitle : T.newTitle}>
        {form && <AccountForm key={form.account?.id ?? 'new'} account={form.account} onDone={() => setForm(null)} />}
      </Sheet>
    </div>
  );
}
