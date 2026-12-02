import type { AppData, Category } from '../domain/types';

export const PALETTE = [
  '#E8743B', '#4CAF7A', '#3F8FD2', '#8E6BBF', '#E5B83A', '#D9546E', '#2BA6A0', '#F08BB0', '#7C8B3A',
  '#5B6ED6', '#B5764A', '#E0654F', '#3C9D5D', '#C25BB5', '#6B7A8F', '#D98E2B', '#4FA3C7',
];

const EXPENSE: [string, string][] = [
  ['Alimentação', 'food'], ['Mercado', 'cart'], ['Transporte', 'bus'], ['Moradia', 'home'], ['Contas', 'bolt'],
  ['Saúde', 'health'], ['Lazer', 'party'], ['Compras', 'bag'], ['Assinaturas', 'repeat'], ['Educação', 'book'],
  ['Pets', 'paw'], ['Presentes', 'gift'], ['Outros', 'dots'],
];
const INCOME: [string, string][] = [
  ['Salário', 'wallet'], ['Freela', 'laptop'], ['Reembolso', 'refund'], ['Outros', 'dots'],
];

export function createSeedData(newId: () => string): AppData {
  const nubank = { id: newId(), name: 'Nubank', type: 'bank' as const, initialBalance: 0 };
  const cash = { id: newId(), name: 'Dinheiro', type: 'cash' as const, initialBalance: 0 };
  const categories: Category[] = [
    ...EXPENSE.map(([name, icon]) => ({ name, icon, kind: 'expense' as const })),
    ...INCOME.map(([name, icon]) => ({ name, icon, kind: 'income' as const })),
  ].map((c, i) => ({ id: newId(), ...c, color: PALETTE[i % PALETTE.length], archived: false }));
  return {
    accounts: [nubank, cash],
    cards: [{ id: newId(), name: 'Nubank Crédito', closingDay: 3, dueDay: 10, payFromAccountId: nubank.id }],
    categories,
    transactions: [],
    recurring: [],
    budgets: [],
    goals: [],
    goalContributions: [],
    settings: { themeId: 'raposa', lastBackupAt: null, onboardingDone: false, backupReminderDays: 7, persistGranted: null },
  };
}
