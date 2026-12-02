import { beforeEach, describe, expect, it } from 'vitest';
import { closeDb, loadAll } from '../storage/db';
import { serializeBackup } from '../domain/backup';
import { createSeedData } from '../storage/seed';
import { newId } from '../domain/ids';
import { data, initStore, today } from './store';
import * as A from './actions';
import { pendingRecurring } from '../domain/recurring';
import { safeToSpend } from '../domain/cashflow';

beforeEach(async () => {
  await closeDb();
  await new Promise<void>((res, rej) => {
    const r = indexedDB.deleteDatabase('foxy-finances');
    r.onsuccess = () => res();
    r.onerror = () => rej(r.error);
  });
  await initStore();
  today.value = '2026-12-06';
});

const card = () => data.value.cards[0];
const cat = () => data.value.categories.find((c) => c.kind === 'expense')!;
const credit = (n: number, amount = 30000, date = '2026-12-01') =>
  A.addExpense({ amount, date, categoryId: cat().id, method: 'credit', cardId: card().id, installments: n, description: 'TV' });
const group = () => data.value.transactions.filter((t) => t.installment).sort((a, b) => a.installment!.index - b.installment!.index);

describe('addExpense', () => {
  it('credit 3x creates 3 txs, persisted, no accountId', async () => {
    await credit(3);
    expect(data.value.transactions).toHaveLength(3);
    expect(data.value.transactions.every((t) => t.accountId === undefined)).toBe(true);
    expect((await loadAll()).transactions).toHaveLength(3);
  });
  it('pix_debit defaults to first bank account, cash to first cash account', async () => {
    await A.addExpense({ amount: 100, date: '2026-12-01', categoryId: cat().id, method: 'pix_debit' });
    await A.addExpense({ amount: 100, date: '2026-12-01', categoryId: cat().id, method: 'cash' });
    const [p, c] = data.value.transactions;
    expect(p.accountId).toBe(data.value.accounts.find((a) => a.type === 'bank')!.id);
    expect(c.accountId).toBe(data.value.accounts.find((a) => a.type === 'cash')!.id);
  });
});

describe('addExpense account default and recurring link', () => {
  it('defaults to the first account in sortAccounts order, not data order', async () => {
    const d = data.value;
    const z = { id: 'zz', name: 'Zeta', type: 'bank' as const, initialBalance: 0 };
    const a = { id: 'aa', name: 'Alfa', type: 'bank' as const, initialBalance: 0 };
    data.value = { ...d, accounts: [z, a, ...d.accounts] };
    await A.addExpense({ amount: 100, date: '2026-12-01', categoryId: cat().id, method: 'pix_debit' });
    expect(data.value.transactions[0].accountId).toBe('aa');
  });
  it('salary logged with a recurringId leaves nothing pending and counts once', async () => {
    const incCat = data.value.categories.find((c) => c.kind === 'income')!;
    const acc = data.value.accounts[0];
    await A.upsertRecurring({ id: 'rs', type: 'income', amount: 300000, categoryId: incCat.id, method: 'pix_debit', accountId: acc.id, dayOfMonth: 5, description: 'S', active: true, expected: true, skipped: [] });
    await A.addIncome({ amount: 300000, date: '2026-12-05', categoryId: incCat.id, accountId: acc.id, recurringId: 'rs' });
    const d = data.value;
    expect(pendingRecurring(d.recurring, '2026-12', d.transactions)).toEqual([]);
    expect(safeToSpend({ txs: d.transactions, recurring: d.recurring, cards: d.cards, month: '2026-12', today: '2026-12-06' }).total).toBe(300000);
  });
  it('addExpense persists recurringId', async () => {
    await A.addExpense({ amount: 100, date: '2026-12-01', categoryId: cat().id, method: 'pix_debit', recurringId: 'rx' });
    expect(data.value.transactions[0].recurringId).toBe('rx');
  });
});

describe('income, transfer, bill payment', () => {
  it('adds income, transfer and bill payment', async () => {
    const [a, b] = data.value.accounts;
    await A.addIncome({ amount: 500, date: '2026-12-01', categoryId: cat().id, accountId: a.id });
    await A.addTransfer({ amount: 200, date: '2026-12-01', accountId: a.id, toAccountId: b.id });
    await A.payBill(card().id, '2026-12', 100, '2026-12-02');
    const t = (await loadAll()).transactions;
    expect(t.map((x) => x.type).sort()).toEqual(['income', 'transfer', 'transfer']);
    const bill = t.find((x) => x.cardId)!;
    expect(bill.billMonth).toBe('2026-12');
    expect(bill.accountId).toBe(card().payFromAccountId);
  });
});

