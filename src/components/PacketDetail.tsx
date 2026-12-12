import { useState } from 'react';
import { PacketDialog } from './PacketDialog';
import { prepareCover } from '../lib/images';
import { setCover } from '../lib/store';
import { useStore } from '../lib/store';
import { displayName } from '../lib/packets';
import { PacketCard } from './PacketCard';
import { GnomeAvatar } from './GnomeAvatar';
import { Narrative } from './Narrative';
import { GrowPanel } from './GrowPanel';
import { Facts } from './Facts';
import { LogPanel } from './LogPanel';

type Tab = 'grow' | 'log';

export function PacketDetail({ id, tab: initialTab }: { id: string; tab?: string }) {
  const { snap, covers } = useStore();
  const [tab, setTab] = useState<Tab>(initialTab === 'log' ? 'log' : 'grow');
  const [editing, setEditing] = useState(false);
  const [coverErr, setCoverErr] = useState('');
  const p = snap.packets.find((x) => x.packet_id === id);
  if (!p) return <div><a className="back" href="#/">← All packets</a><div className="elliot-empty"><GnomeAvatar who="elliot" size={90} /><p>Elliot can’t find that packet.</p></div></div>;
  const schedule = snap.schedule.find((s) => s.packet_id === id);
  const plantings = snap.plantings.filter((pl) => pl.packet_id === id);
  const notes = snap.notes.filter((n) => n.packet_id === id);
  const go = (t: Tab) => { setTab(t); history.replaceState(null, '', `#/packet/${id}/${t}`); };

  return (
    <div>
      <a className="back" href="#/">← All packets</a>
      <div className="detail-head">
        <div className="detail-card">
          <PacketCard packet={p} />
          <label className="textlink file-btn">{(covers[id] || p.cover_image) ? 'Change cover' : 'Upload cover'}
            <input type="file" accept="image/*" onChange={async (e) => {
              const f = e.target.files?.[0]; e.target.value = '';
              if (!f) return;
              try { setCoverErr(''); const c = await prepareCover(f); await setCover(id, c.dataUrl, c.mime); }
              catch (err) { setCoverErr((err as Error).message); }
            }} />
          </label>
          {coverErr && <p className="small warn">{coverErr}</p>}
        </div>
        <div className="detail-title">
          <h1>{displayName(p)}</h1>
          {p.plant_variety && <div className="variety">{p.plant_variety}</div>}
          {p.scientific_name && <div className="sci">{p.scientific_name}</div>}
          <dl className="kv">
            <dt>Pocket</dt><dd>{p.binder_location || '—'}</dd>
            <dt>From</dt><dd>{p.distributor || '—'}</dd>
            <dt>Packed for</dt><dd>{p.packed_for || '—'}</dd>
            <dt>Kept in</dt><dd>{p.location || '—'}</dd>
            <dt>Logged</dt><dd>{plantings.length} planting{plantings.length === 1 ? '' : 's'}, {notes.length} note{notes.length === 1 ? '' : 's'}</dd>
          </dl>
          <button className="textlink" style={{ marginTop: 16 }} onClick={() => setEditing(true)}>Edit packet</button>
        </div>
      </div>
      <div className="tabs" role="tablist">
        {([['grow', 'Growing guide'], ['log', 'Plantings & notes']] as [Tab, string][]).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => go(k)}>{l}</button>
        ))}
      </div>
      {tab === 'grow' && (
        <>
          <GrowPanel packet={p} schedule={schedule} settings={snap.settings} plantings={plantings} />
          <div className="packet-tab"><div><h2 className="section-title">Seed Packet Information</h2><Narrative packet={p} /></div><Facts packet={p} /></div>
        </>
      )}
      {editing && <PacketDialog initial={p} onClose={() => setEditing(false)} />}
      {tab === 'log' && <LogPanel packet={p} schedule={schedule} plantings={plantings} notes={notes} />}
    </div>
  );
}
