interface Group { label: string; values: { value: number; color: string }[] }

export function BarChart({ groups, height = 140 }: { groups: Group[]; height?: number }) {
  const max = Math.max(0, ...groups.flatMap((g) => g.values.map((v) => (Number.isFinite(v.value) ? v.value : 0))));
  const gw = 100 / Math.max(1, groups.length);
  return (
    <div class="f-bars">
      <svg width="100%" height={height} viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" role="img">
        <line x1="0" x2="100" y1={height - 0.5} y2={height - 0.5} stroke="var(--border)" stroke-width="1" vector-effect="non-scaling-stroke" />
        {groups.map((g, gi) => {
          const bw = (gw * 0.7) / Math.max(1, g.values.length);
          const x0 = gi * gw + gw * 0.15;
          return g.values.map((v, vi) => {
            const h = max > 0 && v.value > 0 ? Math.max(2, (v.value / max) * (height - 4)) : 0;
            return <rect x={x0 + vi * bw + 0.3} y={height - 1 - h} width={Math.max(0, bw - 0.6)} height={h} rx="0.8" fill={v.color} />;
          });
        })}
      </svg>
      <div class="f-bars-labels">
        {groups.map((g) => <span>{g.label}</span>)}
      </div>
    </div>
  );
}
