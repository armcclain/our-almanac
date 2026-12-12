/** Header text → snake_case key. Must match keyOf_ in apps-script/Code.gs. */
export function keyOf(h: string): string {
  return h.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
}

/** [[headers], ...rows] → objects, dropping rows without an id. */
export function rowsToObjects<T>(rows: string[][], idKey: string): T[] {
  const [head, ...body] = rows;
  const keys = head.map(keyOf);
  return body
    .map((r) => Object.fromEntries(keys.map((k, i) => [k, r[i] ?? ''])))
    .filter((o) => o[idKey]) as T[];
}

export interface Range { min: number; max: number }

/**
 * First numeric value or range in a free-text cell.
 * "~85" → 85–85 · "55-65" → 55–65 · "40-50 leaf; 90-100 seed" → 40–50 (first clause wins).
 */
export function parseRange(text: string | undefined): Range | null {
  if (!text) return null;
  const m = text.match(/(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)/);
  if (!m) return null;
  if (m[1]) return { min: +m[1], max: +m[2] };
  return { min: +m[3], max: +m[3] };
}

/** "1 1/2" → 1.5, "1/4" → 0.25, "2.5" → 2.5 */
function parseMixed(s: string): number | null {
  const t = s.trim();
  let m = t.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (m) return +m[1] + +m[2] / +m[3];
  m = t.match(/^(\d+)\/(\d+)$/);
  if (m) return +m[1] / +m[2];
  m = t.match(/^\d+(?:\.\d+)?$/);
  if (m) return +t;
  return null;
}

/**
 * Length cell → inches. Handles the conventions in the sheet:
 * `1/2"`, `1/2"-1"`, `1/8-1/4"`, `2 1/2'`, `5-8' vines`, `~6"`, `2.5'`, `Barely cover`.
 * A trailing ' means feet (applies to both ends of a range); otherwise inches.
 * Returns null for NA / empty / unparseable.
 */
export function parseInches(text: string | undefined): Range | null {
  if (!text) return null;
  const t = text.replace(/~/g, '').trim();
  if (/barely cover/i.test(t)) return { min: 0.06, max: 0.06 };
  const isFeet = /'|\bft\b|feet/i.test(t) && !/"/.test(t);
  const mult = isFeet ? 12 : 1;
  const nums = t.replace(/['"]|ft|feet|vines?/gi, ' ').split(/\s*[-–]\s*/);
  const a = parseMixed(nums[0] ?? '');
  if (a == null) return null;
  const b = nums[1] != null ? parseMixed(nums[1]) : null;
  return { min: a * mult, max: (b ?? a) * mult };
}

export function fmtInches(v: number): string {
  if (v >= 24) {
    const ft = v / 12;
    return `${Number.isInteger(ft) ? ft : ft.toFixed(1)}′`;
  }
  const whole = Math.floor(v);
  const frac = v - whole;
  const fracs: [number, string][] = [[0.125, '⅛'], [0.25, '¼'], [0.375, '⅜'], [0.5, '½'], [0.75, '¾']];
  const f = fracs.find(([x]) => Math.abs(x - frac) < 0.02);
  if (f) return `${whole || ''}${f[1]}″`;
  return `${Math.round(v * 10) / 10}″`;
}

export function num(s: string | undefined): number | null {
  if (s == null || s.trim() === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
