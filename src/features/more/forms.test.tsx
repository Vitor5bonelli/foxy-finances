import { fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { describe, expect, it } from 'vitest';
import { AmountSheet } from './forms';

describe('AmountSheet', () => {
  it('shows the provided errorText when saving fails', async () => {
    render(<AmountSheet open title="Limite" initial={100} errorText="Falha no cartão" onClose={() => {}} onSave={async () => { throw new Error('x'); }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(screen.getByText('Falha no cartão')).toBeTruthy());
  });
});
