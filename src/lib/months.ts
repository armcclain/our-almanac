import type { ScheduleRow, Settings } from '../types';
import { addDays, diffDays, monthLabels } from './dates';
import { frostFor } from './schedule';

/*
 * Month picker ↔ frost-relative weeks.
 * Packets print months ("Feb–Mar"); the schedule stores weeks from frost so the
 * calendar follows the frost dates. A month value is a third of a month:
 * early (5th), mid (15th) or late (25th). Conversion uses the current frost dates.
 */

export type Part = 'early' | 'mid' | 'late';
const DAY: Record<Part, number> = { early: 5, mid: 15, late: 25 };

export const MONTH_OPTIONS = monthLabels.flatMap((m, i) =>
  (['early', 'mid', 'late'] as Part[]).map((p) => ({ value: `${i}-${p}`, label: `${p} ${m}` })),
);

export type WindowKey = 'indoor' | 'transplant' | 'direct' | 'fall';

export const WINDOW_KEYS: Record<WindowKey, [keyof ScheduleRow, keyof ScheduleRow]> = {
  indoor: ['indoor_wks_before_lf_min', 'indoor_wks_before_lf_max'],
  transplant: ['transplant_wks_after_lf_min', 'transplant_wks_after_lf_max'],
  direct: ['direct_wks_from_lf_min', 'direct_wks_from_lf_max'],
  fall: ['fall_wks_before_ff_min', 'fall_wks_before_ff_max'],
};

/** anchor and direction: weeks = sign * (date − anchor) / 7 */
function frame(w: WindowKey, s: Settings, year: number) {
  const f = frostFor(s, year);
  if (w === 'indoor') return { anchor: f.lf, sign: -1 };
  if (w === 'fall') return { anchor: f.ff, sign: -1 };
  return { anchor: f.lf, sign: 1 };
}

const year = () => new Date().getFullYear();

function toDate(v: string, y: number): Date | null {
  const m = v.match(/^(\d+)-(early|mid|late)$/);
  return m ? new Date(y, +m[1], DAY[m[2] as Part]) : null;
}

function nearestValue(d: Date): string {
  const day = d.getDate();
  const part: Part = day <= 10 ? 'early' : day <= 20 ? 'mid' : 'late';
  return `${d.getMonth()}-${part}`;
}

/**
 * Month range → [min, max] weeks for that window. Because "before frost" windows
 * count backwards, the earlier month gives the larger number of weeks.
 */
export function monthsToWeeks(w: WindowKey, from: string, to: string, s: Settings): [string, string] {
  const y = year();
  const { anchor, sign } = frame(w, s, y);
  const a = toDate(from, y), b = toDate(to || from, y);
  if (!a || !b) return ['', ''];
  const wa = Math.round((sign * diffDays(a, anchor)) / 7);
  const wb = Math.round((sign * diffDays(b, anchor)) / 7);
  return [String(Math.min(wa, wb)), String(Math.max(wa, wb))];
}

/** [min, max] weeks → month range (for showing an existing schedule in the picker). */
export function weeksToMonths(w: WindowKey, min: string, max: string, s: Settings): [string, string] {
  if (min === '' || max === '' || min == null || max == null) return ['', ''];
  const y = year();
  const { anchor, sign } = frame(w, s, y);
  const d1 = addDays(anchor, sign * +min * 7), d2 = addDays(anchor, sign * +max * 7);
  const [early, late] = d1 <= d2 ? [d1, d2] : [d2, d1];
  return [nearestValue(early), nearestValue(late)];
}

export function describeWeeks(w: WindowKey, min: string, max: string): string {
  if (min === '' || max === '') return '';
  const r = min === max ? `${min}` : `${min} to ${max}`;
  switch (w) {
    case 'indoor': return `${r} wks before last frost`;
    case 'transplant': return `${r} wks after last frost`;
    case 'direct': return `${r} wks from last frost`;
    case 'fall': return `${r} wks before first frost`;
  }
}
