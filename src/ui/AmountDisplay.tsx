import { formatBRL } from '../domain/money';
import type { Cents } from '../domain/types';

export function AmountDisplay({ cents, tone = 'neutral', big }: { cents: Cents; tone?: 'income' | 'expense' | 'neutral'; big?: boolean }) {
  const safe = Number.isFinite(cents) ? cents : 0;
  return <span class={`f-amount f-tone-${tone}${big ? ' f-amount-big' : ''}`}>{formatBRL(safe)}</span>;
}
