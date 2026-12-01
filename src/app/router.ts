import { signal } from '@preact/signals';
import type { ExpenseInput } from '../state/actions';
import type { TxType } from '../domain/types';

export const ROUTES = [
  '/', '/extrato', '/analises', '/mais', '/mais/cartao', '/mais/orcamentos', '/mais/metas', '/mais/recorrentes',
  '/mais/contas', '/mais/categorias', '/mais/temas', '/mais/backup', '/onboarding',
] as const;

export function normalizePath(hash: string): string {
  const path = hash.replace(/^#/, '').split('?')[0].replace(/(.)\/+$/, '$1') || '/';
  return (ROUTES as readonly string[]).includes(path) ? path : '/';
}

const read = () => normalizePath(typeof location === 'undefined' ? '' : location.hash);

export const route = signal<string>(read());

export function navigate(path: string): void {
  location.hash = path;
  route.value = normalizePath(path);
}

if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => { route.value = read(); });
}

export type QuickAddPrefill = Partial<ExpenseInput> & { type?: TxType };

export const quickAddOpen = signal(false);
export const quickAddPrefill = signal<QuickAddPrefill | undefined>(undefined);

export function openQuickAdd(prefill?: QuickAddPrefill): void {
  quickAddPrefill.value = prefill;
  quickAddOpen.value = true;
}
