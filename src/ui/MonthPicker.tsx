import { addMonths, formatMonthBR } from '../domain/dates';
import type { YearMonth } from '../domain/types';
import { Icon } from './Icon';
import { t } from '../i18n/pt-BR';

export function MonthPicker({ value, onChange }: { value: YearMonth; onChange: (m: YearMonth) => void }) {
  return (
    <div class="f-month">
      <button type="button" class="f-icon-btn f-flip" aria-label={t.common.prevMonth} onClick={() => onChange(addMonths(value, -1))}>
        <Icon name="chevron" size={22} />
      </button>
      <span class="f-month-label">{formatMonthBR(value)}</span>
      <button type="button" class="f-icon-btn" aria-label={t.common.nextMonth} onClick={() => onChange(addMonths(value, 1))}>
        <Icon name="chevron" size={22} />
      </button>
    </div>
  );
}
