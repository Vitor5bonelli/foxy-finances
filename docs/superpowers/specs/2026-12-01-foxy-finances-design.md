# Foxy Finances — Design

Date: 2026-12-01
Status: draft, awaiting owner approval

## 1. Intent and why

The owner has no financial planning today. They want to **track where their money
goes and get their spending under control**. Foxy Finances is a personal, single-user
finance app for their own phone. It records every expense and income, explains the
month in numbers, and helps them stay within limits.

The owner is the only user. No accounts, no login, no server-side data.

Success = the owner keeps using it daily because logging is fast, and after a month
they can answer: "how much did I earn, spend, save, and on what — and how much can I
still spend this month?"

## 2. Goals

1. **Fast logging.** Adding an expense takes under ~5 seconds: always-visible "+" button,
   one screen, amount keypad first, date defaults to today.
2. **Understand the month.** Dashboard with safe-to-spend, income vs expenses, savings,
   spending by category, comparison with last month.
3. **Control spending.** Monthly limits per category with progress bars that change color
   as they near / pass the limit.
4. **Model the owner's real money flow:** Nubank debit/Pix, Nubank credit card with
   bills (faturas) and installments (parcelado), cash; a mix of salary + variable
   freelance income.
5. **Local, easily backed-up data.** One-tap export to a single `.json` file; one-tap restore.
6. **Sleek, modular, themeable UI.** New themes can be added later by generating one
   theme file.
7. **Runs smoothly on the owner's phone** (see Constraints).
8. **Extensible.** The owner will ask for more features later; the code must stay
   organized so features can be added without rewrites.

## 3. Non-goals (v1)

- Bank / Open Finance integration or automatic import from Nubank.
- Multi-user, sync between devices, cloud storage of data.
- Investments tracking (stocks, CDBs, etc.).
- Native Android app / Play Store.
- Multiple currencies (BRL only).

## 4. Anti-goals (would be failure even if it "works")

- Logging feels slow or tedious → the owner stops using it.
- Numbers are wrong or double-counted (e.g. counting a card purchase AND the bill payment).
- Freelance income counted before it actually arrives (gives false sense of money available).
- Data loss with no recent backup.
- App feels sluggish / janky on the Redmi 9.
- Any data leaving the phone.

## 5. Constraints

- **Device:** Xiaomi Redmi 9 (M2003J15SG), Android 10, MIUI 12.0.10, 4 GB RAM,
  Helio G80 (octa-core max 2.0 GHz). Chrome is the browser.
- **Storage was nearly full** (126.5/128 GB); owner will free space. App must still be tiny.
- **Performance budget:** total JS gzipped ≤ 150 KB; first load < 2 s on the device;
  instant (cached) loads afterwards. Animations only on `transform`/`opacity`;
  no `backdrop-filter` blur, no heavy shadows on scrolling lists; lists of transactions
  render only the visible month (no infinite unbounded DOM).
- **Language:** all UI text in Brazilian Portuguese (pt-BR). Code identifiers in English.
- **Currency/format:** BRL, `Intl.NumberFormat('pt-BR', {style:'currency', currency:'BRL'})`
  → `R$ 1.234,56`. Dates shown as `dd/mm/aaaa` or "12 de dez.".
- **Offline:** must work 100% offline after first install.
- **Privacy:** no analytics, no external requests at runtime (fonts bundled or system fonts).

## 6. Approaches considered

| | Approach | Trade-off |
|---|---|---|
| A | Plain JS, no framework, no build | Smallest (~100 KB) but becomes messy as features are added; more hand-built UI. |
| **B** | **Preact + Vite + TypeScript (chosen)** | ~80–120 KB, component-based (modular UI), themes as token files, domain logic unit-testable. Needs a build step (done on the PC). |
| C | Full React / Flutter / native | 300 KB–several MB, slower startup on this phone, no benefit. Rejected. |

Also decided: **installable PWA** instead of a native APK — under 1 MB on the phone,
no Play Store, no Android toolchain. Owner chose B.

## 7. Decided by the owner

- Installable web app (PWA), approach B.
- Single user, no login.
- App text in Brazilian Portuguese.
- Payment methods used: Nubank debit/Pix, Nubank credit card (sometimes installments).
- Income: salary + variable freelance.
- Name: "Foxy Finances" (fox mascot/branding).

## 8. Design (proposed by Claude, approved as part of this doc)

