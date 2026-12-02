import { beforeEach, describe, expect, it } from 'vitest';
import { applyChanges, closeDb, loadAll, put, putMany, remove, removeMany, replaceAll, saveSettings, requestPersist } from './db';
import { createSeedData } from './seed';
import { newId } from '../domain/ids';
import type { AppData, Transaction } from '../domain/types';

const tx = (id: string): Transaction => ({ id, type: 'expense', amount: 1000, date: '2026-12-01', method: 'cash', createdAt: 1 });

beforeEach(async () => {
  await closeDb();
  await new Promise<void>((res, rej) => {
    const r = indexedDB.deleteDatabase('foxy-finances');
    r.onsuccess = () => res();
    r.onerror = () => rej(r.error);
  });
});

describe('storage', () => {
  it('seeds on first load', async () => {
    const d = await loadAll();
    expect(d.categories).toHaveLength(17);
    expect(d.accounts).toHaveLength(2);
    expect(d.cards).toHaveLength(1);
    expect(d.cards[0].payFromAccountId).toBe(d.accounts.find((a) => a.name === 'Nubank')?.id);
    expect(d.settings.themeId).toBe('raposa');
    expect(new Set(d.categories.map((c) => c.id)).size).toBe(17);
  });

  it('does not reseed on second load', async () => {
    const a = await loadAll();
    const b = await loadAll();
    expect(b.accounts.map((x) => x.id).sort()).toEqual(a.accounts.map((x) => x.id).sort());
    expect(b.categories).toHaveLength(17);
  });

  it('put then loadAll includes it', async () => {
    await loadAll();
    await put('transactions', tx('t1'));
    expect((await loadAll()).transactions.map((t) => t.id)).toEqual(['t1']);
  });

  it('putMany, remove and removeMany', async () => {
    await loadAll();
    await putMany('transactions', [tx('a'), tx('b'), tx('c')]);
    await remove('transactions', 'a');
    expect((await loadAll()).transactions).toHaveLength(2);
    await removeMany('transactions', ['b', 'c']);
    expect((await loadAll()).transactions).toHaveLength(0);
  });

  it('stores budgets by categoryId', async () => {
    await loadAll();
    await put('budgets', { categoryId: 'x', monthlyLimit: 500 });
    expect((await loadAll()).budgets).toEqual([{ categoryId: 'x', monthlyLimit: 500 }]);
  });

  it('saveSettings persists', async () => {
    const d = await loadAll();
    await saveSettings({ ...d.settings, onboardingDone: true });
    expect((await loadAll()).settings.onboardingDone).toBe(true);
  });

  it('replaceAll replaces everything', async () => {
    await loadAll();
    await put('transactions', tx('old'));
    const next = createSeedData(newId);
    next.transactions = [tx('new')];
    next.settings.onboardingDone = true;
    await replaceAll(next);
    const d = await loadAll();
    expect(d.transactions.map((t) => t.id)).toEqual(['new']);
    expect(d.accounts.map((a) => a.id).sort()).toEqual(next.accounts.map((a) => a.id).sort());
    expect(d.settings.onboardingDone).toBe(true);
  });

  it('replaceAll is atomic on failure', async () => {
    const before = await loadAll();
    const bad = createSeedData(newId);
    (bad.transactions as unknown[]) = [{ noId: true }];
    await expect(replaceAll(bad)).rejects.toBeDefined();
    const after = await loadAll();
    const ids = (xs: { id: string }[]) => xs.map((a) => a.id).sort();
    expect(ids(after.accounts)).toEqual(ids(before.accounts));
    expect(ids(after.categories)).toEqual(ids(before.categories));
    expect(after.settings).toEqual(before.settings);
  });

  it('replaceAll with missing store rejects and leaves data intact', async () => {
    const before = await loadAll();
    const bad = { ...createSeedData(newId), goals: undefined } as unknown as AppData;
    await expect(replaceAll(bad)).rejects.toBeDefined();
    const after = await loadAll();
    expect(after.categories).toHaveLength(17);
    expect(after.accounts).toHaveLength(2);
    expect(after.settings).toEqual(before.settings);
  });

  it('concurrent first loadAll seeds once', async () => {
    await Promise.all([loadAll(), loadAll()]);
    const d = await loadAll();
    expect(d.accounts).toHaveLength(2);
    expect(d.categories).toHaveLength(17);
    expect(d.cards).toHaveLength(1);
  });

  it('requestPersist returns a boolean', async () => {
    expect(typeof (await requestPersist())).toBe('boolean');
  });

  it('applyChanges applies puts and removals across stores atomically', async () => {
    await loadAll();
    await put('transactions', tx('a'));
    await applyChanges({ transactions: { puts: [tx('b')], removeKeys: ['a'] }, budgets: { puts: [{ categoryId: 'c', monthlyLimit: 5 }] } });
    const d = await loadAll();
    expect(d.transactions.map((x) => x.id)).toEqual(['b']);
    expect(d.budgets).toHaveLength(1);
  });

  it('applyChanges rolls back everything on a bad value', async () => {
    await loadAll();
    await put('transactions', tx('a'));
    await expect(applyChanges({ transactions: { removeKeys: ['a'] }, budgets: { puts: [{ nokey: 1 }] } })).rejects.toBeDefined();
    expect((await loadAll()).transactions.map((x) => x.id)).toEqual(['a']);
  });

  it('closes its connection when another tab upgrades the database', async () => {
    await loadAll();
    const upgraded = await new Promise<number>((res, rej) => {
      const r = indexedDB.open('foxy-finances', 2);
      r.onsuccess = () => { const v = r.result.version; r.result.close(); res(v); };
      r.onerror = () => rej(r.error);
      r.onblocked = () => setTimeout(() => rej(new Error('blocked')), 500);
    });
    expect(upgraded).toBe(2);
  });
});
