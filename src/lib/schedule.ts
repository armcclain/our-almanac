import type { Packet, Planting, ScheduleRow, Settings } from '../types';
import { addDays, diffDays, monthDay, parseISO, today } from './dates';
import { num, parseRange } from './parse';

/*
 * Timing model
 * ------------
 * Packets express timing relative to frost ("6-8 weeks before last frost"), so the
 * `schedule` tab stores every window as week offsets from two anchors:
 *   LF = average last spring frost,  FF = average first fall frost  (settings tab).
 * Converting to calendar dates is then just anchor ± 7·weeks, and changing the frost
 * dates in Settings shifts every window consistently.
 *
 * Expected harvest = base date + days-to-maturity (DTM), where base is the sow date or
 * the transplant date depending on how the packet counts DTM ("days to harvest counted
 * from"). Using the wrong base is the classic error: a tomato's "67 days" is from
 * transplant, so counting from an indoor sowing in March would predict June instead of
 * late July.
 */

export interface Frost { lf: Date; ff: Date; year: number }

export function frostFor(settings: Settings, year: number): Frost {
  return {
    lf: monthDay(settings.last_frost || '04-10', year),
    ff: monthDay(settings.first_frost || '11-08', year),
    year,
  };
}

export type WindowKind = 'indoor' | 'transplant' | 'direct' | 'fall' | 'harvest' | 'fall-harvest';

export interface Window { kind: WindowKind; start: Date; end: Date; label: string }

const wk = (d: Date, w: number) => addDays(d, w * 7);

export function dtmOf(p: Packet) {
  return parseRange(p.days_to_harvest);
}

export function countsFromTransplant(p: Packet): boolean {
  return /transplant/i.test(p.days_to_harvest_counted_from);
}

export function isFlower(p: Packet): boolean {
  return /bloom/i.test(p.days_to_harvest_counted_from) || p.plant_type === 'flower';
}

/** All calendar windows for a packet in a given year. */
export function windowsFor(p: Packet, s: ScheduleRow | undefined, f: Frost): Window[] {
  if (!s) return [];
  const out: Window[] = [];
  const iMin = num(s.indoor_wks_before_lf_min), iMax = num(s.indoor_wks_before_lf_max);
  const tMin = num(s.transplant_wks_after_lf_min), tMax = num(s.transplant_wks_after_lf_max);
  const dMin = num(s.direct_wks_from_lf_min), dMax = num(s.direct_wks_from_lf_max);
  const fMin = num(s.fall_wks_before_ff_min), fMax = num(s.fall_wks_before_ff_max);

  if (iMin != null && iMax != null)
    out.push({ kind: 'indoor', start: wk(f.lf, -iMax), end: wk(f.lf, -iMin), label: 'Start indoors' });
  if (tMin != null && tMax != null)
    out.push({ kind: 'transplant', start: wk(f.lf, tMin), end: wk(f.lf, tMax), label: 'Transplant out' });
  if (dMin != null && dMax != null)
    out.push({ kind: 'direct', start: wk(f.lf, dMin), end: wk(f.lf, dMax), label: 'Direct sow' });
  if (fMin != null && fMax != null)
    out.push({ kind: 'fall', start: wk(f.ff, -fMax), end: wk(f.ff, -fMin), label: 'Fall sowing' });

  // Estimated harvest/bloom window: earliest base + min DTM → latest base + max DTM.
  const dtm = dtmOf(p);
  if (dtm) {
    const flower = isFlower(p);
    const base = countsFromTransplant(p)
      ? out.find((w) => w.kind === 'transplant')
      : out.find((w) => w.kind === 'direct') ?? out.find((w) => w.kind === 'indoor');
    if (base) {
      // Harvest season is open-ended for continuous croppers; cap display at first frost.
      const end = addDays(base.end, dtm.max);
      out.push({
        kind: 'harvest',
        start: addDays(base.start, dtm.min),
        end: flower || end > f.ff ? f.ff : end,
        label: flower ? 'First bloom (est.)' : 'First harvest (est.)',
      });
    }
    const fall = out.find((w) => w.kind === 'fall');
    if (fall) {
      out.push({
        kind: 'fall-harvest',
        start: addDays(fall.start, dtm.min),
        end: addDays(fall.end, dtm.max),
        label: 'Fall first harvest',
      });
    }
  }
  return out;
}

