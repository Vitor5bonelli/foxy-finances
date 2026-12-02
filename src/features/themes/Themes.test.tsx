import { fireEvent, render, screen } from '@testing-library/preact';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../state/actions', () => ({ updateSettings: vi.fn(async () => {}) }));

import { Themes } from './Themes';
import { updateSettings } from '../../state/actions';
import { data } from '../../state/store';
import { createSeedData } from '../../storage/seed';
import { newId } from '../../domain/ids';
import { getTheme } from '../../themes';

beforeEach(() => {
  vi.clearAllMocks();
  data.value = createSeedData(newId);
});

describe('Themes', () => {
  it('marks the active theme', () => {
    render(<Themes />);
    expect(screen.getByRole('button', { name: /Raposa/ }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: /Papel/ }).getAttribute('aria-pressed')).toBe('false');
  });

  it('applies the picked theme live and saves it', () => {
    render(<Themes />);
    fireEvent.click(screen.getByRole('button', { name: /Papel/ }));
    expect(document.documentElement.style.getPropertyValue('--bg')).toBe(getTheme('papel').tokens.bg);
    expect(updateSettings).toHaveBeenCalledWith({ themeId: 'papel' });
  });
});

describe('LogoPicker', () => {
  it('uploads an image, selects it and remembers it for the splash', async () => {
    const logoMod = await import('./logos');
    vi.spyOn(logoMod, 'imageFileToLogo').mockResolvedValue('data:image/png;base64,AAA');
    vi.mocked(updateSettings).mockImplementation(async (p) => { data.value = { ...data.value, settings: { ...data.value.settings, ...p } }; });
    render(<Themes />);
    const input = document.querySelector('.f-logo-add input') as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: [new File(['x'], 'logo.png', { type: 'image/png' })], configurable: true });
    fireEvent.change(input);
    await vi.waitFor(() => expect(data.value.settings.logos).toHaveLength(1));
    const [logo] = data.value.settings.logos!;
    expect(data.value.settings.logoId).toBe(logo.id);
    expect(localStorage.getItem('foxy-logo')).toBe('data:image/png;base64,AAA');
  });

  it('switches back to the default fox and removes an uploaded logo', async () => {
    vi.mocked(updateSettings).mockImplementation(async (p) => { data.value = { ...data.value, settings: { ...data.value.settings, ...p } }; });
    data.value = { ...data.value, settings: { ...data.value.settings, logos: [{ id: 'l1', dataUrl: 'data:image/png;base64,BBB' }], logoId: 'l1' } };
    render(<Themes />);
    expect(screen.getByRole('button', { name: 'Logo 1' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Logo padrão' }));
    await vi.waitFor(() => expect(data.value.settings.logoId).toBeUndefined());
    expect(localStorage.getItem('foxy-logo')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Remover logo: Logo 1/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Remover logo' }));
    await vi.waitFor(() => expect(data.value.settings.logos).toEqual([]));
  });

  it('shows an error for an unreadable image', async () => {
    const logoMod = await import('./logos');
    vi.spyOn(logoMod, 'imageFileToLogo').mockRejectedValue(new Error('bad'));
    render(<Themes />);
    const input = document.querySelector('.f-logo-add input') as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: [new File(['x'], 'x.txt')], configurable: true });
    fireEvent.change(input);
    expect(await screen.findByText(/Não foi possível ler essa imagem/)).toBeTruthy();
  });
});
