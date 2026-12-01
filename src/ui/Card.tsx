import type { ComponentChildren } from 'preact';

export function Card({ title, action, children }: { title?: string; action?: ComponentChildren; children: ComponentChildren }) {
  return (
    <section class="f-card">
      {(title || action) && (
        <header class="f-card-head">
          {title && <h2 class="f-card-title">{title}</h2>}
          {action}
        </header>
      )}
      {children}
    </section>
  );
}
