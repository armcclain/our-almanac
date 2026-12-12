// All dates are handled as local calendar days (no time component) to avoid
// timezone off-by-one errors when a date string is parsed as UTC midnight.

export const DAY = 86_400_000;

export function parseISO(s: string | undefined): Date | null {
  if (!s) return null;
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  return new Date(+m[1], +m[2] - 1, +m[3]);
}

export function toISO(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function today(): Date {
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), n.getDate());
}

export function addDays(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + Math.round(n));
  return r;
}

export function diffDays(a: Date, b: Date): number {
  return Math.round((a.getTime() - b.getTime()) / DAY);
}

/** "04-10" + year → Date */
export function monthDay(md: string, year: number): Date {
  const m = md.match(/(\d{1,2})-(\d{1,2})/);
  if (!m) return new Date(year, 3, 10);
  return new Date(year, +m[1] - 1, +m[2]);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const monthLabels = MONTHS;

export function fmtShort(d: Date | null): string {
  return d ? `${MONTHS[d.getMonth()]} ${d.getDate()}` : '—';
}

export function fmtRange(a: Date, b: Date): string {
  if (a.getTime() === b.getTime()) return fmtShort(a);
  if (a.getMonth() === b.getMonth()) return `${MONTHS[a.getMonth()]} ${a.getDate()}–${b.getDate()}`;
  return `${fmtShort(a)} – ${fmtShort(b)}`;
}

/** Fraction of the calendar year elapsed at d (0–1), for timeline positioning. */
export function yearFrac(d: Date, year: number): number {
  const start = new Date(year, 0, 1).getTime();
  const end = new Date(year + 1, 0, 1).getTime();
  return (d.getTime() - start) / (end - start);
}
