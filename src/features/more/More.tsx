import { Card, Icon, ListItem } from '../../ui';
import { navigate } from '../../app/router';
import { data } from '../../state/store';
import { t } from '../../i18n/pt-BR';
import './more.css';

export const APP_VERSION = '1.0.0';
const T = t.more;

const ITEMS: { path: string; icon: string; title: string; hint: string }[] = [
  { path: '/mais/cartao', icon: 'card', title: T.items.card, hint: T.items.cardHint },
  { path: '/mais/orcamentos', icon: 'chart', title: T.items.budgets, hint: T.items.budgetsHint },
  { path: '/mais/metas', icon: 'target', title: T.items.goals, hint: T.items.goalsHint },
  { path: '/mais/recorrentes', icon: 'repeat', title: T.items.recurring, hint: T.items.recurringHint },
  { path: '/mais/contas', icon: 'wallet', title: T.items.accounts, hint: T.items.accountsHint },
  { path: '/mais/categorias', icon: 'tag', title: T.items.categories, hint: T.items.categoriesHint },
  { path: '/mais/temas', icon: 'palette', title: T.items.themes, hint: T.items.themesHint },
  { path: '/mais/backup', icon: 'download', title: T.items.backup, hint: T.items.backupHint },
];

export function More() {
  const persisted = data.value.settings.persistGranted === true;
  return (
    <div class="fm-screen">
      <h1 class="fm-title">{T.title}</h1>
      <Card>
        <div class="fm-menu">
          {ITEMS.map((i) => (
            <ListItem
              key={i.path} icon={i.icon} title={i.title} subtitle={i.hint}
              right={<span class="fm-chev"><Icon name="chevron" size={20} /></span>}
              onClick={() => navigate(i.path)}
            />
          ))}
        </div>
      </Card>
      <Card title={T.storage}>
        <p class={`fm-storage ${persisted ? 'fm-storage-ok' : 'fm-storage-no'}`} data-testid="storage-status">
          <Icon name={persisted ? 'check' : 'alert'} size={20} />
          <span>{persisted ? T.persisted : T.notPersisted}</span>
        </p>
      </Card>
      <p class="fm-muted fm-version">{T.version(APP_VERSION)}</p>
    </div>
  );
}
