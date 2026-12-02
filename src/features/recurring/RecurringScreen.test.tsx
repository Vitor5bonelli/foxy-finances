import { fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecurringScreen } from './RecurringScreen';
import { data } from '../../state/store';
import { createSeedData } from '../../storage/seed';
import { newId } from '../../domain/ids';

beforeEach(() => { data.value = createSeedData(newId); });

function openNew() {
  fireEvent.click(screen.getByRole('button', { name: 'Nova recorrência' }));
  return screen.getByRole('dialog', { name: 'Nova recorrência' });
}

describe('RecurringScreen', () => {
  it('creates an expense recurring on a card', async () => {
    render(<RecurringScreen />);
    const sheet = openNew();
    expect((within(sheet).getByRole('button', { name: 'Salvar' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(within(sheet).getByRole('button', { name: '9' }));
    fireEvent.click(within(sheet).getByRole('button', { name: '00' }));
    fireEvent.click(within(sheet).getByRole('button', { name: 'Assinaturas' }));
    fireEvent.click(within(sheet).getByRole('button', { name: 'Crédito' }));
    fireEvent.input(within(sheet).getByRole('textbox', { name: 'Descrição' }), { target: { value: 'Netflix' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Aumentar dia' }));
    fireEvent.click(within(sheet).getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(data.value.recurring[0]).toMatchObject({
      type: 'expense', amount: 900, method: 'credit', cardId: data.value.cards[0].id, accountId: undefined, dayOfMonth: 2, description: 'Netflix', expected: false, active: true,
    }));
  });

  it('shows the expected toggle only for income', () => {
    render(<RecurringScreen />);
    const sheet = openNew();
    expect(within(sheet).queryByLabelText('Considerar como receita prevista')).toBeNull();
    fireEvent.click(within(sheet).getByRole('tab', { name: 'Receita' }));
    expect(within(sheet).getByLabelText('Considerar como receita prevista')).toBeTruthy();
  });

  it('edits and deletes an item', async () => {
    const d = data.value;
    const cat = d.categories.find((c) => c.name === 'Salário')!;
    data.value = { ...d, recurring: [{ id: 'r', type: 'income', amount: 300000, categoryId: cat.id, method: 'pix_debit', accountId: d.accounts[0].id, dayOfMonth: 5, description: 'Salário', active: true, expected: true, skipped: ['2026-11'] }] };
    render(<RecurringScreen />);
    fireEvent.click(screen.getByText('Salário', { selector: '.f-li-title' }));
    const sheet = screen.getByRole('dialog', { name: 'Editar recorrência' });
    fireEvent.click(within(sheet).getAllByRole('button', { name: 'Apagar' }).find((b) => b.classList.contains('f-btn-danger'))!);
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Apagar' }));
    await waitFor(() => expect(data.value.recurring).toHaveLength(0));
  });
});
