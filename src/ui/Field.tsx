import type { ComponentChildren } from 'preact';

/** A <div> (not <label>) so taps on the label never get forwarded to the first button of a Chip group. */
export function Field({ label, children, id }: { label: string; children: ComponentChildren; id?: string }) {
  return (
    <div class="f-field" role="group" aria-labelledby={id ? `${id}-label` : undefined}>
      <label class="f-field-label" id={id ? `${id}-label` : undefined} for={id}>{label}</label>
      {children}
    </div>
  );
}
