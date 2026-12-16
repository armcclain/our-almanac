import Dexie, { type Table } from 'dexie';
import { useSyncExternalStore } from 'react';
import type { Mutation, Note, Packet, Planting, ScheduleRow, Settings, Snapshot } from '../types';
import { rowsToObjects } from './parse';
import bundled from '../data/snapshot.json';

/*
 * Data flow (offline-first, same idea as the Metro app):
 *
 *   Google Sheet ──GET──▶ snapshot ──▶ IndexedDB cache ──▶ UI
 *        ▲                                   │
 *        └───────POST◀── outbox ◀── mutate() ┘   (applied locally first)
 *
 * Every edit is applied to the local snapshot immediately and queued in an outbox.
 * The outbox is flushed in order whenever we're online. On refresh, queued edits are
 * re-applied on top of the server copy so an unsynced edit never flickers away.
 * Conflict rule: last write wins per row (Code.gs upserts whole rows by id).
 */

interface KV { key: string; value: unknown }
interface OutboxItem { id?: number; m: Mutation; at: string }

class SeedDB extends Dexie {
  kv!: Table<KV, string>;
  outbox!: Table<OutboxItem, number>;
  constructor() {
    super('seed-almanac');
    this.version(1).stores({ kv: 'key', outbox: '++id' });
  }
}

let db: SeedDB | null = null;
try { db = new SeedDB(); } catch { db = null; } // some embedded previews block IndexedDB

