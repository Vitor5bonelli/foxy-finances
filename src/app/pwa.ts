import { signal } from '@preact/signals';

export const needRefresh = signal(false);
export const applyUpdate = signal<(() => void) | null>(null);
