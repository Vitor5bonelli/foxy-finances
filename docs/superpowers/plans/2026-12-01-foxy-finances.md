# Foxy Finances Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build Foxy Finances, an offline, installable, pt-BR personal finance PWA for a Redmi 9, with local IndexedDB data and JSON backup.

**Architecture:** Pure, unit-tested domain functions (`src/domain`) compute everything from a single in-memory `AppData` object. A thin IndexedDB layer (`src/storage`) persists it; Preact Signals (`src/state`) hold it and expose actions; screens (`src/features`) render it with a themeable component kit (`src/ui`) driven entirely by CSS custom properties.

**Tech Stack:** Preact 10, TypeScript (strict), Vite, @preact/signals, idb, vite-plugin-pwa, Vitest, @testing-library/preact, fake-indexeddb, happy-dom.

**Spec:** `docs/superpowers/specs/2026-12-01-foxy-finances-design.md` — every task's implementer reads the spec sections it cites.

## Global Constraints

- All UI text in Brazilian Portuguese, held in `src/i18n/pt-BR.ts`; code identifiers in English.
- Money is integer centavos (`Cents`) everywhere; format only at render with `formatBRL`.
- Dates are local `YYYY-MM-DD` strings (`ISODate`); months are `YYYY-MM` (`YearMonth`). Never use `toISOString()` for dates (UTC shifts the day in Brazil).
- Total JS gzipped ≤ 150 KB (checked by `npm run size`). No chart, icon-font, CSS framework or date library.
- Animations only on `transform`/`opacity`; no `backdrop-filter`.
- No runtime network requests (no web fonts, no analytics). System font stack.
- Components never hard-code colors; only `var(--token)` from Task 9's token list.
- Vite `base: '/foxy-finances/'`; hash-based routing (`#/...`).
- Every screen works with zero data (new user): no `NaN`, `Infinity` or `undefined` rendered — show `—` instead.
- Commits are local only. Never push.

## Review Focus

1. **Local-date vs UTC:** at 22:30 in Brasília, `todayISO()` must return today's date, not tomorrow's → test in Task 2.
2. **Bad restore file:** picking a non-Foxy/garbled/newer JSON must leave existing data untouched → tests in Tasks 6 and 8.
3. **Empty data:** all stats/summary functions on empty arrays return `0` or `null`, never `NaN` → tests in Task 5.
4. **Keypad edge input:** amount 0 cannot be saved; input caps at R$ 9.999.999,99; backspace to empty gives 0 → tests in Task 10.
5. **Category in use:** deleting a category used by any transaction/recurring/budget is refused (archive instead); archived categories still show names in history → test in Task 8.

## File Structure

```
index.html
vite.config.ts            vitest config inline (environment happy-dom)
package.json              scripts: dev, build, preview, test (vitest run), size
scripts/check-size.mjs    gzip-sums dist/assets/*.js, exits 1 if > 150 KB
public/icons/             icon.svg, icon-192.png, icon-512.png, maskable-512.png
src/main.tsx              boot: load data, apply theme, render <App/>
src/domain/types.ts       all data types
src/domain/money.ts       format/parse/split
src/domain/dates.ts       local date helpers
src/domain/bills.ts       card bill rules
src/domain/installments.ts
src/domain/recurring.ts
src/domain/cashflow.ts    cash-flow month, safe-to-spend, balances
src/domain/stats.ts       summaries, series, budgets, goals
src/domain/backup.ts      serialize/parse/migrate/CSV
src/domain/ids.ts         newId()
src/storage/db.ts         IndexedDB repo
src/storage/seed.ts       default data
src/state/store.ts        signals
src/state/actions.ts      mutations (update signal + persist)
src/i18n/pt-BR.ts         all strings
src/themes/tokens.ts      ThemeTokens type + applyTheme
src/themes/{raposa,aurora,papel}.ts, src/themes/index.ts
src/ui/                   Button, Card, Sheet, Chip, SegmentedControl, Keypad, AmountDisplay,
                          ListItem, EmptyState, Banner, ProgressBar, Donut, BarChart,
                          MonthPicker, Icon (icons.tsx), Field, ConfirmDialog, global.css
src/app/router.ts         hash router signal
src/app/App.tsx           shell: screen + BottomNav + QuickAdd sheet
src/app/BottomNav.tsx
src/features/<feature>/   add, dashboard, transactions, stats, card, budgets, goals,
                          recurring, accounts, categories, themes, backup, onboarding, more
docs/THEMES.md            token reference for generating themes
.github/workflows/deploy.yml
README.md
```

Tests live next to code as `*.test.ts(x)`.

## Agent assignment

| Tasks | Model | Why |
|---|---|---|
| 1, 15 | haiku | scaffolding/config, well-specified |
| 2–8 | sonnet | money logic and persistence; mistakes corrupt numbers |
| 9–14 | sonnet | UI and screen wiring |
| reviews | sonnet | per-task spec + quality review |

---

