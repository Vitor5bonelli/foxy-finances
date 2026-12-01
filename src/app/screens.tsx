import type { JSX } from 'preact';
import { Dashboard } from '../features/dashboard/Dashboard';
import { Transactions } from '../features/transactions/Transactions';

/** Route path -> screen. Later tasks register the remaining routes here. */
export const SCREENS: Record<string, () => JSX.Element> = {
  '/': Dashboard,
  '/extrato': Transactions,
};
