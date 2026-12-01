import type { ComponentChildren } from 'preact';
import { Icon } from './Icon';

export function Banner({ tone, children, action }: { tone: 'info' | 'warning' | 'danger' | 'success'; children: ComponentChildren; action?: ComponentChildren }) {
  return (
    <div class={`f-banner f-banner-${tone}`} role={tone === 'danger' ? 'alert' : 'status'}>
      <Icon name={tone === 'success' ? 'check' : 'alert'} size={20} />
      <span class="f-banner-text">{children}</span>
      {action}
    </div>
  );
}