### Task 1: Project scaffold

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/app/App.tsx`, `src/app/App.test.tsx`, `scripts/check-size.mjs`, `.gitignore`

**Interfaces:**
- Produces: `npm test`, `npm run build`, `npm run size`, `npm run dev`; `App` component (placeholder).

- [ ] **Step 1:** `git init`; create Vite Preact-TS project files by hand (no interactive CLI). Dependencies: `preact @preact/signals idb`; dev: `vite @preact/preset-vite typescript vitest happy-dom @testing-library/preact fake-indexeddb vite-plugin-pwa`.
- [ ] **Step 2:** `vite.config.ts`: `base: '/foxy-finances/'`, preact preset, `VitePWA({ registerType: 'prompt', manifest: { name: 'Foxy Finances', short_name: 'Foxy', lang: 'pt-BR', display: 'standalone', start_url: '/foxy-finances/', scope: '/foxy-finances/', background_color: '#16130f', theme_color: '#16130f', icons: [...] }, workbox: { globPatterns: ['**/*.{js,css,html,svg,png}'] } })`; `test: { environment: 'happy-dom' }`. `tsconfig` strict, `jsx: react-jsx`, `jsxImportSource: preact`.
- [ ] **Step 3:** `index.html`: `<html lang="pt-BR">`, viewport `width=device-width, initial-scale=1, viewport-fit=cover`, `<meta name="theme-color">`.
- [ ] **Step 4:** Write `App.test.tsx`: renders `<App/>` and expects text `Foxy Finances`. Run `npm test` → PASS after a placeholder `App`.
- [ ] **Step 5:** `scripts/check-size.mjs`: sum `zlib.gzipSync` sizes of `dist/assets/*.js`, print KB, exit 1 if > 150 KB. Script `size: "vite build && node scripts/check-size.mjs"`. Run `npm run size` → prints total, exit 0.
- [ ] **Step 6:** Commit `chore: scaffold Foxy Finances (Preact + Vite + PWA)`.

### Task 2: Domain types, money, dates, ids

**Files:**
- Create: `src/domain/types.ts`, `src/domain/money.ts`, `src/domain/dates.ts`, `src/domain/ids.ts`, tests `money.test.ts`, `dates.test.ts`

**Interfaces — Produces (exact):**

```ts
// types.ts
export type Cents = number; export type ISODate = string; export type YearMonth = string;
export type Method = 'pix_debit' | 'credit' | 'cash';
export type TxType = 'expense' | 'income' | 'transfer';
export interface Account { id: string; name: string; type: 'bank' | 'cash'; initialBalance: Cents }
export interface CreditCard { id: string; name: string; closingDay: number; dueDay: number; limit?: Cents; payFromAccountId: string }
export interface Category { id: string; name: string; icon: string; color: string; kind: 'expense' | 'income'; archived: boolean }
export interface Installment { groupId: string; index: number /*1-based*/; count: number; totalAmount: Cents }
export interface Transaction {
  id: string; type: TxType; amount: Cents; date: ISODate; categoryId?: string; description?: string;
  method?: Method;            // expenses/income only
  accountId?: string;         // expense pix_debit/cash, income, transfer source
  toAccountId?: string;       // account→account transfer
  cardId?: string; billMonth?: YearMonth; // credit expense, or bill payment transfer
  installment?: Installment; recurringId?: string; createdAt: number;
}
export interface Recurring { id: string; type: 'expense' | 'income'; amount: Cents; categoryId: string; method: Method; accountId?: string; cardId?: string; dayOfMonth: number; description: string; active: boolean; expected: boolean; skipped: YearMonth[] }
export interface Budget { categoryId: string; monthlyLimit: Cents }
export interface Goal { id: string; name: string; target: Cents; deadline?: ISODate; icon: string; color: string; isEmergencyFund: boolean }
export interface GoalContribution { id: string; goalId: string; amount: Cents; date: ISODate }
export interface Settings { themeId: string; lastBackupAt: number | null; onboardingDone: boolean; backupReminderDays: number; persistGranted: boolean | null; totalBudget?: Cents }
export interface AppData { accounts: Account[]; cards: CreditCard[]; categories: Category[]; transactions: Transaction[]; recurring: Recurring[]; budgets: Budget[]; goals: Goal[]; goalContributions: GoalContribution[]; settings: Settings }
```

```ts
// money.ts
export const MAX_CENTS = 999_999_999;
export function formatBRL(c: Cents): string        // Intl pt-BR BRL
export function parseBRL(s: string): Cents | null
export function splitInstallments(total: Cents, count: number): Cents[] // remainder on first
// dates.ts
export function todayISO(now?: Date): ISODate       // local components
export function ym(d: ISODate): YearMonth
export function addMonths(m: YearMonth, n: number): YearMonth
export function daysInMonth(m: YearMonth): number
export function clampDay(m: YearMonth, day: number): ISODate
export function lastNMonths(end: YearMonth, n: number): YearMonth[] // ascending, ends at `end`
export function formatDateBR(d: ISODate): string    // '05/12/2026'
export function formatShortBR(d: ISODate): string   // '5 de dez.'
export function formatMonthBR(m: YearMonth): string // 'dezembro de 2026'
export function dayOfMonth(d: ISODate): number
// ids.ts
export function newId(): string // crypto.randomUUID()
```

- [ ] **Step 1: Failing tests** (normalize NBSP with `.replace(/\s/g,' ')`):
  - `formatBRL(123456)` → `'R$ 1.234,56'`; `formatBRL(-500)` → `'-R$ 5,00'`; `formatBRL(0)` → `'R$ 0,00'`.
  - `parseBRL('1.234,56')`→123456; `'12'`→1200; `'12,5'`→1250; `'R$ 7,00'`→700; `''`→null; `'abc'`→null.
  - `splitInstallments(120000,6)` → six 20000; `splitInstallments(100001,6)` → `[16671,16666,16666,16666,16666,16666]`; sum always equals total.
  - `todayISO(new Date(2026,11,31,22,30))` → `'2026-12-31'` (Review Focus 1).
  - `addMonths('2026-12',1)`→`'2027-01'`; `addMonths('2027-01',-1)`→`'2026-12'`; `daysInMonth('2028-02')`→29; `clampDay('2027-02',31)`→`'2027-02-28'`; `lastNMonths('2027-02',3)`→`['2026-12','2027-01','2027-02']`.
  - `formatShortBR('2026-12-05')`→`'5 de dez.'`; `formatMonthBR('2026-12')`→`'dezembro de 2026'`.
- [ ] **Step 2:** `npm test -- src/domain` → FAIL (modules missing).
- [ ] **Step 3:** Implement. Date math on string parts / `new Date(y, m-1, d)`; never UTC.
- [ ] **Step 4:** `npm test -- src/domain` → PASS.
- [ ] **Step 5:** Commit `feat(domain): types, money and date helpers`.

### Task 3: Credit card bills

**Files:** Create `src/domain/bills.ts`, `src/domain/bills.test.ts`

**Interfaces:**
- Consumes: Task 2 types, `addMonths`, `clampDay`, `ym`.
- Produces:
```ts
type CardDays = Pick<CreditCard, 'closingDay' | 'dueDay'>;
export type BillStatus = 'aberta' | 'fechada' | 'parcial' | 'paga';
export function billMonthFor(purchase: ISODate, card: CardDays): YearMonth
export function billClosingDate(billMonth: YearMonth, card: CardDays): ISODate
export function billDueDate(billMonth: YearMonth, card: CardDays): ISODate
export function billTotal(txs: Transaction[], cardId: string, billMonth: YearMonth): Cents
export function billPaid(txs: Transaction[], cardId: string, billMonth: YearMonth): Cents
export function billStatus(txs: Transaction[], card: CreditCard, billMonth: YearMonth, today: ISODate): BillStatus
export function listBillMonths(txs: Transaction[], cardId: string): YearMonth[] // ascending, distinct
```
Rules (spec 8.4, 8.12): closing date in purchase month = `clampDay(ym(purchase), closingDay)`; purchase `<` closing date → closes this month, else next month. Due month = close month if `dueDay > closingDay`, else close month + 1. `billClosingDate` is the inverse. Status: `paid ≥ total && total > 0` → paga; `0 < paid < total` → parcial; `today ≥ closing date` → fechada (or paga when total is 0); else aberta. `billTotal` sums `type==='expense' && method==='credit'` with matching key; `billPaid` sums `type==='transfer'` with matching key.

- [ ] **Step 1: Failing tests:**
  - closing 3/due 10: `'2026-12-02'`→`'2026-12'`; `'2026-12-03'`→`'2027-01'`; `'2026-12-20'`→`'2027-01'`.
  - closing 28/due 5: `'2026-12-27'`→`'2027-01'`; `'2026-12-28'`→`'2027-02'`.
  - closing 31/due 7: `'2027-02-27'`→`'2027-03'`; `'2027-02-28'`→`'2027-04'`.
  - `billClosingDate('2027-01',{3,10})`→`'2027-01-03'`; `billClosingDate('2027-01',{28,5})`→`'2026-12-28'`; `billDueDate('2027-02',{31,30})`→`'2027-02-28'`.
  - status: total 900, paid 0, before closing → aberta; after closing → fechada; paid 400 → parcial; paid 900 → paga.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat(domain): credit card bill rules`.

