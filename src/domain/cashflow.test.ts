import { describe, expect, it } from 'vitest';
import type { Account, CreditCard, Recurring, Transaction } from './types';
import { accountBalance, cashFlowExpenses, cashFlowMonth, openBillTotal, safeToSpend, sumAmounts } from './cashflow';

const card: CreditCard = { id: 'c1', name: 'Nu', closingDay: 3, dueDay: 10, payFromAccountId: 'a1' };
let n = 0;
const tx = (o: Partial<Transaction>): Transaction => ({ id: `t${++n}`, type: 'expense', amount: 0, date: '2026-12-01', createdAt: 0, ...o });
const salary: Recurring = { id: 'r1', type: 'income', amount: 300000, categoryId: 'sal', method: 'pix_debit', accountId: 'a1', dayOfMonth: 5, description: 'Salário', active: true, expected: true, skipped: [] };
const rent: Recurring = { id: 'r2', type: 'expense', amount: 100000, categoryId: 'rent', method: 'pix_debit', accountId: 'a1', dayOfMonth: 10, description: 'Aluguel', active: true, expected: false, skipped: [] };

const base = (): Transaction[] => [
  tx({ type: 'income', amount: 80000, date: '2026-12-01', method: 'pix_debit', accountId: 'a1' }),
  tx({ amount: 60000, date: '2026-12-01', method: 'pix_debit', accountId: 'a1' }),
  tx({ amount: 50000, date: '2026-11-20', method: 'credit', cardId: 'c1', billMonth: '2026-12' }),
  tx({ amount: 40000, date: '2026-11-25', method: 'credit', cardId: 'c1', billMonth: '2026-12' }),
];
const args = (txs: Transaction[]) => ({ txs, recurring: [salary, rent], cards: [card], month: '2026-12', today: '2026-12-02' });

describe('cashFlowMonth', () => {
  it('maps tx types', () => {
    expect(cashFlowMonth(tx({ method: 'credit', date: '2026-12-05', billMonth: '2027-01' }))).toBe('2027-01');
    expect(cashFlowMonth(tx({ method: 'pix_debit', date: '2026-12-05' }))).toBe('2026-12');
    expect(cashFlowMonth(tx({ type: 'income', date: '2026-11-30' }))).toBe('2026-11');
    expect(cashFlowMonth(tx({ type: 'transfer' }))).toBeNull();
  });
  it('cashFlowExpenses and sumAmounts', () => {
    const e = cashFlowExpenses(base(), '2026-12');
    expect(e).toHaveLength(3);
    expect(sumAmounts(e)).toBe(150000);
  });
});

describe('safeToSpend', () => {
  it('spec worked example', () => {
    const r = safeToSpend(args(base()));
    expect(r).toEqual({ total: 130000, incomeReceived: 80000, expectedIncome: 300000, expenses: 150000, pendingExpenses: 100000 });
  });
  it('confirmed salary replaces expected', () => {
    const txs = [...base(), tx({ type: 'income', amount: 310000, date: '2026-12-01', recurringId: 'r1', method: 'pix_debit', accountId: 'a1' })];
    const r = safeToSpend(args(txs));
    expect(r.expectedIncome).toBe(0);
    expect(r.incomeReceived).toBe(390000);
  });
  it('bill payment transfer is not an expense', () => {
    const txs = [...base(), tx({ type: 'transfer', amount: 90000, accountId: 'a1', cardId: 'c1', billMonth: '2026-12' })];
    expect(safeToSpend(args(txs)).expenses).toBe(150000);
  });
  it('credit purchase going to next bill is excluded but in open bill', () => {
    const txs = [...base(), tx({ amount: 7000, date: '2026-12-05', method: 'credit', cardId: 'c1', billMonth: '2027-01' })];
    expect(safeToSpend(args(txs)).expenses).toBe(150000);
    expect(openBillTotal(txs, card, '2026-12-05')).toEqual({ billMonth: '2027-01', total: 7000 });
  });
  it('pending credit recurring counts only in its bill month', () => {
    const netflix: Recurring = { ...rent, id: 'r3', amount: 5000, method: 'credit', cardId: 'c1', dayOfMonth: 5 };
    const a = { ...args(base()), recurring: [netflix] };
    expect(safeToSpend(a).pendingExpenses).toBe(0); // day 5 -> bill 2027-01
    const b = { ...a, recurring: [{ ...netflix, dayOfMonth: 1 }] };
    expect(safeToSpend(b).pendingExpenses).toBe(5000); // day 1 -> bill 2026-12
  });
  it('empty data has no NaN', () => {
    const r = safeToSpend({ txs: [], recurring: [], cards: [], month: '2026-12', today: '2026-12-02' });
    expect(r).toEqual({ total: 0, incomeReceived: 0, expectedIncome: 0, expenses: 0, pendingExpenses: 0 });
  });
});

describe('accountBalance', () => {
  const acc: Account = { id: 'a1', name: 'Nu', type: 'bank', initialBalance: 100000 };
  it('counts only txs up to asOf', () => {
    const txs = [
      tx({ type: 'income', amount: 50000, date: '2026-12-01', method: 'pix_debit', accountId: 'a1' }),
      tx({ amount: 20000, date: '2026-12-01', method: 'pix_debit', accountId: 'a1' }),
      tx({ type: 'transfer', amount: 30000, date: '2026-12-01', accountId: 'a1', cardId: 'c1', billMonth: '2026-12' }),
      tx({ amount: 99999, date: '2026-12-20', method: 'pix_debit', accountId: 'a1' }),
      tx({ amount: 5000, date: '2026-12-01', method: 'credit', cardId: 'c1', billMonth: '2027-01' }),
    ];
    expect(accountBalance(acc, txs, '2026-12-02')).toBe(100000);
  });
  it('handles incoming transfers and cash', () => {
    const txs = [
      tx({ type: 'transfer', amount: 1000, accountId: 'a2', toAccountId: 'a1' }),
      tx({ amount: 300, method: 'cash', accountId: 'a1' }),
    ];
    expect(accountBalance(acc, txs, '2026-12-02')).toBe(100700);
  });
});
