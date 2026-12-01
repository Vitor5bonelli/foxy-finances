import { describe, it, expect } from 'vitest';
import { serializeBackup, parseBackup, migrate, transactionsToCSV, APP_ID, SCHEMA_VERSION } from './backup';
import type { AppData } from './types';

function sample(): AppData {
  return {
    accounts: [{ id: 'a1', name: 'Nubank', type: 'bank', initialBalance: 1000 }],
    cards: [{ id: 'c1', name: 'Cartão; "Azul"', closingDay: 10, dueDay: 17, payFromAccountId: 'a1' }],
    categories: [
      { id: 'k1', name: 'Alimentação', icon: 'x', color: '#fff', kind: 'expense', archived: false },
      { id: 'k2', name: 'Salário', icon: 'x', color: '#fff', kind: 'income', archived: false },
    ],
    transactions: [
      { id: 't2', type: 'income', amount: 500000, date: '2026-12-01', categoryId: 'k2', method: 'pix_debit', accountId: 'a1', createdAt: 2 },
      { id: 't1', type: 'expense', amount: 123456, date: '2026-12-05', categoryId: 'k1', description: 'Mercado', method: 'pix_debit', accountId: 'a1', createdAt: 1 },
      { id: 't3', type: 'expense', amount: 5, date: '2026-11-20', categoryId: 'k1', description: 'a;b\n"c"', method: 'credit', cardId: 'c1', billMonth: '2026-12', createdAt: 3 },
      { id: 't4', type: 'transfer', amount: 1000, date: '2026-12-02', accountId: 'a1', createdAt: 4 },
    ],
    recurring: [], budgets: [], goals: [], goalContributions: [],
    settings: { themeId: 'dark', lastBackupAt: null, onboardingDone: true, backupReminderDays: 7, persistGranted: null },
  };
}

describe('backup', () => {
  it('round-trips', () => {
    const d = sample();
    const r = parseBackup(serializeBackup(d, new Date(2026, 11, 1)).json);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data).toEqual(d);
      expect(r.counts).toEqual({ transactions: 4, categories: 2, goals: 0, recurring: 0 });
    }
  });
  it('filename uses local date', () => {
    expect(serializeBackup(sample(), new Date(2026, 11, 1, 23, 59)).filename).toBe('foxy-finances-backup-2026-12-01.json');
    expect(APP_ID).toBe('foxy-finances');
    expect(SCHEMA_VERSION).toBe(1);
  });
  it('rejects bad input', () => {
    const env = (o: object) => JSON.stringify({ app: APP_ID, schemaVersion: 1, exportedAt: 'x', ...o });
    expect(parseBackup('{')).toEqual({ ok: false, error: 'invalid_json' });
    expect(parseBackup('{"app":"other"}')).toEqual({ ok: false, error: 'not_foxy' });
    expect(parseBackup('null')).toEqual({ ok: false, error: 'not_foxy' });
    expect(parseBackup(env({ schemaVersion: 2, data: sample() }))).toEqual({ ok: false, error: 'newer_version' });
    const missing: Partial<AppData> = sample();
    delete missing.transactions;
    expect(parseBackup(env({ data: missing }))).toEqual({ ok: false, error: 'bad_shape' });
    const bad = sample(); bad.transactions[0].amount = 12.5;
    expect(parseBackup(env({ data: bad }))).toEqual({ ok: false, error: 'bad_shape' });
    const bad2 = sample(); bad2.transactions[0].date = '1/2/2026';
    expect(parseBackup(env({ data: bad2 }))).toEqual({ ok: false, error: 'bad_shape' });
    expect(parseBackup(env({ data: { ...sample(), settings: null } }))).toEqual({ ok: false, error: 'bad_shape' });
    expect(parseBackup(env({}))).toEqual({ ok: false, error: 'bad_shape' });
    const mut = (f: (d: AppData) => void) => { const d = sample(); f(d); return parseBackup(env({ data: d })); };
    const BAD = { ok: false, error: 'bad_shape' };
    expect(mut((d) => { (d.accounts as unknown[]).push(null); })).toEqual(BAD);
    expect(mut((d) => { d.budgets.push({ monthlyLimit: 100 } as never); })).toEqual(BAD);
    expect(mut((d) => { (d.transactions[0] as { type: string }).type = 'loan'; })).toEqual(BAD);
    expect(mut((d) => { (d.transactions[0] as { createdAt: unknown }).createdAt = 'x'; })).toEqual(BAD);
    expect(mut((d) => { d.transactions[0].amount = 1e300; })).toEqual(BAD);
    expect(mut((d) => { d.transactions[0].date = '2026-13-45'; })).toEqual(BAD);
    expect(parseBackup(env({ data: [] }))).toEqual(BAD);
  });
  it('migrate v1 is identity', () => {
    const d = sample();
    expect(migrate(d, 1)).toBe(d);
  });
});

describe('transactionsToCSV', () => {
  const csv = transactionsToCSV(sample());
  const lines = csv.slice(1).split('\r\n');
  it('has BOM and header', () => {
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(lines[0]).toBe('data;tipo;valor;categoria;descrição;método;conta;cartão;fatura');
  });
  it('orders by date and formats rows', () => {
    expect(lines).toHaveLength(5);
    expect(lines[2]).toBe('01/12/2026;receita;5000,00;Salário;;Pix/Débito;Nubank;;');
    expect(csv).toContain('05/12/2026;despesa;1234,56;Alimentação;Mercado;Pix/Débito;Nubank;;');
    expect(csv).toContain('02/12/2026;transferência;10,00;;;;Nubank;;');
  });
  it('escapes and shows card/bill', () => {
    expect(csv).toContain('20/11/2026;despesa;0,05;Alimentação;"a;b\n""c""";Crédito;;"Cartão; ""Azul""";12/2026');
  });
});
