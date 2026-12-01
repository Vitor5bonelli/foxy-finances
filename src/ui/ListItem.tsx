import type { ComponentChildren } from 'preact';
import { Icon } from './Icon';

interface Props { icon?: string; color?: string; title: string; subtitle?: string; right?: ComponentChildren; onClick?: () => void }

export function ListItem({ icon, color, title, subtitle, right, onClick }: Props) {
  const body = (
    <>
      {icon && (
        <span class="f-li-icon" style={color ? { color, background: `color-mix(in srgb, ${color} 16%, transparent)` } : undefined}>
          <Icon name={icon} size={22} />
        </span>
      )}
      <span class="f-li-text">
        <span class="f-li-title">{title}</span>
        {subtitle && <span class="f-li-sub">{subtitle}</span>}
      </span>
      {right && <span class="f-li-right">{right}</span>}
    </>
  );
  return onClick ? (
    <button type="button" class="f-li f-press" onClick={onClick}>{body}</button>
  ) : (
    <div class="f-li">{body}</div>
  );
}
