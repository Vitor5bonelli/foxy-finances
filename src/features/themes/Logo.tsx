import { data } from '../../state/store';
import { t } from '../../i18n/pt-BR';
import { logoSrc } from './logos';

/** The app logo the owner picked in Temas (default: the fox). */
export function Logo({ size = 96 }: { size?: number }) {
  return (
    <img
      class="f-logo"
      src={logoSrc(data.value.settings)}
      alt={t.appName}
      width={size}
      height={size}
      style={{ width: `${size}px`, height: `${size}px` }}
    />
  );
}
