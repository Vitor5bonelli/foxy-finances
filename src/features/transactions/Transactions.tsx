import { useState } from 'preact/hooks';
import { AmountDisplay, Chip, EmptyState, ListItem, MonthPicker } from '../../ui';
import { data, selectedMonth, today } from '../../state/store';
import { sortCategories } from '../../state/selectors';
import { formatShortBR, ym } from '../../domain/dates';
import type { Method, Transaction, TxType } from '../../domain/types';
import { EditTransaction } from './EditTransaction';
import { t } from '../../i18n/pt-BR';
import './transactions.css';

const TYPES: { value: TxType | 'all'; label: string }[] = [
  { value: 'all', label: t.transactions.all },
  { value: 'expense', label: t.common.expense },
  { value: 'income', label: t.common.income },
  { value: 'transfer', label: t.common.transfer },
];
const METHODS: { value: Method | 'all'; label: string }[] = [
  { value: 'all', label: t.transactions.all },
  { value: 'pix_debit', label: t.transactions.pix },
  { value: 'credit', label: t.transactions.credit },
  { value: 'cash', label: t.transactions.cash },
];

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const shortMonth = (billMonth: string) => formatShortBR(`${billMonth}-01`).split(' de ')[1] ?? billMonth;
const signed = (tx: Transaction) => (tx.type === 'income' ? tx.amount : tx.type === 'expense' ? -tx.amount : 0);

export function Transactions() {
  const [type, setType] = useState<TxType | 'all'>('all');
  const [method, setMethod] = useState<Method | 'all'>('all');
  const [categoryId, setCategoryId] = useState('');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Transaction | null>(null);

  const d = data.value;
  const month = selectedMonth.value;
  const catName = (id?: string) => d.categories.find((c) => c.id === id)?.name ?? '';
  const accName = (id?: string) => d.accounts.find((a) => a.id === id)?.name ?? '';
  const q = norm(query.trim());

  const rows = d.transactions
    .filter((tx) => ym(tx.date) === month)
    .filter((tx) => (type === 'all' || tx.type === type) && (method === 'all' || tx.method === method) && (!categoryId || tx.categoryId === categoryId))
    .filter((tx) => !q || norm(`${tx.description ?? ''} ${catName(tx.categoryId)}`).includes(q))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);

  const days: { date: string; items: Transaction[]; total: number }[] = [];
  for (const tx of rows) {
    const last = days[days.length - 1];
    if (last && last.date === tx.date) { last.items.push(tx); last.total += signed(tx); }
    else days.push({ date: tx.date, items: [tx], total: signed(tx) });
  }

  const title = (tx: Transaction) => {
    if (tx.type === 'transfer') return tx.cardId ? t.transactions.billPayment : t.common.transfer;
    return tx.description || catName(tx.categoryId) || t.common.noData;
  };
  const subtitle = (tx: Transaction) => {
    if (tx.type === 'transfer') return tx.cardId ? accName(tx.accountId) : t.transactions.transferTo(accName(tx.accountId), accName(tx.toAccountId));
    return tx.description ? catName(tx.categoryId) : accName(tx.accountId) || undefined;
  };

  return (
    <div class="f-tx">
      <MonthPicker value={month} onChange={(m) => { selectedMonth.value = m; }} />
      <input class="f-tx-search" type="search" role="searchbox" placeholder={t.transactions.search} aria-label={t.transactions.search} value={query} onInput={(e) => setQuery(e.currentTarget.value)} />
      <div class="f-chip-row f-tx-chips">
        {TYPES.map((o) => <Chip key={o.value} selected={type === o.value} onClick={() => setType(o.value)}>{o.label}</Chip>)}
      </div>
      <div class="f-chip-row f-tx-chips">
        {METHODS.map((o) => <Chip key={o.value} selected={method === o.value} onClick={() => setMethod(o.value)}>{o.label}</Chip>)}
      </div>
      <select class="f-tx-cat" aria-label={t.transactions.category} value={categoryId} onChange={(e) => setCategoryId(e.currentTarget.value)}>
        <option value="">{t.transactions.category}: {t.transactions.all}</option>
        {(['expense', 'income'] as const).map((kind) => (
          <optgroup key={kind} label={kind === 'expense' ? t.categories.expenses : t.categories.incomes}>
            {sortCategories(d.categories.filter((c) => c.kind === kind)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </optgroup>
        ))}
      </select>

      {days.length === 0 && <EmptyState icon="list" text={d.transactions.some((tx) => ym(tx.date) === month) ? t.transactions.emptyFiltered : t.transactions.empty} />}

      {days.map((day) => (
        <section class="f-tx-day" key={day.date}>
          <h3 class="f-tx-day-head" data-testid="day-header">
            <span>{formatShortBR(day.date)}</span>
            <AmountDisplay cents={day.total} tone={day.total > 0 ? 'income' : 'neutral'} />
          </h3>
          <div class="f-tx-list">
            {day.items.map((tx) => {
              const cat = d.categories.find((c) => c.id === tx.categoryId);
              return (
                <ListItem
                  key={tx.id}
                  icon={tx.type === 'transfer' ? 'repeat' : cat?.icon ?? 'dots'}
                  color={cat?.color}
                  title={title(tx)}
                  subtitle={subtitle(tx)}
                  onClick={() => setEditing(tx)}
                  right={
                    <span class="f-tx-right">
                      <AmountDisplay cents={tx.type === 'expense' ? -tx.amount : tx.amount} tone={tx.type === 'income' ? 'income' : tx.type === 'expense' ? 'expense' : 'neutral'} />
                      <span class="f-tx-badges">
                        {tx.date > today.value && <span class="f-badge f-badge-warn">{t.transactions.scheduled}</span>}
                        {tx.installment && <span class="f-badge">{tx.installment.index}/{tx.installment.count}</span>}
                        {tx.method === 'credit' && tx.billMonth && <span class="f-badge">{t.transactions.billBadge(shortMonth(tx.billMonth))}</span>}
                      </span>
                    </span>
                  }
                />
              );
            })}
          </div>
        </section>
      ))}

      <EditTransaction tx={editing} onClose={() => setEditing(null)} />
    </div>
  );
}
