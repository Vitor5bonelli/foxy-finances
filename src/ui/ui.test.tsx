import { act, fireEvent, render, screen } from '@testing-library/preact';
import { describe, expect, it, vi } from 'vitest';
import { Keypad } from './Keypad';
import { Donut } from './Donut';
import { ProgressBar } from './ProgressBar';
import { MonthPicker } from './MonthPicker';
import { Sheet } from './Sheet';
import { AmountDisplay } from './AmountDisplay';
import { Field } from './Field';
import { BarChart } from './BarChart';
import { ConfirmDialog } from './ConfirmDialog';
import { MAX_CENTS } from '../domain/money';

describe('Keypad', () => {
  it('shifts digits into cents and backspaces', () => {
    const onChange = vi.fn();
    const { rerender } = render(<Keypad valueCents={0} onChange={onChange} />);
    let v = 0;
    for (const d of ['1', '2', '3', '4']) {
      fireEvent.click(screen.getByRole('button', { name: d }));
      v = onChange.mock.calls.at(-1)![0];
      rerender(<Keypad valueCents={v} onChange={onChange} />);
    }
    expect(v).toBe(1234);
    fireEvent.click(screen.getByRole('button', { name: 'Apagar' }));
    expect(onChange).toHaveBeenLastCalledWith(123);
  });
  it('ignores input beyond MAX_CENTS and supports 00', () => {
    const onChange = vi.fn();
    render(<Keypad valueCents={MAX_CENTS} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: '5' }));
    fireEvent.click(screen.getByRole('button', { name: '00' }));
    expect(onChange).not.toHaveBeenCalled();
    render(<Keypad valueCents={5} onChange={onChange} />);
    fireEvent.click(screen.getAllByRole('button', { name: '00' })[1]);
    expect(onChange).toHaveBeenCalledWith(500);
  });
});

describe('Donut', () => {
  it('renders empty ring without NaN when all zero', () => {
    const { container } = render(
      <Donut slices={[{ value: 0, color: 'red', label: 'a' }, { value: 0, color: 'blue', label: 'b' }]} />,
    );
    expect(container.querySelector('svg')).toBeTruthy();
    expect(container.innerHTML).not.toMatch(/NaN|Infinity|undefined/);
  });
  it('renders slices', () => {
    const { container } = render(
      <Donut slices={[{ value: 30, color: 'red', label: 'a' }, { value: 70, color: 'blue', label: 'b' }]} />,
    );
    expect(container.innerHTML).not.toMatch(/NaN/);
    expect(container.querySelectorAll('circle[data-slice]').length).toBe(2);
  });
});

describe('BarChart', () => {
  it('handles all-zero values', () => {
    const { container } = render(
      <BarChart groups={[{ label: 'jan', values: [{ value: 0, color: 'red' }] }]} />,
    );
    expect(container.innerHTML).not.toMatch(/NaN|Infinity/);
  });
});

describe('ProgressBar', () => {
  it('caps width at 100%', () => {
    const { container } = render(<ProgressBar ratio={1.3} level="danger" />);
    expect((container.querySelector('[data-fill]') as HTMLElement).style.width).toBe('100%');
  });
  it('handles NaN ratio', () => {
    const { container } = render(<ProgressBar ratio={NaN} level="ok" />);
    expect((container.querySelector('[data-fill]') as HTMLElement).style.width).toBe('0%');
  });
});

describe('MonthPicker', () => {
  it('navigates months', () => {
    const onChange = vi.fn();
    render(<MonthPicker value="2026-12" onChange={onChange} />);
    expect(screen.getByText(/dezembro/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Próximo mês' }));
    expect(onChange).toHaveBeenCalledWith('2027-01');
    fireEvent.click(screen.getByRole('button', { name: 'Mês anterior' }));
    expect(onChange).toHaveBeenCalledWith('2026-11');
  });
});

describe('Sheet', () => {
  it('closes on overlay tap', () => {
    const onClose = vi.fn();
    render(<Sheet open onClose={onClose} title="T">x</Sheet>);
    fireEvent.click(screen.getByTestId('sheet-overlay'));
    expect(onClose).toHaveBeenCalled();
  });
});

describe('AmountDisplay', () => {
  it('formats BRL', () => {
    const { container } = render(<AmountDisplay cents={123456} />);
    expect(container.textContent).toContain('1.234,56');
  });
});

describe('ConfirmDialog', () => {
  it('confirms and cancels', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(<ConfirmDialog open text="Apagar?" confirmLabel="Apagar" onConfirm={onConfirm} onCancel={onCancel} />);
    fireEvent.click(screen.getByRole('button', { name: 'Apagar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onConfirm).toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalled();
  });
});

describe('UI kit fixes', () => {
  it('Sheet closes on Escape, has no empty heading and keeps children until the transition ends', () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    const { rerender, container } = render(<Sheet open onClose={onClose}>contéudo</Sheet>);
    expect(container.querySelector('h2')).toBeNull();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
    rerender(<Sheet open={false} onClose={onClose}>contéudo</Sheet>);
    expect(container.textContent).toContain('contéudo');
    act(() => { vi.advanceTimersByTime(350); });
    expect(container.textContent).not.toContain('contéudo');
    expect(container.querySelector('.f-sheet-root.hidden')).toBeTruthy();
    vi.useRealTimers();
  });

  it('Field does not wrap children in a label', () => {
    const { container } = render(<Field label="X" id="x"><button type="button">a</button></Field>);
    expect(container.querySelector('label button')).toBeNull();
    expect(container.querySelector('label')?.getAttribute('for')).toBe('x');
  });

  it('AmountDisplay shows a dash for non-finite values', () => {
    const { container } = render(<AmountDisplay cents={NaN} />);
    expect(container.textContent).toBe('—');
  });
});
