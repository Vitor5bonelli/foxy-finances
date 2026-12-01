import type {
  Account, AppData, Budget, Cents, Category, CreditCard, Goal, GoalContribution, ISODate, Method, Recurring, Settings, Transaction, YearMonth,
} from '../domain/types';
import { addMonths } from '../domain/dates';
import { billMonthFor, billStatus } from '../domain/bills';
import { createCreditPurchase, regenerateGroup } from '../domain/installments';
import { confirmRecurring } from '../domain/recurring';
import { parseBackup, type ParseResult } from '../domain/backup';
import { newId } from '../domain/ids';
import { createSeedData } from '../storage/seed';
import { put, putMany, remove, removeMany, replaceAll, saveSettings } from '../storage/db';
import { data, today } from './store';

export interface ExpenseInput {
  amount: Cents; date: ISODate; categoryId: string; description?: string; method: Method;
  accountId?: string; cardId?: string; installments?: number;
}

// Persist first, then publish to the UI, so a DB failure never leaves unsaved data on screen.
async function commit(next: AppData, persist: () => Promise<void>): Promise<void> {
  await persist();
  data.value = next;
}

/** Add `puts` (replacing by id) and drop `removeIds` from the transactions list, persisting both. */
async function commitTx(puts: Transaction[], removeIds: string[] = []): Promise<void> {
  const d = data.value;
  const gone = new Set(removeIds);
  const byId = new Map(puts.map((t) => [t.id, t]));
  const kept = d.transactions.filter((t) => !gone.has(t.id)).map((t) => byId.get(t.id) ?? t);
  const existing = new Set(d.transactions.map((t) => t.id));
  const next = [...kept, ...puts.filter((t) => !existing.has(t.id))];
  await commit({ ...d, transactions: next }, async () => {
    if (puts.length) await putMany('transactions', puts);
    if (removeIds.length) await removeMany('transactions', removeIds);
  });
}

function upsertBy<T>(list: T[], item: T, same: (a: T) => boolean): T[] {
  return list.some(same) ? list.map((x) => (same(x) ? item : x)) : [...list, item];
}

function findCard(id: string | undefined): CreditCard {
  const card = data.value.cards.find((c) => c.id === id);
  if (!card) throw new Error('Cartão não encontrado.');
  return card;
}

export async function addExpense(i: ExpenseInput): Promise<void> {
  const d = data.value;
  if (i.method === 'credit') {
    const card = findCard(i.cardId);
    const txs = createCreditPurchase(
      { amount: i.amount, count: i.installments ?? 1, date: i.date, categoryId: i.categoryId, description: i.description, cardId: card.id },
      card, newId, Date.now(),
    );
    return commitTx(txs);
  }
  const accountId = i.accountId ?? d.accounts.find((a) => a.type === (i.method === 'cash' ? 'cash' : 'bank'))?.id;
  await commitTx([{
    id: newId(), type: 'expense', amount: i.amount, date: i.date, categoryId: i.categoryId, description: i.description,
    method: i.method, accountId, createdAt: Date.now(),
  }]);
}

export async function addIncome(i: { amount: Cents; date: ISODate; categoryId: string; accountId: string; description?: string; recurringId?: string }): Promise<void> {
  const account = data.value.accounts.find((a) => a.id === i.accountId);
  await commitTx([{
    id: newId(), type: 'income', amount: i.amount, date: i.date, categoryId: i.categoryId, description: i.description,
    method: account?.type === 'cash' ? 'cash' : 'pix_debit', accountId: i.accountId, recurringId: i.recurringId, createdAt: Date.now(),
  }]);
}

export async function addTransfer(i: { amount: Cents; date: ISODate; accountId: string; toAccountId: string; description?: string }): Promise<void> {
  await commitTx([{
    id: newId(), type: 'transfer', amount: i.amount, date: i.date, description: i.description,
    accountId: i.accountId, toAccountId: i.toAccountId, createdAt: Date.now(),
  }]);
}

export async function payBill(cardId: string, billMonth: YearMonth, amount: Cents, date: ISODate): Promise<void> {
  const card = findCard(cardId);
  await commitTx([{
    id: newId(), type: 'transfer', amount, date, accountId: card.payFromAccountId, cardId, billMonth, createdAt: Date.now(),
  }]);
}

const groupOf = (txs: Transaction[], groupId: string) => txs.filter((t) => t.installment?.groupId === groupId);

