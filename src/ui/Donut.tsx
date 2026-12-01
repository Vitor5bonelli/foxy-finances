import type { ComponentChildren } from 'preact';

interface Slice { value: number; color: string; label: string }

export function Donut({ slices, size = 180, center }: { slices: Slice[]; size?: number; center?: ComponentChildren }) {
  const stroke = size * 0.15;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const total = slices.reduce((s, x) => s + (x.value > 0 ? x.value : 0), 0);
  let offset = 0;
  return (
    <div class="f-donut" style={{ width: `${size}px`, height: `${size}px` }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={slices.map((s) => s.label).join(', ')}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-2)" stroke-width={stroke} />
        {total > 0 &&
          slices.map((s) => {
            if (!(s.value > 0)) return null;
            const len = (s.value / total) * c;
            const dash = Math.max(0, len - 2);
            const el = (
              <circle
                data-slice
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={s.color}
                stroke-width={stroke}
                stroke-dasharray={`${dash} ${c - dash}`}
                stroke-dashoffset={-offset}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
              />
            );
            offset += len;
            return el;
          })}
      </svg>
      {center && <div class="f-donut-center">{center}</div>}
    </div>
  );
}
