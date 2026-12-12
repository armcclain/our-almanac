import { useState } from 'react';
import { mutate, nowISO, uid, useStore } from '../lib/store';
import { useGardener } from '../lib/gardeners';
import { monthLabels, parseISO, toISO, today } from '../lib/dates';
import type { JournalEntry } from '../types';
import { ConfirmButton } from './ConfirmButton';
import { GnomeAvatar } from './GnomeAvatar';

const CATEGORIES = ['Watering', 'Weeding', 'Planting', 'Harvesting', 'Feeding', 'Pests', 'Weather', 'Other'];

/**
 * One form for both adding and editing. "Other" stores whatever was typed as
 * the category itself, so a saved entry never holds the literal "Other"; when
 * editing such an entry, the form reopens on Other with the name filled in.
 */
function EntryForm({ initial, author, submitLabel, onSave, onCancel }: {
  initial?: JournalEntry;
  author: string;
  submitLabel: string;
  onSave: (v: { date: string; category: string; text: string }) => Promise<void>;
  onCancel?: () => void;
}) {
  const builtIn = !initial || CATEGORIES.includes(initial.category);
  const [date, setDate] = useState(initial?.date || toISO(today()));
  const [category, setCategory] = useState(initial ? (builtIn ? initial.category : 'Other') : 'Watering');
  const [custom, setCustom] = useState(initial && !builtIn ? initial.category : '');
  const [text, setText] = useState(initial?.text ?? '');

  const activity = category === 'Other' ? custom.trim() : category;
  const submit = async () => {
    if (!activity) return;
    await onSave({ date, category: activity, text: text.trim() });
    if (!initial) { setText(''); setCustom(''); }
  };

  return (
    <div className="form">
      <label>Date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
      <label>Activity
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </label>
      {category === 'Other' && (
        <label>Which activity
          <input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="e.g. Mulching" autoFocus={!initial} />
        </label>
      )}
      <label>By<input value={author} readOnly /></label>
      <label className="full">What happened
        <textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. watered the beds, 20 minutes" />
      </label>
      <div className="actions">
        {onCancel && <button className="textlink" onClick={onCancel}>Cancel</button>}
        <button className="btn" onClick={submit} disabled={!activity}>{submitLabel}</button>
      </div>
    </div>
  );
}

/** Garden-wide diary: one dated line per thing done in the garden. */
export function GardenLog() {
  const { snap } = useStore();
  const me = useGardener();
  const [filter, setFilter] = useState('');
  const [editing, setEditing] = useState<string | null>(null);

  const add = (v: { date: string; category: string; text: string }) =>
    mutate({
      action: 'upsert_journal',
      record: { entry_id: uid('j'), author: me?.name ?? '', created_at: nowISO(), ...v },
    });

  // Editing keeps the original author and created_at: the entry records who did
  // the work, not who last fixed a typo, and created_at keeps same-day order stable.
  const save = (e: JournalEntry) => async (v: { date: string; category: string; text: string }) => {
    await mutate({ action: 'upsert_journal', record: { ...e, ...v } });
    setEditing(null);
  };

  const all = snap.journal ?? [];
  const used = new Set(all.map((e) => e.category).filter(Boolean));
  const filterOptions = [
    ...CATEGORIES.filter((c) => c !== 'Other'),
    ...[...used].filter((c) => !CATEGORIES.includes(c)).sort(),
  ];

  const entries = all
    .filter((e) => !filter || e.category === filter)
    .sort((a, b) => (b.date + b.created_at).localeCompare(a.date + a.created_at));

  const groups = new Map<string, JournalEntry[]>();
  entries.forEach((e) => {
    const d = parseISO(e.date);
    const k = d ? `${monthLabels[d.getMonth()]} ${d.getFullYear()}` : 'Undated';
    groups.set(k, [...(groups.get(k) ?? []), e]);
  });

  return (
    <div className="journal">
      <div className="catalog-head">
        <h1>Garden Log</h1>
        <div className="catalog-tools">
          <select className="filter" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter by activity">
            <option value="">All activities</option>
            {filterOptions.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
      </div>

      <div className="journal-entry-form">
        <EntryForm author={me?.name ?? ''} submitLabel="Add to log" onSave={add} />
      </div>

      {entries.length === 0 && (
        <div className="elliot-empty">
          <GnomeAvatar who="elliot" size={90} />
          <p>{filter ? `No ${filter.toLowerCase()} entries yet.` : 'Nothing in the log yet. Add the first entry above.'}</p>
        </div>
      )}

      {[...groups.entries()].map(([month, es]) => (
        <section key={month}>
          <div className="page-label">{month}</div>
          <ul className="log-list">
            {es.map((e) => editing === e.entry_id ? (
              <li key={e.entry_id} className="editing">
                <EntryForm initial={e} author={e.author} submitLabel="Save changes" onSave={save(e)} onCancel={() => setEditing(null)} />
              </li>
            ) : (
              <li key={e.entry_id}>
                <span className="log-date">{e.date.slice(5).replace('-', '/')}</span>
                <span className="log-cat">{e.category}</span>
                <span className="log-text">{e.text}</span>
                <span className="log-who">{e.author}</span>
                <span className="log-actions">
                  <button className="textlink" onClick={() => setEditing(e.entry_id)}>Edit</button>
                  <ConfirmButton className="textlink" label="Delete" confirmLabel="Delete?" onConfirm={() => void mutate({ action: 'delete_journal', id: e.entry_id })} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
