import { useState } from 'react';
import type { Note, Packet, Planting, PlantingMethod, PlantingStatus, ScheduleRow } from '../types';
import { mutate, nowISO, uid, getConfig, useStore } from '../lib/store';
import { expectationFor } from '../lib/schedule';
import { ConfirmButton } from './ConfirmButton';
import { GnomeAvatar } from './GnomeAvatar';
import { fmtRange, fmtShort, parseISO, toISO, today } from '../lib/dates';

const METHODS: [PlantingMethod, string][] = [
  ['direct', 'Direct sown'],
  ['indoor', 'Started indoors'],
  ['start', 'Bought start'],
];
const STATUSES: PlantingStatus[] = ['planned', 'sown', 'sprouted', 'growing', 'harvesting', 'done', 'failed'];
const STATE_LABEL: Record<string, string> = {
  'no-data': 'No DTM', 'not-sown': 'Not sown', growing: 'Growing', ready: 'Harvest window',
  overdue: 'Past window', harvested: 'Harvesting', closed: 'Closed',
};

interface Props { packet: Packet; schedule?: ScheduleRow; plantings: Planting[]; notes: Note[] }

export function LogPanel({ packet, schedule, plantings, notes }: Props) {
  const [editing, setEditing] = useState<Planting | null>(null);
  const sorted = [...plantings].sort((a, b) => (b.sow_date || b.year).localeCompare(a.sow_date || a.year));

  const blank = (): Planting => ({
    planting_id: uid('pl'), packet_id: packet.packet_id, year: String(today().getFullYear()),
    location: '', method: packet.starting_early_indoors_instruction && !/not recommended/i.test(packet.starting_early_indoors_instruction) ? 'indoor' : 'direct',
    sow_date: toISO(today()), transplant_date: '', first_harvest_date: '', last_harvest_date: '',
    status: 'sown', quantity: '', created_by: getConfig().author, created_at: nowISO(), updated_at: nowISO(),
  });

  return (
    <div>
      <div className="panel-head">
        <h2>Plantings</h2>
        <span className="muted">{plantings.length ? `${new Set(plantings.map((p) => p.year)).size} season(s) logged` : 'None yet'}</span>
        <button className="btn" onClick={() => setEditing(blank())}>+ Log a planting</button>
      </div>
      {editing && <PlantingForm initial={editing} isNew={!plantings.some((p) => p.planting_id === editing.planting_id)} onDone={() => setEditing(null)} />}
      {!sorted.length && !editing && (
        <div className="elliot-empty">
          <GnomeAvatar who="elliot" size={80} />
          <p>Nothing planted from this packet yet.</p>
        </div>
      )}
      {sorted.map((pl) => (
        <PlantingCard key={pl.planting_id} pl={pl} packet={packet} schedule={schedule}
          noteCount={notes.filter((n) => n.planting_id === pl.planting_id).length}
          onEdit={() => setEditing(pl)} />
      ))}

      <div className="panel-head" style={{ marginTop: 28 }}><h2>Garden notes</h2></div>
      <NoteForm packet={packet} plantings={sorted} />
      <NotesList notes={notes} plantings={plantings} />
    </div>
  );
}

function PlantingCard({ pl, packet, schedule, noteCount, onEdit }: { pl: Planting; packet: Packet; schedule?: ScheduleRow; noteCount: number; onEdit: () => void }) {
  const e = expectationFor(pl, packet, schedule, useStore().snap.settings);
  const setStatus = (status: PlantingStatus, extra: Partial<Planting> = {}) =>
    mutate({ action: 'upsert_planting', record: { ...pl, status, ...extra, updated_at: nowISO() } });
  const t = toISO(today());
  return (
    <div className="planting">
      <div className="planting-top">
        <h3>{pl.year}{pl.location ? ` · ${pl.location}` : ''}</h3>
        <span className="status">{pl.status || '—'}</span>
        <span className={`status ${e.state}`}>{STATE_LABEL[e.state]}</span>
        <span className="muted small" style={{ marginLeft: 'auto' }}>{METHODS.find(([m]) => m === pl.method)?.[1]}{pl.quantity ? ` · ${pl.quantity}` : ''}</span>
      </div>
      <div className="dates">
        <div><span className="muted">Sown</span><b>{fmtShort(parseISO(pl.sow_date))}</b></div>
        <div><span className="muted">Transplanted</span><b>{fmtShort(parseISO(pl.transplant_date))}</b></div>
        <div>
          <span className="muted">Expected {/bloom/.test(packet.days_to_harvest_counted_from) ? 'bloom' : 'harvest'}</span>
          <b>{e.start && e.end ? fmtRange(e.start, e.end) : '—'}</b>
          {e.baseIsEstimate && <span className="muted small">assumes transplant ~{fmtShort(e.base)}</span>}
        </div>
        <div><span className="muted">First harvest</span><b>{fmtShort(parseISO(pl.first_harvest_date))}</b>
          {e.actualVsExpected != null && (
            <span className="muted small">{e.actualVsExpected === 0 ? 'on schedule' : `${Math.abs(e.actualVsExpected)} d ${e.actualVsExpected > 0 ? 'later' : 'earlier'} than expected`}</span>
          )}
        </div>
        <div><span className="muted">Last harvest</span><b>{fmtShort(parseISO(pl.last_harvest_date))}</b></div>
      </div>
      {e.progress != null && !['closed', 'harvested'].includes(e.state) && (
        <>
          <div className="progress"><div style={{ width: `${Math.min(100, e.progress * 100)}%` }} /></div>
          <div className="small muted">
            {e.daysToStart != null && e.daysToStart > 0 ? `${e.daysToStart} days until the harvest window opens` :
              e.state === 'ready' ? 'In the expected harvest window now' : e.state === 'overdue' ? 'Expected window has passed — log the harvest or a note' : ''}
          </div>
        </>
      )}
      <div className="row" style={{ marginTop: 10 }}>
        {pl.method === 'indoor' && !pl.transplant_date && <button className="btn ghost small" onClick={() => setStatus('growing', { transplant_date: t })}>Transplanted today</button>}
        {!pl.first_harvest_date && <button className="btn ghost small" onClick={() => setStatus('harvesting', { first_harvest_date: t })}>First harvest today</button>}
        {pl.first_harvest_date && !pl.last_harvest_date && <button className="btn ghost small" onClick={() => setStatus('done', { last_harvest_date: t })}>Finished today</button>}
        <button className="btn ghost small" onClick={onEdit}>Edit</button>
        <span className="muted small" style={{ marginLeft: 'auto' }}>{noteCount ? `${noteCount} note${noteCount > 1 ? 's' : ''}` : ''}{pl.created_by ? ` · logged by ${pl.created_by}` : ''}</span>
      </div>
    </div>
  );
}

