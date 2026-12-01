import { render } from 'preact';
import { App } from './app/App';
import { applyTheme, getTheme } from './themes';
import './ui/global.css';

applyTheme(getTheme('raposa'));

const root = document.getElementById('app');
if (!root) {
  throw new Error('Elemento #app não encontrado');
}

render(<App />, root);
