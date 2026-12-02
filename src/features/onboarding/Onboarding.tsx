import { useState } from 'preact/hooks';
import { Banner, Button, Field, Icon, Keypad, ProgressBar, Sheet } from '../../ui';
import { ThemePreview } from '../themes/Themes';
import { navigate } from '../../app/router';
import { updateSettings, upsertAccount, upsertCard, upsertRecurring } from '../../state/actions';
import { data } from '../../state/store';
import { sortAccounts } from '../../state/selectors';
import { newId } from '../../domain/ids';
import { formatBRL } from '../../domain/money';
import type { Cents } from '../../domain/types';
import { THEMES, applyTheme, getTheme } from '../../themes';
import { t } from '../../i18n/pt-BR';

const T = t.onboarding;
const STEPS = 6; // welcome, balances, card, salary, theme, done
const LAST = STEPS - 1;

function MoneyField({ label, value, onChange }: { label: string; value: Cents; onChange: (c: Cents) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        class="f-card f-press"
        onClick={() => setOpen(true)}
        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', textAlign: 'left' }}
      >
        <span style={{ color: 'var(--text-muted)' }}>{label}</span>
        <strong>{value > 0 ? formatBRL(value) : T.tapToEdit}</strong>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={label}>
        <p class="f-amount f-amount-big" style={{ textAlign: 'center', margin: '8px 0' }}>{formatBRL(value)}</p>
        <Keypad valueCents={value} onChange={onChange} />
        <div style={{ marginTop: '12px' }}>
          <Button block onClick={() => setOpen(false)}>{T.done}</Button>
        </div>
      </Sheet>
    </>
  );
}

function DayField({ id, label, value, onChange }: { id: string; label: string; value: number; onChange: (n: number) => void }) {
  const set = (n: number) => onChange(Math.min(31, Math.max(1, n)));
  return (
    <Field label={label} id={id}>
      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
        <button type="button" class="f-icon-btn" aria-label={`${T.decrease}: ${label}`} onClick={() => set(value - 1)}>−</button>
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={1}
          max={31}
          value={Number.isFinite(value) ? value : ''}
          onInput={(e) => onChange(Number((e.currentTarget as HTMLInputElement).value))}
          style={{ textAlign: 'center' }}
        />
        <button type="button" class="f-icon-btn" aria-label={`${T.increase}: ${label}`} onClick={() => set(value + 1)}>+</button>
      </div>
    </Field>
  );
}

const validDay = (n: number) => Number.isInteger(n) && n >= 1 && n <= 31;

