import { useEffect, useMemo, useState } from 'react';
import type { Packet, ScheduleRow } from '../types';
import { mutate, removeCover, setCover, useStore } from '../lib/store';
import { prepareCover } from '../lib/images';
import { MONTH_OPTIONS, WINDOW_KEYS, describeWeeks, monthsToWeeks, weeksToMonths, type WindowKey } from '../lib/months';

type Field = { k: keyof Packet; label: string; ph?: string; area?: boolean; wide?: boolean };

const BASICS: Field[] = [
  { k: 'plant_name', label: 'Plant name *', ph: 'e.g. bush bean' },
  { k: 'plant_variety', label: 'Variety', ph: 'e.g. Provider' },
  { k: 'scientific_name', label: 'Scientific name', ph: 'e.g. Phaseolus vulgaris' },
  { k: 'distributor', label: 'Distributor', ph: "e.g. Renee's Garden" },
  { k: 'packed_for', label: 'Packed for (year)', ph: '2027' },
  { k: 'binder_location', label: 'Binder pocket', ph: 'e.g. 9C' },
];

const TEXT: Field[] = [
  { k: 'packet_description', label: 'Packet description', area: true, wide: true },
  { k: 'notes', label: 'Notes / tagline', area: true, wide: true },
  { k: 'starting_early_indoors_instruction', label: 'Starting indoors', area: true },
  { k: 'transplanting_instructions', label: 'Transplanting', area: true },
  { k: 'direct_planting', label: 'Direct sowing', area: true },
  { k: 'thinning_instructions', label: 'Thinning', area: true },
  { k: 'growing_notes', label: 'Growing notes', area: true },
  { k: 'harvest_notes', label: 'Harvest notes', area: true },
  { k: 'soil_and_water', label: 'Soil & water', area: true },
  { k: 'nutrient_notes', label: 'Feeding', area: true },
  { k: 'planting_window', label: 'Planting window (as printed)', ph: 'e.g. Cold winters: May-June', wide: true },
  { k: 'seed_color_code', label: 'Seed color code', ph: 'e.g. Red = Vesuvius', wide: true },
];

const SPECS: Field[] = [
  { k: 'sun', label: 'Sun', ph: 'e.g. ' + 'Full sun' },
  { k: 'annual_perennial', label: 'Life cycle', ph: 'e.g. ' + 'Annual' },
  { k: 'depth', label: 'Sow depth', ph: 'e.g. ' + '1/4"' },
  { k: 'seed_spacing', label: 'Seed spacing', ph: 'e.g. ' + '2"' },
  { k: 'plant_spacing', label: 'Plant spacing (after thinning)', ph: 'e.g. ' + '6"' },
  { k: 'row_spacing', label: 'Row spacing', ph: 'e.g. ' + '18" or 2.5\'' },
  { k: 'days_to_germination', label: 'Days to germination', ph: 'e.g. ' + '7-14' },
  { k: 'days_to_harvest', label: 'Days to harvest / bloom', ph: 'e.g. ' + '55-65' },
  { k: 'mature_height', label: 'Mature height', ph: 'e.g. ' + "2-3'" },
  { k: 'bloom_time', label: 'Bloom time', ph: 'e.g. ' + 'Summer-fall' },
];

const TIMING: [WindowKey, string, string][] = [
  ['indoor', 'Start indoors', 'weeks before last frost'],
  ['transplant', 'Transplant out', 'weeks after last frost'],
  ['direct', 'Direct sow', 'weeks from last frost (−2 = 2 weeks before)'],
  ['fall', 'Fall sowing', 'weeks before first fall frost'],
];
const SCHED_KEYS = Object.values(WINDOW_KEYS).flat();

const slug = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function blankPacket(): Packet {
  const keys: (keyof Packet)[] = [
    'packet_id', 'plant_type', 'plant_name', 'plant_variety', 'scientific_name', 'notes', 'distributor', 'packed_for',
    'location', 'binder_location', 'packet_description', 'seed_color_code', 'annual_perennial',
    'starting_early_indoors_instruction', 'transplanting_instructions', 'direct_planting', 'thinning_instructions',
    'growing_notes', 'planting_window', 'sun', 'soil_and_water', 'nutrient_notes', 'depth', 'seed_spacing',
    'plant_spacing', 'row_spacing', 'days_to_germination', 'days_to_harvest', 'days_to_harvest_counted_from',
    'harvest_notes', 'bloom_time', 'mature_height',
  ];
  const p = Object.fromEntries(keys.map((k) => [k, ''])) as unknown as Packet;
  p.location = 'binder';
  p.packed_for = String(new Date().getFullYear());
  return p;
}

/**
 * Add / edit packet form. Writes one row to catalog_clean and one to schedule,
 * keyed on packet_id (generated from name + variety for new packets, kept on edit).
 */
