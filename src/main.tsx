import { render } from 'preact';
import { registerSW } from 'virtual:pwa-register';
import { App } from './app/App';
import { applyUpdate, needRefresh } from './app/pwa';
import { data, initStore } from './state/store';
import { applyTheme, getTheme } from './themes';
import './ui/global.css';

const root = document.getElementById('app');
if (!root) {
  throw new Error('Elemento #app não encontrado');
}

await initStore();
applyTheme(getTheme(data.value.settings.themeId));
render(<App />, root);

const updateSW = registerSW({ onNeedRefresh: () => { needRefresh.value = true; } });
applyUpdate.value = () => { void updateSW(true); };