### Task 4: Installments and recurring

**Files:** Create `src/domain/installments.ts`, `src/domain/recurring.ts`, tests for both.

**Interfaces:**
- Consumes: Tasks 2–3.
- Produces:
```ts
// installments.ts
export interface CreditPurchaseInput { amount: Cents /*total*/; count: number; date: ISODate; categoryId: string; description?: string; cardId: string }
export function createCreditPurchase(input: CreditPurchaseInput, card: CreditCard, newId: () => string, now: number): Transaction[]
export function regenerateGroup(group: Transaction[], newTotal: Cents, newCount: number, card: CreditCard, isBillPaid: (billMonth: YearMonth) => boolean, newId: () => string, now: number): { removeIds: string[]; add: Transaction[] }
// recurring.ts
export function recurringDate(r: Recurring, month: YearMonth): ISODate
export function isConfirmed(r: Recurring, month: YearMonth, txs: Transaction[]): boolean
export function pendingRecurring(list: Recurring[], month: YearMonth, txs: Transaction[]): Recurring[]
export function confirmRecurring(r: Recurring, month: YearMonth, o: { amount?: Cents; date?: ISODate }, cards: CreditCard[], newId: () => string, now: number): Transaction
```
`createCreditPurchase` with `count === 1` returns one tx without `installment`. Otherwise installment *i* (1-based) has `billMonth = addMonths(billMonthFor(date), i-1)`, same `date`, amounts from `splitInstallments`, shared `groupId`, `type 'expense'`, `method 'credit'`. `regenerateGroup` keeps installments whose bill is paid; remaining amount = `newTotal − Σkept`, remaining count = `newCount − kept.length`, new ones start at bill after the last kept (or the original first bill if none kept), indexes continue from `kept.length + 1`, `count = newCount`, `totalAmount = newTotal`. `pendingRecurring`: `active`, month not in `skipped`, not confirmed. Confirmed = a tx with `recurringId === r.id` and `ym(tx.date) === month`. `confirmRecurring` sets `recurringId`, and for credit computes `billMonth` from the card.

