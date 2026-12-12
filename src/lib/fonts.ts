import { kvDel, kvGet, kvSet } from './store';

/*
 * Typography is per device: the choice lives in localStorage and an uploaded font
 * file in IndexedDB. (A font file is too big for a sheet cell, so it can't sync.)
 * Applying a font = setting --font-display / --font-body on :root.
 */

export interface Preset { id: string; label: string; display: string; body: string; google?: string }

export const PRESETS: Preset[] = [
  { id: 'caslon', label: 'Almanac — Libre Caslon + Libre Franklin',
    display: "'Libre Caslon Text', Georgia, serif", body: "'Libre Franklin', system-ui, sans-serif",
    google: 'family=Libre+Caslon+Text:ital,wght@0,400;0,700;1,400&family=Libre+Franklin:wght@400;500;600' },
  { id: 'fell', label: 'Old almanac — IM Fell English + EB Garamond',
    display: "'IM Fell English', Georgia, serif", body: "'EB Garamond', Georgia, serif",
    google: 'family=IM+Fell+English:ital@0;1&family=EB+Garamond:ital,wght@0,400;0,500;0,600;1,400' },
  { id: 'typewriter', label: 'Field notes — Courier Prime + Karla',
    display: "'Courier Prime', 'Courier New', monospace", body: "'Karla', system-ui, sans-serif",
    google: 'family=Courier+Prime:ital,wght@0,400;0,700;1,400&family=Karla:wght@400;500;600' },
  { id: 'slab', label: 'Seed catalog — Bitter + Source Sans 3',
    display: "'Bitter', Georgia, serif", body: "'Source Sans 3', system-ui, sans-serif",
    google: 'family=Bitter:ital,wght@0,500;0,700;1,400&family=Source+Sans+3:wght@400;500;600' },
  { id: 'botanical', label: 'Botanical — Young Serif + Instrument Sans',
    display: "'Young Serif', Georgia, serif", body: "'Instrument Sans', system-ui, sans-serif",
    google: 'family=Young+Serif&family=Instrument+Sans:wght@400;500;600' },
  { id: 'system', label: 'System fonts (works fully offline)',
    display: "'Iowan Old Style', Palatino, Georgia, serif", body: "ui-sans-serif, -apple-system, 'Segoe UI', system-ui, sans-serif" },
];

export type Target = 'display' | 'body' | 'both';
export interface FontPrefs { preset: string; customTarget: Target | '' }
export interface CustomFont { name: string; data: ArrayBuffer }

const KEY = 'fontPrefs';
export function getFontPrefs(): FontPrefs {
  try { return { preset: 'caslon', customTarget: '', ...JSON.parse(localStorage.getItem(KEY) || '{}') }; }
  catch { return { preset: 'caslon', customTarget: '' }; }
}
function savePrefs(p: FontPrefs) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* ignore */ } }

function loadGoogle(p: Preset) {
  if (!p.google || document.getElementById(`gf-${p.id}`)) return;
  const link = document.createElement('link');
  link.id = `gf-${p.id}`;
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?${p.google}&display=swap`;
  document.head.appendChild(link);
}

const CUSTOM_FAMILY = 'AlmanacCustom';

export async function applyFonts(prefs = getFontPrefs()) {
  const preset = PRESETS.find((x) => x.id === prefs.preset) ?? PRESETS[0];
  loadGoogle(preset);
  let display = preset.display, body = preset.body;
  if (prefs.customTarget) {
    const custom = await kvGet<CustomFont>('font:custom');
    if (custom) {
      try {
        const face = new FontFace(CUSTOM_FAMILY, custom.data);
        await face.load();
        (document.fonts as FontFaceSet & { add(f: FontFace): void }).add(face);
        if (prefs.customTarget !== 'body') display = `${CUSTOM_FAMILY}, ${display}`;
        if (prefs.customTarget !== 'display') body = `${CUSTOM_FAMILY}, ${body}`;
      } catch { /* unreadable font file: fall back to preset */ }
    }
  }
  const root = document.documentElement.style;
  root.setProperty('--font-display', display);
  root.setProperty('--font-body', body);
}

export async function setPreset(id: string) {
  const p = { ...getFontPrefs(), preset: id };
  savePrefs(p); await applyFonts(p);
}

export async function uploadCustomFont(file: File, target: Target) {
  const data = await file.arrayBuffer();
  new FontFace('probe', data); // throws early on non-font files
  await kvSet('font:custom', { name: file.name, data } satisfies CustomFont);
  const p = { ...getFontPrefs(), customTarget: target };
  savePrefs(p); await applyFonts(p);
}

export async function setCustomTarget(target: Target) {
  const p = { ...getFontPrefs(), customTarget: target };
  savePrefs(p); await applyFonts(p);
}

export async function removeCustomFont() {
  await kvDel('font:custom');
  const p = { ...getFontPrefs(), customTarget: '' as const };
  savePrefs(p); await applyFonts(p);
}

export async function customFontName(): Promise<string | null> {
  return (await kvGet<CustomFont>('font:custom'))?.name ?? null;
}
