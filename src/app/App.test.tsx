import { render, screen } from '@testing-library/preact';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('App', () => {
  it('renders the Foxy Finances heading', () => {
    render(<App />);
    expect(screen.getByText('Foxy Finances')).toBeTruthy();
  });
});
