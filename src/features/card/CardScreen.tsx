import { useState } from 'preact/hooks';
import { AmountDisplay, Banner, Button, Card, EmptyState, Field, ListItem, Sheet } from '../../ui';
import { PaySheet, type PayTarget } from '../dashboard/ActionSheets';
import { AmountSheet, DayStepper } from '../more/forms';
import { ScreenHeader } from '../more/ScreenHeader';
import { recalcOpenBills, upsertCard } from '../../state/actions';
import { data, today } from '../../state/store';
import { sortAccounts, sortCategories } from '../../state/selectors';
import { openBillTotal } from '../../domain/cashflow';
import { billDueDate, billPaid, billStatus, billTotal, listBillMonths } from '../../domain/bills';
import { formatBRL } from '../../domain/money';
import { formatMonthBR, formatShortBR } from '../../domain/dates';
import type { Cents, CreditCard, Transaction, YearMonth } from '../../domain/types';
import { t } from '../../i18n/pt-BR';
import '../more/more.css';

const T = t.card;
const monthName = (m: YearMonth) => formatMonthBR(m).split(' de ')[0];

/** Bill months to show: every month with items, plus the currently open one; latest first. */
export function billMonthsFor(txs: Transaction[], card: CreditCard, now: string): YearMonth[] {
  const set = new Set(listBillMonths(txs, card.id));
  set.add(openBillTotal(txs, card, now).billMonth);
  return [...set].sort().reverse();
}

function Status({ status }: { status: string }) {
  return <span class={`fm-status fm-status-${status}`}>{T.status[status]}</span>;
}

function BillDetail({ card, month, onClose, onPay }: { card: CreditCard; month: YearMonth | null; onClose: () => void; onPay: (m: YearMonth, remaining: Cents) => void }) {
  const d = data.value;
  const now = today.value;
  const body = () => {
    if (!month) return null;
    const total = billTotal(d.transactions, card.id, month);
    const paid = billPaid(d.transactions, card.id, month);
    const remaining = total - paid;
    const items = d.transactions.filter((x) => x.cardId === card.id && x.billMonth === month && x.type === 'expense' && x.method === 'credit');
    const groups = new Map<string, Transaction[]>();
    for (const it of items) groups.set(it.categoryId ?? '', [...(groups.get(it.categoryId ?? '') ?? []), it]);
    const cats = sortCategories(d.categories);
    const order = [...cats.map((c) => c.id), ''].filter((id) => groups.has(id));
    return (
      <>
        <div class="fm-row">
          <span>{T.dueOn(formatShortBR(billDueDate(month, card)))}</span>
          {total > 0 && <Status status={billStatus(d.transactions, card, month, now)} />}
        </div>
        <div class="fm-row"><span class="fm-row-label">{T.total}</span><AmountDisplay cents={total} /></div>
        {paid > 0 && <div class="fm-row"><span class="fm-row-label">{T.paid}</span><AmountDisplay cents={paid} tone="income" /></div>}
        {remaining > 0 && paid > 0 && <div class="fm-row"><span class="fm-row-label">{T.remaining}</span><AmountDisplay cents={remaining} tone="expense" /></div>}
        {order.length === 0 && <p class="fm-muted">{T.noItems}</p>}
        {order.map((id) => {
          const list = groups.get(id)!.sort((a, b) => a.date.localeCompare(b.date));
          const cat = d.categories.find((c) => c.id === id);
          return (
            <section key={id} aria-label={cat?.name ?? T.uncategorized}>
              <div class="fm-group-head">
                <span>{cat?.name ?? T.uncategorized}</span>
                <span>{formatBRL(list.reduce((s, x) => s + x.amount, 0))}</span>
              </div>
              {list.map((x) => (
                <ListItem
                  key={x.id}
                  icon={cat?.icon ?? 'dots'}
                  color={cat?.color}
                  title={x.description || cat?.name || T.uncategorized}
                  subtitle={`${formatShortBR(x.date)}${x.installment ? ` · ${x.installment.index}/${x.installment.count}` : ''}`}
                  right={<AmountDisplay cents={x.amount} />}
                />
              ))}
            </section>
          );
        })}
        {remaining > 0 && <div class="f-qa-save"><Button block onClick={() => onPay(month, remaining)}>{T.pay}</Button></div>}
      </>
    );
  };
  return (
    <Sheet open={!!month} onClose={onClose} title={month ? T.billOf(monthName(month)) : ''}>
      {body()}
    </Sheet>
  );
}

