import type { JSX } from 'preact';
import { Dashboard } from '../features/dashboard/Dashboard';
import { Transactions } from '../features/transactions/Transactions';
import { Stats } from '../features/stats/Stats';
import { Themes } from '../features/themes/Themes';
import { Backup } from '../features/backup/Backup';
import { Onboarding } from '../features/onboarding/Onboarding';
import { More } from '../features/more/More';
import { ScreenHeader } from '../features/more/ScreenHeader';
import { CardScreen } from '../features/card/CardScreen';
import { BudgetsScreen } from '../features/budgets/BudgetsScreen';
import { GoalsScreen } from '../features/goals/GoalsScreen';
import { RecurringScreen } from '../features/recurring/RecurringScreen';
import { AccountsScreen } from '../features/accounts/AccountsScreen';
import { CategoriesScreen } from '../features/categories/CategoriesScreen';
import { t } from '../i18n/pt-BR';

type Screen = () => JSX.Element;

/** Adds the shared back-to-Mais header to a screen that has none of its own. */
const withBack = (path: string, Inner: Screen): Screen => () => (
  <div>
    <ScreenHeader title={t.shell.screens[path]} />
    <Inner />
  </div>
);

/** Route path -> screen. */
export const SCREENS: Record<string, Screen> = {
  '/': Dashboard,
  '/extrato': Transactions,
  '/analises': Stats,
  '/mais': More,
  '/mais/cartao': CardScreen,
  '/mais/orcamentos': BudgetsScreen,
  '/mais/metas': GoalsScreen,
  '/mais/recorrentes': RecurringScreen,
  '/mais/contas': AccountsScreen,
  '/mais/categorias': CategoriesScreen,
  '/mais/temas': withBack('/mais/temas', Themes),
  '/mais/backup': withBack('/mais/backup', Backup),
  '/onboarding': Onboarding,
};