export interface Expectation {
  base: Date | null;            // date DTM is counted from
  baseLabel: string;
  baseIsEstimate: boolean;
  start: Date | null;           // expected first harvest (min DTM)
  end: Date | null;             // (max DTM)
  progress: number | null;      // 0..1+ from sowing to expected midpoint
  daysToStart: number | null;   // negative = window opened N days ago
  state: 'no-data' | 'not-sown' | 'growing' | 'ready' | 'overdue' | 'harvested' | 'closed';
  actualVsExpected: number | null; // first harvest − expected start, days (for calibration)
}

/**
 * Expected harvest for one planting.
 * If DTM counts from transplant but no transplant date is logged yet, the transplant is
 * estimated from the sow date + the packet's indoor lead time (midpoint of the range).
 */
export function expectationFor(pl: Planting, p: Packet, s: ScheduleRow | undefined, settings?: Settings): Expectation {
  const empty: Expectation = {
    base: null, baseLabel: '', baseIsEstimate: false, start: null, end: null,
    progress: null, daysToStart: null, state: 'no-data', actualVsExpected: null,
  };
  const dtm = dtmOf(p);
  const sow = parseISO(pl.sow_date);
  const tp = parseISO(pl.transplant_date);
  const firstH = parseISO(pl.first_harvest_date);
  if (pl.status === 'failed') return { ...empty, state: 'closed' };
  if (!dtm) return empty;
  if (!sow && !tp) return { ...empty, state: 'not-sown' };

  let base: Date | null = null, baseLabel = 'sown', est = false;
  if (countsFromTransplant(p) && pl.method !== 'direct') {
    if (tp) { base = tp; baseLabel = 'transplanted'; }
    else if (sow) {
      // seedling age at transplant ≈ midpoint of the packet's indoor lead time…
      const lead = (num(s?.indoor_wks_before_lf_min) ?? 6) + (num(s?.indoor_wks_before_lf_max) ?? 8);
      base = addDays(sow, (lead / 2) * 7);
      // …but never before the outdoor transplant window opens for that season.
      const tMin = num(s?.transplant_wks_after_lf_min);
      if (settings && tMin != null) {
        const opens = wk(frostFor(settings, sow.getFullYear()).lf, tMin);
        if (opens > base) base = opens;
      }
      baseLabel = 'est. transplant'; est = true;
    }
  } else {
    base = sow ?? tp; baseLabel = sow ? 'sown' : 'transplanted';
  }
  if (!base) return empty;

  const start = addDays(base, dtm.min);
  const end = addDays(base, dtm.max);
  const t = today();
  const origin = sow ?? base;
  const mid = addDays(base, (dtm.min + dtm.max) / 2);
  const span = Math.max(1, diffDays(mid, origin));
  const progress = Math.max(0, diffDays(t, origin) / span);

  let state: Expectation['state'] = 'growing';
  if (pl.status === 'done') state = 'closed';
  else if (firstH) state = 'harvested';
  else if (t >= start && t <= addDays(end, 7)) state = 'ready';
  else if (t > addDays(end, 7)) state = 'overdue';

  return {
    base, baseLabel, baseIsEstimate: est, start, end, progress,
    daysToStart: diffDays(start, t), state,
    actualVsExpected: firstH ? diffDays(firstH, start) : null,
  };
}

/** Is today inside any sowing window for this packet? Used for "sow now" badges. */
export function sowableNow(ws: Window[]): Window | undefined {
  const t = today();
  return ws.find((w) => ['indoor', 'direct', 'transplant', 'fall'].includes(w.kind) && t >= w.start && t <= w.end);
}
