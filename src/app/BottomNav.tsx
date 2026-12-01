import { Icon } from '../ui';
import { openQuickAdd, route } from './router';
import { t } from '../i18n/pt-BR';

const isActive = (href: string, path: string) => (href === '/' ? path === '/' : path === href || path.startsWith(`${href}/`));

function NavLink({ href, icon, label }: { href: string; icon: string; label: string }) {
  return (
    <a href={`#${href}`} aria-current={isActive(href, route.value) ? 'page' : undefined}>
      <Icon name={icon} size={24} />
      <span>{label}</span>
    </a>
  );
}

export function BottomNav() {
  return (
    <nav class="f-nav" aria-label="Navegação principal">
      <NavLink href="/" icon="home" label={t.nav.home} />
      <NavLink href="/extrato" icon="list" label={t.nav.transactions} />
      <button type="button" class="f-nav-add" aria-label={t.nav.add} onClick={() => openQuickAdd()}>
        <Icon name="plus" size={30} />
      </button>
      <NavLink href="/analises" icon="chart" label={t.nav.stats} />
      <NavLink href="/mais" icon="menu" label={t.nav.more} />
    </nav>
  );
}