- [ ] **Step 1: Failing tests:**
  - R$1.200 in 6x on `'2026-12-20'` (closing 3/due 10) → 6 txs, amounts 20000, billMonths `'2027-01'..'2027-06'`, indexes 1..6, same groupId.
  - count 1 → 1 tx, `installment` undefined, billMonth `'2027-01'`.
  - regenerate: 6x 20000 with bills 1–2 paid → newTotal 120000, newCount 12 → removes 4 ids; adds 10 txs of 8000, indexes 3..12, first billMonth `'2027-03'`.
  - pending: salary recurring day 5; no tx → pending; tx with recurringId dated in month → not pending; month in `skipped` → not pending; `active:false` → not pending.
  - `recurringDate` with dayOfMonth 31 in `'2027-02'` → `'2027-02-28'`.
  - confirm credit recurring (Netflix day 15, card closing 3/due 10) for `'2026-12'` → billMonth `'2027-01'`, recurringId set; override amount 5590 used.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat(domain): installments and recurring items`.

### Task 5: Cash-flow, safe-to-spend, stats

**Files:** Create `src/domain/cashflow.ts`, `src/domain/stats.ts`, tests for both.

**Interfaces:**
- Consumes: Tasks 2–4.
- Produces:
```ts
// cashflow.ts
export function cashFlowMonth(tx: Transaction): YearMonth | null // credit expense→billMonth; other expense/income→ym(date); transfer→null
export function cashFlowExpenses(txs: Transaction[], month: YearMonth): Transaction[]
export function sumAmounts(txs: Transaction[]): Cents
export interface SafeToSpend { total: Cents; incomeReceived: Cents; expectedIncome: Cents; expenses: Cents; pendingExpenses: Cents }
export function safeToSpend(a: { txs: Transaction[]; recurring: Recurring[]; cards: CreditCard[]; month: YearMonth; today: ISODate }): SafeToSpend
export function accountBalance(account: Account, txs: Transaction[], asOf: ISODate): Cents
export function openBillTotal(txs: Transaction[], card: CreditCard, today: ISODate): { billMonth: YearMonth; total: Cents }
// stats.ts
export interface MonthSummary { income: Cents; expenses: Cents; savings: Cents; savingsRate: number | null }
export function monthSummary(txs: Transaction[], month: YearMonth): MonthSummary
export function categoryBreakdown(txs: Transaction[], month: YearMonth): { categoryId: string; amount: Cents; share: number; prevAmount: Cents }[] // desc by amount
export function monthlySeries(txs: Transaction[], end: YearMonth, n: number): ({ month: YearMonth } & MonthSummary)[]
export function averages(txs: Transaction[], current: YearMonth, n: number): { income: Cents; expenses: Cents } // over the n complete months before `current`
export function spendPace(txs: Transaction[], month: YearMonth, today: ISODate): { perDay: Cents; projected: Cents }
export function topExpenses(txs: Transaction[], month: YearMonth, n: number): Transaction[]
export function futureInstallments(txs: Transaction[], after: YearMonth): { month: YearMonth; amount: Cents }[]
export type BudgetLevel = 'ok' | 'warning' | 'danger';
export function budgetStatus(budgets: Budget[], txs: Transaction[], month: YearMonth): { categoryId: string; limit: Cents; spent: Cents; ratio: number; level: BudgetLevel }[]
export function goalBalance(goalId: string, contributions: GoalContribution[]): Cents
export function emergencyFundMonths(goals: Goal[], contributions: GoalContribution[], txs: Transaction[], current: YearMonth): number | null
```
Definitions are spec 8.5, 8.6, 8.12 verbatim. `safeToSpend`: `incomeReceived` = income dated in month and `≤ today`; `expectedIncome` = Σ `pendingRecurring` items with `type 'income' && expected`; `expenses` = Σ `cashFlowExpenses` (all dates); `pendingExpenses` = Σ pending recurring expenses whose cash-flow month (credit → `billMonthFor(recurringDate, card)`) equals `month`. `accountBalance` counts only txs dated `≤ asOf`: +income to account, −pix_debit/cash expenses from account, −transfers with `accountId`, +transfers with `toAccountId`. Budget levels: ratio < 0.8 ok; 0.8–1.0 warning; > 1.0 danger. `spendPace`: elapsed days = day of `today` if `month === ym(today)`, else days in month; `projected = perDay × daysInMonth`. Rounding: `Math.round` to cents.

- [ ] **Step 1: Failing tests:**
  - **Spec worked example:** card closing 3/due 10; month `'2026-12'`, today `'2026-12-02'`; salary recurring expected 300000 day 5; income freela 80000 dated `'2026-12-01'`; Pix expenses total 60000; credit items with billMonth `'2026-12'` total 90000; rent recurring pix 100000 day 10 pending → `total === 130000`, `expectedIncome 300000`, `expenses 150000`, `pendingExpenses 100000`.
  - Same data + salary confirmed for 310000 on `'2026-12-01'` → `expectedIncome 0`, `incomeReceived 390000`.
  - Bill payment transfer adds nothing to `expenses`.
  - Credit purchase today with billMonth `'2027-01'` not in December expenses; appears in `openBillTotal`.
  - `accountBalance`: initial 100000, income 50000, pix 20000, bill payment transfer 30000, future-dated pix ignored → 100000.
  - `budgetStatus`: limit 80000 with spent 60000 → ok (0.75); 64000 → warning; 90000 → danger.
  - **Empty data (Review Focus 3):** `monthSummary([], m)` → `{0,0,0,null}`; `categoryBreakdown([],m)` → `[]`; `averages([],m,3)` → zeros; `spendPace([],m,today)` → zeros; `emergencyFundMonths([],[],[],m)` → `null`. Assert no value is `NaN`.
  - `futureInstallments` sums installment txs by billMonth `> after`.
  - `emergencyFundMonths`: fund balance 600000, 6-month average expenses 200000 → 3.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat(domain): cash-flow, safe-to-spend and statistics`.

