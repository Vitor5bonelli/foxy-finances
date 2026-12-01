export function ProgressBar({ ratio, level }: { ratio: number; level: 'ok' | 'warn' | 'danger' }) {
  const pct = Number.isFinite(ratio) ? Math.round(Math.min(1, Math.max(0, ratio)) * 100) : 0;
  return (
    <div class="f-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
      <div data-fill class={`f-fill f-${level}`} style={{ width: `${pct}%` }} />
    </div>
  );
}