describe('delete', () => {
  it("'one' leaves the other installments, 'all' removes the group", async () => {
    await credit(3);
    await A.deleteTransaction(group()[1].id, 'one');
    expect(group().map((t) => t.installment!.index)).toEqual([1, 3]);
    expect((await loadAll()).transactions).toHaveLength(2);
    await A.deleteTransaction(group()[0].id, 'all');
    expect(data.value.transactions).toHaveLength(0);
    expect((await loadAll()).transactions).toHaveLength(0);
  });
});

describe('updateTransaction', () => {
  it('recomputes billMonth when a non-installment credit date changes', async () => {
    await credit(1, 1000, '2026-12-01');
    const t = data.value.transactions[0];
    expect(t.billMonth).toBe('2026-12');
    await A.updateTransaction(t.id, { date: '2026-12-20' }, 'one');
    expect(data.value.transactions[0].billMonth).toBe('2027-01');
    expect((await loadAll()).transactions[0].billMonth).toBe('2027-01');
  });
  it("'all' applies category/description to the whole group", async () => {
    await credit(3);
    const other = data.value.categories.filter((c) => c.kind === 'expense')[1];
    await A.updateTransaction(group()[0].id, { categoryId: other.id, description: 'Novo' }, 'all');
    expect(group().every((t) => t.categoryId === other.id && t.description === 'Novo')).toBe(true);
  });
  it("'all' with new amount regenerates the group", async () => {
    await credit(3, 30000);
    await A.updateTransaction(group()[0].id, { amount: 60000 }, 'all');
    expect(group()).toHaveLength(3);
    expect(group().reduce((s, t) => s + t.amount, 0)).toBe(60000);
    expect(group().every((t) => t.installment!.totalAmount === 60000)).toBe(true);
  });
});

describe('editing a whole installment group', () => {
  it('keeps paid installments and patches count/total on them', async () => {
    await credit(3, 30000); // bills 2026-12, 2027-01, 2027-02 ; 10000 each
    const first = group()[0];
    await A.payBill(card().id, first.billMonth!, 10000, '2026-12-10');
    await A.updateTransaction(first.id, { amount: 50000, installment: { ...first.installment!, count: 5 } }, 'all');
    const g = group();
    expect(g).toHaveLength(5);
    expect(g[0].id).toBe(first.id);
    expect(g.reduce((s, t) => s + t.amount, 0)).toBe(50000);
    expect(g.every((t) => t.installment!.count === 5 && t.installment!.totalAmount === 50000)).toBe(true);
    expect(g.map((t) => t.installment!.index)).toEqual([1, 2, 3, 4, 5]);
    expect((await loadAll()).transactions.filter((t) => t.installment)).toHaveLength(5);
  });
  it('rejects when count or total do not exceed paid part', async () => {
    await credit(3, 30000);
    const first = group()[0];
    await A.payBill(card().id, first.billMonth!, 10000, '2026-12-10');
    const edit = (amount: number, count: number) => A.updateTransaction(first.id, { amount, installment: { ...first.installment!, count } }, 'all');
    await expect(edit(50000, 1)).rejects.toThrow();
    await expect(edit(10000, 3)).rejects.toThrow();
    expect(group()).toHaveLength(3);
  });
});

describe('recurring', () => {
  it('confirm creates tx, skip marks month, delete removes', async () => {
    const r = { id: 'r1', type: 'expense' as const, amount: 5000, categoryId: cat().id, method: 'pix_debit' as const, accountId: data.value.accounts[0].id, dayOfMonth: 5, description: 'Aluguel', active: true, expected: true, skipped: [] };
    await A.upsertRecurring(r);
    await A.confirmRecurringFor('r1', '2026-12', { amount: 4000 });
    expect(data.value.transactions[0]).toMatchObject({ recurringId: 'r1', amount: 4000, date: '2026-12-05' });
    await A.skipRecurring('r1', '2027-01');
    await A.skipRecurring('r1', '2027-01');
    expect((await loadAll()).recurring[0].skipped).toEqual(['2027-01']);
    await A.deleteRecurring('r1');
    expect((await loadAll()).recurring).toHaveLength(0);
  });
});

