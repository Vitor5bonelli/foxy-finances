import { describe, expect, it } from 'vitest';
import { createCreditPurchase, regenerateGroup } from './installments';
import type { CreditCard } from './types';

const card: CreditCard = { id: 'c1', name: 'Nubank Crédito', closingDay: 3, dueDay: 10, payFromAccountId: 'a1' };
let n = 0;
const newId = () => `id${++n}`;

describe('createCreditPurchase', () => {
  it('splits R$1.200 in 6x across consecutive bills', () => {
    const txs = createCreditPurchase({ amount: 120000, count: 6, date: '2026-12-20', categoryId: 'cat', description: 'TV', cardId: 'c1' }, card, newId, 1);
    expect(txs).toHaveLength(6);
    expect(txs.map((t) => t.amount)).toEqual(Array(6).fill(20000));
    expect(txs.map((t) => t.billMonth)).toEqual(['2027-01', '2027-02', '2027-03', '2027-04', '2027-05', '2027-06']);
    expect(txs.map((t) => t.installment!.index)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(new Set(txs.map((t) => t.installment!.groupId)).size).toBe(1);
    expect(txs.every((t) => t.type === 'expense' && t.method === 'credit' && t.date === '2026-12-20' && t.cardId === 'c1')).toBe(true);
    expect(txs[0].installment).toMatchObject({ count: 6, totalAmount: 120000 });
  });
  it('count 1 gives a single tx without installment', () => {
    const txs = createCreditPurchase({ amount: 5000, count: 1, date: '2026-12-20', categoryId: 'cat', cardId: 'c1' }, card, newId, 1);
    expect(txs).toHaveLength(1);
    expect(txs[0].installment).toBeUndefined();
    expect(txs[0].billMonth).toBe('2027-01');
  });
});

describe('regenerateGroup', () => {
  it('keeps paid installments and regenerates the rest', () => {
    const group = createCreditPurchase({ amount: 120000, count: 6, date: '2026-12-20', categoryId: 'cat', description: 'TV', cardId: 'c1' }, card, newId, 1);
    const paid = new Set(['2027-01', '2027-02']);
    const r = regenerateGroup(group, 120000, 12, card, (m) => paid.has(m), newId, 2);
    expect(r.removeIds).toEqual(group.slice(2).map((t) => t.id));
    expect(r.removeIds).toHaveLength(4);
    expect(r.add).toHaveLength(10);
    expect(r.add.every((t) => t.amount === 8000)).toBe(true);
    expect(r.add.map((t) => t.installment!.index)).toEqual([3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(r.add[0].billMonth).toBe('2027-03');
    expect(r.add[0].installment).toMatchObject({ groupId: group[0].installment!.groupId, count: 12, totalAmount: 120000 });
    expect(r.add[0]).toMatchObject({ categoryId: 'cat', description: 'TV', date: '2026-12-20', cardId: 'c1' });
  });
  it('falls back to the purchase month when a bill month is missing', () => {
    const group = createCreditPurchase({ amount: 60000, count: 2, date: '2026-12-20', categoryId: 'cat', cardId: 'c1' }, card, newId, 1);
    group[0] = { ...group[0], billMonth: undefined };
    const r = regenerateGroup(group, 60000, 2, card, () => false, newId, 2);
    expect(r.add.map((t) => t.billMonth)).toEqual(['2026-12', '2027-01']);
  });
  it('starts at the original first bill when none is paid', () => {
    const group = createCreditPurchase({ amount: 60000, count: 3, date: '2026-12-20', categoryId: 'cat', cardId: 'c1' }, card, newId, 1);
    const r = regenerateGroup(group, 90000, 2, card, () => false, newId, 2);
    expect(r.removeIds).toHaveLength(3);
    expect(r.add.map((t) => t.amount)).toEqual([45000, 45000]);
    expect(r.add.map((t) => t.billMonth)).toEqual(['2027-01', '2027-02']);
    expect(r.add.map((t) => t.installment!.index)).toEqual([1, 2]);
  });
});