### Task 6: Backup and CSV

**Files:** Create `src/domain/backup.ts`, `src/domain/backup.test.ts`

**Interfaces:**
- Produces:
```ts
export const APP_ID = 'foxy-finances'; export const SCHEMA_VERSION = 1;
export function serializeBackup(data: AppData, now: Date): { filename: string; json: string } // foxy-finances-backup-YYYY-MM-DD.json
export type ParseResult = { ok: true; data: AppData; counts: Record<'transactions'|'categories'|'goals'|'recurring', number> } | { ok: false; error: 'invalid_json' | 'not_foxy' | 'newer_version' | 'bad_shape' };
export function parseBackup(text: string): ParseResult
export function migrate(raw: unknown, fromVersion: number): AppData // v1 identity; switch for future versions
export function transactionsToCSV(data: AppData): string
```
Envelope: `{ app, schemaVersion, exportedAt, data }`. Shape check: all `AppData` keys present, arrays are arrays, `settings` is an object, every transaction has string `id`, integer `amount`, `date` matching `/^\d{4}-\d{2}-\d{2}$/`. CSV: `;` separator, header `data;tipo;valor;categoria;descrição;método;conta;cartão;fatura`, `valor` as `1234,56`, dates `dd/mm/aaaa`, categories by name, UTF-8 BOM prefix (Excel pt-BR).

- [ ] **Step 1: Failing tests:** round-trip `parseBackup(serializeBackup(d).json)` deep-equals `d`; filename `foxy-finances-backup-2026-12-01.json`; `'{'`→`invalid_json`; `{"app":"other"}`→`not_foxy`; `schemaVersion: 2`→`newer_version`; missing `transactions`→`bad_shape`; amount `12.5`→`bad_shape`; CSV row for 123456 Alimentação expense `'2026-12-05'` contains `05/12/2026;despesa;1234,56;Alimentação`.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(domain): backup format and CSV export`.

### Task 7: Storage (IndexedDB) and seed

**Files:** Create `src/storage/db.ts`, `src/storage/seed.ts`, `src/storage/db.test.ts`

**Interfaces:**
- Consumes: Task 2 types, `newId`.
- Produces:
```ts
export type StoreName = 'accounts'|'cards'|'categories'|'transactions'|'recurring'|'budgets'|'goals'|'goalContributions';
export function loadAll(): Promise<AppData>          // seeds on first run
export function put<T>(store: StoreName, value: T): Promise<void>
export function putMany<T>(store: StoreName, values: T[]): Promise<void>
export function remove(store: StoreName, key: string): Promise<void>
export function removeMany(store: StoreName, keys: string[]): Promise<void>
export function saveSettings(s: Settings): Promise<void>
export function replaceAll(data: AppData): Promise<void> // single transaction: clear all stores then write
export function requestPersist(): Promise<boolean>     // navigator.storage?.persist() ?? false
// seed.ts
export function createSeedData(newId: () => string): AppData
```
DB `foxy-finances` v1; keyPath `id` for all stores except `budgets` (keyPath `categoryId`); store `settings` with fixed key `'settings'`. Seed (spec 8.3): accounts Nubank (bank) and Dinheiro (cash), initial 0; card "Nubank Crédito" closing 3, due 10, paying from Nubank; expense categories Alimentação, Mercado, Transporte, Moradia, Contas, Saúde, Lazer, Compras, Assinaturas, Educação, Pets, Presentes, Outros; income Salário, Freela, Reembolso, Outros; each with an icon name from Task 9's icon set (`food, cart, bus, home, bolt, health, party, bag, repeat, book, paw, gift, dots, wallet, laptop, refund`) and a distinct color; settings `{themeId:'raposa', lastBackupAt:null, onboardingDone:false, backupReminderDays:7, persistGranted:null}`.

- [ ] **Step 1: Failing tests** (`import 'fake-indexeddb/auto'`, fresh DB per test): first `loadAll` returns seed (17 categories, 2 accounts, 1 card); `put` transaction then `loadAll` includes it; `replaceAll` replaces everything; `removeMany` deletes.
- [ ] **Step 2:** FAIL. **Step 3:** Implement with `idb`. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(storage): IndexedDB repository and seed data`.

### Task 8: State store and actions

**Files:** Create `src/state/store.ts`, `src/state/actions.ts`, `src/state/actions.test.ts`

