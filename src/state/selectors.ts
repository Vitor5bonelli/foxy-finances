import type { Account, Category } from '../domain/types';

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'pt-BR');

/** Non-archived first, by name (pt-BR); a category named 'Outros' always last. */
export function sortCategories(list: Category[]): Category[] {
  const rank = (c: Category) => (c.archived ? 2 : c.name === 'Outros' ? 1 : 0);
  return [...list].sort((a, b) => rank(a) - rank(b) || byName(a, b));
}

/** Bank accounts first, then by name. */
export function sortAccounts(list: Account[]): Account[] {
  const rank = (a: Account) => (a.type === 'bank' ? 0 : 1);
  return [...list].sort((a, b) => rank(a) - rank(b) || byName(a, b));
}
