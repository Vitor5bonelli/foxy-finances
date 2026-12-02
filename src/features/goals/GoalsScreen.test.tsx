import { fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { beforeEach, describe, expect, it } from 'vitest';
import { GoalsScreen } from './GoalsScreen';
import { data, today } from '../../state/store';
import { createSeedData } from '../../storage/seed';
import { newId } from '../../domain/ids';
import { goalBalance } from '../../domain/stats';

beforeEach(() => {
  today.value = '2026-12-02';
  const d = createSeedData(newId);
  data.value = {
    ...d,
    goals: [{ id: 'g', name: 'Viagem', target: 100000, icon: 'target', color: '#E8743B', isEmergencyFund: false }],
    goalContributions: [{ id: 'c', goalId: 'g', amount: 50000, date: '2026-12-01' }],
  };
});

describe('GoalsScreen', () => {
  it('shows 50% for 50000 of 100000', () => {
    render(<GoalsScreen />);
    expect(screen.getByTestId('goal-pct-g').textContent).toBe('50%');
  });

  it('shows the real percentage above 100% while the bar stays capped', () => {
    data.value = { ...data.value, goalContributions: [{ id: 'c', goalId: 'g', amount: 150000, date: '2026-12-01' }] };
    render(<GoalsScreen />);
    expect(screen.getByTestId('goal-pct-g').textContent).toBe('150%');
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('100');
  });

  it('blocks a withdrawal larger than the balance', () => {
    render(<GoalsScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Retirar' }));
    const sheet = screen.getByRole('dialog', { name: 'Viagem' });
    for (const k of ['6', '00', '00']) fireEvent.click(within(sheet).getByRole('button', { name: k }));
    expect(within(sheet).getByRole('alert').textContent).toContain('Saldo insuficiente');
    expect((within(sheet).getAllByRole('button', { name: 'Retirar' }).pop() as HTMLButtonElement).disabled).toBe(true);
  });

  it('stores a withdrawal as a negative contribution', async () => {
    render(<GoalsScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Retirar' }));
    const sheet = screen.getByRole('dialog', { name: 'Viagem' });
    fireEvent.click(within(sheet).getByRole('button', { name: '1' }));
    fireEvent.click(within(sheet).getByRole('button', { name: '00' }));
    fireEvent.click(within(sheet).getAllByRole('button', { name: 'Retirar' }).pop()!);
    await waitFor(() => expect(goalBalance('g', data.value.goalContributions)).toBe(49900));
  });

  it('creates a goal', async () => {
    render(<GoalsScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Nova meta' }));
    const sheet = screen.getByRole('dialog', { name: 'Nova meta' });
    fireEvent.input(within(sheet).getByRole('textbox', { name: 'Nome' }), { target: { value: 'Reserva' } });
    fireEvent.click(within(sheet).getByRole('button', { name: '5' }));
    fireEvent.click(within(sheet).getByRole('button', { name: '00' }));
    fireEvent.click(within(sheet).getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(data.value.goals.find((g) => g.name === 'Reserva')?.target).toBe(500));
  });
});