**Interfaces:**
- Consumes: Tasks 2–7.
- Produces:
```ts
// store.ts
export const data: Signal<AppData>; export const today: Signal<ISODate>; export const selectedMonth: Signal<YearMonth>;
export const ready: Signal<boolean>;
export async function initStore(): Promise<void> // loadAll, requestPersist → settings.persistGranted
// actions.ts — each updates `data.value` immutably and persists
export interface ExpenseInput { amount: Cents; date: ISODate; categoryId: string; description?: string; method: Method; accountId?: string; cardId?: string; installments?: number }
export function addExpense(i: ExpenseInput): Promise<void>
export function addIncome(i: { amount: Cents; date: ISODate; categoryId: string; accountId: string; description?: string; recurringId?: string }): Promise<void>
export function addTransfer(i: { amount: Cents; date: ISODate; accountId: string; toAccountId: string; description?: string }): Promise<void>
export function payBill(cardId: string, billMonth: YearMonth, amount: Cents, date: ISODate): Promise<void>
export function updateTransaction(id: string, patch: Partial<Transaction>, scope: 'one' | 'all'): Promise<void> // 'all' + amount/count change → regenerateGroup
export function updateInstallmentGroup(groupId: string, newTotal: Cents, newCount: number): Promise<void>
export function deleteTransaction(id: string, scope: 'one' | 'all'): Promise<void>
export function confirmRecurringFor(recurringId: string, month: YearMonth, o: { amount?: Cents; date?: ISODate }): Promise<void>
export function skipRecurring(recurringId: string, month: YearMonth): Promise<void>
export function upsertRecurring(r: Recurring): Promise<void>; export function deleteRecurring(id: string): Promise<void>
export function upsertCategory(c: Category): Promise<void>
export function deleteCategory(id: string): Promise<'deleted' | 'in_use'>
export function upsertBudget(b: Budget): Promise<void>; export function deleteBudget(categoryId: string): Promise<void>
export function upsertGoal(g: Goal): Promise<void>; export function deleteGoal(id: string): Promise<void>
export function addContribution(goalId: string, amount: Cents, date: ISODate): Promise<void>
export function upsertAccount(a: Account): Promise<void>; export function upsertCard(c: CreditCard): Promise<void>
export function recalcOpenBills(cardId: string): Promise<number> // reassign billMonth of credit txs on bills with status 'aberta'; returns count changed
export function updateSettings(patch: Partial<Settings>): Promise<void>
export function restoreFromText(text: string): Promise<ParseResult> // replaceAll only when ok; sets lastBackupAt = Date.now()
export function wipeAll(): Promise<void> // replaceAll(createSeedData(newId))
```
`addExpense` with `method 'credit'` delegates to `createCreditPurchase` (count = `installments ?? 1`) and stores no `accountId`; `pix_debit` defaults `accountId` to the first `bank` account, `cash` to the first `cash` account. `deleteTransaction(..., 'all')` on an installment removes the whole group.

- [ ] **Step 1: Failing tests** (fake-indexeddb, `await initStore()` per test):
  - `addExpense` credit 3x → 3 txs in `data.value` and persisted (reload via `loadAll`).
  - `deleteTransaction(id,'one')` on installment 2 leaves 1 and 3; `'all'` removes all.
  - **Review Focus 2:** `restoreFromText('{bad')` → `{ok:false}` and `data.value.transactions` unchanged and DB unchanged.
  - `restoreFromText(valid)` replaces data, `settings.lastBackupAt` set.
  - **Review Focus 5:** `deleteCategory` of a category used by a transaction → `'in_use'`, category still present; unused → `'deleted'`.
  - `recalcOpenBills` after changing card from closing 3/due 10 to closing 10/due 17 moves a `'2026-12-05'` purchase from `'2027-01'` to `'2026-12'` when that bill is still open (today `'2026-12-06'`).
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS (`npm test`).
- [ ] **Step 5:** Commit `feat(state): signals store and actions`.

### Task 9: Themes, i18n and UI kit

**Files:** Create `src/themes/tokens.ts`, `src/themes/raposa.ts`, `aurora.ts`, `papel.ts`, `index.ts`, `src/i18n/pt-BR.ts`, `src/ui/*` (list in File Structure), `src/ui/global.css`, `src/ui/ui.test.tsx`, `docs/THEMES.md`

**Interfaces:**
- Produces:
```ts
// tokens.ts
export const TOKEN_KEYS = ['bg','surface','surface-2','border','text','text-muted','primary','primary-contrast','success','warning','danger','income','expense','chart-1','chart-2','chart-3','chart-4','chart-5','chart-6','chart-7','chart-8','radius-sm','radius-md','radius-lg','shadow','font'] as const;
export type ThemeTokens = Record<typeof TOKEN_KEYS[number], string>;
export interface Theme { id: string; name: string; mode: 'dark' | 'light'; tokens: ThemeTokens }
export function applyTheme(t: Theme): void // sets --<key> on documentElement, color-scheme, meta theme-color = tokens.bg
// index.ts
export const THEMES: Theme[]; export function getTheme(id: string): Theme // falls back to raposa
// i18n
export const t: { /* nested strings for every screen */ }
// ui components (props)
Button({variant:'primary'|'ghost'|'danger', block?, onClick, children, disabled?})
Card({title?, action?, children}); Sheet({open, onClose, title?, children}) // bottom sheet
Chip({selected, onClick, icon?, children}); SegmentedControl<T>({options:{value:T,label:string}[], value:T, onChange})
Keypad({valueCents, onChange}) // digits shift cents, ⌫, max MAX_CENTS
AmountDisplay({cents, tone?:'income'|'expense'|'neutral'}); ProgressBar({ratio, level})
Donut({slices:{value:number,color:string,label:string}[], size?, center?}); BarChart({groups:{label:string,values:{value:number,color:string}[]}[], height?})
MonthPicker({value:YearMonth, onChange}); Icon({name, size?}); ListItem({icon?, title, subtitle?, right?, onClick?})
EmptyState({icon, text, action?}); Banner({tone, children, action?}); Field({label, children}); ConfirmDialog({open, text, confirmLabel, onConfirm, onCancel})
```
Theme values: **Raposa** — dark charcoal `bg #16130f`, surface `#211c17`, primary fox orange `#ff7a1a`, income green, expense coral. **Aurora** — dark navy with teal/violet primary. **Papel** — light warm cream `#faf6ef`, ink text, burnt-orange primary. All text/background pairs ≥ 4.5:1 contrast. `font`: system stack `system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`. `Icon` holds ~30 inline SVG paths (category icons from Task 7 + nav/actions: home, list, plus, chart, menu, card, target, repeat, tag, palette, download, upload, edit, trash, chevron, close, check, alert, fox). `docs/THEMES.md` describes each token and gives a theme template.

