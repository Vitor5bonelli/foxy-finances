import { describe, expect, it } from 'vitest';
import { confirmRecurring, findMatchingRecurring, isConfirmed, pendingRecurring, recurringDate } from './recurring';
import type { CreditCard, Recurring, Transaction } from './types';

const salary: Recurring = { id: 'r1', type: 'income', amount: 300000, categoryId: 'sal', method: 'pix_debit', accountId: 'a1', dayOfMonth: 5, description: 'Salário', active: true, expected: true, skipped: [] };
const netflix: Recurring = { id: 'r2', type: 'expense', amount: 5590, categoryId: 'ass', method: 'credit', cardId: 'c1', dayOfMonth: 15, description: 'Netflix', active: true, expected: false, skipped: [] };
const card: CreditCard = { id: 'c1', name: 'Nubank Crédito', closingDay: 3, dueDay: 10, payFromAccountId: 'a1' };
const tx = (o: Partial<Transaction>): Transaction => ({ id: 't', type: 'income', amount: 1, date: '2026-12-05', createdAt: 0, ...o });

describe('recurring', () => {
  it('recurringDate clamps to month end', () => {
    expect(recurringDate({ ...salary, dayOfMonth: 31 }, '2027-02')).toBe('2027-02-28');
    expect(recurringDate(salary, '2026-12')).toBe('2026-12-05');
  });
  it('pendingRecurring filters confirmed, skipped, inactive', () => {
    expect(pendingRecurring([salary], '2026-12', [])).toEqual([salary]);
    const t = tx({ recurringId: 'r1', date: '2026-12-07' });
    expect(isConfirmed(salary, '2026-12', [t])).toBe(true);
    expect(isConfirmed(salary, '2027-01', [t])).toBe(false);
    expect(pendingRecurring([salary], '2026-12', [t])).toEqual([]);
    expect(pendingRecurring([{ ...salary, skipped: ['2026-12'] }], '2026-12', [])).toEqual([]);
    expect(pendingRecurring([{ ...salary, active: false }], '2026-12', [])).toEqual([]);
  });
  it('confirms a credit recurring with bill month and overrides', () => {
    const t = confirmRecurring(netflix, '2026-12', {}, [card], () => 'x', 9);
    expect(t).toMatchObject({ id: 'x', type: 'expense', method: 'credit', cardId: 'c1', date: '2026-12-15', billMonth: '2027-01', recurringId: 'r2', amount: 5590, categoryId: 'ass', description: 'Netflix', createdAt: 9 });
    expect(t.accountId).toBeUndefined();
    expect(confirmRecurring(netflix, '2026-12', { amount: 5590 + 100, date: '2026-12-01' }, [card], () => 'y', 9)).toMatchObject({ amount: 5690, date: '2026-12-01', billMonth: '2026-12' });
  });
  it('confirms a non-credit recurring with accountId', () => {
    const t = confirmRecurring(salary, '2026-12', {}, [], () => 'z', 1);
    expect(t).toMatchObject({ type: 'income', accountId: 'a1', amount: 300000, recurringId: 'r1' });
    expect(t.cardId).toBeUndefined();
    expect(t.billMonth).toBeUndefined();
  });
  it('throws when card is missing', () => {
    expect(() => confirmRecurring(netflix, '2026-12', {}, [], () => 'x', 1)).toThrow();
  });
});

describe('findMatchingRecurring', () => {
  it('returns the single pending recurring of same type and category', () => {
    expect(findMatchingRecurring([salary, netflix], 'income', 'sal', '2026-12-20', [])).toBe(salary);
  });
  it('returns undefined when none, confirmed, skipped, inactive, or ambiguous', () => {
    expect(findMatchingRecurring([salary], 'expense', 'sal', '2026-12-20', [])).toBeUndefined();
    expect(findMatchingRecurring([salary], 'income', 'other', '2026-12-20', [])).toBeUndefined();
    expect(findMatchingRecurring([salary], 'income', 'sal', '2026-12-20', [tx({ recurringId: 'r1' })])).toBeUndefined();
    expect(findMatchingRecurring([{ ...salary, skipped: ['2026-12'] }], 'income', 'sal', '2026-12-20', [])).toBeUndefined();
    expect(findMatchingRecurring([{ ...salary, active: false }], 'income', 'sal', '2026-12-20', [])).toBeUndefined();
    expect(findMatchingRecurring([salary, { ...salary, id: 'r9' }], 'income', 'sal', '2026-12-20', [])).toBeUndefined();
  });
});
