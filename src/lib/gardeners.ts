import { useSyncExternalStore } from 'react';
import { setConfig } from './store';

/*
 * Who is gardening on this device. This is an identity picker, not security:
 * anyone with the site and the API token can pick either gardener. It signs
 * journal entries, plantings and notes.
 */

export interface Gnome { id: 'abby' | 'kyle' | 'elliot'; name: string; tint: string; role: string }

export const GNOMES: Gnome[] = [
  { id: 'abby', name: 'Abby', tint: '#b38bb0', role: 'gardener' },
  { id: 'kyle', name: 'Kyle', tint: '#2a6f57', role: 'gardener' },
  { id: 'elliot', name: 'Elliot', tint: '#d9a441', role: 'garden gnome' },
];
export const GARDENERS = GNOMES.filter((g) => g.role === 'gardener');
export const ELLIOT = GNOMES[2];

const KEY = 'gardener';
const listeners = new Set<() => void>();
function read(): string { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } }
let current = read();

export function setGardener(id: string) {
  current = id;
  try { id ? localStorage.setItem(KEY, id) : localStorage.removeItem(KEY); } catch { /* ignore */ }
  const g = GNOMES.find((x) => x.id === id);
  setConfig({ author: g?.name ?? '' });
  listeners.forEach((l) => l());
}

export function useGardener(): Gnome | undefined {
  const id = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => current);
  return GNOMES.find((g) => g.id === id);
}