- [ ] **Step 1: Failing tests:** `applyTheme(papel)` sets `--bg` on `document.documentElement`; `getTheme('nope').id === 'raposa'`; every theme defines every `TOKEN_KEYS` entry; `Keypad` typing 1,2,3,4 → onChange 1234, ⌫ → 123; `Donut` with all-zero slices renders an empty ring without NaN in attributes; `ProgressBar` ratio 1.3 renders width capped at 100%.
- [ ] **Step 2:** FAIL. **Step 3:** Implement (SVG charts by hand; Sheet slides with `transform`). **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(ui): theme tokens, 3 themes, pt-BR strings, component kit`.

### Task 10: App shell, router and quick add

**Files:** Create `src/app/router.ts`, `src/app/App.tsx` (replace placeholder), `src/app/BottomNav.tsx`, `src/features/add/QuickAdd.tsx`, `src/features/add/QuickAdd.test.tsx`; modify `src/main.tsx`

**Interfaces:**
- Consumes: Tasks 8–9.
- Produces: `route: Signal<string>` (path after `#`), `navigate(path: string): void`; `quickAddOpen: Signal<boolean>`; `openQuickAdd(prefill?: Partial<ExpenseInput> & { type?: TxType }): void`. Routes: `/`, `/extrato`, `/analises`, `/mais`, `/mais/cartao`, `/mais/orcamentos`, `/mais/metas`, `/mais/recorrentes`, `/mais/contas`, `/mais/categorias`, `/mais/temas`, `/mais/backup`, `/onboarding`. Unknown → `/`. Not-yet-built screens render a placeholder `EmptyState`. If `!settings.onboardingDone` → `/onboarding`.

QuickAdd (spec 8.7): SegmentedControl Despesa/Receita/Transferência; AmountDisplay + Keypad first; category grid (non-archived, matching kind); method chips Pix/Débito · Crédito · Dinheiro (expense only); when Crédito: Parcelas stepper 1–24 with preview `6x de R$ 200,00` and `Fatura de jan.` from `billMonthFor`; date (default `today`); description; Salvar disabled while amount is 0 or no category. Transfer: from/to account selects. `main.tsx`: `await initStore()`, `applyTheme(getTheme(settings.themeId))`, render, register SW with update prompt (`virtual:pwa-register`, Banner "Nova versão disponível — Atualizar").

- [ ] **Step 1: Failing tests:** **Review Focus 4:** Salvar disabled at 0; keypad 9 ×12 stays at `MAX_CENTS`; type 2500, pick Alimentação, Pix → `addExpense` called with `{amount:2500, method:'pix_debit', categoryId}`; Crédito + 3x on 9000 shows `3x de R$ 30,00`.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS.
- [ ] **Step 5:** `npm run dev`, open at 393×851 viewport, add an expense end to end. Commit `feat(app): shell, navigation and quick add`.

### Task 11: Início (dashboard) and Extrato

**Files:** Create `src/features/dashboard/Dashboard.tsx`, `src/features/transactions/Transactions.tsx`, `src/features/transactions/EditTransaction.tsx`, tests `Dashboard.test.tsx`, `Transactions.test.tsx`

**Interfaces:** Consumes domain (Tasks 3–5), actions (Task 8), UI (Task 9), router (Task 10).

Dashboard (spec 8.7, top to bottom): MonthPicker; hero card "Livre para gastar" (`safeToSpend.total`, tone by sign) with small breakdown; Receitas vs Despesas (`monthSummary`); Saldo das contas (`accountBalance` as of today, per account); Fatura card: bill due this month (status chip, total, Pagar → `payBill` sheet with editable amount) + "Fatura aberta" (`openBillTotal`); Pendentes: `pendingRecurring` with Confirmar (opens prefilled sheet with amount editable) / Pular; Orçamentos: top 3 by ratio; Metas progress; backup Banner when `lastBackupAt` null or older than `backupReminderDays` → navigates `/mais/backup`.

Extrato: MonthPicker; filters (type, category, method chips) + search text (description/category name); grouped by day desc with day total; credit rows show badge `Fatura jan.`, installments `2/6`; future-dated rows tagged "agendado". Tap → EditTransaction sheet (edit fields, delete; installments ask "Só esta" / "Todas").

