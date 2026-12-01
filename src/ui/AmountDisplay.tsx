import { formatBRL } from '../domain/money';
import type { Cents } from '../domain/types';

export function AmountDisplay({ cents, tone = 'neutral', big }: { cents: Cents; tone?: 'income' | 'expense' | 'neutral'; big?: boolean }) {
  return <span class={`f-amount f-tone-${tone}${big ? ' f-amount-big' : ''}`}>{Number.isFinite(cents) ? formatBRL(cents) : '—'}</span>;
}
