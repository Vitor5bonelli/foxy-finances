import { useState } from 'preact/hooks';
import { Banner, Button, Card, ConfirmDialog, EmptyState, Field, Icon, ProgressBar, SegmentedControl, Sheet } from '../../ui';
import { AmountEntry, ColorPicker, IconPicker } from '../more/forms';
import { ScreenHeader } from '../more/ScreenHeader';
import { addContribution, deleteGoal, upsertGoal } from '../../state/actions';
import { data, today } from '../../state/store';
import { PALETTE } from '../../storage/seed';
import { goalBalance } from '../../domain/stats';
import { MAX_CENTS, formatBRL } from '../../domain/money';
import { formatDateBR } from '../../domain/dates';
import { newId } from '../../domain/ids';
import type { Cents, Goal } from '../../domain/types';
import { t } from '../../i18n/pt-BR';
import '../more/more.css';

const T = t.goals;

type Mode = 'save' | 'withdraw';

function ContributionBody({ goal, balance, initialMode, onDone }: { goal: Goal; balance: Cents; initialMode: Mode; onDone: () => void }) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [amount, setAmount] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const tooMuch = mode === 'withdraw' && amount > balance;
  const valid = amount > 0 && amount <= MAX_CENTS && !tooMuch;
  const go = async () => {
    if (!valid || busy) return;
    setBusy(true);
    setError('');
    try {
      await addContribution(goal.id, mode === 'withdraw' ? -amount : amount, today.value);
      onDone();
    } catch { setError(T.error); setBusy(false); }
  };
  return (
    <>
      <SegmentedControl<Mode> value={mode} onChange={setMode} options={[{ value: 'save', label: T.save }, { value: 'withdraw', label: T.withdraw }]} />
      <AmountEntry value={amount} onChange={setAmount} testId="contrib-amount" />
      {tooMuch && <p class="fm-error" role="alert">{T.insufficient(formatBRL(balance))}</p>}
      {error && <Banner tone="danger">{error}</Banner>}
      <div class="f-qa-save"><Button block disabled={!valid || busy} onClick={go}>{mode === 'save' ? T.save : T.withdraw}</Button></div>
    </>
  );
}

function GoalForm({ goal, onDone, onRemove }: { goal: Goal | null; onDone: () => void; onRemove: () => void }) {
  const [name, setName] = useState(goal?.name ?? '');
  const [target, setTarget] = useState(goal?.target ?? 0);
  const [deadline, setDeadline] = useState(goal?.deadline ?? '');
  const [icon, setIcon] = useState(goal?.icon ?? 'target');
  const [color, setColor] = useState(goal?.color ?? PALETTE[0]);
  const [emergency, setEmergency] = useState(goal?.isEmergencyFund ?? false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const valid = name.trim() !== '' && target > 0 && target <= MAX_CENTS;
  const go = async () => {
    if (!valid || busy) return;
    setBusy(true);
    setError('');
    try {
      await upsertGoal({
        id: goal?.id ?? newId(), name: name.trim(), target, deadline: deadline || undefined, icon, color, isEmergencyFund: emergency,
      });
      onDone();
    } catch { setError(T.error); setBusy(false); }
  };
  return (
    <>
      <Field label={T.name} id="goal-name">
        <input id="goal-name" type="text" value={name} maxLength={40} onInput={(e) => setName(e.currentTarget.value)} />
      </Field>
      <Field label={T.target}><AmountEntry value={target} onChange={setTarget} testId="goal-target" /></Field>
      <Field label={T.deadlineField} id="goal-deadline">
        <input id="goal-deadline" type="date" value={deadline} onChange={(e) => setDeadline(e.currentTarget.value)} />
      </Field>
      <Field label={T.icon}><IconPicker value={icon} onChange={setIcon} /></Field>
      <Field label={T.color}><ColorPicker value={color} onChange={setColor} /></Field>
      <label class="fm-check"><input type="checkbox" checked={emergency} onChange={(e) => setEmergency(e.currentTarget.checked)} />{T.emergencyToggle}</label>
      {error && <Banner tone="danger">{error}</Banner>}
      <div class="fm-form-actions">
        <Button block disabled={!valid || busy} onClick={go}>{t.common.save}</Button>
        {goal && <Button block variant="danger" onClick={onRemove}>{t.common.delete}</Button>}
      </div>
    </>
  );
}

export function GoalsScreen() {
  const [form, setForm] = useState<{ goal: Goal | null } | null>(null);
  const [contrib, setContrib] = useState<{ goal: Goal; mode: Mode } | null>(null);
  const [removing, setRemoving] = useState<Goal | null>(null);
  const [error, setError] = useState('');
  const d = data.value;

  const remove = async () => {
    if (!removing) return;
    const g = removing;
    setRemoving(null);
    try { await deleteGoal(g.id); setForm(null); } catch { setError(T.error); }
  };

  return (
    <div class="fm-screen">
      <ScreenHeader title={T.title} />
      {error && <Banner tone="danger">{error}</Banner>}
      <div class="fm-actions"><Button block onClick={() => setForm({ goal: null })}>{T.add}</Button></div>
      {d.goals.length === 0 && <EmptyState icon="target" text={T.empty} />}
      {d.goals.map((g) => {
        const saved = goalBalance(g.id, d.goalContributions);
        const ratio = g.target > 0 ? saved / g.target : 0;
        return (
          <Card key={g.id}>
            <button type="button" class="fm-meter-head f-press" aria-label={`${t.common.edit} ${g.name}`} onClick={() => setForm({ goal: g })}>
              <span class="f-li-icon" style={{ color: g.color, background: `color-mix(in srgb, ${g.color} 16%, transparent)` }}><Icon name={g.icon} size={22} /></span>
              <span class="fm-meter-text">
                <strong>{g.name}</strong>
                <span class="fm-muted">{T.ofTarget(formatBRL(saved), formatBRL(g.target))}</span>
                {g.deadline && <span class="fm-muted">{T.deadline(formatDateBR(g.deadline))}</span>}
                {g.isEmergencyFund && <span class="fm-muted">{T.emergency}</span>}
              </span>
              <span class="fm-meter-pct" data-testid={`goal-pct-${g.id}`}>{Number.isFinite(ratio) ? `${Math.round(ratio * 100)}%` : '—'}</span>
            </button>
            <ProgressBar ratio={ratio} level="ok" />
            <div class="fm-btn-row">
              <Button variant="ghost" onClick={() => setContrib({ goal: g, mode: 'save' })}>{T.save}</Button>
              <Button variant="ghost" onClick={() => setContrib({ goal: g, mode: 'withdraw' })}>{T.withdraw}</Button>
            </div>
          </Card>
        );
      })}

      <Sheet open={!!form} onClose={() => setForm(null)} title={form?.goal ? T.editTitle : T.newTitle}>
        {form && <GoalForm key={form.goal?.id ?? 'new'} goal={form.goal} onDone={() => setForm(null)} onRemove={() => form.goal && setRemoving(form.goal)} />}
      </Sheet>
      <Sheet open={!!contrib} onClose={() => setContrib(null)} title={contrib?.goal.name}>
        {contrib && (
          <ContributionBody
            key={`${contrib.goal.id}${contrib.mode}`} goal={contrib.goal} initialMode={contrib.mode}
            balance={goalBalance(contrib.goal.id, d.goalContributions)} onDone={() => setContrib(null)}
          />
        )}
      </Sheet>
      <ConfirmDialog open={!!removing} text={T.removeConfirm} confirmLabel={t.common.delete} onConfirm={remove} onCancel={() => setRemoving(null)} />
    </div>
  );
}
