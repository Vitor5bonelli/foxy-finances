import { signal } from '@preact/signals';
import type { AppData, ISODate, YearMonth } from '../domain/types';
import { todayISO, ym } from '../domain/dates';
import { createSeedData } from '../storage/seed';
import { loadAll, requestPersist, saveSettings } from '../storage/db';
import { newId } from '../domain/ids';

export const data = signal<AppData>(createSeedData(newId));
export const today = signal<ISODate>(todayISO());
export const selectedMonth = signal<YearMonth>(ym(todayISO()));
export const ready = signal(false);

export async function initStore(): Promise<void> {
  const loaded = await loadAll();
  const granted = await requestPersist();
  const settings = { ...loaded.settings, persistGranted: granted };
  if (loaded.settings.persistGranted !== granted) await saveSettings(settings);
  today.value = todayISO();
  data.value = { ...loaded, settings };
  ready.value = true;
}
