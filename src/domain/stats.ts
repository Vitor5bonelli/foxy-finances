import type { Budget, Cents, Goal, GoalContribution, ISODate, Transaction, YearMonth } from './types';
import { addMonths, dayOfMonth, daysInMonth, lastNMonths, ym } from './dates';
import { cashFlowExpenses, cashFlowMonth, sumAmounts } from './cashflow';

export interface MonthSummary { income: Cents; expenses: Cents; savings: Cents; savingsRate: number | null }

export function monthSummary(txs: Transaction[], month: YearMonth): MonthSummary {
  const income = sumAmounts(txs.filter((t) => t.type === 'income' && cashFlowMonth(t) === month));
  const expenses = sumAmounts(cashFlowExpenses(txs, month));
  const savings = income - expenses;
  return { income, expenses, savings, savingsRate: income > 0 ? savings / income : null };
}

export function categoryBreakdown(txs: Transaction[], month: YearMonth): { categoryId: string; amount: Cents; share: number; prevAmount: Cents }[] {
  const sumBy = (m: YearMonth) => {
    const map = new Map<string, Cents>();
    for (const t of cashFlowExpenses(txs, m)) {
      const k = t.categoryId ?? '';
      map.set(k, (map.get(k) ?? 0) + t.amount);
    }
    return map;
  };
  const cur = sumBy(month);
  const prev = sumBy(addMonths(month, -1));
  const total = [...cur.values()].reduce((s, v) => s + v, 0);
  return [...cur.entries()]
    .map(([categoryId, amount]) => ({ categoryId, amount, share: total > 0 ? amount / total : 0, prevAmount: prev.get(categoryId) ?? 0 }))
    .sort((a, b) => b.amount - a.amount);
}

export function monthlySeries(txs: Transaction[], end: YearMonth, n: number): ({ month: YearMonth } & MonthSummary)[] {
  return lastNMonths(end, n).map((month) => ({ month, ...monthSummary(txs, month) }));
}

export function averages(txs: Transaction[], current: YearMonth, n: number): { income: Cents; expenses: Cents } {
  const earliest = txs.reduce<YearMonth | null>((m, t) => (m === null || ym(t.date) < m ? ym(t.date) : m), null);
  let income = 0;
  let expenses = 0;
  let months = 0;
  for (let i = 1; i <= n; i++) {
    const month = addMonths(current, -i);
    if (earliest === null || month < earliest) continue;
    const s = monthSummary(txs, month);
    income += s.income;
    expenses += s.expenses;
    months++;
  }
  if (months === 0) return { income: 0, expenses: 0 };
  return { income: Math.round(income / months), expenses: Math.round(expenses / months) };
}

export function spendPace(txs: Transaction[], month: YearMonth, today: ISODate): { perDay: Cents; projected: Cents } {
  const days = daysInMonth(month);
  const elapsed = Math.max(1, month === ym(today) ? dayOfMonth(today) : days);
  const perDay = Math.round(sumAmounts(cashFlowExpenses(txs, month)) / elapsed);
  return { perDay, projected: perDay * days };
}

export function topExpenses(txs: Transaction[], month: YearMonth, n: number): Transaction[] {
  return [...cashFlowExpenses(txs, month)].sort((a, b) => b.amount - a.amount).slice(0, n);
}

export function futureInstallments(txs: Transaction[], after: YearMonth): { month: YearMonth; amount: Cents }[] {
  const map = new Map<YearMonth, Cents>();
  for (const t of txs) {
    if (t.type !== 'expense' || !t.installment || !t.billMonth || t.billMonth <= after) continue;
    map.set(t.billMonth, (map.get(t.billMonth) ?? 0) + t.amount);
  }
  return [...map.entries()].map(([month, amount]) => ({ month, amount })).sort((a, b) => a.month.localeCompare(b.month));
}

export type BudgetLevel = 'ok' | 'warning' | 'danger';

export function budgetStatus(budgets: Budget[], txs: Transaction[], month: YearMonth): { categoryId: string; limit: Cents; spent: Cents; ratio: number; level: BudgetLevel }[] {
  const expenses = cashFlowExpenses(txs, month);
  return budgets.map((b) => {
    const spent = sumAmounts(expenses.filter((t) => t.categoryId === b.categoryId));
    const ratio = b.monthlyLimit > 0 ? spent / b.monthlyLimit : 0;
    const level: BudgetLevel = ratio > 1 ? 'danger' : ratio >= 0.8 ? 'warning' : 'ok';
    return { categoryId: b.categoryId, limit: b.monthlyLimit, spent, ratio, level };
  });
}

export function goalBalance(goalId: string, contributions: GoalContribution[]): Cents {
  return contributions.reduce((s, c) => (c.goalId === goalId ? s + c.amount : s), 0);
}

export function emergencyFundMonths(goals: Goal[], contributions: GoalContribution[], txs: Transaction[], current: YearMonth): number | null {
  const funds = goals.filter((g) => g.isEmergencyFund);
  if (funds.length === 0) return null;
  const avg = averages(txs, current, 6).expenses;
  if (avg <= 0) return null;
  const balance = funds.reduce((s, g) => s + goalBalance(g.id, contributions), 0);
  return balance / avg;
}
