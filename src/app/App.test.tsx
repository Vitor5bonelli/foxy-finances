import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from './App';
import { navigate, normalizePath, quickAddOpen, route } from './router';
import { needRefresh } from './pwa';
import { data, loadError } from '../state/store';
import { createSeedData } from '../storage/seed';
import { newId } from '../domain/ids';

function setOnboarded(done: boolean) {
  const d = createSeedData(newId);
  data.value = { ...d, settings: { ...d.settings, onboardingDone: done } };
}

beforeEach(() => {
  setOnboarded(true);
  quickAddOpen.value = false;
  loadError.value = null;
  needRefresh.value = false;
  navigate('/');
});

describe('router', () => {
  it('normalizes unknown paths to /', () => {
    expect(normalizePath('#/nada')).toBe('/');
    expect(normalizePath('')).toBe('/');
    expect(normalizePath('#/mais/temas')).toBe('/mais/temas');
    expect(normalizePath('#/extrato/')).toBe('/extrato');
  });
  it('navigate updates the route signal and hash', () => {
    navigate('/analises');
    expect(route.value).toBe('/analises');
    expect(location.hash).toBe('#/analises');
  });
});

describe('App shell', () => {
  it('shows the 5-slot nav and marks the active tab', () => {
    navigate('/extrato');
    render(<App />);
    expect(screen.getByRole('link', { name: 'Extrato' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: 'Início' }).getAttribute('aria-current')).toBeNull();
    for (const n of ['Análises', 'Mais', 'Adicionar']) expect(screen.getByRole(n === 'Adicionar' ? 'button' : 'link', { name: n })).toBeTruthy();
  });

  it('opens quick add from the center button', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }));
    expect(quickAddOpen.value).toBe(true);
  });

  it('forces onboarding when not done, without nav', () => {
    setOnboarded(false);
    render(<App />);
    expect(screen.getByText('Oi, eu sou o Foxy!')).toBeTruthy();
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  it('shows the update banner when a new version is waiting', () => {
    needRefresh.value = true;
    render(<App />);
    expect(screen.getByText('Nova versão disponível — Atualizar')).toBeTruthy();
  });

  it('renders the dashboard at / and the extrato at /extrato', () => {
    render(<App />);
    expect(screen.getByTestId('hero')).toBeTruthy();
    cleanup();
    navigate('/extrato');
    render(<App />);
    expect(screen.getByRole('searchbox')).toBeTruthy();
  });

  it('shows a full-screen error without nav when loading failed', () => {
    loadError.value = 'Não foi possível carregar os dados.';
    render(<App />);
    expect(screen.getByRole('alert').textContent).toContain('Não foi possível carregar os dados.');
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Adicionar' })).toBeNull();
  });
});
