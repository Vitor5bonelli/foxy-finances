import type { ComponentChildren } from 'preact';

export function Field({ label, children }: { label: string; children: ComponentChildren }) {
  return (
    <label class="f-field">
      <span class="f-field-label">{label}</span>
      {children}
    </label>
  );
}
