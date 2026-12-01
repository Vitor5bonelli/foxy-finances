import type { ComponentChildren } from 'preact';
import { Icon } from './Icon';

export function EmptyState({ icon, text, action }: { icon: string; text: string; action?: ComponentChildren }) {
  return (
    <div class="f-empty">
      <span class="f-empty-icon"><Icon name={icon} size={34} /></span>
      <p>{text}</p>
      {action}
    </div>
  );
}
