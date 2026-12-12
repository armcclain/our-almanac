import { useEffect, useState } from 'react';
import type { Packet, Planting, ScheduleRow } from '../types';
import { fmtRange, fmtShort, monthLabels, parseISO, today, yearFrac } from '../lib/dates';
import { type Frost, type Window, type WindowKind, windowsFor } from '../lib/schedule';

const ORDER: WindowKind[] = ['indoor', 'transplant', 'direct', 'harvest', 'fall', 'fall-harvest'];
const COLOR: Record<WindowKind, string> = {
  indoor: 'var(--w-indoor)',
  transplant: 'var(--w-transplant)',
  direct: 'var(--w-direct)',
  fall: 'var(--w-fall)',
  harvest: 'var(--w-harvest)',
  'fall-harvest': 'var(--w-harvest)',
};

const SHORT: Record<WindowKind, string> = {
  indoor: 'Indoors', transplant: 'Transplant', direct: 'Direct sow',
  harvest: 'Harvest', fall: 'Fall sow', 'fall-harvest': 'Fall harvest',
};

function useNarrow(q = '(max-width: 640px)') {
  const get = () => typeof window !== 'undefined' && window.matchMedia?.(q).matches;
  const [m, setM] = useState(get);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const on = () => setM(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [q]);
  return m;
}

interface Props { packet: Packet; schedule?: ScheduleRow; frost: Frost; plantings: Planting[] }

/**
 * Year-at-a-glance almanac strip: sowing/transplant/harvest windows as bars on a
 * Jan–Dec axis, frost anchors as dashed rules, and this year's logged plantings
 * plotted underneath so plan vs. reality can be compared directly.
 */
