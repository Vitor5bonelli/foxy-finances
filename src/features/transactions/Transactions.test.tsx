import { fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { beforeEach, describe, expect, it } from 'vitest';
import { Transactions } from './Transactions';
import { data, selectedMonth, today } from '../../state/store';
import { createSeedData } from '../../storage/seed';
import { newId } from '../../domain/ids';
import type { Transaction } from '../../domain/types';

const nbsp = (s: string | null) => (s ?? '').replace(/ /g, ' ');

function setup(extra: Transaction[] = []) {
  const d = createSeedData(newId);
  const bank = d.accounts[0];
  const cat = d.categories.find((c) => c.name === 'Transporte')!;
  const food = d.categories.find((c) => c.name === 'Alimentação')!;
  const txs: Transaction[] = [
    { id: 'a', type: 'expense', amount: 2000, date: '2026-12-01', categoryId: cat.id, description: 'Uber centro', method: 'pix_debit', accountId: bank.id, createdAt: 2 },
    { id: 'b', type: 'expense', amount: 3000, date: '2026-12-01', categoryId: food.id, description: 'Almoço', method: 'pix_debit', accountId: bank.id, createdAt: 1 },
    { id: 'c', type: 'expense', amount: 5000, date: '2026-12-10', categoryId: food.id, description: 'Jantar futuro', method: 'pix_debit', accountId: bank.id, createdAt: 3 },
    ...extra,
  ];
  data.value = { ...d, transactions: txs };
  return { d, cat, food, bank };
}

beforeEach(() => {
  today.value = '2026-12-02';
  selectedMonth.value = '2026-12';
});

describe('Transactions', () => {
  it('groups same-day transactions under one header with the summed total', () => {
    setup();
    render(<Transactions />);
    const headers = screen.getAllByTestId('day-header');
    expect(headers).toHaveLength(2);
    expect(headers[0].textContent).toContain('10 de dez.');
    expect(headers[1].textContent).toContain('1 de dez.');
    expect(nbsp(headers[1].textContent)).toContain('-R$ 50,00');
    expect(screen.getByText('agendado')).toBeTruthy();
  });

  it('filters by search text', () => {
    setup();
    render(<Transactions />);
    fireEvent.input(screen.getByRole('searchbox'), { target: { value: 'uber' } });
    expect(screen.getByText('Uber centro')).toBeTruthy();
    expect(screen.queryByText('Almoço')).toBeNull();
  });

  it('shows installment and bill badges for credit rows', () => {
    const d = createSeedData(newId);
    setup([{
      id: 'i1', type: 'expense', amount: 10000, date: '2026-12-01', categoryId: d.categories[0].id, description: 'TV', method: 'credit',
      cardId: d.cards[0].id, billMonth: '2027-01', installment: { groupId: 'g', index: 2, count: 6, totalAmount: 60000 }, createdAt: 9,
    }]);
    render(<Transactions />);
    expect(screen.getByText('2/6')).toBeTruthy();
    expect(screen.getByText('Fatura jan.')).toBeTruthy();
  });

  it('shows archived category names', () => {
    const { cat } = setup();
    data.value = { ...data.value, categories: data.value.categories.map((c) => (c.id === cat.id ? { ...c, archived: true } : c)) };
    render(<Transactions />);
    expect([...document.querySelectorAll('.f-li-sub')].map((e) => e.textContent)).toContain('Transporte');
  });

  it('edits a transaction amount and deletes after confirmation', async () => {
    setup();
    render(<Transactions />);
    fireEvent.click(screen.getByText('Almoço'));
    const sheet = screen.getByRole('dialog', { name: 'Editar lançamento' });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Apagar' }));
    fireEvent.click(within(sheet).getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(data.value.transactions.find((t) => t.id === 'b')!.amount).toBe(300));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Editar lançamento' })).toBeNull());
    fireEvent.click(screen.getByText('Almoço'));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Editar lançamento' })).getByRole('button', { name: 'Excluir' }));
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Excluir' }));
    await waitFor(() => expect(data.value.transactions.some((t) => t.id === 'b')).toBe(false));
  });
});
