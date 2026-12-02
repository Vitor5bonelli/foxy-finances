import type { Cents, CreditCard, ISODate, Recurring, Transaction, YearMonth } from './types';
import { clampDay, ym } from './dates';
import { billMonthFor } from './bills';

export function recurringDate(r: Recurring, month: YearMonth): ISODate {
  return clampDay(month, r.dayOfMonth);
}

export function isConfirmed(r: Recurring, month: YearMonth, txs: Transaction[]): boolean {
  return txs.some((t) => t.recurringId === r.id && ym(t.date) === month);
}

export function pendingRecurring(list: Recurring[], month: YearMonth, txs: Transaction[]): Recurring[] {
  return list.filter((r) => r.active && !r.skipped.includes(month) && !isConfirmed(r, month, txs));
}

/** The one pending recurring of this type/category for the date's month, or undefined if none or ambiguous. */
export function findMatchingRecurring(list: Recurring[], type: 'income' | 'expense', categoryId: string, date: ISODate, txs: Transaction[]): Recurring | undefined {
  const matches = pendingRecurring(list, ym(date), txs).filter((r) => r.type === type && r.categoryId === categoryId);
  return matches.length === 1 ? matches[0] : undefined;
}

export function confirmRecurring(
  r: Recurring,
  month: YearMonth,
  o: { amount?: Cents; date?: ISODate },
  cards: CreditCard[],
  newId: () => string,
  now: number,
): Transaction {
  const date = o.date ?? recurringDate(r, month);
  const tx: Transaction = {
    id: newId(),
    type: r.type,
    amount: o.amount ?? r.amount,
    date,
    categoryId: r.categoryId,
    description: r.description,
    method: r.method,
    recurringId: r.id,
    createdAt: now,
  };
  if (r.method === 'credit') {
    const card = cards.find((c) => c.id === r.cardId);
    if (!card) throw new Error(`Card not found for recurring ${r.id}`);
    tx.cardId = card.id;
    tx.billMonth = billMonthFor(date, card);
  } else {
    tx.accountId = r.accountId;
  }
  return tx;
}
