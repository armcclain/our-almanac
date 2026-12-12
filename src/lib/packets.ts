import type { Packet } from '../types';

export const TYPE_COLORS: Record<string, string> = {
  radish: '#b23a58',
  flower: '#d08a2e',
  herb: '#6b8f5b',
  leafy: '#4f7a3a',
  pepper: '#c4572a',
  squash: '#d9822b',
  tomato: '#c0392b',
  tree: '#7a5c3e',
  pea: '#5e8c6a',
  bean: '#3e6e5a',
};

export const typeColor = (t: string) => TYPE_COLORS[t?.toLowerCase()] ?? '#7d7a6e';

export const displayName = (p: Packet) => p.plant_name || p.plant_type || 'Unnamed';

export const binderPage = (slot: string) => {
  const n = parseInt(slot, 10);
  return Number.isFinite(n) ? Math.ceil(n / 3) : 0; // 3 rows of pockets per binder page
};

/** Sort by binder slot: 1A, 1B, 1C, 2A… */
export function bySlot(a: Packet, b: Packet) {
  return a.binder_location.localeCompare(b.binder_location, undefined, { numeric: true });
}

export function seedAge(p: Packet, year = new Date().getFullYear()): number | null {
  const y = parseInt(p.packed_for, 10);
  return Number.isFinite(y) ? year - y : null;
}