### 8.1 Tech stack
- Preact + TypeScript + Vite. Lightweight router (`preact-iso` or a hash router).
- State: Preact Signals (`@preact/signals`).
- Persistence: IndexedDB through the tiny `idb` wrapper, behind a `storage` module
  so the engine can be swapped later.
- PWA: `vite-plugin-pwa` (manifest + Workbox service worker, precache everything,
  "nova versão disponível — atualizar" prompt).
- Charts: **hand-written SVG components** (donut, bar chart, progress bar, sparkline).
  No chart library.
- Tests: Vitest for all domain logic (money math, bill assignment, installments,
  recurrence, safe-to-spend, backup import/export validation).
- On start, call `navigator.storage.persist()` and show in Settings whether persistent
  storage was granted.

### 8.2 Hosting
- GitHub Pages (free, HTTPS — required to install a PWA), deployed by a GitHub Actions
  workflow on push to `main`. The repo/code is public; **user data never leaves the phone**.
- Owner installs via Chrome → "Adicionar à tela inicial / Instalar app".

### 8.3 Data model

All money is stored as **integer centavos**. Dates are local `YYYY-MM-DD` strings.
IDs are random strings (`crypto.randomUUID()`).

- **Account** — where money lives: `{id, name, type: 'bank'|'cash', initialBalance}`.
  Seeded: "Nubank" (bank), "Dinheiro" (cash). Owner sets initial balances in onboarding.
- **CreditCard** — `{id, name, closingDay, dueDay, limit?, payFromAccountId}`.
  Seeded: "Nubank Crédito". Owner sets closing/due day in onboarding.
- **Category** — `{id, name, icon, color, kind: 'expense'|'income', archived}`.
  Seeded pt-BR defaults. Expense: Alimentação, Mercado, Transporte, Moradia, Contas
  (luz/água/internet), Saúde, Lazer, Compras, Assinaturas, Educação, Pets, Presentes,
  Outros. Income: Salário, Freela, Reembolso, Outros. Fully editable.
- **Transaction** —
  `{id, type: 'expense'|'income'|'transfer', amount, date, categoryId?, description?,
    method: 'pix_debit'|'credit'|'cash', accountId?, cardId?,
    installment?: {groupId, index, count, totalAmount},
    recurringId?, createdAt}`
  - Expense via Pix/Débito → reduces bank account balance on `date`.
  - Expense via Dinheiro → reduces cash account.
  - Expense via Crédito → assigned to a card bill (see 8.4); does not touch an account
    until the bill is paid.
  - Income → increases an account.
  - Transfer → account→account, or **bill payment** (account → card). Never counted
    as expense or income.
- **Installment purchase:** entering "R$ 1.200 em 6x" creates 6 transactions sharing a
  `groupId`, each assigned to consecutive bills. Amounts split in centavos; rounding
  remainder goes on the first installment. Editing/deleting offers "só esta" / "todas".
- **Recurring** — `{id, type, amount, categoryId, method, accountId?, cardId?,
  dayOfMonth, description, active, expected: boolean}`.
  Each month, recurring items appear as **pendentes** (pending) on their day; the owner
  confirms with one tap (and can adjust amount, e.g. variable electricity bill).
  Salary is a recurring income marked `expected`.
- **Budget** — `{categoryId, monthlyLimit}` (same limit every month in v1).
- **Goal (Meta)** — `{id, name, target, deadline?, icon, color}` +
  **GoalContribution** `{goalId, amount, date}` (positive = guardar, negative = retirar).
  Contributions are tracked amounts (the money physically sits in e.g. a Nubank
  caixinha); they do not change account balances in v1 — kept simple on purpose.
- **Settings** — `{themeId, lastBackupAt, onboardingDone, backupReminderDays: 7,
  persistGranted}`.

### 8.4 Credit card bill rules (Nubank style)
- A bill is identified by its **due date month** ("Fatura de janeiro — vence 10/01").
- Purchase date **before** closing day → current open bill; **on or after** closing
  day → next bill (closing day = "melhor dia de compra").
- If due day < closing day, the due date is in the month after closing; otherwise same month.
- Bill states: aberta (open), fechada (closed, unpaid), paga (paid).
  "Pagar fatura" creates a transfer from `payFromAccountId` to the card for the bill total
  (editable amount; partial payment allowed, remainder shown as still owed — no
  interest calculation in v1).
- Card screen: current open bill (running total, by category), next bills with
  already-committed installments, available limit (if limit set).

