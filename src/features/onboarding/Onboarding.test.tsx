import { fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../state/actions', () => ({
  updateSettings: vi.fn(async () => {}),
  upsertAccount: vi.fn(async () => {}),
  upsertCard: vi.fn(async () => {}),
  upsertRecurring: vi.fn(async () => {}),
}));

import { Onboarding } from './Onboarding';
import { upsertAccount, upsertCard, upsertRecurring, updateSettings } from '../../state/actions';
import { data } from '../../state/store';
import { route } from '../../app/router';
import { createSeedData } from '../../storage/seed';
import { newId } from '../../domain/ids';
import { getTheme } from '../../themes';

let stepNo = 1;
const next = async () => { fireEvent.click(screen.getByRole('button', { name: 'Continuar' })); stepNo++; await screen.findByText('Passo ' + stepNo + ' de 6'); };
const press = (digits: string[]) => { for (const d of digits) fireEvent.click(screen.getByRole('button', { name: d })); };

beforeEach(() => {
  vi.clearAllMocks();
  data.value = createSeedData(newId);
  route.value = '/onboarding';
  stepNo = 1;
});

describe('Onboarding', () => {
  it('creates an expected salary recurring and finishes', async () => {
    render(<Onboarding />);
    await next(); // welcome
    await next(); // balances
    await next(); // card
    fireEvent.click(screen.getByRole('button', { name: /Valor/ }));
    press(['3', '0', '00', '00']);
    fireEvent.click(screen.getByRole('button', { name: 'Pronto' }));
    fireEvent.input(screen.getByRole('spinbutton', { name: 'Dia do recebimento' }), { target: { value: '5' } });
    await next(); // salary
    fireEvent.click(screen.getByRole('button', { name: /Papel/ }));
    expect(document.documentElement.style.getPropertyValue('--bg')).toBe(getTheme('papel').tokens.bg);
    await next(); // theme
    fireEvent.click(screen.getByRole('button', { name: 'Começar' }));
    const salaryCat = data.value.categories.find((c) => c.name === 'Salário' && c.kind === 'income')!;
    const bank = data.value.accounts.find((a) => a.type === 'bank')!;
    await waitFor(() => expect(updateSettings).toHaveBeenCalledWith(expect.objectContaining({ onboardingDone: true })));
    expect(upsertRecurring).toHaveBeenCalledWith(expect.objectContaining({
      type: 'income', expected: true, active: true, amount: 300000, dayOfMonth: 5, categoryId: salaryCat.id,
      accountId: bank.id, method: 'pix_debit', description: 'Salário', skipped: [],
    }));
    expect(updateSettings).toHaveBeenCalledWith(expect.objectContaining({ themeId: 'papel' }));
    expect(route.value).toBe('/');
  });

  it('skipping everything creates nothing but still finishes', async () => {
    render(<Onboarding />);
    for (let i = 2; i <= 6; i++) { fireEvent.click(screen.getByRole('button', { name: 'Pular' })); await screen.findByText('Passo ' + i + ' de 6'); }
    fireEvent.click(screen.getByRole('button', { name: 'Começar' }));
    await waitFor(() => expect(updateSettings).toHaveBeenCalledWith(expect.objectContaining({ onboardingDone: true })));
    expect(upsertRecurring).not.toHaveBeenCalled();
    expect(upsertAccount).not.toHaveBeenCalled();
    expect(upsertCard).not.toHaveBeenCalled();
  });
});
