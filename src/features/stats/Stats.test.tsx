import { render, screen, within } from '@testing-library/preact';
import { beforeEach, describe, expect, it } from 'vitest';
import { Stats } from './Stats';
import { data, selectedMonth, today } from '../../state/store';
import { createSeedData } from '../../storage/seed';
import { newId } from '../../domain/ids';
import type { Transaction } from '../../domain/types';

const tx = (over: Partial<Transaction>): Transaction => ({
  id: newId(), type: 'expense', amount: 1000, date: '2026-12-01', method: 'pix_debit', createdAt: 0, ...over,
});

beforeEach(() => {
  data.value = createSeedData(newId);
  today.value = '2026-12-10';
  selectedMonth.value = '2026-12';
});

describe('Stats', () => {
  it('renders dashes and no NaN with empty data', () => {
    const { container } = render(<Stats />);
    expect(screen.getByTestId('savings-rate').textContent).toBe('—');
    expect(screen.getByTestId('emergency-value').textContent).toBe('—');
    expect(screen.getByText('Marque uma meta como reserva de emergência')).toBeTruthy();
    expect(container.textContent).not.toMatch(/NaN|Infinity|undefined/);
    expect(screen.getByRole('button', { name: 'Adicionar lançamento' })).toBeTruthy();
  });

  it('orders categories by amount with correct share', () => {
    const [a, b] = data.value.categories.filter((c) => c.kind === 'expense');
    data.value = {
      ...data.value,
      transactions: [
        tx({ amount: 7500, categoryId: b.id }),
        tx({ amount: 2500, categoryId: a.id }),
        tx({ amount: 20000, type: 'income', categoryId: undefined }),
      ],
    };
    render(<Stats />);
    const rows = screen.getAllByTestId('cat-row');
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByText(b.name)).toBeTruthy();
    expect(within(rows[0]).getByText(/75%/)).toBeTruthy();
    expect(within(rows[1]).getByText(a.name)).toBeTruthy();
    expect(within(rows[1]).getByText(/25%/)).toBeTruthy();
    expect(within(rows[0]).getByText('novo')).toBeTruthy();
    expect(screen.getByTestId('savings-rate').textContent).toBe('50,0%');
  });

  it('labels uncategorized spending', () => {
    data.value = { ...data.value, transactions: [tx({ amount: 500 })] };
    render(<Stats />);
    expect(within(screen.getByTestId('cat-row')).getByText('Sem categoria')).toBeTruthy();
  });

  it('shows emergency fund months', () => {
    const goal = { id: 'g1', name: 'Reserva', target: 100000, icon: 'shield', color: '#fff', isEmergencyFund: true };
    data.value = {
      ...data.value,
      goals: [goal],
      goalContributions: [{ id: 'c1', goalId: 'g1', amount: 60000, date: '2026-11-01' }],
      transactions: [tx({ amount: 20000, date: '2026-11-05' })],
    };
    render(<Stats />);
    // only 1 month of history: avg expenses = 20000; 60000/20000 = 3
    expect(screen.getByTestId('emergency-value').textContent).toMatch(/^3/);
  });

  it('uses singular for one month and shows "igual" for a 0% rounded change', () => {
    const goal = { id: 'g1', name: 'Reserva', target: 100000, icon: 'shield', color: '#fff', isEmergencyFund: true };
    const [a] = data.value.categories.filter((c) => c.kind === 'expense');
    data.value = {
      ...data.value,
      goals: [goal],
      goalContributions: [{ id: 'c1', goalId: 'g1', amount: 100000, date: '2026-11-01' }],
      transactions: [tx({ amount: 100001, date: '2026-12-05', categoryId: a.id }), tx({ amount: 100000, date: '2026-11-06', categoryId: a.id })],
    };
    render(<Stats />);
    expect(screen.getByText('1 mês de despesas guardados')).toBeTruthy();
    expect(within(screen.getByTestId('cat-row')).getByText('igual')).toBeTruthy();
  });
});
