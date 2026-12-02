import { fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { beforeEach, describe, expect, it } from 'vitest';
import { Dashboard } from './Dashboard';
import { data, selectedMonth, today } from '../../state/store';
import { createSeedData } from '../../storage/seed';
import { newId } from '../../domain/ids';
import { route } from '../../app/router';
import type { AppData, Transaction } from '../../domain/types';

const nbsp = (s: string | null) => (s ?? '').replace(/\u00a0/g, ' ');

function worked(): AppData {
  const d = createSeedData(newId);
  const bank = d.accounts[0];
  const card = d.cards[0];
  const cat = d.categories.find((c) => c.kind === 'expense')!;
  const inc = d.categories.find((c) => c.kind === 'income')!;
  const base = { categoryId: cat.id, createdAt: 1 };
  const txs: Transaction[] = [
    { id: 'freela', type: 'income', amount: 80000, date: '2026-12-01', categoryId: inc.id, method: 'pix_debit', accountId: bank.id, createdAt: 1 },
    { id: 'pix', type: 'expense', amount: 60000, date: '2026-12-01', method: 'pix_debit', accountId: bank.id, ...base },
    { id: 'c1', type: 'expense', amount: 90000, date: '2026-11-20', method: 'credit', cardId: card.id, billMonth: '2026-12', ...base },
  ];
  return {
    ...d,
    transactions: txs,
    recurring: [
      { id: 'sal', type: 'income', amount: 300000, categoryId: inc.id, method: 'pix_debit', accountId: bank.id, dayOfMonth: 5, description: 'Salário', active: true, expected: true, skipped: [] },
      { id: 'rent', type: 'expense', amount: 100000, categoryId: cat.id, method: 'pix_debit', accountId: bank.id, dayOfMonth: 8, description: 'Aluguel', active: true, expected: false, skipped: [] },
    ],
    settings: { ...d.settings, onboardingDone: true, lastBackupAt: Date.now() },
  };
}

beforeEach(() => {
  data.value = createSeedData(newId);
  today.value = '2026-12-02';
  selectedMonth.value = '2026-12';
  route.value = '/';
});

describe('Dashboard', () => {
  it('renders zeros without NaN for a new user', () => {
    render(<Dashboard />);
    expect(nbsp(screen.getByTestId('hero').textContent)).toContain('R$ 0,00');
    expect(document.body.textContent).not.toMatch(/NaN|Infinity|undefined/);
  });

  it('shows the spec worked example: R$ 1.300,00 free to spend', () => {
    data.value = worked();
    render(<Dashboard />);
    expect(nbsp(screen.getByTestId('hero').textContent)).toContain('R$ 1.300,00');
    expect(screen.getByText('Aluguel')).toBeTruthy();
  });

  it('shows the backup banner when never backed up and navigates to backup', () => {
    render(<Dashboard />);
    fireEvent.click(screen.getByRole('button', { name: 'Fazer backup' }));
    expect(route.value).toBe('/mais/backup');
  });

  it('hides the backup banner after a recent backup', () => {
    data.value = worked();
    render(<Dashboard />);
    expect(screen.queryByRole('button', { name: 'Fazer backup' })).toBeNull();
  });

  it('opens the pay sheet with the remaining amount and pays the bill', async () => {
    data.value = worked();
    render(<Dashboard />);
    fireEvent.click(screen.getByRole('button', { name: 'Pagar' }));
    const sheet = screen.getByRole('dialog', { name: 'Pagar fatura' });
    expect(nbsp(within(sheet).getByTestId('pay-amount').textContent)).toContain('R$ 900,00');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Pagar' }));
    await waitFor(() => expect(data.value.transactions.some((t) => t.type === 'transfer' && t.amount === 90000 && t.billMonth === '2026-12')).toBe(true));
  });

  it('confirms a pending recurring item with an edited amount', async () => {
    data.value = worked();
    render(<Dashboard />);
    const row = screen.getByText('Aluguel').closest('.f-li') as HTMLElement;
    fireEvent.click(within(row).getByRole('button', { name: 'Confirmar' }));
    const sheet = screen.getByRole('dialog', { name: 'Confirmar lançamento' });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Apagar' }));
    fireEvent.click(within(sheet).getByRole('button', { name: '5' }));
    fireEvent.click(within(sheet).getByRole('button', { name: 'Confirmar' }));
    await waitFor(() => expect(data.value.transactions.find((t) => t.recurringId === 'rent')?.amount).toBe(100005));
  });

  it('skips a pending recurring item', async () => {
    data.value = worked();
    render(<Dashboard />);
    const row = screen.getByText('Aluguel').closest('.f-li') as HTMLElement;
    fireEvent.click(within(row).getByRole('button', { name: 'Pular' }));
    await waitFor(() => expect(data.value.recurring.find((r) => r.id === 'rent')!.skipped).toContain('2026-12'));
  });

  it('shows no minus sign or status chip when spent and bill are zero', () => {
    render(<Dashboard />);
    expect(nbsp(screen.getByTestId('hero').textContent)).not.toContain('−');
    expect(screen.queryByText('Paga')).toBeNull();
  });
});
