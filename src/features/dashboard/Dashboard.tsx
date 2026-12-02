import { useState } from 'preact/hooks';
import { AmountDisplay, Banner, Button, Card, Icon, ListItem, MonthPicker, ProgressBar } from '../../ui';
import { navigate } from '../../app/router';
import { skipRecurring } from '../../state/actions';
import { data, selectedMonth, today } from '../../state/store';
import { sortAccounts } from '../../state/selectors';
import { accountBalance, openBillTotal, safeToSpend } from '../../domain/cashflow';
import { billDueDate, billPaid, billStatus, billTotal } from '../../domain/bills';
import { budgetStatus, goalBalance, monthSummary } from '../../domain/stats';
import { pendingRecurring, recurringDate } from '../../domain/recurring';
import { formatMonthBR, formatShortBR } from '../../domain/dates';
import { formatBRL } from '../../domain/money';
import { ConfirmSheet, PaySheet, type ConfirmTarget, type PayTarget } from './ActionSheets';
import { t } from '../../i18n/pt-BR';
import './dashboard.css';

const DAY_MS = 86_400_000;
const T = t.dashboard;

export function Dashboard() {
  const [pay, setPay] = useState<PayTarget | null>(null);
  const [confirm, setConfirm] = useState<ConfirmTarget | null>(null);
  const [error, setError] = useState('');

  const d = data.value;
  const month = selectedMonth.value;
  const now = today.value;
  const txs = d.transactions;

  const sts = safeToSpend({ txs, recurring: d.recurring, cards: d.cards, month, today: now });
  const summary = monthSummary(txs, month);
  const pending = pendingRecurring(d.recurring, month, txs);
  const catName = (id: string) => d.categories.find((c) => c.id === id)?.name ?? T.uncategorized;
  const budgets = budgetStatus(d.budgets, txs, month).sort((a, b) => b.ratio - a.ratio).slice(0, 3);
  const { lastBackupAt, backupReminderDays } = d.settings;
  const backupDue = lastBackupAt === null || Date.now() - lastBackupAt > backupReminderDays * DAY_MS;

  const skip = async (id: string) => {
    setError('');
    try { await skipRecurring(id, month); } catch { setError(T.actionError); }
  };

  return (
    <div class="f-dash">
      <MonthPicker value={month} onChange={(m) => { selectedMonth.value = m; }} />

      {backupDue && (
        <Banner tone="warning" action={<Button variant="ghost" onClick={() => navigate('/mais/backup')}>{T.backupAction}</Button>}>
          {T.backupDue}
        </Banner>
      )}
      {error && <Banner tone="danger">{error}</Banner>}

      <section class="f-hero" data-testid="hero" aria-label={T.hero}>
        <span class="f-hero-label">{T.hero}</span>
        <AmountDisplay cents={sts.total} tone={sts.total > 0 ? 'income' : sts.total < 0 ? 'expense' : 'neutral'} big />
        <dl class="f-hero-lines">
          <div><dt>{T.received}</dt><dd>{formatBRL(sts.incomeReceived)}</dd></div>
          <div><dt>{T.expected}</dt><dd>{formatBRL(sts.expectedIncome)}</dd></div>
          <div><dt>{T.spent}</dt><dd>{sts.expenses > 0 ? '−' : ''}{formatBRL(sts.expenses)}</dd></div>
          <div><dt>{T.pendingLabel}</dt><dd>{sts.pendingExpenses > 0 ? '−' : ''}{formatBRL(sts.pendingExpenses)}</dd></div>
        </dl>
      </section>

      <Card title={T.incomeVsExpense}>
        <div class="f-split">
          <div><span class="f-muted">{T.income}</span><AmountDisplay cents={summary.income} tone="income" /></div>
          <div><span class="f-muted">{T.expenses}</span><AmountDisplay cents={summary.expenses} tone="expense" /></div>
          <div><span class="f-muted">{T.savings}</span><AmountDisplay cents={summary.savings} tone={summary.savings < 0 ? 'expense' : 'neutral'} /></div>
        </div>
      </Card>

      <Card title={T.accounts}>
        {sortAccounts(d.accounts).map((a) => (
          <ListItem key={a.id} icon={a.type === 'cash' ? 'wallet' : 'card'} title={a.name} right={<AmountDisplay cents={accountBalance(a, txs, now)} />} />
        ))}
      </Card>

      {d.cards.map((card) => {
        const total = billTotal(txs, card.id, month);
        const paid = billPaid(txs, card.id, month);
        const remaining = total - paid;
        const status = billStatus(txs, card, month, now);
        const open = openBillTotal(txs, card, now);
        return (
          <Card key={card.id} title={`${T.bill} · ${card.name}`}>
            <div class="f-bill">
              <div>
                <AmountDisplay cents={total} big />
                <span class="f-muted f-bill-due">{T.dueOn(formatShortBR(billDueDate(month, card)))}</span>
              </div>
              {total > 0 && <span class={`f-status f-status-${status}`}>{T.status[status]}</span>}
            </div>
            {paid > 0 && <p class="f-muted">{T.paidSoFar(formatBRL(paid))}</p>}
            {remaining > 0 && (
              <div class="f-bill-pay">
                <Button block onClick={() => setPay({ card, billMonth: month, remaining })}>{T.pay}</Button>
              </div>
            )}
            {open.billMonth !== month && (
              <ListItem
                icon="repeat"
                title={T.openBill(formatMonthBR(open.billMonth).split(' de ')[0])}
                subtitle={T.openBillHint}
                right={<AmountDisplay cents={open.total} />}
              />
            )}
          </Card>
        );
      })}

      {pending.length > 0 && (
        <Card title={T.pending}>
          {pending.map((r) => (
            <ListItem
              key={r.id}
              icon={d.categories.find((c) => c.id === r.categoryId)?.icon ?? 'repeat'}
              color={d.categories.find((c) => c.id === r.categoryId)?.color}
              title={r.description || catName(r.categoryId)}
              subtitle={formatShortBR(recurringDate(r, month))}
              right={
                <span class="f-pending-right">
                  <AmountDisplay cents={r.amount} tone={r.type === 'income' ? 'income' : 'expense'} />
                  <span class="f-pending-actions">
                    <Button variant="ghost" onClick={() => skip(r.id)}>{T.skip}</Button>
                    <Button onClick={() => setConfirm({ item: r, month, date: recurringDate(r, month) })}>{T.confirm}</Button>
                  </span>
                </span>
              }
            />
          ))}
        </Card>
      )}

      {budgets.length > 0 && (
        <Card title={T.budgets} action={<button type="button" class="f-icon-btn" aria-label={T.budgets} onClick={() => navigate('/mais/orcamentos')}><Icon name="chevron" size={20} /></button>}>
          {budgets.map((b) => (
            <div class="f-meter" key={b.categoryId}>
              <div class="f-meter-head"><strong>{catName(b.categoryId)}</strong><span class="f-muted">{T.budgetOf(formatBRL(b.spent), formatBRL(b.limit))}</span></div>
              <ProgressBar ratio={b.ratio} level={b.level === 'warning' ? 'warn' : b.level} />
            </div>
          ))}
        </Card>
      )}

      {d.goals.length > 0 && (
        <Card title={T.goals} action={<button type="button" class="f-icon-btn" aria-label={T.goals} onClick={() => navigate('/mais/metas')}><Icon name="chevron" size={20} /></button>}>
          {d.goals.map((g) => {
            const saved = goalBalance(g.id, d.goalContributions);
            return (
              <div class="f-meter" key={g.id}>
                <div class="f-meter-head"><strong>{g.name}</strong><span class="f-muted">{T.goalOf(formatBRL(saved), formatBRL(g.target))}</span></div>
                <ProgressBar ratio={g.target > 0 ? saved / g.target : 0} level="ok" />
              </div>
            );
          })}
        </Card>
      )}

      <PaySheet target={pay} today={now} onClose={() => setPay(null)} />
      <ConfirmSheet target={confirm} onClose={() => setConfirm(null)} />
    </div>
  );
}
