import './stats.css';
import { data, selectedMonth, today } from '../../state/store';
import { AmountDisplay, BarChart, Button, Card, Donut, EmptyState, ListItem, MonthPicker } from '../../ui';
import { formatBRL } from '../../domain/money';
import { formatMonthBR, formatShortBR, ym } from '../../domain/dates';
import {
  averages, categoryBreakdown, emergencyFundMonths, futureInstallments, monthSummary, monthlySeries, spendPace, topExpenses,
} from '../../domain/stats';
import { openQuickAdd } from '../../app/router';
import { t } from '../../i18n/pt-BR';
import type { Category, Cents } from '../../domain/types';

const SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const UNCAT_COLOR = 'var(--chart-8)';

const pct0 = (r: number) => `${Math.round(r * 100)}%`;
const pct1 = (r: number | null) =>
  r === null || !Number.isFinite(r) ? '—' : `${(r * 100).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
const money = (c: Cents) => (c > 0 && Number.isFinite(c) ? formatBRL(c) : '—');

function Delta({ amount, prev }: { amount: Cents; prev: Cents }) {
  if (prev <= 0) return <span class="fs-delta">{t.stats.newCategory}</span>;
  if (amount === prev) return <span class="fs-delta">{t.stats.same}</span>;
  const up = amount > prev;
  const p = pct0(Math.abs(amount - prev) / prev);
  if (p === '0%') return <span class="fs-delta">{t.stats.same}</span>;
  return (
    <span class={`fs-delta ${up ? 'fs-delta-up' : 'fs-delta-down'}`} aria-label={up ? t.stats.upVs(p) : t.stats.downVs(p)}>
      {up ? '▲' : '▼'} {p}
    </span>
  );
}

export function Stats() {
  const month = selectedMonth.value;
  const d = data.value;
  const txs = d.transactions;
  const catById = new Map<string, Category>(d.categories.map((c) => [c.id, c]));
  const meta = (id: string | undefined) => {
    const c = id ? catById.get(id) : undefined;
    return { name: c?.name ?? t.stats.noCategory, color: c?.color ?? UNCAT_COLOR, icon: c?.icon ?? 'dots' };
  };

  const summary = monthSummary(txs, month);
  const breakdown = categoryBreakdown(txs, month);
  const series = monthlySeries(txs, month, 6);
  const avg3 = averages(txs, month, 3);
  const avg6 = averages(txs, month, 6);
  const pace = spendPace(txs, month, today.value);
  const top = topExpenses(txs, month, 5);
  const future = futureInstallments(txs, ym(today.value));
  const emergency = emergencyFundMonths(d.goals, d.goalContributions, txs, month);
  const hasEmergencyGoal = d.goals.some((g) => g.isEmergencyFund);
  const emergencyText = emergency === null ? null : emergency.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

  const slices = breakdown.map((b) => {
    const m = meta(b.categoryId || undefined);
    return { value: b.amount, color: m.color, label: m.name };
  });

  return (
    <div class="fs-stats">
      <MonthPicker value={month} onChange={(m) => { selectedMonth.value = m; }} />

      <Card title={t.stats.byCategory}>
        {breakdown.length === 0 ? (
          <EmptyState
            icon="chart"
            text={t.stats.emptyMonth}
            action={<Button onClick={() => openQuickAdd()}>{t.stats.addTx}</Button>}
          />
        ) : (
          <>
            <Donut
              slices={slices}
              center={<><span class="fs-center-amount">{formatBRL(summary.expenses)}</span><span class="fs-center-label">{t.stats.totalSpent}</span></>}
            />
            {breakdown.map((b) => {
              const m = meta(b.categoryId || undefined);
              return (
                <div data-testid="cat-row" key={b.categoryId}>
                  <ListItem
                    icon={m.icon}
                    color={m.color}
                    title={m.name}
                    subtitle={`${pct0(b.share)} · ${formatBRL(b.amount)}`}
                    right={<span class="fs-right"><Delta amount={b.amount} prev={b.prevAmount} /></span>}
                  />
                </div>
              );
            })}
          </>
        )}
      </Card>

      <Card title={t.stats.last6}>
        <div class="fs-legend">
          <span><span class="fs-dot" style={{ background: 'var(--income)' }} />{t.stats.incomes}</span>
          <span><span class="fs-dot" style={{ background: 'var(--expense)' }} />{t.stats.expenses}</span>
        </div>
        <BarChart
          groups={series.map((s) => ({
            label: SHORT[Number(s.month.slice(5, 7)) - 1],
            values: [{ value: s.income, color: 'var(--income)' }, { value: s.expenses, color: 'var(--expense)' }],
          }))}
        />
        <div class="fs-hint" style={{ marginTop: '12px' }}>{t.stats.savedInMonth}</div>
        <div class="fs-savings">
          {series.map((s) => (
            <span key={s.month} style={{ color: s.savings < 0 ? 'var(--expense)' : s.savings > 0 ? 'var(--income)' : 'var(--text-muted)' }}>
              {s.savings === 0 ? '—' : formatBRL(s.savings)}
            </span>
          ))}
        </div>
      </Card>

      <Card title={t.stats.indicators}>
        <div class="fs-grid">
          <div class="fs-ind">
            <span class="fs-ind-label">{t.stats.savingsRate}</span>
            <span class="fs-ind-value" data-testid="savings-rate">{pct1(summary.savingsRate)}</span>
            <span class="fs-ind-hint">{t.stats.savingsRateHint}</span>
          </div>
          <div class="fs-ind">
            <span class="fs-ind-label">{t.stats.perDay}</span>
            <span class="fs-ind-value">{money(pace.perDay)}</span>
          </div>
          <div class="fs-ind">
            <span class="fs-ind-label">{t.stats.avgIncome3}</span>
            <span class="fs-ind-value">{money(avg3.income)}</span>
          </div>
          <div class="fs-ind">
            <span class="fs-ind-label">{t.stats.avgIncome6}</span>
            <span class="fs-ind-value">{money(avg6.income)}</span>
          </div>
          <div class="fs-ind">
            <span class="fs-ind-label">{t.stats.avgExpenses6}</span>
            <span class="fs-ind-value">{money(avg6.expenses)}</span>
          </div>
          <div class="fs-ind">
            <span class="fs-ind-label">{t.stats.projection}</span>
            <span class="fs-ind-value">{money(pace.projected)}</span>
            <span class="fs-ind-hint">{t.stats.projectionHint}</span>
          </div>
        </div>
      </Card>

      <Card title={t.stats.topExpenses}>
        {top.length === 0 ? (
          <p class="fs-hint">{t.stats.noTopExpenses}</p>
        ) : (
          top.map((x) => {
            const m = meta(x.categoryId);
            return (
              <ListItem
                key={x.id}
                icon={m.icon}
                color={m.color}
                title={x.description || m.name}
                subtitle={`${m.name} · ${formatShortBR(x.date)}`}
                right={<AmountDisplay cents={x.amount} tone="expense" />}
              />
            );
          })
        )}
      </Card>

      <Card title={t.stats.futureInstallments}>
        {future.length === 0 ? (
          <p class="fs-hint">{t.stats.noInstallments}</p>
        ) : (
          future.map((f) => (
            <ListItem key={f.month} icon="card" title={formatMonthBR(f.month)} right={<AmountDisplay cents={f.amount} tone="expense" />} />
          ))
        )}
      </Card>

      <Card title={t.stats.emergency}>
        <div class="fs-big" data-testid="emergency-value">{emergencyText ?? '—'}</div>
        <p class="fs-hint">
          {emergencyText !== null
            ? t.stats.emergencyMonths(emergencyText, emergency === 1)
            : hasEmergencyGoal
              ? t.stats.emergencyNoHistory
              : t.stats.emergencyNoGoal}
        </p>
      </Card>
    </div>
  );
}
