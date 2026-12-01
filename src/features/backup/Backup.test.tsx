import { fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../state/actions', async () => {
  const real = await vi.importActual<typeof import('../../domain/backup')>('../../domain/backup');
  return {
    updateSettings: vi.fn(async () => {}),
    wipeAll: vi.fn(async () => {}),
    restoreFromText: vi.fn(async (text: string) => real.parseBackup(text)),
  };
});

import { Backup } from './Backup';
import { restoreFromText, updateSettings, wipeAll } from '../../state/actions';
import { data } from '../../state/store';
import { createSeedData } from '../../storage/seed';
import { newId } from '../../domain/ids';
import { serializeBackup } from '../../domain/backup';

const fileInput = () => document.querySelector('input[type=file]') as HTMLInputElement;
const pick = (text: string) => {
  const file = new File([text], 'b.json', { type: 'application/json' });
  Object.defineProperty(fileInput(), 'files', { value: [file], configurable: true });
  fireEvent.change(fileInput());
};

beforeEach(() => {
  vi.clearAllMocks();
  data.value = createSeedData(newId);
  Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true });
  Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
});

describe('Backup', () => {
  it('shows "Nunca" when there is no backup', () => {
    render(<Backup />);
    expect(screen.getByText('Nunca')).toBeTruthy();
  });

  it('shows an error for an invalid file and no confirm dialog', async () => {
    render(<Backup />);
    pick('isto nao e json');
    await screen.findByText('Arquivo inválido');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(restoreFromText).not.toHaveBeenCalled();
  });

  it('maps not_foxy', async () => {
    render(<Backup />);
    pick('{"app":"outro"}');
    await screen.findByText('Este arquivo não é um backup do Foxy Finances');
  });

  it('previews a valid backup, confirms and restores', async () => {
    const src = createSeedData(newId);
    src.settings.themeId = 'papel';
    render(<Backup />);
    pick(serializeBackup(src, new Date()).json);
    await screen.findByText(/0 lançamentos/);
    expect(screen.getByRole('alertdialog').textContent).toContain('Isso substitui todos os dados atuais');
    fireEvent.click(screen.getByRole('button', { name: 'Substituir' }));
    await screen.findByText('Backup restaurado com sucesso');
    expect(restoreFromText).toHaveBeenCalledTimes(1);
  });

  it('exports via download fallback and records lastBackupAt', async () => {
    render(<Backup />);
    fireEvent.click(screen.getByRole('button', { name: 'Exportar backup' }));
    await waitFor(() => expect(updateSettings).toHaveBeenCalledWith({ lastBackupAt: expect.any(Number) }));
    await waitFor(() => expect(URL.revokeObjectURL).toHaveBeenCalled());
  });

  it('does not record lastBackupAt when the share is cancelled', async () => {
    const share = vi.fn(async () => { throw new DOMException('cancel', 'AbortError'); });
    Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true });
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    render(<Backup />);
    fireEvent.click(screen.getByRole('button', { name: 'Exportar backup' }));
    await waitFor(() => expect(share).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 20));
    expect(updateSettings).not.toHaveBeenCalled();
  });

  it('wipes only after two confirmations', async () => {
    render(<Backup />);
    fireEvent.click(screen.getByRole('button', { name: 'Apagar todos os dados' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(wipeAll).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Apagar tudo' }));
    await waitFor(() => expect(wipeAll).toHaveBeenCalledTimes(1));
  });
});
