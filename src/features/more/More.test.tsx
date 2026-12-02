import { fireEvent, render, screen } from '@testing-library/preact';
import { beforeEach, describe, expect, it } from 'vitest';
import { More } from './More';
import { route } from '../../app/router';
import { data } from '../../state/store';
import { createSeedData } from '../../storage/seed';
import { newId } from '../../domain/ids';

beforeEach(() => { data.value = createSeedData(newId); route.value = '/mais'; });

describe('More', () => {
  it('links every sub-screen', () => {
    render(<More />);
    const targets: [string, string][] = [
      ['Cartão', '/mais/cartao'], ['Orçamentos', '/mais/orcamentos'], ['Metas', '/mais/metas'], ['Recorrentes', '/mais/recorrentes'],
      ['Contas', '/mais/contas'], ['Categorias', '/mais/categorias'], ['Temas', '/mais/temas'], ['Backup e restauração', '/mais/backup'],
    ];
    for (const [name, path] of targets) {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${name}`) }));
      expect(route.value).toBe(path);
    }
  });

  it('shows the storage status and version', () => {
    render(<More />);
    expect(screen.getByTestId('storage-status').textContent).toContain('Armazenamento não garantido');
    data.value = { ...data.value, settings: { ...data.value.settings, persistGranted: true } };
    render(<More />);
    expect(screen.getAllByTestId('storage-status').pop()!.textContent).toContain('Armazenamento protegido');
    expect(document.body.textContent).toMatch(/versão \d/);
  });
});