describe('deleteCategory', () => {
  it('in_use when a transaction uses it', async () => {
    await A.addExpense({ amount: 100, date: '2026-12-01', categoryId: cat().id, method: 'cash' });
    expect(await A.deleteCategory(cat().id)).toBe('in_use');
    expect(data.value.categories.some((c) => c.id === cat().id)).toBe(true);
  });
  it('in_use when a budget or recurring uses it', async () => {
    const [c1, c2] = data.value.categories.filter((c) => c.kind === 'expense');
    await A.upsertBudget({ categoryId: c1.id, monthlyLimit: 1000 });
    expect(await A.deleteCategory(c1.id)).toBe('in_use');
    await A.upsertRecurring({ id: 'r', type: 'expense', amount: 1, categoryId: c2.id, method: 'cash', accountId: data.value.accounts[1].id, dayOfMonth: 1, description: '', active: true, expected: true, skipped: [] });
    expect(await A.deleteCategory(c2.id)).toBe('in_use');
  });
  it('deleted when unused', async () => {
    const id = cat().id;
    expect(await A.deleteCategory(id)).toBe('deleted');
    expect(data.value.categories.some((c) => c.id === id)).toBe(false);
    expect((await loadAll()).categories.some((c) => c.id === id)).toBe(false);
  });
});

describe('budgets, goals, accounts, settings', () => {
  it('upsert/delete budget; goals and contributions', async () => {
    const cid = cat().id;
    await A.upsertBudget({ categoryId: cid, monthlyLimit: 1000 });
    await A.upsertBudget({ categoryId: cid, monthlyLimit: 2000 });
    expect((await loadAll()).budgets).toEqual([{ categoryId: cid, monthlyLimit: 2000 }]);
    await A.deleteBudget(cid);
    expect((await loadAll()).budgets).toEqual([]);
    await A.upsertGoal({ id: 'g', name: 'Viagem', target: 10000, icon: 'x', color: '#fff', isEmergencyFund: false });
    await A.addContribution('g', 500, '2026-12-01');
    expect((await loadAll()).goalContributions).toHaveLength(1);
    await A.deleteGoal('g');
    const d = await loadAll();
    expect(d.goals).toHaveLength(0);
    expect(d.goalContributions).toHaveLength(0);
  });
  it('upsert account/card and update settings', async () => {
    await A.upsertAccount({ ...data.value.accounts[0], name: 'Outro' });
    await A.upsertCard({ ...card(), limit: 5000 });
    await A.updateSettings({ themeId: 'x' });
    const d = await loadAll();
    expect(d.accounts.some((a) => a.name === 'Outro')).toBe(true);
    expect(d.cards[0].limit).toBe(5000);
    expect(d.settings.themeId).toBe('x');
    expect(data.value.settings.themeId).toBe('x');
  });
});

describe('recalcOpenBills', () => {
  it('moves a purchase to the earlier bill when the card closes later and the bill is open', async () => {
    await A.addExpense({ amount: 1000, date: '2026-12-05', categoryId: cat().id, method: 'credit', cardId: card().id });
    expect(data.value.transactions[0].billMonth).toBe('2027-01');
    await A.upsertCard({ ...card(), closingDay: 10, dueDay: 17 });
    expect(await A.recalcOpenBills(card().id)).toBe(1);
    expect(data.value.transactions[0].billMonth).toBe('2026-12');
    expect((await loadAll()).transactions[0].billMonth).toBe('2026-12');
  });
  it('moves a whole installment group consecutively when all bills are open', async () => {
    await credit(3, 30000, '2026-12-05'); // closing 3: bills 2027-01, 2027-02, 2027-03
    await A.upsertCard({ ...card(), closingDay: 10, dueDay: 17 });
    expect(await A.recalcOpenBills(card().id)).toBe(3);
    expect(group().map((t) => t.billMonth)).toEqual(['2026-12', '2027-01', '2027-02']);
  });
});

describe('restore and wipe', () => {
  it('invalid text leaves memory and DB untouched', async () => {
    await credit(2);
    const r = await A.restoreFromText('{bad');
    expect(r.ok).toBe(false);
    expect(data.value.transactions).toHaveLength(2);
    expect((await loadAll()).transactions).toHaveLength(2);
  });
  it('valid backup replaces data and sets lastBackupAt', async () => {
    const seed = createSeedData(newId);
    seed.settings.themeId = 'noite';
    const { json } = serializeBackup(seed, new Date());
    await credit(2);
    const before = Date.now();
    const r = await A.restoreFromText(json);
    expect(r.ok).toBe(true);
    expect(data.value.transactions).toHaveLength(0);
    expect(data.value.settings.themeId).toBe('noite');
    expect(data.value.settings.lastBackupAt).toBeGreaterThanOrEqual(before);
    const d = await loadAll();
    expect(d.settings.lastBackupAt).toBe(data.value.settings.lastBackupAt);
    expect(d.accounts.map((a) => a.id).sort()).toEqual(seed.accounts.map((a) => a.id).sort());
  });
  it('wipeAll resets to seed', async () => {
    await credit(2);
    await A.wipeAll();
    expect(data.value.transactions).toHaveLength(0);
    expect((await loadAll()).transactions).toHaveLength(0);
    expect(data.value.categories).toHaveLength(17);
  });
});

