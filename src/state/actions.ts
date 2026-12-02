import type {
  Account, AppData, Budget, Cents, Category, CreditCard, Goal, GoalContribution, ISODate, Method, Recurring, Settings, Transaction, YearMonth,
} from '../domain/types';
import { addMonths, ym } from '../domain/dates';
import { billMonthFor, billStatus } from '../domain/bills';
import { createCreditPurchase, regenerateGroup } from '../domain/installments';
import { confirmRecurring } from '../domain/recurring';
import { parseBackup, type ParseResult } from '../domain/backup';
import { newId } from '../domain/ids';
import { createSeedData } from '../storage/seed';
import { applyChanges, put, remove, replaceAll, saveSettings } from '../storage/db';
import { t as i18n } from '../i18n/pt-BR';
import { sortAccounts } from './selectors';
import { data, today } from './store';

export interface ExpenseInput {
  amount: Cents; date: ISODate; categoryId: string; description?: string; method: Method;
  accountId?: string; cardId?: string; installments?: number; recurringId?: string;
}

const E = i18n.errors;

let lock: Promise<unknown> = Promise.resolve();
function locked<A extends unknown[], R>(fn: (...a: A) => Promise<R>): (...a: A) => Promise<R> {
  return (...a) => {
    const run = lock.then(() => fn(...a));
    lock = run.catch(() => undefined);
    return run;
  };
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
  await commit({ ...d, transactions: next }, () => applyChanges({ transactions: { puts, removeKeys: removeIds } }));
}

function upsertBy<T>(list: T[], item: T, same: (a: T) => boolean): T[] {
  return list.some(same) ? list.map((x) => (same(x) ? item : x)) : [...list, item];
}

function findCard(id: string | undefined): CreditCard {
  const card = data.value.cards.find((c) => c.id === id);
  if (!card) throw new Error(E.cardNotFound);
  return card;
}

async function addExpenseImpl(i: ExpenseInput): Promise<void> {
  const d = data.value;
  const count = i.installments ?? 1;
  if (!Number.isInteger(count) || count < 1 || count > 24) throw new Error(E.badInstallments);
  if (i.method === 'credit') {
    const card = findCard(i.cardId);
    const txs = createCreditPurchase(
      { amount: i.amount, count, date: i.date, categoryId: i.categoryId, description: i.description, cardId: card.id },
      card, newId, Date.now(),
    );
    return commitTx(i.recurringId && count === 1 ? txs.map((x) => ({ ...x, recurringId: i.recurringId })) : txs);
  }
  const accountId = i.accountId ?? sortAccounts(d.accounts).find((a) => a.type === (i.method === 'cash' ? 'cash' : 'bank'))?.id;
  if (!accountId) throw new Error(E.noAccount);
  await commitTx([{
    id: newId(), type: 'expense', amount: i.amount, date: i.date, categoryId: i.categoryId, description: i.description,
    method: i.method, accountId, recurringId: i.recurringId, createdAt: Date.now(),
  }]);
}

async function addIncomeImpl(i: { amount: Cents; date: ISODate; categoryId: string; accountId: string; description?: string; recurringId?: string }): Promise<void> {
  const account = data.value.accounts.find((a) => a.id === i.accountId);
  await commitTx([{
    id: newId(), type: 'income', amount: i.amount, date: i.date, categoryId: i.categoryId, description: i.description,
    method: account?.type === 'cash' ? 'cash' : 'pix_debit', accountId: i.accountId, recurringId: i.recurringId, createdAt: Date.now(),
  }]);
}

async function addTransferImpl(i: { amount: Cents; date: ISODate; accountId: string; toAccountId: string; description?: string }): Promise<void> {
  await commitTx([{
    id: newId(), type: 'transfer', amount: i.amount, date: i.date, description: i.description,
    accountId: i.accountId, toAccountId: i.toAccountId, createdAt: Date.now(),
  }]);
}

async function payBillImpl(cardId: string, billMonth: YearMonth, amount: Cents, date: ISODate): Promise<void> {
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
  if (newCount <= kept.length) throw new Error(E.countTooLow);
  if (newTotal <= keptSum) throw new Error(E.totalTooLow);
  const { removeIds, add } = regenerateGroup(patched, newTotal, newCount, card, isPaid, newId, Date.now());
  const keptPatched = kept.map((t) => ({ ...t, installment: { ...t.installment!, count: newCount, totalAmount: newTotal } }));
  return { puts: [...keptPatched, ...add], removeIds };
}

