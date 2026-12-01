import { describe, it, expect } from 'vitest';
import {
  billMonthFor, billClosingDate, billDueDate, billTotal, billPaid, billStatus, listBillMonths,
} from './bills';
import type { CreditCard, Transaction } from './types';

const c3 = { closingDay: 3, dueDay: 10 };
const c28 = { closingDay: 28, dueDay: 5 };
const c31 = { closingDay: 31, dueDay: 7 };

describe('billMonthFor', () => {
  it('closing 3 / due 10', () => {
    expect(billMonthFor('2026-12-02', c3)).toBe('2026-12');
    expect(billMonthFor('2026-12-03', c3)).toBe('2027-01');
    expect(billMonthFor('2026-12-20', c3)).toBe('2027-01');
  });
  it('closing 28 / due 5', () => {
    expect(billMonthFor('2026-12-27', c28)).toBe('2027-01');
    expect(billMonthFor('2026-12-28', c28)).toBe('2027-02');
  });
  it('closing 31 / due 7 clamps to month end', () => {
    expect(billMonthFor('2027-02-27', c31)).toBe('2027-03');
    expect(billMonthFor('2027-02-28', c31)).toBe('2027-04');
  });
});

describe('billClosingDate / billDueDate', () => {
  it('inverts the assignment', () => {
    expect(billClosingDate('2027-01', c3)).toBe('2027-01-03');
    expect(billClosingDate('2027-01', c28)).toBe('2026-12-28');
    expect(billDueDate('2027-02', { closingDay: 31, dueDay: 30 })).toBe('2027-02-28');
    expect(billDueDate('2027-01', c3)).toBe('2027-01-10');
  });
});

const card: CreditCard = { id: 'k1', name: 'Nu', closingDay: 3, dueDay: 10, payFromAccountId: 'a1' };
const exp = (id: string, amount: number, billMonth: string, cardId = 'k1'): Transaction =>
  ({ id, type: 'expense', method: 'credit', amount, date: '2026-12-10', cardId, billMonth, createdAt: 0 });
const pay = (id: string, amount: number, billMonth: string, cardId = 'k1'): Transaction =>
  ({ id, type: 'transfer', amount, date: '2027-01-05', cardId, billMonth, accountId: 'a1', createdAt: 0 });

describe('totals and status', () => {
  const base = [exp('1', 500, '2027-01'), exp('2', 400, '2027-01'), exp('3', 999, '2027-02'), exp('4', 100, '2027-01', 'k2')];
  it('sums only matching key', () => {
    expect(billTotal(base, 'k1', '2027-01')).toBe(900);
    expect(billPaid([...base, pay('p', 400, '2027-01'), pay('q', 50, '2027-01', 'k2')], 'k1', '2027-01')).toBe(400);
  });
  it('status transitions', () => {
    expect(billStatus(base, card, '2027-01', '2027-01-02')).toBe('aberta');
    expect(billStatus(base, card, '2027-01', '2027-01-03')).toBe('fechada');
    expect(billStatus([...base, pay('p', 400, '2027-01')], card, '2027-01', '2027-01-02')).toBe('parcial');
    expect(billStatus([...base, pay('p', 900, '2027-01')], card, '2027-01', '2027-01-02')).toBe('paga');
    expect(billStatus([], card, '2027-01', '2027-01-05')).toBe('paga');
    expect(billStatus([], card, '2027-01', '2027-01-02')).toBe('aberta');
  });
});

describe('listBillMonths', () => {
  it('returns distinct ascending months for the card', () => {
    const txs = [exp('1', 1, '2027-02'), exp('2', 1, '2027-01'), exp('3', 1, '2027-02'), exp('4', 1, '2026-12', 'k2')];
    expect(listBillMonths(txs, 'k1')).toEqual(['2027-01', '2027-02']);
  });
});