const ls = {
  get(k: string) { try { return localStorage.getItem(k) ?? ''; } catch { return ''; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
};

export function getConfig() {
  return {
    apiUrl: ls.get('apiUrl') || (import.meta.env.VITE_API_URL as string | undefined) || '',
    token: ls.get('apiToken') || (import.meta.env.VITE_API_TOKEN as string | undefined) || '',
    author: ls.get('author') || '',
  };
}
export function setConfig(c: Partial<{ apiUrl: string; token: string; author: string }>) {
  if (c.apiUrl != null) ls.set('apiUrl', c.apiUrl.trim());
  if (c.token != null) ls.set('apiToken', c.token.trim());
  if (c.author != null) ls.set('author', c.author.trim());
}

function bundledSnapshot(): Snapshot {
  const b = bundled as unknown as { catalog: string[][]; schedule: string[][]; settings: string[][]; generated: string };
  const settings = Object.fromEntries(b.settings.slice(1).map((r) => [r[0], r[1]])) as Settings;
  return {
    packets: rowsToObjects<Packet>(b.catalog, 'packet_id'),
    schedule: rowsToObjects<ScheduleRow>(b.schedule, 'packet_id'),
    plantings: [],
    notes: [],
    journal: [],
    settings,
    fetched_at: b.generated,
  };
}

/** Pure: apply one mutation to a snapshot. Used both locally and when replaying the outbox. */
export function apply(s: Snapshot, m: Mutation): Snapshot {
  switch (m.action) {
    case 'upsert_planting': {
      const rest = s.plantings.filter((p) => p.planting_id !== m.record.planting_id);
      return { ...s, plantings: [...rest, m.record] };
    }
    case 'delete_planting':
      return {
        ...s,
        plantings: s.plantings.filter((p) => p.planting_id !== m.id),
        // notes keep their packet link but lose the planting link
        notes: s.notes.map((n) => (n.planting_id === m.id ? { ...n, planting_id: '' } : n)),
      };
    case 'upsert_note': {
      const rest = s.notes.filter((n) => n.note_id !== m.record.note_id);
      return { ...s, notes: [...rest, m.record] };
    }
    case 'delete_note':
      return { ...s, notes: s.notes.filter((n) => n.note_id !== m.id) };
    case 'set_setting':
      return { ...s, settings: { ...s.settings, [m.key]: m.value } };
    case 'upsert_packet':
      return { ...s, packets: [...s.packets.filter((p) => p.packet_id !== m.record.packet_id), m.record] };
    case 'upsert_schedule':
      return { ...s, schedule: [...s.schedule.filter((r) => r.packet_id !== m.record.packet_id), m.record] };
    case 'upload_image':
      return s; // the image itself lives in IndexedDB (covers); the server fills cover_image
    case 'upsert_journal':
      return { ...s, journal: [...(s.journal ?? []).filter((e) => e.entry_id !== m.record.entry_id), m.record] };
    case 'delete_journal':
      return { ...s, journal: (s.journal ?? []).filter((e) => e.entry_id !== m.id) };
    case 'upload_avatar':
      return s; // image cached locally (avatars); the server stores the Drive URL in settings
  }
}

export interface StoreState {
  snap: Snapshot;
  /** packet_id → local data: URL of the cover (shown before / instead of the Drive copy) */
  covers: Record<string, string>;
  /** gardener id → local data: URL of the uploaded avatar */
  avatars: Record<string, string>;
  mode: 'demo' | 'live';
  syncing: boolean;
  pending: number;
  error: string;
  lastSync: string;
}

let state: StoreState = {
  snap: bundledSnapshot(),
  covers: {},
  avatars: {},
  mode: getConfig().apiUrl ? 'live' : 'demo',
  syncing: false,
  pending: 0,
  error: '',
  lastSync: '',
};
const listeners = new Set<() => void>();
export const getState = () => state;

function set(patch: Partial<StoreState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export function useStore(): StoreState {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    () => state,
  );
}

async function persist(snap: Snapshot) {
  try { await db?.kv.put({ key: 'snapshot', value: snap }); } catch { /* memory only */ }
}
async function pendingItems(): Promise<OutboxItem[]> {
  try { return (await db?.outbox.orderBy('id').toArray()) ?? []; } catch { return []; }
}

export async function init() {
  try {
    const cached = (await db?.kv.get('snapshot'))?.value as Snapshot | undefined;
    if (cached?.packets?.length) set({ snap: { ...cached, journal: cached.journal ?? [] } });
    const imgs = (await db?.kv.where('key').startsWith('img:').toArray()) ?? [];
    set({ covers: Object.fromEntries(imgs.map((r) => [r.key.slice(4), r.value as string])) });
    const avs = (await db?.kv.where('key').startsWith('avatar:').toArray()) ?? [];
    set({ avatars: Object.fromEntries(avs.map((r) => [r.key.slice(7), r.value as string])) });
  } catch { /* ignore */ }
  set({ pending: (await pendingItems()).length, mode: getConfig().apiUrl ? 'live' : 'demo' });
  if (state.mode === 'live') {
    await flush();
    await refresh();
  }
  window.addEventListener('online', () => { void flush().then(refresh); });
}

export async function refresh() {
  const { apiUrl, token } = getConfig();
  if (!apiUrl) { set({ mode: 'demo' }); return; }
  set({ syncing: true, mode: 'live' });
  try {
    const res = await fetch(`${apiUrl}?token=${encodeURIComponent(token)}`);
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'Sync failed');
    let snap: Snapshot = {
      packets: data.packets, schedule: data.schedule, plantings: data.plantings,
      notes: data.notes, journal: data.journal ?? [], settings: data.settings, fetched_at: data.server_time,
    };
    for (const item of await pendingItems()) snap = apply(snap, item.m); // keep unsynced edits
    set({ snap, error: '', lastSync: new Date().toISOString() });
    await persist(snap);
  } catch (e) {
    set({ error: navigator.onLine ? String((e as Error).message) : 'Offline — showing saved copy' });
  } finally {
    set({ syncing: false });
  }
}

let flushing = false;
export async function flush() {
  const { apiUrl, token } = getConfig();
  if (!apiUrl || flushing) return;
  flushing = true;
  try {
    for (const item of await pendingItems()) {
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // "simple" request: no CORS preflight
        body: JSON.stringify({ token, ...item.m }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'Write rejected');
      await db?.outbox.delete(item.id!);
    }
    set({ error: '' });
  } catch (e) {
    if (navigator.onLine) set({ error: String((e as Error).message) });
  } finally {
    flushing = false;
    set({ pending: (await pendingItems()).length });
  }
}

export async function mutate(m: Mutation) {
  const snap = apply(state.snap, m);
  set({ snap });
  await persist(snap);
  if (state.mode === 'live') {
    try { await db?.outbox.add({ m, at: new Date().toISOString() }); } catch { /* ignore */ }
    set({ pending: (await pendingItems()).length });
    void flush();
  }
}

/** Save a cover locally right away, then queue the upload (live mode). */
export async function setCover(packetId: string, dataUrl: string, mime: string) {
  set({ covers: { ...state.covers, [packetId]: dataUrl } });
  try { await db?.kv.put({ key: `img:${packetId}`, value: dataUrl }); } catch { /* memory only */ }
  await mutate({ action: 'upload_image', packet_id: packetId, mime, data: dataUrl.split(',')[1] });
}

export async function removeCover(packetId: string) {
  const { [packetId]: _, ...rest } = state.covers;
  set({ covers: rest });
  try { await db?.kv.delete(`img:${packetId}`); } catch { /* ignore */ }
  const p = state.snap.packets.find((x) => x.packet_id === packetId);
  if (p?.cover_image) await mutate({ action: 'upsert_packet', record: { ...p, cover_image: '' } });
}

export async function setAvatar(who: string, dataUrl: string, mime: string) {
  set({ avatars: { ...state.avatars, [who]: dataUrl } });
  try { await db?.kv.put({ key: `avatar:${who}`, value: dataUrl }); } catch { /* memory only */ }
  await mutate({ action: 'upload_avatar', who, mime, data: dataUrl.split(',')[1] });
}

export async function clearAvatar(who: string) {
  const { [who]: _, ...rest } = state.avatars;
  set({ avatars: rest });
  try { await db?.kv.delete(`avatar:${who}`); } catch { /* ignore */ }
  await mutate({ action: 'set_setting', key: `avatar_${who}`, value: '' });
}

/** Generic per-device key/value (fonts etc.). */
export async function kvGet<T>(key: string): Promise<T | undefined> {
  try { return (await db?.kv.get(key))?.value as T | undefined; } catch { return undefined; }
}
export async function kvSet(key: string, value: unknown) {
  try { await db?.kv.put({ key, value }); } catch { /* ignore */ }
}
export async function kvDel(key: string) {
  try { await db?.kv.delete(key); } catch { /* ignore */ }
}

export function uid(prefix: string): string {
  const r = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID().slice(0, 8)
    : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${r}`;
}

export function nowISO() { return new Date().toISOString(); }

export type { Note, Planting };
