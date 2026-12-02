import { fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { beforeEach, describe, expect, it } from 'vitest';
import { CardScreen } from './CardScreen';
import { payBill } from '../../state/actions';
import { data, today } from '../../state/store';
import { createSeedData } from '../../storage/seed';
import { newId } from '../../domain/ids';

const nbsp = (s: string | null) => (s ?? '').replace(/ /g, ' ');

beforeEach(() => {
  today.value = '2026-12-05';
  const d = createSeedData(newId);
  const food = d.categories.find((c) => c.name === 'Alimentação')!;
  const pets = d.categories.find((c) => c.name === 'Pets')!;
  const card = { ...d.cards[0], limit: 500000 };
  const item = (id: string, amount: number, categoryId: string, description: string) => ({
    id, type: 'expense' as const, amount, date: '2026-11-20', categoryId, description, method: 'credit' as const, cardId: card.id, billMonth: '2026-12', createdAt: 1,
  });
  data.value = { ...d, cards: [card], transactions: [item('a', 60000, food.id, 'Pizza'), item('b', 30000, pets.id, 'Ração')] };
});

describe('CardScreen', () => {
  it('shows the paga chip after paying the full bill', async () => {
    render(<CardScreen />);
    expect(screen.getByText('Fechada')).toBeTruthy();
    await payBill(data.value.cards[0].id, '2026-12', 90000, '2026-12-02');
    await waitFor(() => expect(screen.getByText('Paga')).toBeTruthy());
  });

  it('computes the available limit from unpaid bills and hides it without a limit', () => {
    const { unmount } = render(<CardScreen />);
    const card = screen.getByText('Limite disponível').closest('section') as HTMLElement;
    expect(nbsp(card.textContent)).toContain('R$ 4.100,00');
    unmount();
    data.value = { ...data.value, cards: [{ ...data.value.cards[0], limit: undefined }] };
    render(<CardScreen />);
    expect(screen.queryByText('Limite disponível')).toBeNull();
  });

  it('lists bill items grouped by category with totals', () => {
    render(<CardScreen />);
    fireEvent.click(screen.getByRole('button', { name: /Fatura de dezembro/ }));
    const sheet = screen.getByRole('dialog', { name: 'Fatura de dezembro' });
    const food = within(sheet).getByRole('region', { name: 'Alimentação' });
    expect(nbsp(food.textContent)).toContain('R$ 600,00');
    expect(within(food).getByText('Pizza')).toBeTruthy();
    expect(within(sheet).getByRole('region', { name: 'Pets' })).toBeTruthy();
  });

  it('pays the remaining amount from the bill detail', async () => {
    render(<CardScreen />);
    fireEvent.click(screen.getByRole('button', { name: /Fatura de dezembro/ }));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Fatura de dezembro' })).getByRole('button', { name: 'Pagar fatura' }));
    const pay = screen.getByRole('dialog', { name: 'Pagar fatura' });
    expect(nbsp(within(pay).getByTestId('pay-amount').textContent)).toContain('R$ 900,00');
    fireEvent.click(within(pay).getByRole('button', { name: 'Pagar' }));
    await waitFor(() => expect(data.value.transactions.some((t) => t.type === 'transfer' && t.amount === 90000)).toBe(true));
  });

  it('shows the recalculation count in a banner and saves a limit of zero as no limit', async () => {
    render(<CardScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Recalcular faturas abertas' }));
    await waitFor(() => expect(screen.getByText(/Nenhum lançamento precisou mudar/)).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /^Limite/ }));
    const sheet = screen.getByRole('dialog', { name: 'Limite' });
    for (let i = 0; i < 8; i++) fireEvent.click(within(sheet).getByRole('button', { name: 'Apagar' }));
    fireEvent.click(within(sheet).getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(data.value.cards[0].limit).toBeUndefined());
  });

  it('changes the closing day', async () => {
    render(<CardScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Aumentar dia: Dia de fechamento' }));
    await waitFor(() => expect(data.value.cards[0].closingDay).toBe(4));
  });

  it('hides the status chip for months with a zero bill', () => {
    render(<CardScreen />);
    expect(screen.queryByText('Paga')).toBeNull();
  });
});