/** Rebuilds a group for a new total/count. `patched` is the group with any field edits already applied. */
function planGroupUpdate(patched: Transaction[], newTotal: Cents, newCount: number): { puts: Transaction[]; removeIds: string[] } {
  const all = data.value.transactions;
  const card = findCard(patched[0].cardId);
  const isPaid = (bm: YearMonth) => billStatus(all, card, bm, today.value) === 'paga';
  const kept = patched.filter((t) => t.billMonth !== undefined && isPaid(t.billMonth));
  const keptSum = kept.reduce((s, t) => s + t.amount, 0);
  if (newCount <= kept.length) throw new Error('O número de parcelas deve ser maior que as parcelas já pagas.');
  if (newTotal <= keptSum) throw new Error('O valor total deve ser maior que o já pago nas parcelas.');
  const { removeIds, add } = regenerateGroup(patched, newTotal, newCount, card, isPaid, newId, Date.now());
  const keptPatched = kept.map((t) => ({ ...t, installment: { ...t.installment!, count: newCount, totalAmount: newTotal } }));
  return { puts: [...keptPatched, ...add], removeIds };
}

export async function updateInstallmentGroup(groupId: string, newTotal: Cents, newCount: number): Promise<void> {
  const group = groupOf(data.value.transactions, groupId);
  if (!group.length) throw new Error('Parcelamento não encontrado.');
  const { puts, removeIds } = planGroupUpdate(group, newTotal, newCount);
  await commitTx(puts, removeIds);
}

export async function updateTransaction(id: string, patch: Partial<Transaction>, scope: 'one' | 'all'): Promise<void> {
  const tx = data.value.transactions.find((t) => t.id === id);
  if (!tx) throw new Error('Lançamento não encontrado.');

  if (scope === 'all' && tx.installment) {
    const inst = tx.installment;
    const shared: Partial<Transaction> = {};
    if (patch.categoryId !== undefined) shared.categoryId = patch.categoryId;
    if (patch.description !== undefined) shared.description = patch.description;
    const patched = groupOf(data.value.transactions, inst.groupId).map((t) => ({ ...t, ...shared }));
    const newTotal = patch.amount ?? inst.totalAmount;
    const newCount = patch.installment?.count ?? inst.count;
    if (newTotal === inst.totalAmount && newCount === inst.count) return commitTx(patched);
    const { puts, removeIds } = planGroupUpdate(patched, newTotal, newCount);
    return commitTx(puts, removeIds);
  }

  const merged: Transaction = { ...tx, ...patch, id: tx.id };
  if (!tx.installment && merged.type === 'expense' && merged.method === 'credit' && (patch.date !== undefined || patch.cardId !== undefined)) {
    merged.billMonth = billMonthFor(merged.date, findCard(merged.cardId));
  }
  await commitTx([merged]);
}

export async function deleteTransaction(id: string, scope: 'one' | 'all'): Promise<void> {
  const tx = data.value.transactions.find((t) => t.id === id);
  if (!tx) return;
  const ids = scope === 'all' && tx.installment ? groupOf(data.value.transactions, tx.installment.groupId).map((t) => t.id) : [id];
  await commitTx([], ids);
}

export async function confirmRecurringFor(recurringId: string, month: YearMonth, o: { amount?: Cents; date?: ISODate }): Promise<void> {
  const r = data.value.recurring.find((x) => x.id === recurringId);
  if (!r) throw new Error('Recorrência não encontrada.');
  await commitTx([confirmRecurring(r, month, o, data.value.cards, newId, Date.now())]);
}

export async function skipRecurring(recurringId: string, month: YearMonth): Promise<void> {
  const d = data.value;
  const r = d.recurring.find((x) => x.id === recurringId);
  if (!r || r.skipped.includes(month)) return;
  const updated = { ...r, skipped: [...r.skipped, month] };
  await commit({ ...d, recurring: d.recurring.map((x) => (x.id === recurringId ? updated : x)) }, () => put('recurring', updated));
}

export async function upsertRecurring(r: Recurring): Promise<void> {
  const d = data.value;
  await commit({ ...d, recurring: upsertBy(d.recurring, r, (x) => x.id === r.id) }, () => put('recurring', r));
}

