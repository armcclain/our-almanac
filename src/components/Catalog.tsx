import { useMemo, useState } from 'react';
import { useStore } from '../lib/store';
import { bySlot, seedAge } from '../lib/packets';
import { frostFor, sowableNow, windowsFor } from '../lib/schedule';
import { PacketCard } from './PacketCard';
import { GnomeAvatar } from './GnomeAvatar';
import { PacketDialog } from './PacketDialog';
import type { Packet } from '../types';

type Badge = { label: string; kind?: 'sow' | 'old' | '' };

/**
 * One binder pocket. Several packets in a pocket are drawn as a stack: the front
 * card is clickable, the others peek out behind it, and the arrow brings the next
 * packet to the front.
 */
function Pocket({ packets, badgesFor }: { packets: Packet[]; badgesFor: (p: Packet) => Badge[] }) {
  const [i, setI] = useState(0);
  const n = packets.length;
  const front = packets[i % n];
  return (
    <div className={`pocket ${n > 1 ? 'stacked' : ''}`} style={n > 1 ? { ['--depth' as string]: n - 1 } : undefined}>
      {n > 1 && packets.map((p, k) => k === i % n ? null : (
        <div key={p.packet_id} className="stack-back" aria-hidden style={{ ['--k' as string]: ((k - i + n) % n) }}>
          <PacketCard packet={p} />
        </div>
      ))}
      <div className="stack-front">
        <PacketCard packet={front} href={`#/packet/${front.packet_id}`} badges={badgesFor(front)} />
      </div>
      {n > 1 && (
        <button className="stack-next" onClick={() => setI((v) => (v + 1) % n)}
          aria-label={`Show next packet in this pocket (${(i % n) + 1} of ${n})`} title={`${(i % n) + 1} of ${n}`}>›</button>
      )}
    </div>
  );
}

export function Catalog() {
  const { snap } = useStore();
  const [q, setQ] = useState('');
  const [type, setType] = useState('all');
  const [adding, setAdding] = useState(false);
  const year = new Date().getFullYear();
  const frost = frostFor(snap.settings, year);

  const types = useMemo(
    () => ['all', ...Array.from(new Set(snap.packets.map((p) => p.plant_type).filter(Boolean))).sort()],
    [snap.packets],
  );
  const sched = useMemo(() => new Map(snap.schedule.map((s) => [s.packet_id, s])), [snap.schedule]);
  const active = useMemo(
    () => new Set(snap.plantings
      .filter((pl) => pl.year === String(year) && !['done', 'failed', 'planned', ''].includes(pl.status))
      .map((pl) => pl.packet_id)),
    [snap.plantings, year],
  );

  const shown = snap.packets
    .filter((p) => type === 'all' || p.plant_type === type)
    .filter((p) => {
      if (!q) return true;
      const hay = [p.plant_name, p.plant_variety, p.scientific_name, p.plant_type, p.distributor].join(' ').toLowerCase();
      return hay.includes(q.toLowerCase());
    })
    .sort(bySlot);

  // Physical binder: each page holds 9 pockets in a 3 × 3 grid.
  // Pocket "4B" = row 4, column B → page ceil(4/3) = 2, second row, middle column.
  const parse = (slot: string) => {
    const m = slot.trim().toUpperCase().match(/^(\d+)([A-C])$/);
    return m ? { row: +m[1], col: 'ABC'.indexOf(m[2]) } : null;
  };
  const filtering = type !== 'all' || q !== '';
  const allBySlot = new Map<string, typeof shown>();
  snap.packets.forEach((p) => {
    const k = p.binder_location.trim().toUpperCase();
    if (parse(k)) allBySlot.set(k, [...(allBySlot.get(k) ?? []), p]);
  });
  const shownIds = new Set(shown.map((p) => p.packet_id));
  const maxRow = Math.max(3, ...snap.packets.map((p) => parse(p.binder_location)?.row ?? 0));
  const pageCount = Math.ceil(maxRow / 3);
  const unfiled = shown.filter((p) => !parse(p.binder_location));

  const badgesFor = (p: Packet) => {
    const badges: Badge[] = [];
    if (active.has(p.packet_id)) badges.push({ label: 'In ground' });
    const w = sowableNow(windowsFor(p, sched.get(p.packet_id), frost));
    if (w) badges.push({ label: w.kind === 'indoor' ? 'Start now' : 'Sow now', kind: 'sow' });
    const age = seedAge(p);
    if (age != null && age >= 4) badges.push({ label: `${age} yr old`, kind: 'old' });
    return badges;
  };

  const pages = Array.from({ length: pageCount }, (_, i) => i + 1)
    .map((page) => {
      const pockets = Array.from({ length: 9 }, (_, j) => {
        const slot = `${(page - 1) * 3 + Math.floor(j / 3) + 1}${'ABC'[j % 3]}`;
        return { slot, packets: (allBySlot.get(slot) ?? []).filter((p) => shownIds.has(p.packet_id)) };
      });
      return { page, pockets, hits: pockets.reduce((n, pk) => n + pk.packets.length, 0) };
    })
    .filter((pg) => !filtering || pg.hits > 0);

  return (
    <div>
      <div className="catalog-head">
        <h1>Seed Collection</h1>
        <div className="catalog-tools">
          <select className="filter" value={type} onChange={(e) => setType(e.target.value)} aria-label="Filter by plant type">
            {types.map((t) => <option key={t} value={t}>{t === 'all' ? 'All plant types' : t[0].toUpperCase() + t.slice(1)}</option>)}
          </select>
          <input className="search" placeholder="Search name, variety, species…" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="btn" onClick={() => setAdding(true)}>+ Add new packet</button>
        </div>
      </div>
      {adding && <PacketDialog onClose={() => setAdding(false)} />}
      {shown.length === 0 && <div className="elliot-empty"><GnomeAvatar who="elliot" size={90} /><p>No packets match.</p></div>}
      <div className="binder">
        {pages.map(({ page, pockets }) => (
          <section key={page} className="binder-page" aria-label={`Binder page ${page}`}>
            <div className="page-label">Page {page}</div>
            <div className="pockets">
              {pockets.map(({ slot, packets }) => (
                packets.length === 0
                  ? <div key={slot} className="pocket empty-pocket"><span className="pocket-id">{filtering ? '' : `${slot} · empty`}</span></div>
                  : <Pocket key={slot} packets={packets} badgesFor={badgesFor} />
              ))}
            </div>
          </section>
        ))}
      </div>
      {unfiled.length > 0 && (
        <section>
          <div className="page-label">Not in a pocket yet</div>
          <div className="grid">{unfiled.map((p) => <PacketCard key={p.packet_id} packet={p} href={`#/packet/${p.packet_id}`} badges={badgesFor(p)} />)}</div>
        </section>
      )}
    </div>
  );
}