export function SeasonTimeline({ packet, schedule, frost, plantings }: Props) {
  const ws = windowsFor(packet, schedule, frost).sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
  const mine = plantings.filter((pl) => pl.year === String(frost.year));
  const W = 760, L = 128, R = 12, top = 34, rowH = 26;
  const rows = ws.length + (mine.length ? 1 : 0);
  const H = top + Math.max(rows, 1) * rowH + 14;
  const x = (d: Date) => L + Math.min(1, Math.max(0, yearFrac(d, frost.year))) * (W - L - R);
  const t = today();
  const narrow = useNarrow();

  if (!ws.length) {
    return <div className="empty">No timing data for this packet yet — add week offsets in the <b>schedule</b> tab.</div>;
  }

  const legend = (
    <div className="legend">
      {ws.map((w) => (
        <span key={w.kind}><i style={{ background: COLOR[w.kind] }} />{w.label}: {fmtRange(w.start, w.end)}</span>
      ))}
    </div>
  );
  if (narrow) return <div className="timeline vertical"><VerticalTimeline ws={ws} frost={frost} mine={mine} />{legend}</div>;

  return (
    <div className="timeline">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Planting calendar for ${packet.plant_name}`}>
        {/* month grid */}
        {monthLabels.map((m, i) => {
          const xm = x(new Date(frost.year, i, 1));
          const xn = x(new Date(frost.year, i + 1, 1));
          return (
            <g key={m}>
              {i % 2 === 0 && <rect x={xm} y={top - 6} width={xn - xm} height={H - top} fill="var(--paper-2)" opacity={0.5} />}
              <text x={(xm + xn) / 2} y={top - 12} textAnchor="middle" fontSize="11" fill="var(--ink-3)">{m}</text>
            </g>
          );
        })}
        {/* frost anchors */}
        {[{ d: frost.lf, l: `last frost ${fmtShort(frost.lf)}` }, { d: frost.ff, l: `first frost ${fmtShort(frost.ff)}` }].map((f) => (
          <g key={f.l}>
            <line x1={x(f.d)} x2={x(f.d)} y1={top - 6} y2={H - 6} stroke="#6b8db5" strokeDasharray="3 3" />
            <text x={x(f.d) + 4} y={H - 4} fontSize="10" fill="#4f6f95">{f.l}</text>
          </g>
        ))}
        {/* windows */}
        {ws.map((w, i) => {
          const y = top + i * rowH;
          const x1 = x(w.start), x2 = Math.max(x(w.end), x1 + 3);
          return (
            <g key={w.kind}>
              <text x={L - 10} y={y + 14} textAnchor="end" fontSize="12" fill="var(--ink-2)">{w.label}</text>
              <rect x={x1} y={y + 5} width={x2 - x1} height={12} rx={0} fill={COLOR[w.kind]} />
              <title>{`${w.label}: ${fmtRange(w.start, w.end)}`}</title>
            </g>
          );
        })}
        {/* logged plantings */}
        {mine.length > 0 && (() => {
          const y = top + ws.length * rowH + 11;
          return (
            <g>
              <text x={L - 10} y={y + 4} textAnchor="end" fontSize="12" fontWeight={600} fill="var(--ink)">Ours</text>
              {mine.map((pl) => {
                const pts = [
                  { d: parseISO(pl.sow_date), shape: 'circle', l: 'sown' },
                  { d: parseISO(pl.transplant_date), shape: 'diamond', l: 'transplanted' },
                  { d: parseISO(pl.first_harvest_date), shape: 'square', l: 'first harvest' },
                  { d: parseISO(pl.last_harvest_date), shape: 'square', l: 'last harvest' },
                ].filter((p) => p.d) as { d: Date; shape: string; l: string }[];
                if (!pts.length) return null;
                return (
                  <g key={pl.planting_id}>
                    <line x1={x(pts[0].d)} x2={x(pts[pts.length - 1].d)} y1={y} y2={y} stroke="var(--ink)" strokeWidth={1.5} />
                    {pts.map((p, i) => {
                      const cx = x(p.d);
                      const shape = p.shape === 'circle'
                        ? <circle cx={cx} cy={y} r={5} fill="var(--ink)" />
                        : p.shape === 'diamond'
                          ? <rect x={cx - 4} y={y - 4} width={8} height={8} transform={`rotate(45 ${cx} ${y})`} fill="var(--card)" stroke="var(--ink)" strokeWidth={1.5} />
                          : <rect x={cx - 4.5} y={y - 4.5} width={9} height={9} fill="var(--w-harvest)" stroke="var(--ink)" />;
                      return <g key={i}>{shape}<title>{`${p.l}: ${fmtShort(p.d)}${pl.location ? ` · ${pl.location}` : ''}`}</title></g>;
                    })}
                  </g>
                );
              })}
            </g>
          );
        })()}
        {/* today */}
        {t.getFullYear() === frost.year && (
          <g>
            <line x1={x(t)} x2={x(t)} y1={top - 8} y2={H - 6} stroke="var(--ink)" strokeWidth={1.25} />
            <text x={x(t)} y={top - 22} textAnchor="middle" fontSize="10" fontWeight={600} fill="var(--ink)">today</text>
          </g>
        )}
      </svg>
      {legend}
    </div>
  );
}

/**
 * Phone layout: the year runs top → bottom (one row per month) and each window is a
 * vertical lane, so the calendar fits a narrow screen without sideways scrolling.
 */
function VerticalTimeline({ ws, frost, mine }: { ws: Window[]; frost: Frost; mine: Planting[] }) {
  const lanes = ws.length + (mine.length ? 1 : 0);
  const W = 340, L = 40, top = 38, monthH = 32, H = top + 12 * monthH + 6;
  const laneW = (W - L - 4) / lanes;
  const y = (d: Date) => top + Math.min(1, Math.max(0, yearFrac(d, frost.year))) * 12 * monthH;
  const t = today();
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Planting calendar">
      {monthLabels.map((m, i) => (
        <g key={m}>
          {i % 2 === 0 && <rect x={L} y={top + i * monthH} width={W - L} height={monthH} fill="var(--paper-2)" opacity={0.5} />}
          <text x={L - 8} y={top + i * monthH + monthH / 2 + 4} textAnchor="end" fontSize="12" fill="var(--ink-3)">{m}</text>
        </g>
      ))}
      {ws.map((w, i) => {
        const cx = L + laneW * i + laneW / 2;
        const y1 = y(w.start), y2 = Math.max(y(w.end), y1 + 3);
        return (
          <g key={w.kind}>
            <text x={cx} y={top - 16} textAnchor="middle" fontSize="11" fill="var(--ink-2)">{SHORT[w.kind]}</text>
            <rect x={cx - 12} y={top - 10} width={24} height={4} rx={0} fill={COLOR[w.kind]} />
            <rect x={cx - 7} y={y1} width={14} height={y2 - y1} rx={0} fill={COLOR[w.kind]} />
          </g>
        );
      })}
      {mine.length > 0 && (() => {
        const cx = L + laneW * ws.length + laneW / 2;
        return (
          <g>
            <text x={cx} y={top - 12} textAnchor="middle" fontSize="11" fontWeight={600} fill="var(--ink)">Ours</text>
            {mine.map((pl) => {
              const pts = [pl.sow_date, pl.transplant_date, pl.first_harvest_date, pl.last_harvest_date]
                .map(parseISO).filter(Boolean) as Date[];
              if (!pts.length) return null;
              return (
                <g key={pl.planting_id}>
                  <line x1={cx} x2={cx} y1={y(pts[0])} y2={y(pts[pts.length - 1])} stroke="var(--ink)" strokeWidth={1.5} />
                  {pts.map((d, i) => <circle key={i} cx={cx} cy={y(d)} r={4.5} fill={i >= 2 ? 'var(--w-harvest)' : 'var(--ink)'} stroke="var(--ink)" />)}
                </g>
              );
            })}
          </g>
        );
      })()}
      {[{ d: frost.lf, l: 'last frost' }, { d: frost.ff, l: 'first frost' }].map((f) => (
        <g key={f.l}>
          <line x1={L} x2={W} y1={y(f.d)} y2={y(f.d)} stroke="#6b8db5" strokeDasharray="3 3" />
          <text x={W - 2} y={y(f.d) - 3} textAnchor="end" fontSize="10" fill="#4f6f95" stroke="var(--card)" strokeWidth={3} paintOrder="stroke">{f.l} {fmtShort(f.d)}</text>
        </g>
      ))}
      {t.getFullYear() === frost.year && (
        <g>
          <line x1={L} x2={W} y1={y(t)} y2={y(t)} stroke="var(--ink)" strokeWidth={1.25} />
          <text x={L + 2} y={y(t) - 3} fontSize="10" fontWeight={600} fill="var(--ink)" stroke="var(--card)" strokeWidth={3} paintOrder="stroke">today</text>
        </g>
      )}
    </svg>
  );
}
