import type { AppData, Method, Transaction } from './types';
import { formatDateBR, todayISO } from './dates';

export const APP_ID = 'foxy-finances';
export const SCHEMA_VERSION = 1;

export function serializeBackup(data: AppData, now: Date): { filename: string; json: string } {
  const envelope = { app: APP_ID, schemaVersion: SCHEMA_VERSION, exportedAt: now.toISOString(), data };
  return { filename: `foxy-finances-backup-${todayISO(now)}.json`, json: JSON.stringify(envelope) };
}

export type ParseResult =
  | { ok: true; data: AppData; counts: Record<'transactions' | 'categories' | 'goals' | 'recurring', number> }
  | { ok: false; error: 'invalid_json' | 'not_foxy' | 'newer_version' | 'bad_shape' };

const ARRAY_KEYS = ['accounts', 'cards', 'categories', 'transactions', 'recurring', 'budgets', 'goals', 'goalContributions'] as const;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

const TX_TYPES = ['expense', 'income', 'transfer'];
const hasId = (x: unknown) => isObject(x) && typeof x.id === 'string';

function validDate(s: unknown): boolean {
  if (typeof s !== 'string' || !DATE_RE.test(s)) return false;
  const m = Number(s.slice(5, 7));
  const d = Number(s.slice(8, 10));
  return m >= 1 && m <= 12 && d >= 1 && d <= 31;
}

function hasValidShape(d: unknown): boolean {
  if (!isObject(d)) return false;
  for (const k of ARRAY_KEYS) if (!Array.isArray(d[k])) return false;
  if (!isObject(d.settings)) return false;
  for (const k of ['accounts', 'cards', 'categories', 'recurring', 'goals', 'goalContributions'] as const) {
    if (!(d[k] as unknown[]).every(hasId)) return false;
  }
  if (!(d.budgets as unknown[]).every((b) => isObject(b) && typeof b.categoryId === 'string' && Number.isSafeInteger(b.monthlyLimit))) return false;
  return (d.transactions as unknown[]).every(
    (t) =>
      isObject(t) &&
      typeof t.id === 'string' &&
      TX_TYPES.includes(t.type as string) &&
      typeof t.createdAt === 'number' &&
      Number.isSafeInteger(t.amount) &&
      validDate(t.date),
  );
}

/** Upgrades data from an older schema version to the current one. v1 is the identity. */
export function migrate(raw: unknown, fromVersion: number): AppData {
  switch (fromVersion) {
    case 1:
      return raw as AppData;
    default:
      throw new Error(`Unsupported schema version ${fromVersion}`);
  }
}

export function parseBackup(text: string): ParseResult {
  let env: unknown;
  try {
    env = JSON.parse(text);
  } catch {
    return { ok: false, error: 'invalid_json' };
  }
  if (!isObject(env) || env.app !== APP_ID) return { ok: false, error: 'not_foxy' };
  const version = env.schemaVersion;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) return { ok: false, error: 'bad_shape' };
  if (version > SCHEMA_VERSION) return { ok: false, error: 'newer_version' };
  const data = migrate(env.data, version);
  if (!hasValidShape(data)) return { ok: false, error: 'bad_shape' };
  return {
    ok: true,
    data,
    counts: {
      transactions: data.transactions.length,
      categories: data.categories.length,
      goals: data.goals.length,
      recurring: data.recurring.length,
    },
  };
}

const TYPE_LABEL = { expense: 'despesa', income: 'receita', transfer: 'transferência' } as const;
const METHOD_LABEL: Record<Method, string> = { pix_debit: 'Pix/Débito', credit: 'Crédito', cash: 'Dinheiro' };

function field(s: string): string {
  return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function csvAmount(c: number): string {
  const abs = Math.abs(c);
  return `${c < 0 ? '-' : ''}${Math.floor(abs / 100)},${String(abs % 100).padStart(2, '0')}`;
}

function billLabel(m: string): string {
  const [y, mo] = m.split('-');
  return `${mo}/${y}`;
}

export function transactionsToCSV(data: AppData): string {
  const names = (list: { id: string; name: string }[]) => new Map(list.map((x) => [x.id, x.name]));
  const cats = names(data.categories);
  const accs = names(data.accounts);
  const cards = names(data.cards);
  const sorted: Transaction[] = [...data.transactions].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
  const rows = sorted.map((t) =>
    [
      formatDateBR(t.date),
      TYPE_LABEL[t.type],
      csvAmount(t.amount),
      t.categoryId ? (cats.get(t.categoryId) ?? '') : '',
      t.description ?? '',
      t.method ? METHOD_LABEL[t.method] : '',
      t.accountId ? (accs.get(t.accountId) ?? '') : '',
      t.cardId ? (cards.get(t.cardId) ?? '') : '',
      t.billMonth ? billLabel(t.billMonth) : '',
    ]
      .map(field)
      .join(';'),
  );
  return '\uFEFF' + ['data;tipo;valor;categoria;descrição;método;conta;cartão;fatura', ...rows].join('\r\n');
}