describe('recalcOpenBills target and source rules', () => {
  it('does not move into a paid bill nor create duplicate months in a group', async () => {
    await credit(3, 30000, '2026-11-20'); // 2026-12, 2027-01, 2027-02
    await A.payBill(card().id, group()[0].billMonth!, 10000, '2026-12-01'); // bill 2026-12 paid
    await A.upsertCard({ ...card(), closingDay: 25, dueDay: 28 }); // targets would be 2026-11, 2026-12, 2027-01
    expect(await A.recalcOpenBills(card().id)).toBe(0);
    expect(group().map((t) => t.billMonth)).toEqual(['2026-12', '2027-01', '2027-02']);
  });
  it('does not move into a closed (fechada) target bill', async () => {
    await A.addExpense({ amount: 1000, date: '2026-12-05', categoryId: cat().id, method: 'credit', cardId: card().id });
    expect(data.value.transactions[0].billMonth).toBe('2027-01');
    await A.upsertCard({ ...card(), closingDay: 6, dueDay: 10 }); // target 2026-12 closes 12-06 = today -> fechada
    expect(await A.recalcOpenBills(card().id)).toBe(0);
    expect(data.value.transactions[0].billMonth).toBe('2027-01');
  });
  it("judges 'open' with the card's NEW closing/due days", async () => {
    await A.upsertCard({ ...card(), closingDay: 20, dueDay: 28 });
    await A.addExpense({ amount: 1000, date: '2026-12-05', categoryId: cat().id, method: 'credit', cardId: card().id });
    expect(data.value.transactions[0].billMonth).toBe('2026-12');
    await A.upsertCard({ ...card(), closingDay: 3, dueDay: 10 }); // 2026-12 now closed (12-03 <= today)
    expect(await A.recalcOpenBills(card().id)).toBe(0);
    expect(data.value.transactions[0].billMonth).toBe('2026-12');
  });
});

describe('concurrency and idempotency', () => {
  it('overlapping addExpense calls both land', async () => {
    const mk = () => A.addExpense({ amount: 100, date: '2026-12-01', categoryId: cat().id, method: 'cash' });
    await Promise.all([mk(), mk()]);
    expect(data.value.transactions).toHaveLength(2);
    expect((await loadAll()).transactions).toHaveLength(2);
  });
  it('confirmRecurringFor twice in the same month creates one tx', async () => {
    await A.upsertRecurring({ id: 'r1', type: 'expense', amount: 5000, categoryId: cat().id, method: 'cash', accountId: data.value.accounts[1].id, dayOfMonth: 5, description: 'x', active: true, expected: true, skipped: [] });
    await Promise.all([A.confirmRecurringFor('r1', '2026-12', {}), A.confirmRecurringFor('r1', '2026-12', {})]);
    expect(data.value.transactions).toHaveLength(1);
  });
});

describe('validation', () => {
  it('rejects bad installment counts and missing accounts', async () => {
    for (const n of [0, 25, 1.5]) await expect(credit(n)).rejects.toThrow();
    await credit(3, 30000);
    const g0 = group()[0];
    const edit = (amount: number, count: number) => A.updateTransaction(g0.id, { amount, installment: { ...g0.installment!, count } }, 'all');
    await expect(edit(50000, 0)).rejects.toThrow();
    await expect(edit(50000, 25)).rejects.toThrow();
    await expect(edit(0, 3)).rejects.toThrow();
    await expect(edit(1.5, 3)).rejects.toThrow();
    const noBank = { ...createSeedData(newId) };
    noBank.accounts = noBank.accounts.filter((a) => a.type === 'cash');
    const r = await A.restoreFromText(serializeBackup(noBank, new Date()).json);
    expect(r.ok).toBe(true);
    await expect(A.addExpense({ amount: 100, date: '2026-12-01', categoryId: cat().id, method: 'pix_debit' })).rejects.toThrow();
  });
});

describe('persistGranted is device state', () => {
  it('survives restore and wipe', async () => {
    await A.updateSettings({ persistGranted: true });
    await A.restoreFromText(serializeBackup(createSeedData(newId), new Date()).json);
    expect(data.value.settings.persistGranted).toBe(true);
    expect((await loadAll()).settings.persistGranted).toBe(true);
    await A.wipeAll();
    expect(data.value.settings.persistGranted).toBe(true);
    expect((await loadAll()).settings.persistGranted).toBe(true);
  });
});
