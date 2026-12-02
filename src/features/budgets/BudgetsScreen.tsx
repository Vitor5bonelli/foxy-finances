import { useState } from 'preact/hooks';
import { Card, EmptyState, Icon, MonthPicker, ProgressBar } from '../../ui';
import { AmountSheet } from '../more/forms';
import { ScreenHeader } from '../more/ScreenHeader';
import { deleteBudget, updateSettings, upsertBudget } from '../../state/actions';
import { data, selectedMonth } from '../../state/store';
import { sortCategories } from '../../state/selectors';
import { budgetStatus, monthSummary, type BudgetLevel } from '../../domain/stats';
import { formatBRL } from '../../domain/money';
import { t } from '../../i18n/pt-BR';
import '../more/more.css';

const T = t.budgets;
const TOTAL = '__total__';
const barLevel = (l: BudgetLevel) => (l === 'warning' ? 'warn' : l);
const levelOf = (ratio: number): BudgetLevel => (ratio > 1 ? 'danger' : ratio >= 0.8 ? 'warning' : 'ok');
const pct = (ratio: number) => `${Math.round(ratio * 100)}%`;

export function BudgetsScreen() {
  const [editing, setEditing] = useState<string | null>(null);
  const d = data.value;
  const month = selectedMonth.value;
  const status = new Map(budgetStatus(d.budgets, d.transactions, month).map((s) => [s.categoryId, s]));
  const cats = sortCategories(d.categories.filter((c) => c.kind === 'expense' && (!c.archived || status.has(c.id))));
  const sumLimits = d.budgets.reduce((s, b) => s + b.monthlyLimit, 0);
  const totalLimit = d.settings.totalBudget ?? sumLimits;
  const spent = monthSummary(d.transactions, month).expenses;
  const totalRatio = totalLimit > 0 ? spent / totalLimit : 0;
  const editingCat = d.categories.find((c) => c.id === editing);

  const saveCategory = async (limit: number) => {
    if (!editing) return;
    if (limit > 0) await upsertBudget({ categoryId: editing, monthlyLimit: limit });
    else await deleteBudget(editing);
  };
  const saveTotal = (limit: number) => updateSettings({ totalBudget: limit > 0 ? limit : undefined });

  return (
    <div class="fm-screen">
      <ScreenHeader title={T.title} />
      <MonthPicker value={month} onChange={(m) => { selectedMonth.value = m; }} />

      <Card title={T.total}>
        <button type="button" class="fm-meter-head f-press" onClick={() => setEditing(TOTAL)}>
          <span class="fm-meter-text">
            <strong>{d.settings.totalBudget ? formatBRL(d.settings.totalBudget) : sumLimits > 0 ? `${T.sumOfLimits}: ${formatBRL(sumLimits)}` : T.noTotal}</strong>
            {totalLimit > 0 && <span class="fm-muted">{T.spentOf(formatBRL(spent), formatBRL(totalLimit))}</span>}
          </span>
          {totalLimit > 0 && <span class="fm-meter-pct">{pct(totalRatio)}</span>}
          <span class="fm-chev"><Icon name="edit" size={18} /></span>
        </button>
        {totalLimit > 0 && <ProgressBar ratio={totalRatio} level={barLevel(levelOf(totalRatio))} />}
      </Card>

      <Card title={T.categories}>
        {cats.length === 0 && <EmptyState icon="target" text={T.empty} />}
        {cats.map((c) => {
          const s = status.get(c.id);
          return (
            <div class="fm-meter" key={c.id} data-testid={`budget-${c.id}`}>
              <button type="button" class="fm-meter-head f-press" aria-label={T.limitFor(c.name)} onClick={() => setEditing(c.id)}>
                <span class="f-li-icon" style={{ color: c.color, background: `color-mix(in srgb, ${c.color} 16%, transparent)` }}><Icon name={c.icon} size={22} /></span>
                <span class="fm-meter-text">
                  <strong>{c.name}</strong>
                  <span class="fm-muted">{s ? T.spentOf(formatBRL(s.spent), formatBRL(s.limit)) : T.noLimit}</span>
                </span>
                {s && <span class="fm-meter-pct">{pct(s.ratio)}</span>}
              </button>
              {s && <ProgressBar ratio={s.ratio} level={barLevel(s.level)} />}
            </div>
          );
        })}
      </Card>

      <AmountSheet
        open={editing !== null} itemKey={editing ?? ''}
        title={editing === TOTAL ? T.total : editingCat ? T.limitFor(editingCat.name) : ''}
        hint={editing === TOTAL ? T.totalHint : T.limitHint}
        initial={editing === TOTAL ? d.settings.totalBudget ?? 0 : d.budgets.find((b) => b.categoryId === editing)?.monthlyLimit ?? 0}
        onClose={() => setEditing(null)}
        onSave={editing === TOTAL ? saveTotal : saveCategory}
      />
    </div>
  );
}
