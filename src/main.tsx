import { render } from 'preact';
import { registerSW } from 'virtual:pwa-register';
import { App } from './app/App';
import { applyUpdate, needRefresh } from './app/pwa';
import { data, initStore, refreshToday } from './state/store';
import { applyTheme, getTheme } from './themes';
import { rememberSplashLogo } from './features/themes/logos';
import './ui/global.css';

const root = document.getElementById('app');
if (!root) {
  throw new Error('Elemento #app não encontrado');
}

await initStore();
applyTheme(getTheme(data.value.settings.themeId));
rememberSplashLogo(data.value.settings); // keeps the splash in sync after a restore or wipe
render(<App />, root);
hideSplash();

/** Fades out the static splash from index.html, keeping it up at least ~1.2 s so it can be read. */
function hideSplash(): void {
  const splash = document.getElementById('splash');
  if (!splash) return;
  const wait = Math.max(0, 1200 - performance.now());
  setTimeout(() => {
    splash.classList.add('out');
    setTimeout(() => splash.remove(), 450);
  }, wait);
}

document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refreshToday(); });
window.addEventListener('focus', refreshToday);

const updateSW = registerSW({ onNeedRefresh: () => { needRefresh.value = true; } });
applyUpdate.value = () => { void updateSW(true); };