async function updateInstallmentGroupImpl(groupId: string, newTotal: Cents, newCount: number): Promise<void> {
  if (!Number.isInteger(newCount) || newCount < 1) throw new Error(E.badInstallments);
  if (!Number.isSafeInteger(newTotal) || newTotal <= 0) throw new Error(E.badTotal);
  const group = groupOf(data.value.transactions, groupId);
  if (!group.length) throw new Error(E.groupNotFound);
  const { puts, removeIds } = planGroupUpdate(group, newTotal, newCount);
  await commitTx(puts, removeIds);
}

async function updateTransactionImpl(id: string, patch: Partial<Transaction>, scope: 'one' | 'all'): Promise<void> {
  const tx = data.value.transactions.find((t) => t.id === id);
  if (!tx) throw new Error(E.txNotFound);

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

async function deleteTransactionImpl(id: string, scope: 'one' | 'all'): Promise<void> {
  const tx = data.value.transactions.find((t) => t.id === id);
  if (!tx) return;
  const ids = scope === 'all' && tx.installment ? groupOf(data.value.transactions, tx.installment.groupId).map((t) => t.id) : [id];
  await commitTx([], ids);
}

async function confirmRecurringForImpl(recurringId: string, month: YearMonth, o: { amount?: Cents; date?: ISODate }): Promise<void> {
  const r = data.value.recurring.find((x) => x.id === recurringId);
  if (!r) throw new Error(E.recurringNotFound);
  if (data.value.transactions.some((t) => t.recurringId === recurringId && ym(t.date) === month)) return;
  await commitTx([confirmRecurring(r, month, o, data.value.cards, newId, Date.now())]);
}

async function skipRecurringImpl(recurringId: string, month: YearMonth): Promise<void> {
  const d = data.value;
  const r = d.recurring.find((x) => x.id === recurringId);
  if (!r || r.skipped.includes(month)) return;
  const updated = { ...r, skipped: [...r.skipped, month] };
  await commit({ ...d, recurring: d.recurring.map((x) => (x.id === recurringId ? updated : x)) }, () => put('recurring', updated));
}

async function upsertRecurringImpl(r: Recurring): Promise<void> {
  const d = data.value;
  await commit({ ...d, recurring: upsertBy(d.recurring, r, (x) => x.id === r.id) }, () => put('recurring', r));
}

async function deleteRecurringImpl(id: string): Promise<void> {
  const d = data.value;
  await commit({ ...d, recurring: d.recurring.filter((x) => x.id !== id) }, () => remove('recurring', id));
}

async function upsertCategoryImpl(c: Category): Promise<void> {
  const d = data.value;
  await commit({ ...d, categories: upsertBy(d.categories, c, (x) => x.id === c.id) }, () => put('categories', c));
}

async function deleteCategoryImpl(id: string): Promise<'deleted' | 'in_use'> {
  const d = data.value;
  const inUse = d.transactions.some((t) => t.categoryId === id) || d.recurring.some((r) => r.categoryId === id) || d.budgets.some((b) => b.categoryId === id);
  if (inUse) return 'in_use';
  await commit({ ...d, categories: d.categories.filter((c) => c.id !== id) }, () => remove('categories', id));
  return 'deleted';
}

async function upsertBudgetImpl(b: Budget): Promise<void> {
  const d = data.value;
  await commit({ ...d, budgets: upsertBy(d.budgets, b, (x) => x.categoryId === b.categoryId) }, () => put('budgets', b));
}

async function deleteBudgetImpl(categoryId: string): Promise<void> {
  const d = data.value;
  await commit({ ...d, budgets: d.budgets.filter((b) => b.categoryId !== categoryId) }, () => remove('budgets', categoryId));
}

async function upsertGoalImpl(g: Goal): Promise<void> {
  const d = data.value;
  await commit({ ...d, goals: upsertBy(d.goals, g, (x) => x.id === g.id) }, () => put('goals', g));
}

async function deleteGoalImpl(id: string): Promise<void> {
  const d = data.value;
  const contribIds = d.goalContributions.filter((c) => c.goalId === id).map((c) => c.id);
  await commit(
    { ...d, goals: d.goals.filter((g) => g.id !== id), goalContributions: d.goalContributions.filter((c) => c.goalId !== id) },
    () => applyChanges({ goals: { removeKeys: [id] }, goalContributions: { removeKeys: contribIds } }),
  );
}

async function addContributionImpl(goalId: string, amount: Cents, date: ISODate): Promise<void> {
  const d = data.value;
  const c: GoalContribution = { id: newId(), goalId, amount, date };
  await commit({ ...d, goalContributions: [...d.goalContributions, c] }, () => put('goalContributions', c));
}

async function upsertAccountImpl(a: Account): Promise<void> {
  const d = data.value;
  await commit({ ...d, accounts: upsertBy(d.accounts, a, (x) => x.id === a.id) }, () => put('accounts', a));
}

async function upsertCardImpl(c: CreditCard): Promise<void> {
  const d = data.value;
  await commit({ ...d, cards: upsertBy(d.cards, c, (x) => x.id === c.id) }, () => put('cards', c));
}

async function recalcOpenBillsImpl(cardId: string): Promise<number> {
  const all = data.value.transactions;
  const card = findCard(cardId);
  const firstDate = new Map<string, ISODate>();
  for (const t of all) {
    if (t.installment && t.cardId === cardId) {
      const cur = firstDate.get(t.installment.groupId);
      if (cur === undefined || t.date < cur) firstDate.set(t.installment.groupId, t.date);
    }
  }
  const open = (bm: YearMonth) => billStatus(all, card, bm, today.value) === 'aberta';
  const targetOf = (t: Transaction): YearMonth =>
    t.installment
      ? addMonths(billMonthFor(firstDate.get(t.installment.groupId)!, card), t.installment.index - 1)
      : billMonthFor(t.date, card);
  const candidates = all.filter((t) => t.cardId === cardId && t.type === 'expense' && t.method === 'credit' && t.billMonth);
  // A group moves only as a whole, and only if no two of its installments would share a bill.
  const blocked = new Set<string>();
  const groups = new Map<string, Transaction[]>();
  for (const t of candidates) if (t.installment) groups.set(t.installment.groupId, [...(groups.get(t.installment.groupId) ?? []), t]);
  for (const [gid, members] of groups) {
    const months = members.map((t) => (open(t.billMonth!) && open(targetOf(t)) ? targetOf(t) : t.billMonth!));
    if (new Set(months).size !== months.length) blocked.add(gid);
  }
  const changed: Transaction[] = [];
  for (const t of candidates) {
    if (t.installment && blocked.has(t.installment.groupId)) continue;
    const target = targetOf(t);
    if (target !== t.billMonth && open(t.billMonth!) && open(target)) changed.push({ ...t, billMonth: target });
  }
  if (changed.length) await commitTx(changed);
  return changed.length;
}

async function updateSettingsImpl(patch: Partial<Settings>): Promise<void> {
  const d = data.value;
  const settings = { ...d.settings, ...patch };
  await commit({ ...d, settings }, () => saveSettings(settings));
}

async function restoreFromTextImpl(text: string): Promise<ParseResult> {
  const result = parseBackup(text);
  if (!result.ok) return result;
  const persistGranted = data.value.settings.persistGranted;
  const next: AppData = { ...result.data, settings: { ...result.data.settings, lastBackupAt: Date.now(), persistGranted } };
  await commit(next, () => replaceAll(next));
  return { ...result, data: next };
}

async function wipeAllImpl(): Promise<void> {
  const seed = createSeedData(newId);
  seed.settings.persistGranted = data.value.settings.persistGranted;
  await commit(seed, () => replaceAll(seed));
}

// Every mutating action runs inside the mutex so each builds on the latest data.value.
export const addExpense = locked(addExpenseImpl);
export const addIncome = locked(addIncomeImpl);
export const addTransfer = locked(addTransferImpl);
export const payBill = locked(payBillImpl);
export const updateInstallmentGroup = locked(updateInstallmentGroupImpl);
export const updateTransaction = locked(updateTransactionImpl);
export const deleteTransaction = locked(deleteTransactionImpl);
export const confirmRecurringFor = locked(confirmRecurringForImpl);
export const skipRecurring = locked(skipRecurringImpl);
export const upsertRecurring = locked(upsertRecurringImpl);
export const deleteRecurring = locked(deleteRecurringImpl);
export const upsertCategory = locked(upsertCategoryImpl);
export const deleteCategory = locked(deleteCategoryImpl);
export const upsertBudget = locked(upsertBudgetImpl);
export const deleteBudget = locked(deleteBudgetImpl);
export const upsertGoal = locked(upsertGoalImpl);
export const deleteGoal = locked(deleteGoalImpl);
export const addContribution = locked(addContributionImpl);
export const upsertAccount = locked(upsertAccountImpl);
export const upsertCard = locked(upsertCardImpl);
export const recalcOpenBills = locked(recalcOpenBillsImpl);
export const updateSettings = locked(updateSettingsImpl);
export const restoreFromText = locked(restoreFromTextImpl);
export const wipeAll = locked(wipeAllImpl);
