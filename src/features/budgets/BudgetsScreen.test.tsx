import { fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { beforeEach, describe, expect, it } from 'vitest';
import { BudgetsScreen } from './BudgetsScreen';
import { data, selectedMonth, today } from '../../state/store';
import { createSeedData } from '../../storage/seed';
import { newId } from '../../domain/ids';

function setup(spent: number) {
  const d = createSeedData(newId);
  const cat = d.categories.find((c) => c.name === 'Mercado')!;
  data.value = {
    ...d,
    budgets: [{ categoryId: cat.id, monthlyLimit: 100000 }],
    transactions: [{ id: 'x', type: 'expense', amount: spent, date: '2026-12-01', categoryId: cat.id, method: 'pix_debit', accountId: d.accounts[0].id, createdAt: 1 }],
  };
  return cat;
}

beforeEach(() => {
  today.value = '2026-12-02';
  selectedMonth.value = '2026-12';
});

describe('BudgetsScreen', () => {
  it('uses the warning style at 85%', () => {
    const cat = setup(85000);
    render(<BudgetsScreen />);
    const row = screen.getByTestId(`budget-${cat.id}`);
    expect(row.querySelector('[data-fill]')!.className).toContain('f-warn');
    expect(row.textContent).toContain('85%');
  });

  it('uses the danger style above 100%', () => {
    const cat = setup(120000);
    render(<BudgetsScreen />);
    expect(screen.getByTestId(`budget-${cat.id}`).querySelector('[data-fill]')!.className).toContain('f-danger');
  });

  it('removes the budget when the limit is saved as zero', async () => {
    const cat = setup(10000);
    render(<BudgetsScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Limite de Mercado' }));
    const sheet = screen.getByRole('dialog', { name: 'Limite de Mercado' });
    for (let i = 0; i < 6; i++) fireEvent.click(within(sheet).getByRole('button', { name: 'Apagar' }));
    fireEvent.click(within(sheet).getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(data.value.budgets.find((b) => b.categoryId === cat.id)).toBeUndefined());
  });

  it('sets the total budget', async () => {
    setup(0);
    render(<BudgetsScreen />);
    fireEvent.click(screen.getByRole('button', { name: /Soma dos limites/ }));
    const sheet = screen.getByRole('dialog', { name: 'Orçamento total do mês' });
    fireEvent.click(within(sheet).getByRole('button', { name: '5' }));
    fireEvent.click(within(sheet).getByRole('button', { name: '00' }));
    fireEvent.click(within(sheet).getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(data.value.settings.totalBudget).toBe(500));
  });

  it('renders without NaN for a new user', () => {
    data.value = createSeedData(newId);
    render(<BudgetsScreen />);
    expect(document.body.textContent).not.toMatch(/NaN|Infinity|undefined/);
  });
});
