import { render } from 'preact';
import { App } from './app/App';

const root = document.getElementById('app');
if (!root) {
  throw new Error('Elemento #app não encontrado');
}

render(<App />, root);
