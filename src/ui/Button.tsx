import type { ComponentChildren } from 'preact';

interface Props {
  variant?: 'primary' | 'ghost' | 'danger';
  block?: boolean;
  onClick?: () => void;
  children: ComponentChildren;
  disabled?: boolean;
}

export function Button({ variant = 'primary', block, onClick, children, disabled }: Props) {
  return (
    <button
      type="button"
      class={`f-btn f-btn-${variant}${block ? ' f-block' : ''}`}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}
