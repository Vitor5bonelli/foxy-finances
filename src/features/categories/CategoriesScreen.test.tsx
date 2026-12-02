import { fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { beforeEach, describe, expect, it } from 'vitest';
import { CategoriesScreen } from './CategoriesScreen';
import { data } from '../../state/store';
import { createSeedData } from '../../storage/seed';
import { newId } from '../../domain/ids';

function openEdit(name: string) {
  fireEvent.click(screen.getByText(name));
  return screen.getByRole('dialog', { name: 'Editar categoria' });
}

beforeEach(() => {
  const d = createSeedData(newId);
  const used = d.categories.find((c) => c.name === 'Pets')!;
  data.value = {
    ...d,
    transactions: [{ id: 'x', type: 'expense', amount: 100, date: '2026-12-01', categoryId: used.id, method: 'pix_debit', accountId: d.accounts[0].id, createdAt: 1 }],
  };
});

describe('CategoriesScreen', () => {
  it('offers to archive a category that is in use, then lists it as archived and restorable', async () => {
    render(<CategoriesScreen />);
    fireEvent.click(within(openEdit('Pets')).getAllByRole('button', { name: 'Apagar' }).find((b) => b.classList.contains('f-btn-danger'))!);
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Apagar' }));
    expect(await screen.findByText(/já tem lançamentos/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Arquivar' }));
    await waitFor(() => expect(data.value.categories.find((c) => c.name === 'Pets')!.archived).toBe(true));
    expect(screen.getByText('Arquivadas (1)')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Restaurar' }));
    await waitFor(() => expect(data.value.categories.find((c) => c.name === 'Pets')!.archived).toBe(false));
  });

  it('deletes an unused category', async () => {
    render(<CategoriesScreen />);
    fireEvent.click(within(openEdit('Presentes')).getAllByRole('button', { name: 'Apagar' }).find((b) => b.classList.contains('f-btn-danger'))!);
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Apagar' }));
    await waitFor(() => expect(data.value.categories.some((c) => c.name === 'Presentes')).toBe(false));
  });

  it('creates a category with chosen icon and color', async () => {
    render(<CategoriesScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Nova categoria' }));
    const sheet = screen.getByRole('dialog', { name: 'Nova categoria' });
    fireEvent.input(within(sheet).getByRole('textbox', { name: 'Nome' }), { target: { value: 'Viagens' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'bus' }));
    fireEvent.click(within(sheet).getByRole('button', { name: '#3F8FD2' }));
    fireEvent.click(within(sheet).getByRole('button', { name: 'Salvar' }));
    await waitFor(() => {
      const c = data.value.categories.find((x) => x.name === 'Viagens');
      expect(c).toMatchObject({ icon: 'bus', color: '#3F8FD2', kind: 'expense', archived: false });
    });
  });
});
