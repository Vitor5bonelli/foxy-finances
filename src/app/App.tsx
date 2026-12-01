import { Banner, Button, EmptyState } from '../ui';
import { BottomNav } from './BottomNav';
import { applyUpdate, needRefresh } from './pwa';
import { route } from './router';
import { QuickAdd } from '../features/add/QuickAdd';
import { SCREENS } from './screens';
import { data, loadError } from '../state/store';
import { t } from '../i18n/pt-BR';

export function App() {
  if (loadError.value) {
    return (
      <main class="f-boot-error">
        <div role="alert">
        <EmptyState
          icon="alert"
          text={`${loadError.value} ${t.shell.loadErrorHint}`}
          action={<Button onClick={() => location.reload()}>{t.shell.reload}</Button>}
        />
        </div>
      </main>
    );
  }
  const onboarding = !data.value.settings.onboardingDone;
  const path = onboarding ? '/onboarding' : route.value;
  const Screen = SCREENS[path];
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
        {Screen ? <Screen /> : <EmptyState icon="fox" text={`${t.shell.screens[path] ?? ''} — ${t.shell.soon}`} />}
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
