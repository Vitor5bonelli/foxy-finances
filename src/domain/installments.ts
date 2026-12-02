import type { Cents, CreditCard, ISODate, Transaction, YearMonth } from './types';
import { addMonths, ym } from './dates';
import { billMonthFor } from './bills';
import { splitInstallments } from './money';

interface CreditPurchaseInput {
  amount: Cents; // total
  count: number;
  date: ISODate;
  categoryId: string;
  description?: string;
  cardId: string;
}

export function createCreditPurchase(input: CreditPurchaseInput, card: CreditCard, newId: () => string, now: number): Transaction[] {
  const { amount, count, date, categoryId, description, cardId } = input;
  const first = billMonthFor(date, card);
  const base = { type: 'expense', method: 'credit', date, categoryId, description, cardId, createdAt: now } as const;
  if (count === 1) return [{ ...base, id: newId(), amount, billMonth: first }];
  const groupId = newId();
  return splitInstallments(amount, count).map((a, i) => ({
    ...base,
    id: newId(),
    amount: a,
    billMonth: addMonths(first, i),
    installment: { groupId, index: i + 1, count, totalAmount: amount },
  }));
}

export function regenerateGroup(
  group: Transaction[],
  newTotal: Cents,
  newCount: number,
  _card: CreditCard,
  isBillPaid: (billMonth: YearMonth) => boolean,
  newId: () => string,
  now: number,
): { removeIds: string[]; add: Transaction[] } {
  const sorted = [...group].sort((a, b) => (a.installment?.index ?? 0) - (b.installment?.index ?? 0));
  const kept = sorted.filter((t) => t.billMonth !== undefined && isBillPaid(t.billMonth));
  const removeIds = sorted.filter((t) => !kept.includes(t)).map((t) => t.id);
  const remainingCount = newCount - kept.length;
  if (remainingCount <= 0) return { removeIds, add: [] };

  const head = sorted[0];
  const lastKept = kept[kept.length - 1];
  const startBill = lastKept ? addMonths(lastKept.billMonth ?? ym(lastKept.date), 1) : (head.billMonth ?? ym(head.date));
  const groupId = head.installment?.groupId ?? newId();
  const keptSum = kept.reduce((s, t) => s + t.amount, 0);
  const add = splitInstallments(newTotal - keptSum, remainingCount).map((a, i): Transaction => ({
    id: newId(),
    type: 'expense',
    method: 'credit',
    amount: a,
    date: head.date,
    categoryId: head.categoryId,
    description: head.description,
    cardId: head.cardId,
    billMonth: addMonths(startBill, i),
    installment: { groupId, index: kept.length + i + 1, count: newCount, totalAmount: newTotal },
    createdAt: now,
  }));
  return { removeIds, add };
}
