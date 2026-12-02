import { fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { beforeEach, describe, expect, it } from 'vitest';
import { AccountsScreen } from './AccountsScreen';
import { quickAddOpen, quickAddPrefill } from '../../app/router';
import { data } from '../../state/store';
import { createSeedData } from '../../storage/seed';
import { newId } from '../../domain/ids';

beforeEach(() => { data.value = createSeedData(newId); quickAddOpen.value = false; quickAddPrefill.value = undefined; });

describe('AccountsScreen', () => {
  it('opens quick add as a transfer', () => {
    render(<AccountsScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Transferir' }));
    expect(quickAddOpen.value).toBe(true);
    expect(quickAddPrefill.value?.type).toBe('transfer');
  });

  it('edits name and initial balance', async () => {
    render(<AccountsScreen />);
    fireEvent.click(screen.getByText('Nubank', { selector: '.f-li-title' }));
    const sheet = screen.getByRole('dialog', { name: 'Editar conta' });
    fireEvent.input(within(sheet).getByRole('textbox', { name: 'Nome' }), { target: { value: 'Banco' } });
    fireEvent.click(within(sheet).getByRole('button', { name: '1' }));
    fireEvent.click(within(sheet).getByRole('button', { name: '00' }));
    fireEvent.click(within(sheet).getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(data.value.accounts.find((a) => a.name === 'Banco')?.initialBalance).toBe(100));
  });

  it('adds a cash account', async () => {
    render(<AccountsScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Nova conta' }));
    const sheet = screen.getByRole('dialog', { name: 'Nova conta' });
    fireEvent.input(within(sheet).getByRole('textbox', { name: 'Nome' }), { target: { value: 'Cofre' } });
    fireEvent.click(within(sheet).getByRole('tab', { name: 'Dinheiro' }));
    fireEvent.click(within(sheet).getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(data.value.accounts.find((a) => a.name === 'Cofre')?.type).toBe('cash'));
  });
});