- [ ] **Step 1: Failing tests:** dashboard with seed data and no transactions renders `R$ 0,00` and no `NaN`; with the spec worked example renders `R$ 1.300,00`; Extrato groups two txs on same day under one header with summed total; search "uber" filters.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: dashboard and transactions list`.

### Task 12: Análises (stats)

**Files:** Create `src/features/stats/Stats.tsx`, `src/features/stats/Stats.test.tsx`

Sections (spec 8.7): MonthPicker; Gastos por categoria — Donut + ranked list (amount, %, arrow vs last month); Últimos 6 meses — BarChart income vs expenses + savings per month; Indicators: taxa de poupança, média de renda 3/6 meses, média de gastos 6 meses, gasto médio por dia, projeção do mês; Maiores gastos (top 5); Parcelas futuras (per month list); Reserva de emergência (`emergencyFundMonths`, "— " when null, with text "X meses de despesas guardados").

- [ ] **Step 1: Failing tests:** empty data → renders `—` for savings rate and emergency fund, no `NaN`; two categories → list ordered by amount with correct %.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: statistics screen`.

### Task 13: Mais — Cartão, Orçamentos, Metas, Recorrentes, Contas, Categorias

**Files:** Create `src/features/more/More.tsx` and one screen file per feature in `src/features/{card,budgets,goals,recurring,accounts,categories}/`, plus one test file per folder.

- **More:** menu list linking all `/mais/*` routes, plus persistent-storage status (`settings.persistGranted`).
- **Cartão:** card settings (closing/due day, limit) with "Recalcular faturas abertas"; bill list (`listBillMonths` + current) with status chips, totals, due date; tap → bill items by category; Pagar fatura; available limit = limit − Σ unpaid bill totals.
- **Orçamentos:** each expense category with optional limit (Keypad sheet), ProgressBar with level; optional total budget (`settings.totalBudget`).
- **Metas:** list with progress (goalBalance / target), deadline, "Reserva de emergência" toggle; add/edit; Guardar / Retirar contribution sheet.
- **Recorrentes:** list; add/edit form (type, amount, category, method, account/card, day, description, expected, active).
- **Contas:** edit names and initial balances; add account; current balances; Transferir button → QuickAdd transfer.
- **Categorias:** list by kind; add/edit (name, icon picker, color picker from chart tokens); delete → `deleteCategory`, on `'in_use'` offer Arquivar.

- [ ] **Step 1: Failing tests:** budgets screen shows warning style at 85%; goals shows 50% for 50000/100000; categories delete of used category shows archive offer; card screen shows `paga` chip after payBill of full amount.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: card, budgets, goals, recurring, accounts, categories`.

### Task 14: Temas, Backup, Onboarding

**Files:** Create `src/features/themes/Themes.tsx`, `src/features/backup/Backup.tsx`, `src/features/onboarding/Onboarding.tsx`, tests per folder.

- **Temas:** grid of theme preview cards (mini swatch rendered from each theme's tokens); tap → `applyTheme` + `updateSettings({themeId})`.
- **Backup:** Exportar backup → `serializeBackup`; if `navigator.canShare?.({files:[file]})` → `navigator.share`, else anchor download; then `updateSettings({lastBackupAt: Date.now()})`. Restaurar → file input `accept="application/json,.json"` → `parseBackup` preview counts → ConfirmDialog → `restoreFromText`; errors mapped to pt-BR messages per error code. Exportar CSV. Apagar todos os dados (two ConfirmDialogs) → `wipeAll`. Shows last backup date.
- **Onboarding:** steps: Boas-vindas (fox) → saldos iniciais (Nubank, Dinheiro) → cartão (dia de fechamento, vencimento, limite opcional) → salário (valor + dia, optional → creates expected income Recurring) → tema → done (`onboardingDone: true`, navigate `/`). Every step has Pular.

- [ ] **Step 1: Failing tests:** restore with invalid file shows error text and no ConfirmDialog; onboarding with salary 300000 day 5 creates an expected income recurring and sets `onboardingDone`; picking Papel sets `--bg` to Papel's bg.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: themes picker, backup/restore, onboarding`.

### Task 15: PWA polish, deploy workflow, docs

**Files:** Create `public/icons/icon.svg` (fox head, flat, orange on charcoal), `icon-192.png`, `icon-512.png`, `maskable-512.png` (rendered from the SVG via a one-off `scripts/make-icons.mjs` using `sharp` as a dev dependency), `.github/workflows/deploy.yml`, `README.md`.

- [ ] **Step 1:** Generate icons; wire into manifest; add `apple-touch-icon` and favicon.
- [ ] **Step 2:** `deploy.yml`: on push to `main` → `npm ci`, `npm test`, `npm run build`, `actions/upload-pages-artifact` (`dist`), `actions/deploy-pages`.
- [ ] **Step 3:** README (pt-BR): what it is, install on Android (Chrome → Instalar app), backup advice, how to add a theme (points to `docs/THEMES.md`), warning not to rename the repo (spec 8.12).
- [ ] **Step 4:** `npm test` → all PASS; `npm run size` → ≤ 150 KB; `npm run build && npm run preview`, check in browser at 393×851: installability (manifest + SW registered), offline reload works.
- [ ] **Step 5:** Commit `chore: icons, deploy workflow and README`.
