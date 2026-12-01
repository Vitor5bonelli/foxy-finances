import type { Cents } from './types';

export const MAX_CENTS = 999_999_999;

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function formatBRL(c: Cents): string {
  return brl.format(c / 100);
}

/** Accepts optional "R$", spaces, "." thousands and "," decimals (max 2). Returns null otherwise. */
export function parseBRL(s: string): Cents | null {
  const t = s.replace(/^\s*R\$/, '').replace(/\s/g, '');
  if (!/^(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$/.test(t)) return null;
  const [int, dec = ''] = t.replace(/\./g, '').split(',');
  return Number(int) * 100 + Number(dec.padEnd(2, '0'));
}

/** Splits total into count parts; the remainder goes to the first part. */
export function splitInstallments(total: Cents, count: number): Cents[] {
  const base = Math.floor(total / count);
  const rem = total - base * count;
  return Array.from({ length: count }, (_, i) => (i === 0 ? base + rem : base));
}
