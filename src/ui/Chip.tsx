import type { ComponentChildren } from 'preact';
import { Icon } from './Icon';

export function Chip({ selected, onClick, icon, children }: { selected: boolean; onClick: () => void; icon?: string; children: ComponentChildren }) {
  return (
    <button type="button" class={`f-chip${selected ? ' sel' : ''}`} aria-pressed={selected} onClick={onClick}>
      {icon && <Icon name={icon} size={18} />}
      {children}
    </button>
  );
}