function CardSection({ card }: { card: CreditCard }) {
  const [detail, setDetail] = useState<YearMonth | null>(null);
  const [pay, setPay] = useState<PayTarget | null>(null);
  const [limitOpen, setLimitOpen] = useState(false);
  const [recalc, setRecalc] = useState<string | null>(null);
  const [error, setError] = useState('');
  const d = data.value;
  const now = today.value;
  const txs = d.transactions;
  const months = billMonthsFor(txs, card, now);
  const unpaid = months.reduce((s, m) => s + Math.max(0, billTotal(txs, card.id, m) - billPaid(txs, card.id, m)), 0);

  const save = async (patch: Partial<CreditCard>) => {
    setError('');
    try { await upsertCard({ ...card, ...patch }); } catch { setError(T.error); }
  };
  const runRecalc = async () => {
    setError('');
    try { setRecalc(T.recalcDone(await recalcOpenBills(card.id))); } catch { setError(T.error); }
  };

  return (
    <>
      {error && <Banner tone="danger">{error}</Banner>}
      {recalc && <Banner tone="success">{recalc}</Banner>}
      <Card title={`${T.settings} · ${card.name}`}>
        <div class="fm-row">
          <span class="fm-row-label">{T.closingDay}</span>
          <DayStepper value={card.closingDay} onChange={(n) => save({ closingDay: n })} downLabel={`${T.dayDown}: ${T.closingDay}`} upLabel={`${T.dayUp}: ${T.closingDay}`} />
        </div>
        <div class="fm-row">
          <span class="fm-row-label">{T.dueDay}</span>
          <DayStepper value={card.dueDay} onChange={(n) => save({ dueDay: n })} downLabel={`${T.dayDown}: ${T.dueDay}`} upLabel={`${T.dayUp}: ${T.dueDay}`} />
        </div>
        <button type="button" class="fm-row f-press" onClick={() => setLimitOpen(true)}>
          <span class="fm-row-label">{T.limit}</span>
          <span>{card.limit ? formatBRL(card.limit) : T.noLimit}</span>
        </button>
        <Field label={T.payFrom} id={`pf-${card.id}`}>
          <select id={`pf-${card.id}`} value={card.payFromAccountId} onChange={(e) => save({ payFromAccountId: e.currentTarget.value })}>
            {sortAccounts(d.accounts).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </Field>
        <Button variant="ghost" block onClick={runRecalc}>{T.recalc}</Button>
      </Card>

      {card.limit ? (
        <Card title={T.available}>
          <AmountDisplay cents={card.limit - unpaid} big tone={card.limit - unpaid < 0 ? 'expense' : 'neutral'} />
        </Card>
      ) : null}

      <Card title={T.bills}>
        {months.map((m) => {
          const total = billTotal(txs, card.id, m);
          return (
            <ListItem
              key={m}
              icon="card"
              title={T.billOf(monthName(m))}
              subtitle={T.dueOn(formatShortBR(billDueDate(m, card)))}
              right={<span class="fm-right"><AmountDisplay cents={total} />{total > 0 && <Status status={billStatus(txs, card, m, now)} />}</span>}
              onClick={() => setDetail(m)}
            />
          );
        })}
        {months.length === 0 && <p class="fm-muted">{T.noBills}</p>}
      </Card>

      <BillDetail
        card={card} month={detail} onClose={() => setDetail(null)}
        onPay={(m, remaining) => { setDetail(null); setPay({ card, billMonth: m, remaining }); }}
      />
      <PaySheet target={pay} today={now} onClose={() => setPay(null)} />
      <AmountSheet
        open={limitOpen} title={T.limit} hint={T.limitHint} errorText={T.error} initial={card.limit ?? 0} itemKey={card.id}
        onClose={() => setLimitOpen(false)}
        onSave={(c) => upsertCard({ ...card, limit: c > 0 ? c : undefined })}
      />
    </>
  );
}

export function CardScreen() {
  const cards = data.value.cards;
  return (
    <div class="fm-screen">
      <ScreenHeader title={T.title} />
      {cards.length === 0 ? <EmptyState icon="card" text={T.noCard} /> : cards.map((c) => <CardSection key={c.id} card={c} />)}
    </div>
  );
}
