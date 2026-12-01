import type { Account, Cents, CreditCard, ISODate, Recurring, Transaction, YearMonth } from './types';
import { ym } from './dates';
import { billMonthFor, billTotal } from './bills';
import { pendingRecurring, recurringDate } from './recurring';

/** Month in which a transaction counts on a cash-flow basis; null for transfers. */
export function cashFlowMonth(tx: Transaction): YearMonth | null {
  if (tx.type === 'transfer') return null;
  if (tx.type === 'expense' && tx.method === 'credit' && tx.billMonth) return tx.billMonth;
  return ym(tx.date);
}

export function cashFlowExpenses(txs: Transaction[], month: YearMonth): Transaction[] {
  return txs.filter((t) => t.type === 'expense' && cashFlowMonth(t) === month);
}

export function sumAmounts(txs: Transaction[]): Cents {
  return txs.reduce((s, t) => s + t.amount, 0);
}

export interface SafeToSpend {
  total: Cents;
  incomeReceived: Cents;
  expectedIncome: Cents;
  expenses: Cents;
  pendingExpenses: Cents;
}

export function safeToSpend(a: { txs: Transaction[]; recurring: Recurring[]; cards: CreditCard[]; month: YearMonth; today: ISODate }): SafeToSpend {
  const { txs, recurring, cards, month, today } = a;
  const incomeReceived = sumAmounts(txs.filter((t) => t.type === 'income' && ym(t.date) === month && t.date <= today));
  const pending = pendingRecurring(recurring, month, txs);
  const expectedIncome = pending.filter((r) => r.type === 'income' && r.expected).reduce((s, r) => s + r.amount, 0);
  const expenses = sumAmounts(cashFlowExpenses(txs, month));
  const pendingExpenses = pending
    .filter((r) => {
      if (r.type !== 'expense') return false;
      if (r.method !== 'credit') return true;
      const card = cards.find((c) => c.id === r.cardId);
      return !!card && billMonthFor(recurringDate(r, month), card) === month;
    })
    .reduce((s, r) => s + r.amount, 0);
  return { total: incomeReceived + expectedIncome - expenses - pendingExpenses, incomeReceived, expectedIncome, expenses, pendingExpenses };
}

export function accountBalance(account: Account, txs: Transaction[], asOf: ISODate): Cents {
  let bal = account.initialBalance;
  for (const t of txs) {
    if (t.date > asOf) continue;
    if (t.type === 'income' && t.accountId === account.id) bal += t.amount;
    else if (t.type === 'expense' && t.method !== 'credit' && t.accountId === account.id) bal -= t.amount;
    else if (t.type === 'transfer') {
      if (t.accountId === account.id) bal -= t.amount;
      if (t.toAccountId === account.id) bal += t.amount;
    }
  }
  return bal;
}

export function openBillTotal(txs: Transaction[], card: CreditCard, today: ISODate): { billMonth: YearMonth; total: Cents } {
  const billMonth = billMonthFor(today, card);
  return { billMonth, total: billTotal(txs, card.id, billMonth) };
}
