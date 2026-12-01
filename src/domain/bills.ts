import type { Cents, CreditCard, ISODate, Transaction, YearMonth } from './types';
import { addMonths, clampDay, ym } from './dates';

type CardDays = Pick<CreditCard, 'closingDay' | 'dueDay'>;
export type BillStatus = 'aberta' | 'fechada' | 'parcial' | 'paga';

/** Due-month offset from the closing month. */
const dueOffset = (card: CardDays) => (card.dueDay > card.closingDay ? 0 : 1);

export function billMonthFor(purchase: ISODate, card: CardDays): YearMonth {
  const m = ym(purchase);
  const closeMonth = purchase < clampDay(m, card.closingDay) ? m : addMonths(m, 1);
  return addMonths(closeMonth, dueOffset(card));
}

export function billClosingDate(billMonth: YearMonth, card: CardDays): ISODate {
  return clampDay(addMonths(billMonth, -dueOffset(card)), card.closingDay);
}

export function billDueDate(billMonth: YearMonth, card: CardDays): ISODate {
  return clampDay(billMonth, card.dueDay);
}

function sum(txs: Transaction[], cardId: string, billMonth: YearMonth, pick: (t: Transaction) => boolean): Cents {
  return txs.reduce((s, t) => (pick(t) && t.cardId === cardId && t.billMonth === billMonth ? s + t.amount : s), 0);
}

export function billTotal(txs: Transaction[], cardId: string, billMonth: YearMonth): Cents {
  return sum(txs, cardId, billMonth, (t) => t.type === 'expense' && t.method === 'credit');
}

export function billPaid(txs: Transaction[], cardId: string, billMonth: YearMonth): Cents {
  return sum(txs, cardId, billMonth, (t) => t.type === 'transfer');
}

export function billStatus(txs: Transaction[], card: CreditCard, billMonth: YearMonth, today: ISODate): BillStatus {
  const total = billTotal(txs, card.id, billMonth);
  const paid = billPaid(txs, card.id, billMonth);
  if (total > 0 && paid >= total) return 'paga';
  if (paid > 0 && paid < total) return 'parcial';
  if (today >= billClosingDate(billMonth, card)) return total === 0 ? 'paga' : 'fechada';
  return 'aberta';
}

export function listBillMonths(txs: Transaction[], cardId: string): YearMonth[] {
  const set = new Set<YearMonth>();
  for (const t of txs) if (t.cardId === cardId && t.billMonth) set.add(t.billMonth);
  return [...set].sort();
}