export function Onboarding() {
  const d = data.value;
  const accounts = sortAccounts(d.accounts);
  const card = d.cards[0];

  const [step, setStep] = useState(0);
  const [balances, setBalances] = useState<Record<string, Cents>>(() => Object.fromEntries(accounts.map((a) => [a.id, a.initialBalance])));
  const [closing, setClosing] = useState(card?.closingDay ?? 3);
  const [due, setDue] = useState(card?.dueDay ?? 10);
  const [limit, setLimit] = useState<Cents>(card?.limit ?? 0);
  const [salary, setSalary] = useState<Cents>(0);
  const [salaryDay, setSalaryDay] = useState(5);
  const [themeId, setThemeId] = useState(d.settings.themeId);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  const advance = () => { setError(false); setStep((s) => Math.min(LAST, s + 1)); };

  const run = async (save: () => Promise<unknown>) => {
    setBusy(true);
    setError(false);
    try {
      await save();
      setStep((s) => Math.min(LAST, s + 1));
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  const saveBalances = () => run(async () => {
    for (const a of accounts) {
      const v = balances[a.id] ?? 0;
      if (v !== a.initialBalance) await upsertAccount({ ...a, initialBalance: v });
    }
  });

  const saveCard = () => run(async () => {
    if (!card) return;
    const next = { ...card, closingDay: closing, dueDay: due, limit: limit > 0 ? limit : undefined };
    if (next.closingDay !== card.closingDay || next.dueDay !== card.dueDay || next.limit !== card.limit) await upsertCard(next);
  });

  const saveSalary = () => run(async () => {
    const incomes = d.categories.filter((c) => c.kind === 'income' && !c.archived);
    const category = incomes.find((c) => c.name === 'Salário') ?? incomes[0];
    const bank = accounts.find((a) => a.type === 'bank') ?? accounts[0];
    if (!category || !bank) return;
    const existing = d.recurring.find((r) => r.type === 'income' && r.expected && r.categoryId === category.id);
    await upsertRecurring({
      ...existing, id: existing?.id ?? newId(), type: 'income', amount: salary, categoryId: category.id, method: 'pix_debit', accountId: bank.id,
      dayOfMonth: salaryDay, description: T.salaryDescription, active: true, expected: true, skipped: [],
    });
  });

  const pickTheme = (id: string) => {
    setThemeId(id);
    applyTheme(getTheme(id));
  };

  const finish = async () => {
    setBusy(true);
    setError(false);
    try {
      await updateSettings({ themeId, onboardingDone: true });
      navigate('/');
    } catch {
      setError(true);
      setBusy(false);
    }
  };

  const cardOk = validDay(closing) && validDay(due);
  const salaryOk = salary > 0 && validDay(salaryDay);

  const head = (title: string, text: string) => (
    <div style={{ display: 'grid', gap: '6px' }}>
      <h1 style={{ margin: 0, fontSize: '24px' }}>{title}</h1>
      <p style={{ margin: 0, color: 'var(--text-muted)' }}>{text}</p>
    </div>
  );

  let body;
  let primary: { label: string; onClick: () => void; disabled?: boolean };
  switch (step) {
    case 0:
      body = (
        <div style={{ display: 'grid', gap: '20px', justifyItems: 'center', textAlign: 'center', paddingTop: '8vh' }}>
          <span style={{ width: '112px', height: '112px', borderRadius: '50%', background: 'var(--surface-2)', color: 'var(--primary)', display: 'grid', placeItems: 'center' }}>
            <Icon name="fox" size={72} />
          </span>
          {head(T.welcomeTitle, T.welcomeText)}
        </div>
      );
      primary = { label: T.next, onClick: advance };
      break;
    case 1:
      body = (
        <>
          {head(T.balancesTitle, T.balancesText)}
          {accounts.map((a) => (
            <MoneyField key={a.id} label={a.name} value={balances[a.id] ?? 0} onChange={(c) => setBalances((b) => ({ ...b, [a.id]: c }))} />
          ))}
        </>
      );
      primary = { label: T.next, onClick: saveBalances };
      break;
    case 2:
      body = (
        <>
          {head(T.cardTitle, T.cardText)}
          <DayField id="ob-closing" label={T.closingDay} value={closing} onChange={setClosing} />
          <DayField id="ob-due" label={T.dueDay} value={due} onChange={setDue} />
          <MoneyField label={T.limit} value={limit} onChange={setLimit} />
        </>
      );
      primary = { label: T.next, onClick: saveCard, disabled: !cardOk };
      break;
    case 3:
      body = (
        <>
          {head(T.salaryTitle, T.salaryText)}
          <MoneyField label={T.salaryAmount} value={salary} onChange={setSalary} />
          <DayField id="ob-salary-day" label={T.salaryDay} value={salaryDay} onChange={setSalaryDay} />
        </>
      );
      primary = { label: T.next, onClick: saveSalary, disabled: !salaryOk };
      break;
    case 4:
      body = (
        <>
          {head(T.themeTitle, T.themeText)}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
            {THEMES.map((th) => (
              <button
                type="button"
                key={th.id}
                class="f-card f-press"
                aria-pressed={th.id === themeId}
                onClick={() => pickTheme(th.id)}
                style={{ textAlign: 'left', display: 'grid', gap: '8px', outline: th.id === themeId ? '2px solid var(--primary)' : undefined }}
              >
                <ThemePreview theme={th} />
                <strong>{th.name}</strong>
              </button>
            ))}
          </div>
        </>
      );
      primary = { label: T.next, onClick: advance };
      break;
    default:
      body = (
        <div style={{ display: 'grid', gap: '20px', justifyItems: 'center', textAlign: 'center', paddingTop: '8vh' }}>
          <span style={{ width: '96px', height: '96px', borderRadius: '50%', background: 'var(--primary)', color: 'var(--primary-contrast)', display: 'grid', placeItems: 'center' }}>
            <Icon name="check" size={56} />
          </span>
          {head(T.doneTitle, T.doneText)}
        </div>
      );
      primary = { label: T.finish, onClick: finish };
  }

  return (
    <div style={{ display: 'grid', gap: '16px', padding: '16px', maxWidth: '480px', margin: '0 auto' }}>
      <div style={{ display: 'grid', gap: '6px' }}>
        <ProgressBar ratio={(step + 1) / STEPS} level="ok" />
        <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{T.step(step + 1, STEPS)}</span>
      </div>
      {error && <Banner tone="danger">{T.saveError}</Banner>}
      {body}
      <div style={{ display: 'grid', gap: '8px', marginTop: '8px' }}>
        <Button block onClick={primary.onClick} disabled={busy || primary.disabled}>{primary.label}</Button>
        {step < LAST && <Button block variant="ghost" onClick={advance} disabled={busy}>{T.skip}</Button>}
      </div>
    </div>
  );
}