export async function deleteRecurring(id: string): Promise<void> {
  const d = data.value;
  await commit({ ...d, recurring: d.recurring.filter((x) => x.id !== id) }, () => remove('recurring', id));
}

export async function upsertCategory(c: Category): Promise<void> {
  const d = data.value;
  await commit({ ...d, categories: upsertBy(d.categories, c, (x) => x.id === c.id) }, () => put('categories', c));
}

export async function deleteCategory(id: string): Promise<'deleted' | 'in_use'> {
  const d = data.value;
  const inUse = d.transactions.some((t) => t.categoryId === id) || d.recurring.some((r) => r.categoryId === id) || d.budgets.some((b) => b.categoryId === id);
  if (inUse) return 'in_use';
  await commit({ ...d, categories: d.categories.filter((c) => c.id !== id) }, () => remove('categories', id));
  return 'deleted';
}

export async function upsertBudget(b: Budget): Promise<void> {
  const d = data.value;
  await commit({ ...d, budgets: upsertBy(d.budgets, b, (x) => x.categoryId === b.categoryId) }, () => put('budgets', b));
}

export async function deleteBudget(categoryId: string): Promise<void> {
  const d = data.value;
  await commit({ ...d, budgets: d.budgets.filter((b) => b.categoryId !== categoryId) }, () => remove('budgets', categoryId));
}

export async function upsertGoal(g: Goal): Promise<void> {
  const d = data.value;
  await commit({ ...d, goals: upsertBy(d.goals, g, (x) => x.id === g.id) }, () => put('goals', g));
}

export async function deleteGoal(id: string): Promise<void> {
  const d = data.value;
  const contribIds = d.goalContributions.filter((c) => c.goalId === id).map((c) => c.id);
  await commit(
    { ...d, goals: d.goals.filter((g) => g.id !== id), goalContributions: d.goalContributions.filter((c) => c.goalId !== id) },
    async () => {
      await remove('goals', id);
      await removeMany('goalContributions', contribIds);
    },
  );
}

export async function addContribution(goalId: string, amount: Cents, date: ISODate): Promise<void> {
  const d = data.value;
  const c: GoalContribution = { id: newId(), goalId, amount, date };
  await commit({ ...d, goalContributions: [...d.goalContributions, c] }, () => put('goalContributions', c));
}

export async function upsertAccount(a: Account): Promise<void> {
  const d = data.value;
  await commit({ ...d, accounts: upsertBy(d.accounts, a, (x) => x.id === a.id) }, () => put('accounts', a));
}

export async function upsertCard(c: CreditCard): Promise<void> {
  const d = data.value;
  await commit({ ...d, cards: upsertBy(d.cards, c, (x) => x.id === c.id) }, () => put('cards', c));
}

export async function recalcOpenBills(cardId: string): Promise<number> {
  const all = data.value.transactions;
  const card = findCard(cardId);
  const firstDate = new Map<string, ISODate>();
  for (const t of all) {
    if (t.installment && t.cardId === cardId) {
      const cur = firstDate.get(t.installment.groupId);
      if (cur === undefined || t.date < cur) firstDate.set(t.installment.groupId, t.date);
    }
  }
  const changed: Transaction[] = [];
  for (const t of all) {
    if (t.cardId !== cardId || t.type !== 'expense' || t.method !== 'credit' || !t.billMonth) continue;
    if (billStatus(all, card, t.billMonth, today.value) !== 'aberta') continue;
    const target = t.installment
      ? addMonths(billMonthFor(firstDate.get(t.installment.groupId)!, card), t.installment.index - 1)
      : billMonthFor(t.date, card);
    if (target !== t.billMonth) changed.push({ ...t, billMonth: target });
  }
  if (changed.length) await commitTx(changed);
  return changed.length;
}

export async function updateSettings(patch: Partial<Settings>): Promise<void> {
  const d = data.value;
  const settings = { ...d.settings, ...patch };
  await commit({ ...d, settings }, () => saveSettings(settings));
}

export async function restoreFromText(text: string): Promise<ParseResult> {
  const result = parseBackup(text);
  if (!result.ok) return result;
  const next: AppData = { ...result.data, settings: { ...result.data.settings, lastBackupAt: Date.now() } };
  await commit(next, () => replaceAll(next));
  return { ...result, data: next };
}

export async function wipeAll(): Promise<void> {
  const seed = createSeedData(newId);
  await commit(seed, () => replaceAll(seed));
}