function PlantingForm({ initial, isNew, onDone }: { initial: Planting; isNew: boolean; onDone: () => void }) {
  const [r, setR] = useState<Planting>(initial);
  const f = (k: keyof Planting) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const v = e.target.value;
    setR((cur) => ({ ...cur, [k]: v, ...(k === 'sow_date' && v ? { year: v.slice(0, 4) } : {}) }));
  };
  const save = async () => { await mutate({ action: 'upsert_planting', record: { ...r, updated_at: nowISO() } }); onDone(); };
  const del = async () => { await mutate({ action: 'delete_planting', id: r.planting_id }); onDone(); };
  return (
    <div className="form">
      <label>Method<select value={r.method} onChange={f('method')}>{METHODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      <label>Status<select value={r.status} onChange={f('status')}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></label>
      <label>Where (bed / pot)<input value={r.location} onChange={f('location')} placeholder="e.g. Bed 2, north end" /></label>
      <label>How many<input value={r.quantity} onChange={f('quantity')} placeholder="e.g. 6 cells, 4 ft row" /></label>
      <label>Sow date<input type="date" value={r.sow_date} onChange={f('sow_date')} /></label>
      <label>Transplant date<input type="date" value={r.transplant_date} onChange={f('transplant_date')} /></label>
      <label>First harvest<input type="date" value={r.first_harvest_date} onChange={f('first_harvest_date')} /></label>
      <label>Last harvest<input type="date" value={r.last_harvest_date} onChange={f('last_harvest_date')} /></label>
      <label>Season<input value={r.year} onChange={f('year')} inputMode="numeric" /></label>
      <div className="actions">
        {!isNew && <ConfirmButton label="Delete planting" onConfirm={del} style={{ marginRight: 'auto' }} />}
        <button className="btn ghost" onClick={onDone}>Cancel</button>
        <button className="btn" onClick={save}>{isNew ? 'Add planting' : 'Save'}</button>
      </div>
    </div>
  );
}

function NoteForm({ packet, plantings }: { packet: Packet; plantings: Planting[] }) {
  const [text, setText] = useState('');
  const [date, setDate] = useState(toISO(today()));
  const [pid, setPid] = useState(plantings[0]?.planting_id ?? '');
  const add = async () => {
    if (!text.trim()) return;
    await mutate({
      action: 'upsert_note',
      record: { note_id: uid('n'), packet_id: packet.packet_id, planting_id: pid, date, author: getConfig().author, text: text.trim(), created_at: nowISO() },
    });
    setText('');
  };
  return (
    <div className="form">
      <label className="full">Note<textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="How is it doing? Pests, weather, taste, what to change next year…" /></label>
      <label>Date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
      <label>About planting<select value={pid} onChange={(e) => setPid(e.target.value)}>
        <option value="">The packet in general</option>
        {plantings.map((p) => <option key={p.planting_id} value={p.planting_id}>{p.year}{p.location ? ` · ${p.location}` : ''} ({fmtShort(parseISO(p.sow_date))})</option>)}
      </select></label>
      <div className="actions"><button className="btn" onClick={add} disabled={!text.trim()}>Add note</button></div>
    </div>
  );
}

function NotesList({ notes, plantings }: { notes: Note[]; plantings: Planting[] }) {
  const sorted = [...notes].sort((a, b) => (b.date + b.created_at).localeCompare(a.date + a.created_at));
  if (!sorted.length) return <div className="empty">No notes yet.</div>;
  return (
    <ul className="notes">
      {sorted.map((n) => {
        const pl = plantings.find((p) => p.planting_id === n.planting_id);
        return (
          <li key={n.note_id}>
            <div className="when">{n.date}</div>
            <div>
              {pl && <div className="tag">{pl.year}{pl.location ? ` · ${pl.location}` : ''}</div>}
              <div style={{ whiteSpace: 'pre-wrap' }}>{n.text}</div>
              {n.author && <div className="who">— {n.author}</div>}
            </div>
            <ConfirmButton className="btn ghost small" label="×" confirmLabel="Delete?" onConfirm={() => void mutate({ action: 'delete_note', id: n.note_id })} />
          </li>
        );
      })}
    </ul>
  );
}
