import { describe, expect, it } from 'vitest';
import { sortAccounts, sortCategories } from './selectors';
import type { Account, Category } from '../domain/types';

const cat = (name: string, archived = false): Category => ({ id: name, name, icon: 'dots', color: '#000', kind: 'expense', archived });

describe('selectors', () => {
  it('sorts categories: active by pt-BR name, Outros last, archived after', () => {
    const out = sortCategories([cat('Outros'), cat('Velho', true), cat('Saúde'), cat('Alimentação'), cat('Água')]).map((c) => c.name);
    expect(out).toEqual(['Água', 'Alimentação', 'Saúde', 'Outros', 'Velho']);
  });
  it('sorts accounts: bank first, then by name', () => {
    const a = (name: string, type: Account['type']): Account => ({ id: name, name, type, initialBalance: 0 });
    expect(sortAccounts([a('Carteira', 'cash'), a('Nubank', 'bank'), a('Inter', 'bank')]).map((x) => x.name)).toEqual(['Inter', 'Nubank', 'Carteira']);
  });
});
