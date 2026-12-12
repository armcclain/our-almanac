import type { Packet } from '../types';
import { isFlower } from '../lib/schedule';
import { fmtInches, parseInches } from '../lib/parse';
import { seedAge } from '../lib/packets';

const range = (t: string) => {
  const h = parseInches(t);
  if (!h) return t || '—';
  return h.min === h.max ? fmtInches(h.max) : `${fmtInches(h.min)}–${fmtInches(h.max)}`;
};

/** At-a-glance growing facts, shown beside the packet text. */
export function Facts({ packet: p }: { packet: Packet }) {
  const flower = isFlower(p);
  const age = seedAge(p);
  const rows: [string, string, string?][] = [
    ['Sun', p.sun || '—'],
    ['Germination', p.days_to_germination ? `${p.days_to_germination} days` : '—'],
    [flower ? 'Days to bloom' : 'Days to harvest', p.days_to_harvest ? `${p.days_to_harvest} days` : '—',
      p.days_to_harvest_counted_from ? `from ${p.days_to_harvest_counted_from.replace(/\s*\(to bloom\)/, '')}` : undefined],
    ['Sow depth', range(p.depth)],
    ['Seed spacing', range(p.seed_spacing)],
    ['Plant spacing', range(p.plant_spacing)],
    ['Row spacing', range(p.row_spacing)],
    ['Mature height', range(p.mature_height), /vine/i.test(p.mature_height) ? 'vining' : undefined],
    ['Life cycle', p.annual_perennial || '—'],
  ];
  if (flower || p.bloom_time) rows.push(['Blooms', p.bloom_time || '—']);
  rows.push(['Seed packed', p.packed_for || '—', age != null ? (age >= 4 ? `${age} years old · test germination` : `${age} yr old`) : undefined]);
  return (
    <aside className="facts">
      {rows.filter(([, v]) => v !== '—').map(([label, value, sub]) => (
        <div className="fact" key={label}>
          <div className="eyebrow">{label}</div>
          <div className="v">{value}</div>
          {sub && <div className="s">{sub}</div>}
        </div>
      ))}
    </aside>
  );
}
