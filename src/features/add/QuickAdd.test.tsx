import { fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../state/actions', () => ({
  addExpense: vi.fn(async () => {}),
  addIncome: vi.fn(async () => {}),
  addTransfer: vi.fn(async () => {}),
}));

import { QuickAdd } from './QuickAdd';
import { quickAddOpen, openQuickAdd } from '../../app/router';
import { data, today } from '../../state/store';
import { addExpense, addIncome, addTransfer } from '../../state/actions';
import { createSeedData } from '../../storage/seed';
import { newId } from '../../domain/ids';
import type { Recurring } from '../../domain/types';

const press = (digits: string) => {
  for (const d of digits) fireEvent.click(screen.getByRole('button', { name: d }));
};
const saveBtn = () => screen.getByRole('button', { name: 'Salvar' }) as HTMLButtonElement;

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 1, 12));
  data.value = createSeedData(newId);
  today.value = '2026-12-01';
  quickAddOpen.value = false;
  openQuickAdd();
});

afterEach(() => vi.useRealTimers());

describe('QuickAdd', () => {
  it('disables Salvar at zero amount and without category', () => {
    render(<QuickAdd />);
    expect(saveBtn().disabled).toBe(true);
    press('25');
    expect(saveBtn().disabled).toBe(true); // still no category
    fireEvent.click(screen.getByRole('button', { name: /Alimentação/ }));
    expect(saveBtn().disabled).toBe(false);
  });

  it('caps the amount at MAX_CENTS when pressing 9 twelve times', () => {
    render(<QuickAdd />);
    for (let i = 0; i < 12; i++) press('9');
    expect(screen.getByTestId('qa-amount').textContent).toContain('9.999.999,99');
  });

  it('saves a Pix expense with the right payload, then closes, resets and toasts', async () => {
    render(<QuickAdd />);
    press('2500');
    fireEvent.click(screen.getByRole('button', { name: /Alimentação/ }));
    fireEvent.click(screen.getByRole('button', { name: /Pix/ }));
    fireEvent.click(saveBtn());
    const food = data.value.categories.find((c) => c.name === 'Alimentação' && c.kind === 'expense')!;
    await waitFor(() => expect(addExpense).toHaveBeenCalledTimes(1));
    expect(addExpense).toHaveBeenCalledWith(expect.objectContaining({ amount: 2500, method: 'pix_debit', categoryId: food.id, date: '2026-12-01' }));
    await waitFor(() => expect(quickAddOpen.value).toBe(false));
    expect(screen.getByText('Lançamento salvo')).toBeTruthy();
    expect(screen.getByTestId('qa-amount').textContent).toContain('0,00');
  });

  it('ignores a second tap in the same frame (single save)', async () => {
    let release!: () => void;
    vi.mocked(addExpense).mockImplementationOnce(() => new Promise<void>((r) => { release = r; }));
    render(<QuickAdd />);
    press('2500');
    fireEvent.click(screen.getByRole('button', { name: /Alimentação/ }));
    const btn = saveBtn();
    btn.click();
    btn.click();
    release();
    await waitFor(() => expect(quickAddOpen.value).toBe(false));
    expect(addExpense).toHaveBeenCalledTimes(1);
  });

  it('previews installments and the bill month for credit', () => {
    render(<QuickAdd />);
    press('9000');
    fireEvent.click(screen.getByRole('button', { name: 'Crédito' }));
    fireEvent.click(screen.getByRole('button', { name: 'Mais parcelas' }));
    fireEvent.click(screen.getByRole('button', { name: 'Mais parcelas' }));
    expect(screen.getByText(/3x de R\$\s30,00/)).toBeTruthy();
    expect(screen.getByText(/Fatura de \w+\./)).toBeTruthy();
  });

  it('saves a credit purchase with installments and card', async () => {
    render(<QuickAdd />);
    press('9000');
    fireEvent.click(screen.getByRole('button', { name: /Alimentação/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Crédito' }));
    fireEvent.click(screen.getByRole('button', { name: 'Mais parcelas' }));
    fireEvent.click(saveBtn());
    await waitFor(() => expect(addExpense).toHaveBeenCalled());
    expect(addExpense).toHaveBeenCalledWith(expect.objectContaining({ method: 'credit', installments: 2, cardId: data.value.cards[0].id }));
  });

  it('saves income to the chosen account', async () => {
    render(<QuickAdd />);
    fireEvent.click(screen.getByRole('tab', { name: 'Receita' }));
    press('100000');
    fireEvent.click(screen.getByRole('button', { name: /Salário/ }));
    fireEvent.click(saveBtn());
    await waitFor(() => expect(addIncome).toHaveBeenCalled());
    expect(addIncome).toHaveBeenCalledWith(expect.objectContaining({ amount: 100000, accountId: data.value.accounts.find((a) => a.type === 'bank')!.id }));
  });

  it('transfer requires different accounts', async () => {
    render(<QuickAdd />);
    fireEvent.click(screen.getByRole('tab', { name: 'Transferência' }));
    press('500');
    const [from, to] = screen.getAllByRole('combobox') as HTMLSelectElement[];
    expect(from.value).not.toBe(to.value);
    fireEvent.change(to, { target: { value: from.value } });
    expect(saveBtn().disabled).toBe(true);
    const other = data.value.accounts.find((a) => a.id !== from.value)!;
    fireEvent.change(to, { target: { value: other.id } });
    fireEvent.click(saveBtn());
    await waitFor(() => expect(addTransfer).toHaveBeenCalledWith(expect.objectContaining({ amount: 500, accountId: from.value, toAccountId: other.id })));
  });

  it('lists categories with Outros last', () => {
    render(<QuickAdd />);
    const labels = screen.getAllByRole('button').map((b) => b.textContent ?? '').filter((x) => /Alimentação|Outros|Transporte/.test(x));
    expect(labels[labels.length - 1]).toMatch(/Outros/);
  });

  const salaryRecurring = (): Recurring => ({
    id: 'rec-sal', type: 'income', amount: 300000, categoryId: data.value.categories.find((c) => c.name === 'Salário')!.id, method: 'pix_debit',
    accountId: data.value.accounts[0].id, dayOfMonth: 5, description: 'Salário', active: true, expected: true, skipped: [],
  });

  it('income matching a single pending recurring passes its recurringId', async () => {
    data.value = { ...data.value, recurring: [salaryRecurring()] };
    render(<QuickAdd />);
    fireEvent.click(screen.getByRole('tab', { name: 'Receita' }));
    press('300000');
    fireEvent.click(screen.getByRole('button', { name: /Salário/ }));
    fireEvent.click(saveBtn());
    await waitFor(() => expect(addIncome).toHaveBeenCalledWith(expect.objectContaining({ recurringId: 'rec-sal' })));
  });

  it('shows an account picker for Pix with several bank accounts and passes accountId', async () => {
    const extra = { id: 'bank2', name: 'Zeta Bank', type: 'bank' as const, initialBalance: 0 };
    data.value = { ...data.value, accounts: [...data.value.accounts, extra] };
    render(<QuickAdd />);
    press('100');
    fireEvent.click(screen.getByRole('button', { name: /Alimentação/ }));
    const select = screen.getByRole('combobox') as HTMLSelectElement;
    fireEvent.change(select, { target: { value: 'bank2' } });
    fireEvent.click(saveBtn());
    await waitFor(() => expect(addExpense).toHaveBeenCalledWith(expect.objectContaining({ accountId: 'bank2' })));
  });

  it('always passes accountId for cash; no picker with a single cash account', async () => {
    render(<QuickAdd />);
    press('100');
    fireEvent.click(screen.getByRole('button', { name: /Alimentação/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Dinheiro' }));
    expect(screen.queryByRole('combobox')).toBeNull();
    fireEvent.click(saveBtn());
    const cash = data.value.accounts.find((a) => a.type === 'cash')!;
    await waitFor(() => expect(addExpense).toHaveBeenCalledWith(expect.objectContaining({ method: 'cash', accountId: cash.id })));
  });
});