export function PacketDialog({ initial, onClose }: { initial?: Packet; onClose: () => void }) {
  const { snap, covers } = useStore();
  const editing = !!initial;
  const [p, setP] = useState<Packet>(() => (initial ? { ...blankPacket(), ...initial } : blankPacket()));
  const initialSched = initial ? snap.schedule.find((r) => r.packet_id === initial.packet_id) : undefined;
  const [sched, setSched] = useState<Partial<ScheduleRow>>(() =>
    initialSched ? Object.fromEntries(SCHED_KEYS.map((k) => [k, initialSched[k] ?? ''])) : {});
  const [mode, setMode] = useState<'months' | 'weeks'>('months');
  const [cover, setCoverState] = useState<{ dataUrl: string; mime: string } | null>(null);
  const [coverRemoved, setCoverRemoved] = useState(false);
  const [coverErr, setCoverErr] = useState('');
  const existingCover = initial ? (covers[initial.packet_id] || initial.cover_image || '') : '';
  const shownCover = cover?.dataUrl || (coverRemoved ? '' : existingCover);
  const types = useMemo(() => Array.from(new Set(snap.packets.map((x) => x.plant_type).filter(Boolean))).sort(), [snap.packets]);
  const taken = useMemo(() => new Set(snap.packets.filter((x) => x.packet_id !== initial?.packet_id).map((x) => x.binder_location).filter(Boolean)), [snap.packets, initial]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [onClose]);

  const set = (k: keyof Packet) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setP((cur) => ({ ...cur, [k]: e.target.value }));
  const setW = (k: keyof ScheduleRow) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setSched((cur) => ({ ...cur, [k]: e.target.value }));
  // month picker: convert the picked range to weeks immediately; weeks stay the source of truth
  const monthVals = (w: WindowKey) => weeksToMonths(w, String(sched[WINDOW_KEYS[w][0]] ?? ''), String(sched[WINDOW_KEYS[w][1]] ?? ''), snap.settings);
  const setMonth = (w: WindowKey, which: 0 | 1) => (e: React.ChangeEvent<HTMLSelectElement>) => {
    const cur = monthVals(w);
    const next: [string, string] = which === 0 ? [e.target.value, cur[1] || e.target.value] : [cur[0] || e.target.value, e.target.value];
    const [a, b] = next[0] && next[1] ? monthsToWeeks(w, next[0], next[1], snap.settings) : ['', ''];
    setSched((s) => ({ ...s, [WINDOW_KEYS[w][0]]: a, [WINDOW_KEYS[w][1]]: b }));
  };
  const clearWindow = (w: WindowKey) => setSched((s) => ({ ...s, [WINDOW_KEYS[w][0]]: '', [WINDOW_KEYS[w][1]]: '' }));

  const pickCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try { setCoverErr(''); setCoverState(await prepareCover(f)); setCoverRemoved(false); }
    catch (err) { setCoverErr((err as Error).message); }
  };

  const field = (f: Field) => (
    <label key={f.k} className={f.wide ? 'full' : undefined}>
      {f.label}
      {f.area
        ? <textarea rows={3} value={p[f.k]} onChange={set(f.k)} placeholder={f.ph} />
        : <input value={p[f.k]} onChange={set(f.k)} placeholder={f.ph} />}
    </label>
  );

  const pocketClash = p.binder_location && taken.has(p.binder_location.toUpperCase());
  const canSave = p.plant_name.trim().length > 0;

  const save = async () => {
    let id = initial?.packet_id ?? '';
    if (!id) {
      const base = slug([p.plant_name, p.plant_variety].filter(Boolean).join(' ')) || 'packet';
      id = base; let n = 2;
      while (snap.packets.some((x) => x.packet_id === id)) id = `${base}-${n++}`;
    }
    const record: Packet = {
      ...p,
      packet_id: id,
      plant_type: p.plant_type.trim().toLowerCase(),
      binder_location: p.binder_location.trim().toUpperCase(),
    };
    await mutate({ action: 'upsert_packet', record });

    const row = { packet_id: id, basis: initialSched?.basis ?? '', ...Object.fromEntries(SCHED_KEYS.map((k) => [k, String(sched[k] ?? '')])) } as ScheduleRow;
    for (const [a, b] of Object.values(WINDOW_KEYS)) { // a single number means a single week
      if (row[a] && !row[b]) row[b] = row[a];
      if (row[b] && !row[a]) row[a] = row[b];
    }
    const changed = !initialSched || SCHED_KEYS.some((k) => String(initialSched[k] ?? '') !== row[k]);
    if (changed) {
      const any = SCHED_KEYS.some((k) => row[k] !== '');
      row.basis = any ? `Entered in app (${new Date().toISOString().slice(0, 10)}).` : 'No timing entered yet.';
      await mutate({ action: 'upsert_schedule', record: row });
    }

    if (cover) await setCover(id, cover.dataUrl, cover.mime);
    else if (coverRemoved) await removeCover(id);

    onClose();
    if (!editing) window.location.hash = `#/packet/${id}`;
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="add-title">
        <div className="modal-head">
          <h2 id="add-title">{editing ? `Edit ${p.plant_name || 'packet'}` : 'Add new packet'}</h2>
          <button className="btn ghost small" onClick={onClose} aria-label="Close">Close</button>
        </div>

        <section>
          <h3>The packet</h3>
          <div className="form">
            <label>Plant type
              <input list="types" value={p.plant_type} onChange={set('plant_type')} placeholder="e.g. bean" />
              <datalist id="types">{types.map((t) => <option key={t} value={t} />)}</datalist>
            </label>
            {BASICS.map(field)}
            {pocketClash && <p className="full warn small">Pocket {p.binder_location.toUpperCase()} already holds a packet. That’s fine if they share it.</p>}
          </div>
        </section>

        <section>
          <h3>Cover image</h3>
          <div className="cover-field">
            <div className="cover-thumb">{shownCover ? <img src={shownCover} alt="" /> : <span className="muted small">No cover yet</span>}</div>
            <div>
              <p className="small muted">Your packet art or a photo of the packet. It's resized to 1200 px on the long side before saving.</p>
              <div className="row">
                <label className="textlink file-btn">{shownCover ? 'Replace image' : 'Upload image'}
                  <input type="file" accept="image/*" onChange={pickCover} />
                </label>
                {shownCover && <button className="textlink" onClick={() => { setCoverState(null); setCoverRemoved(true); }}>Remove</button>}
              </div>
              {coverErr && <p className="small warn">{coverErr}</p>}
            </div>
          </div>
        </section>

        <section>
          <h3>Growing specs</h3>
          <p className="small muted">Use ″ for inches and ′ for feet, as printed. Ranges like 7-14 are fine.</p>
          <div className="form">
            {SPECS.map(field)}
            <label>Days counted from
              <select value={p.days_to_harvest_counted_from} onChange={set('days_to_harvest_counted_from')}>
                <option value="">—</option>
                <option value="sowing">sowing</option>
                <option value="transplant">transplant</option>
                <option value="sowing (to bloom)">sowing (to bloom)</option>
              </select>
            </label>
          </div>
        </section>

        <section>
          <div className="section-head">
            <h3>Planting calendar</h3>
            <div className="seg" role="group" aria-label="Enter timing as">
              <button className={mode === 'months' ? 'on' : ''} onClick={() => setMode('months')}>Months</button>
              <button className={mode === 'weeks' ? 'on' : ''} onClick={() => setMode('weeks')}>Weeks from frost</button>
            </div>
          </div>
          <p className="small muted">
            {mode === 'months'
              ? `Pick the months printed on the packet. They're stored as weeks from your frost dates (${snap.settings.last_frost} / ${snap.settings.first_frost}), so the chart shifts if you change those.`
              : 'Weeks relative to your frost dates. Leave blank what doesn’t apply.'}
          </p>
          <div className="timing">
            {TIMING.map(([w, label, hint]) => {
              const [a, b] = WINDOW_KEYS[w];
              const [m1, m2] = monthVals(w);
              const desc = describeWeeks(w, String(sched[a] ?? ''), String(sched[b] ?? ''));
              return (
                <div key={w} className="timing-row">
                  <span className="tl">{label}</span>
                  {mode === 'months' ? (
                    <>
                      <select value={m1} onChange={setMonth(w, 0)} aria-label={`${label} from`}>
                        <option value="">—</option>{MONTH_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </select>
                      <span className="muted">to</span>
                      <select value={m2} onChange={setMonth(w, 1)} aria-label={`${label} to`}>
                        <option value="">—</option>{MONTH_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </select>
                      <span className="hint">{desc ? `= ${desc}` : ''}{desc && <button className="linkish" onClick={() => clearWindow(w)}>clear</button>}</span>
                    </>
                  ) : (
                    <>
                      <input inputMode="numeric" value={String(sched[a] ?? '')} onChange={setW(a)} placeholder="from" aria-label={`${label} from`} />
                      <span className="muted">to</span>
                      <input inputMode="numeric" value={String(sched[b] ?? '')} onChange={setW(b)} placeholder="to" aria-label={`${label} to`} />
                      <span className="hint">{hint}</span>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <details open={editing}>
          <summary>Packet text <span className="muted small">(copy from the back of the packet)</span></summary>
          <div className="form">{TEXT.map(field)}</div>
        </details>

        <div className="modal-foot">
          <button className="btn ghost" onClick={onClose}>Cancel</button>
          <button className="btn" onClick={save} disabled={!canSave}>{editing ? 'Save changes' : 'Add packet'}</button>
        </div>
      </div>
    </div>
  );
}
