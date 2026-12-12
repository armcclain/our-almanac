import { useState } from 'react';
import { useStore } from '../lib/store';
import { expectationFor, type Expectation } from '../lib/schedule';
import { displayName, typeColor } from '../lib/packets';
import { fmtRange, fmtShort, parseISO, today, yearFrac } from '../lib/dates';
import type { Packet, Planting } from '../types';
import { GnomeAvatar } from './GnomeAvatar';

interface Item { pl: Planting; p: Packet; e: Expectation }

const GROUPS: [string, (i: Item) => boolean][] = [
  ['Ready now', (i) => i.e.state === 'ready'],
  ['Harvesting', (i) => i.e.state === 'harvested' && i.pl.status !== 'done'],
  ['Coming up', (i) => i.e.state === 'growing'],
  ['Past the window', (i) => i.e.state === 'overdue'],
  ['Planned / not sown', (i) => i.e.state === 'not-sown'],
  ['No timing data', (i) => i.e.state === 'no-data'],
  ['Finished', (i) => i.e.state === 'closed' || i.pl.status === 'done'],
];

/** Every planting in a season with its expected harvest window, grouped by where it stands today. */
export function HarvestTracker() {
  const { snap } = useStore();
  const years = Array.from(new Set([String(today().getFullYear()), ...snap.plantings.map((p) => p.year)])).sort().reverse();
  const [year, setYear] = useState(years[0]);
  const yr = parseInt(year, 10);

  const items: Item[] = snap.plantings
    .filter((pl) => pl.year === year)
    .map((pl) => {
      const p = snap.packets.find((x) => x.packet_id === pl.packet_id);
      if (!p) return null;
      return { pl, p, e: expectationFor(pl, p, snap.schedule.find((s) => s.packet_id === pl.packet_id), snap.settings) };
    })
    .filter(Boolean) as Item[];
  items.sort((a, b) => (a.e.start?.getTime() ?? Infinity) - (b.e.start?.getTime() ?? Infinity));

  const used = new Set<Item>();
  return (
    <div>
      <div className="catalog-head">
        <h1>Harvest Tracker</h1>
        <div className="yearpick" style={{ marginLeft: 'auto' }}>
          {years.slice(0, 4).reverse().map((y) => <button key={y} className={y === year ? 'on' : ''} onClick={() => setYear(y)}>{y}</button>)}
        </div>
      </div>
      {!items.length && (
        <div className="elliot-empty">
          <GnomeAvatar who="elliot" size={90} />
          <p>No plantings logged for {year}. Open a packet → Plantings &amp; notes → “Log a planting”.</p>
        </div>
      )}
      {GROUPS.map(([label, test]) => {
        const g = items.filter((i) => !used.has(i) && test(i));
        g.forEach((i) => used.add(i));
        if (!g.length) return null;
        return (
          <div key={label}>
            <div className="tracker-group page-label eyebrow">{label} · {g.length}</div>
            {g.map(({ pl, p, e }) => (
              <a key={pl.planting_id} className="track" href={`#/packet/${p.packet_id}/log`}>
                <div className="nm">{displayName(p)}<small>{p.plant_variety}{pl.location ? ` · ${pl.location}` : ''}</small></div>
                <MiniGantt pl={pl} e={e} year={yr} color={typeColor(p.plant_type)} />
                <div className="when">
                  <b>{e.start && e.end ? fmtRange(e.start, e.end) : '—'}</b>
                  <span className="muted">
                    {pl.first_harvest_date ? `picked ${fmtShort(parseISO(pl.first_harvest_date))}`
                      : e.daysToStart != null ? (e.daysToStart > 0 ? `in ${e.daysToStart} d` : `${-e.daysToStart} d ago`) : ''}
                  </span>
                </div>
              </a>
            ))}
          </div>
        );
      })}
    </div>
  );
}

/** Sow → expected window on a Jan–Dec scale, with today's position. */
function MiniGantt({ pl, e, year, color }: { pl: Planting; e: Expectation; year: number; color: string }) {
  const sow = parseISO(pl.sow_date);
  const pct = (d: Date) => `${Math.max(0, Math.min(1, yearFrac(d, year))) * 100}%`;
  const t = today();
  return (
    <div className="gantt" aria-hidden>
      <div className="bar" style={{ left: 0, right: 0, background: 'var(--paper-2)' }} />
      {sow && e.start && <div className="bar" style={{ left: pct(sow), width: `calc(${pct(e.start)} - ${pct(sow)})`, background: color, opacity: 0.35 }} />}
      {e.start && e.end && <div className="bar" style={{ left: pct(e.start), width: `max(4px, calc(${pct(e.end)} - ${pct(e.start)}))`, background: 'var(--w-harvest)' }} />}
      {t.getFullYear() === year && <div className="today" style={{ left: pct(t) }} />}
    </div>
  );
}
