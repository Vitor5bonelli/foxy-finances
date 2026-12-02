import { describe, expect, it } from 'vitest';
import type { Budget, Goal, GoalContribution, Transaction } from './types';
import { averages, budgetStatus, categoryBreakdown, emergencyFundMonths, futureInstallments, goalBalance, monthSummary, monthlySeries, spendPace, topExpenses } from './stats';

let n = 0;
const ex = (amount: number, date: string, categoryId?: string, o: Partial<Transaction> = {}): Transaction =>
  ({ id: `t${++n}`, type: 'expense', amount, date, method: 'pix_debit', categoryId, createdAt: 0, ...o });
const inc = (amount: number, date: string): Transaction => ({ id: `t${++n}`, type: 'income', amount, date, createdAt: 0 });

describe('empty data', () => {
  it('returns zeros, no NaN', () => {
    expect(monthSummary([], '2026-12')).toEqual({ income: 0, expenses: 0, savings: 0, savingsRate: null });
    expect(categoryBreakdown([], '2026-12')).toEqual([]);
    expect(averages([], '2026-12', 3)).toEqual({ income: 0, expenses: 0 });
    expect(spendPace([], '2026-12', '2026-12-10')).toEqual({ perDay: 0, projected: 0 });
    expect(emergencyFundMonths([], [], [], '2026-12')).toBeNull();
    expect(budgetStatus([{ categoryId: 'a', monthlyLimit: 0 }], [], '2026-12')[0].ratio).toBe(0);
  });
});

describe('monthSummary / series / averages', () => {
  const txs = [inc(100000, '2026-12-01'), ex(40000, '2026-12-03', 'a'), inc(50000, '2026-11-01'), ex(10000, '2026-11-02', 'a'), ex(30000, '2026-10-02', 'a')];
  it('summary', () => {
    expect(monthSummary(txs, '2026-12')).toEqual({ income: 100000, expenses: 40000, savings: 60000, savingsRate: 0.6 });
  });
  it('series ascending', () => {
    const s = monthlySeries(txs, '2026-12', 3);
    expect(s.map((x) => x.month)).toEqual(['2026-10', '2026-11', '2026-12']);
    expect(s[1].expenses).toBe(10000);
  });
  it('averages exclude current, divide by months with history (earliest 2026-10 -> 2 months)', () => {
    expect(averages(txs, '2026-12', 3)).toEqual({ income: 25000, expenses: 20000 });
  });
  it('one month of history divides by 1; none gives zeros', () => {
    const one = [ex(30000, '2026-11-05')];
    expect(averages(one, '2026-12', 6)).toEqual({ income: 0, expenses: 30000 });
    expect(emergencyFundMonths([{ id: 'g', name: "r", target: 1, icon: "x", color: "#000", isEmergencyFund: true } as Goal], [{ id: 'c', goalId: 'g', amount: 60000, date: '2026-11-06' }], one, '2026-12')).toBe(2);
    expect(averages([ex(5, '2026-12-02')], '2026-12', 6)).toEqual({ income: 0, expenses: 0 });
  });
});

describe('categoryBreakdown', () => {
  it('sorts, shares, prev, uncategorised', () => {
    const txs = [ex(3000, '2026-12-01', 'a'), ex(1000, '2026-12-02', 'b'), ex(1000, '2026-12-02'), ex(2000, '2026-11-02', 'a')];
    const r = categoryBreakdown(txs, '2026-12');
    expect(r.map((x) => x.categoryId)).toEqual(['a', 'b', '']);
    expect(r[0]).toEqual({ categoryId: 'a', amount: 3000, share: 0.6, prevAmount: 2000 });
    expect(r[1].prevAmount).toBe(0);
  });
});

describe('spendPace / topExpenses', () => {
  const txs = [ex(10000, '2026-12-01'), ex(20000, '2026-12-02'), ex(5000, '2026-11-02')];
  it('current month uses day of today', () => {
    expect(spendPace(txs, '2026-12', '2026-12-10')).toEqual({ perDay: 3000, projected: 93000 });
  });
  it('past month uses full month', () => {
    expect(spendPace(txs, '2026-11', '2026-12-10')).toEqual({ perDay: Math.round(5000 / 30), projected: Math.round(5000 / 30) * 30 });
  });
  it('topExpenses', () => {
    expect(topExpenses(txs, '2026-12', 1).map((t) => t.amount)).toEqual([20000]);
  });
});

describe('futureInstallments', () => {
  it('groups by billMonth > after', () => {
    const i = (amount: number, billMonth: string, index: number) =>
      ex(amount, '2026-12-01', 'a', { method: 'credit', cardId: 'c', billMonth, installment: { groupId: 'g', index, count: 3, totalAmount: 3000 } });
    const txs = [i(1000, '2026-12', 1), i(1000, '2027-01', 2), i(1000, '2027-02', 3), i(500, '2027-01', 1), ex(900, '2027-01', 'a', { method: 'credit', cardId: 'c', billMonth: '2027-01' })];
    expect(futureInstallments(txs, '2026-12')).toEqual([{ month: '2027-01', amount: 1500 }, { month: '2027-02', amount: 1000 }]);
  });
});

describe('budgetStatus', () => {
  const b: Budget[] = [{ categoryId: 'a', monthlyLimit: 80000 }];
  it('levels', () => {
    const lv = (spent: number) => budgetStatus(b, [ex(spent, '2026-12-01', 'a')], '2026-12')[0];
    expect(lv(60000)).toMatchObject({ ratio: 0.75, level: 'ok', spent: 60000, limit: 80000 });
    expect(lv(64000).level).toBe('warning');
    expect(lv(80000).level).toBe('warning');
    expect(lv(90000).level).toBe('danger');
  });
});

describe('goals', () => {
  const goals: Goal[] = [
    { id: 'g1', name: 'Reserva', target: 1000000, icon: 'x', color: 'y', isEmergencyFund: true },
    { id: 'g2', name: 'Viagem', target: 1, icon: 'x', color: 'y', isEmergencyFund: false },
  ];
  const cs: GoalContribution[] = [
    { id: '1', goalId: 'g1', amount: 400000, date: '2026-01-01' },
    { id: '2', goalId: 'g1', amount: 200000, date: '2026-02-01' },
    { id: '3', goalId: 'g2', amount: 9, date: '2026-02-01' },
  ];
  it('goalBalance', () => expect(goalBalance('g1', cs)).toBe(600000));
  it('emergencyFundMonths', () => {
    const txs = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'].map((m) => ex(200000, `${m}-10`));
    expect(emergencyFundMonths(goals, cs, txs, '2026-12')).toBe(3);
  });
  it('null when no expenses or no emergency goals', () => {
    expect(emergencyFundMonths(goals, cs, [], '2026-12')).toBeNull();
    expect(emergencyFundMonths([goals[1]], cs, [ex(1, '2026-11-01')], '2026-12')).toBeNull();
  });
});
