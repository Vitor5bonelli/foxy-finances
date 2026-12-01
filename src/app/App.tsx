import { Banner, Button, EmptyState } from '../ui';
import { BottomNav } from './BottomNav';
import { applyUpdate, needRefresh } from './pwa';
import { route } from './router';
import { QuickAdd } from '../features/add/QuickAdd';
import { data } from '../state/store';
import { t } from '../i18n/pt-BR';

export function App() {
  const onboarding = !data.value.settings.onboardingDone;
  const path = onboarding ? '/onboarding' : route.value;
  return (
    <>
      {needRefresh.value && (
        <div class="f-update">
          <Banner tone="info" action={<Button onClick={() => applyUpdate.value?.()}>{t.shell.update}</Button>}>
            {t.shell.updateAvailable}
          </Banner>
        </div>
      )}
      <main class="f-main">
        {/* Screens arrive in Tasks 11-14; until then every route shows a placeholder. */}
        <EmptyState icon="fox" text={`${t.shell.screens[path] ?? ''} — ${t.shell.soon}`} />
      </main>
      {!onboarding && (
        <>
          <BottomNav />
          <QuickAdd />
        </>
      )}
    </>
  );
}
