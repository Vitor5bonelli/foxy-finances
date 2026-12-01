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
