import { navigate } from '../../app/router';
import { t } from '../../i18n/pt-BR';
import './more.css';

/** Title row with a back button to the Mais menu, shared by every /mais/* sub-screen. */
export function ScreenHeader({ title }: { title: string }) {
  return (
    <header class="fm-header">
      <button type="button" class="f-icon-btn fm-back" aria-label={t.more.back} onClick={() => navigate('/mais')}>‹</button>
      <h1>{title}</h1>
    </header>
  );
}