### 8.5 How stats count money ("cash-flow basis")
- A **Pix/debit/cash expense counts in the month of its date**.
- A **credit expense counts in the month its bill is due** (installments count in each
  bill's month). This makes "gastos do mês" match what actually leaves the account.
- Bill payments and transfers never count as expenses.
- The transactions list (Extrato) still shows credit purchases on their purchase date,
  with a badge "Fatura jan".

### 8.6 Safe-to-spend ("Livre para gastar este mês")
```
received income this month
+ expected recurring income not yet received this month (salary)
− expenses already counted this month (pix/debit/cash)
− total of the card bill due this month (if not yet paid; if paid, it's already a transfer out → count paid amount)
− pending recurring expenses this month not yet confirmed
= livre para gastar
```
Freelance income is never projected. Also shown on the dashboard:
"Fatura aberta" (next bill building up) so the owner sees money committed for next month.

### 8.7 Screens and navigation
Bottom tab bar (5 slots): **Início · Extrato · [ + ] · Análises · Mais**

- **Onboarding (first run):** welcome with fox, set account balances, card closing/due
  day, salary (amount + day, optional), pick theme. Skippable fields.
- **Início (dashboard):** month selector; big "Livre para gastar"; receitas vs despesas;
  saldo das contas; fatura do cartão (current + open); orçamentos summary (top 3 near
  limit); pending recurring to confirm; goals progress; backup reminder banner if
  overdue.
- **+ (quick add sheet):** segmented Despesa / Receita / Transferência; amount keypad
  first; category grid (icons); method chips (Pix/Débito · Crédito · Dinheiro); when
  Crédito, "Parcelas" stepper (1x–24x) with "6x de R$ 200,00" preview and which bill it
  lands on; date (default today); optional description. Save in ≤ 3 taps after amount.
- **Extrato:** month list grouped by day, with day totals; filter by category / method /
  type; text search; tap to edit/delete; swipe not required.
- **Análises (stats):**
  - Gastos por categoria (donut + ranked list with % and vs last month).
  - Últimos 6 meses: receitas vs despesas bars, savings line.
  - Taxa de poupança (saved / income), média de renda 3 e 6 meses, média de gastos.
  - Maiores gastos do mês; gasto médio por dia; projeção do mês (spend pace × days).
  - Parcelas futuras: total committed per future month.
  - Reserva de emergência: "você tem X meses de despesas guardados" (goals marked as
    emergency fund ÷ 6-month average expenses).
- **Mais:** Cartão (bills), Orçamentos, Metas, Recorrentes, Contas, Categorias, Temas,
  Backup e restauração, Sobre.

### 8.8 Budgets
- Per-category monthly limit. Progress bar: normal < 80%, warning 80–100%,
  danger > 100%. Shown in Orçamentos screen and summarized on Início.
- Optional "Orçamento total do mês" (sum or overall limit).

### 8.9 Backup / restore
- **Exportar backup:** builds one JSON file
  `foxy-finances-backup-YYYY-MM-DD.json` = `{app:"foxy-finances", schemaVersion, exportedAt, data:{...all stores}}`
  and uses the Web Share API (share to Drive/WhatsApp) with download fallback.
- **Restaurar backup:** pick file → validate (app id, schema version, shape) →
  preview counts → confirm → replace all data. Supports migrating older schema versions.
- **Exportar CSV** of transactions (for spreadsheets).
- Reminder banner when `lastBackupAt` > 7 days ago.
- "Apagar todos os dados" behind double confirmation.

### 8.10 Theming
- Every visual decision is a CSS custom property ("design token"): colors (bg, surface,
  surface-2, text, text-muted, primary, primary-contrast, success, warning, danger,
  income, expense, chart-1..8), radius, spacing scale, font family, shadow, border.
- A theme = one file `src/themes/<id>.ts` exporting `{id, name, tokens, mode:'dark'|'light'}`
  + registration in `src/themes/index.ts`. Theme picker in Mais → Temas with live preview.
- `docs/THEMES.md` documents every token so Claude can generate new themes on request.
- Ship 3 themes: **Raposa** (default; dark charcoal with fox-orange accent),
  **Aurora** (dark, teal/violet), **Papel** (light, warm cream).
- Components never hard-code colors.

### 8.11 Code organization (for extensibility)
```
src/
  domain/        pure TS: money, dates, bills, installments, recurring, stats, safeToSpend, backup (unit-tested)
  storage/       IndexedDB repo layer + migrations
  state/         signals stores
  ui/            reusable components (Card, Sheet, Button, Chip, Keypad, Donut, Bars, ProgressBar, ...)
  features/      one folder per screen/feature (dashboard, add, transactions, stats, card, budgets, goals, recurring, settings, backup, themes, onboarding)
  themes/
  i18n/pt-BR.ts  all UI strings in one place
```

## 8.12 Precise rules (resolved after builder review — Claude's calls)

**Schema additions**
- Transaction gets `toAccountId?` (account→account transfer) and `billMonth?: 'YYYY-MM'`
  (due month of the bill). A **bill key** = `cardId + billMonth`.
- Credit expenses store `billMonth` **at creation** (stable history). Bill payments are
  transfers with `cardId` + `billMonth` set.
- Goal gets `isEmergencyFund: boolean`.
- Category deletion only if unused; otherwise archive (hidden from pickers, kept in history).

**Bill assignment**
- Closing/due days > month length clamp to the month's last day.
- Purchase on the closing day → next bill (Nubank "melhor dia de compra").
- Changing closing/due day affects new purchases only; Settings offers
  "recalcular faturas abertas" to reassign transactions on bills not yet closed.
- Bill status derived: `paga` if Σ payments ≥ bill total; `parcial` if 0 < paid < total;
  `fechada` if after closing date and unpaid; `aberta` otherwise.

**Cash-flow expenses of month M** (single definition used everywhere: dashboard,
stats, budgets, category charts)
= non-credit expenses dated in M + all credit expenses whose `billMonth` = M.
Bill payments and transfers are never expenses. So the card bill is counted **once**,
through its items — never also as a separate subtraction.

**Safe-to-spend for month M** (as of today):
```
  income received in M (dated ≤ today)
+ expected recurring income for M not yet confirmed
− cash-flow expenses of M already recorded (incl. whole bill due in M)
− pending recurring expenses whose cash-flow month is M (credit ones: if their bill is due in M)
= livre para gastar
```
Worked example (closing 3, due 10). Salary R$3.000 expected day 5; freela R$800
received; Pix spending R$600; bill due in M has items totalling R$900; rent R$1.000
recurring Pix pending; today is day 2 (salary not yet in):
`800 + 3000 − (600 + 900) − 1000 = 1.300`. When salary is confirmed (any amount, any
day), the expected R$3.000 is replaced by the actual amount. Paying the bill changes
nothing here (it's a transfer). Credit purchases made today that go to next month's
bill do not reduce this month's number; they show in "Fatura aberta" instead.

**Recurring**
- A recurring item counts as confirmed for M once a transaction with its
  `recurringId` dated in M exists. "Pular este mês" marks it skipped → no longer counted.
- Early/late/different amount salary: confirmation uses the real amount and date.

**Dates and balances**
- Future dates are allowed (scheduled). Account balances shown **as of today**;
  future-dated items listed as "agendados" and included in month projections.

**Installments**
- Group shares category and description. "Só esta" edits/deletes only that installment.
  "Todas" edit of amount or count deletes the group's unpaid-bill installments and
  regenerates them; installments on already-paid bills are kept.
- Installments count toward budgets/stats in their bill month.

**Savings**
- "Economia do mês" = income − cash-flow expenses of the month.
  "Taxa de poupança" = economia ÷ income. Goal contributions are shown separately as
  "guardado em metas". Emergency fund = Σ balances of goals with `isEmergencyFund` ÷
  6-month average cash-flow expenses.

**Budgets**
- Only categories with a limit get bars/warnings. "Orçamento total" is an optional
  separate limit; when absent, total shown = Σ category limits.

**Backup**
- Restore is replace-only. Files with a newer `schemaVersion` than the app are
  rejected with a message to update the app. Restore takes the theme from the backup
  and sets `lastBackupAt` = now.
- File sharing via `navigator.share({files})` when `navigator.canShare` allows it;
  otherwise download to the phone's Downloads folder (expected primary path on MIUI is fine).

**Hosting**
- Repo name fixed as `foxy-finances` (path `/foxy-finances/`); renaming it later would
  change the app's origin path and orphan installed data — documented in README.

## 9. Left to the builder
- Exact visual layout, spacing, icon set (inline SVG, small; no icon font downloads).
- Fox logo/app icon design (SVG → PNG 192/512 + maskable).
- Router choice, exact component APIs.
- Exact chart styling.
- Migration framework details.
- GitHub repo name and Actions workflow details (owner needs a GitHub account).
