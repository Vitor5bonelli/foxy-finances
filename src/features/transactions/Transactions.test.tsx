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

  describe('installments', () => {
    const amountsOf = () => data.value.transactions.filter((x) => x.installment).sort((a, b) => a.installment!.index - b.installment!.index).map((x) => x.amount);

    function group(amounts: number[], paidFirst = false) {
      const d = createSeedData(newId);
      const card = d.cards[0];
      const total = amounts.reduce((a, b) => a + b, 0);
      const txs: Transaction[] = amounts.map((amount, i) => ({
        id: 'i' + (i + 1), type: 'expense', amount, date: '2026-12-01', categoryId: d.categories[0].id, description: 'TV', method: 'credit',
        cardId: card.id, billMonth: ['2026-12', '2027-01', '2027-02'][i], createdAt: i,
        installment: { groupId: 'g', index: i + 1, count: amounts.length, totalAmount: total },
      }));
      if (paidFirst) txs.push({ id: 'pay', type: 'transfer', amount: amounts[0], date: '2026-12-01', accountId: d.accounts[0].id, cardId: card.id, billMonth: '2026-12', createdAt: 99 });
      data.value = { ...d, transactions: txs };
    }
    const openRow = (label: string) => fireEvent.click(screen.getByText(label).closest('button')!);
    const sheet = () => screen.getByRole('dialog', { name: 'Editar lançamento' });
    const clear = (n: number) => { for (let i = 0; i < n; i++) fireEvent.click(within(sheet()).getByRole('button', { name: 'Apagar' })); };
    const press = (digits: string) => { for (const dg of digits) fireEvent.click(within(sheet()).getByRole('button', { name: dg })); };
    const save = () => fireEvent.click(within(sheet()).getByRole('button', { name: 'Salvar' }));
    const choose = (name: string) => fireEvent.click(within(sheet()).getByRole('button', { name }));

    it('Só esta changes one installment only', async () => {
      group([3334, 3333, 3333]);
      render(<Transactions />);
      openRow('2/3');
      clear(1); press('5');
      save(); choose('Só esta');
      await waitFor(() => expect(amountsOf()).toEqual([3334, 3335, 3333]));
    });

    it('Todas on a fresh group rebuilds every installment', async () => {
      group([3334, 3333, 3333]);
      render(<Transactions />);
      openRow('2/3');
      clear(1); press('4');
      save(); choose('Todas');
      await waitFor(() => expect(amountsOf()).toEqual([3334, 3334, 3334]));
    });

    it('Todas gives 1000 in 3x the new per-installment value with remainder handled', async () => {
      group([334, 333, 333]);
      render(<Transactions />);
      openRow('2/3');
      clear(1); press('4');
      save(); choose('Todas');
      await waitFor(() => expect(amountsOf()).toEqual([334, 334, 334]));
    });

    it('Todas keeps installments on a paid bill and applies the value to open ones', async () => {
      group([3334, 3333, 3333], true);
      render(<Transactions />);
      openRow('2/3');
      clear(4); press('3500');
      save(); choose('Todas');
      await waitFor(() => expect(amountsOf()).toEqual([3334, 3500, 3500]));
    });

    it('blocks Todas when the edited installment is on a paid bill and its amount changed', () => {
      group([3334, 3333, 3333], true);
      render(<Transactions />);
      openRow('1/3');
      clear(1);
      save();
      expect((within(sheet()).getByRole('button', { name: 'Todas' }) as HTMLButtonElement).disabled).toBe(true);
    });

    it('delete scope Só esta removes one installment', async () => {
      group([3334, 3333, 3333]);
      render(<Transactions />);
      openRow('2/3');
      fireEvent.click(within(sheet()).getByRole('button', { name: 'Excluir' }));
      expect(screen.getByText('Excluir só esta parcela ou todas?')).toBeTruthy();
      choose('Só esta');
      await waitFor(() => expect(amountsOf()).toEqual([3334, 3333]));
    });

    it('delete scope Todas removes the whole group', async () => {
      group([3334, 3333, 3333]);
      render(<Transactions />);
      openRow('2/3');
      fireEvent.click(within(sheet()).getByRole('button', { name: 'Excluir' }));
      choose('Todas');
      await waitFor(() => expect(amountsOf()).toEqual([]));
    });

    it('shows the action error in a Banner instead of crashing', async () => {
      setup();
      render(<Transactions />);
      fireEvent.click(screen.getByText('Almoço'));
      data.value = { ...data.value, transactions: [] };
      save();
      await waitFor(() => expect(within(sheet()).getByRole('alert').textContent).toBe('Lançamento não encontrado.'));
    });
  });

  it('groups category filter options by kind so Outros is not ambiguous', () => {
    setup();
    render(<Transactions />);
    const select = screen.getByLabelText('Categoria') as HTMLSelectElement;
    const groups = [...select.querySelectorAll('optgroup')].map((g) => g.label);
    expect(groups).toEqual(['Despesas', 'Receitas']);
    expect(within(select.querySelectorAll('optgroup')[0] as HTMLElement).getAllByText('Outros')).toHaveLength(1);
  });
});
