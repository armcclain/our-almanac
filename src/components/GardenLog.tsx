import { useState } from 'react';
import { mutate, nowISO, uid, useStore } from '../lib/store';
import { useGardener } from '../lib/gardeners';
import { monthLabels, parseISO, toISO, today } from '../lib/dates';
import { ConfirmButton } from './ConfirmButton';
import { GnomeAvatar } from './GnomeAvatar';

const CATEGORIES = ['Watering', 'Weeding', 'Planting', 'Harvesting', 'Feeding', 'Pests', 'Weather', 'Other'];

/** Garden-wide diary: one dated line per thing done in the garden. */
export function GardenLog() {
  const { snap } = useStore();
  const me = useGardener();
  const [date, setDate] = useState(toISO(today()));
  const [category, setCategory] = useState('Watering');
  const [text, setText] = useState('');
  const [custom, setCustom] = useState('');
  const [filter, setFilter] = useState('');

  // "Other" stores whatever was typed as the category itself, so custom
  // activities show in the list and the filter like the built-in ones.
  const activity = category === 'Other' ? custom.trim() : category;
  const add = async () => {
    if (!activity) return;
    await mutate({
      action: 'upsert_journal',
      record: { entry_id: uid('j'), date, author: me?.name ?? '', category: activity, text: text.trim(), created_at: nowISO() },
    });
    setText('');
    setCustom('');
  };

  // Filter options: built-ins plus any custom activities already logged.
  const used = new Set((snap.journal ?? []).map((e) => e.category).filter(Boolean));
  const filterOptions = [
    ...CATEGORIES.filter((c) => c !== 'Other'),
    ...[...used].filter((c) => !CATEGORIES.includes(c)).sort(),
  ];

  const entries = [...(snap.journal ?? [])]
    .filter((e) => !filter || e.category === filter)
    .sort((a, b) => (b.date + b.created_at).localeCompare(a.date + a.created_at));

  const groups = new Map<string, typeof entries>();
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
        <div className="form">
          <label>Date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
          <label>Activity
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          {category === 'Other' && (
            <label>Which activity
              <input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="e.g. Mulching" autoFocus />
            </label>
          )}
          <label>By<input value={me?.name ?? ''} readOnly /></label>
          <label className="full">What happened
            <textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. watered the beds, 20 minutes" />
          </label>
          <div className="actions"><button className="btn" onClick={add} disabled={!activity}>Add to log</button></div>
        </div>
      </div>

      {entries.length === 0 && (
        <div className="elliot-empty">
          <GnomeAvatar who="elliot" size={90} />
          <p>Nothing in the log yet. Add the first entry above.</p>
        </div>
      )}

      {[...groups.entries()].map(([month, es]) => (
        <section key={month}>
          <div className="page-label">{month}</div>
          <ul className="log-list">
            {es.map((e) => (
              <li key={e.entry_id}>
                <span className="log-date">{e.date.slice(5).replace('-', '/')}</span>
                <span className="log-cat">{e.category}</span>
                <span className="log-text">{e.text}</span>
                <span className="log-who">{e.author}</span>
                <ConfirmButton className="textlink" label="Delete" confirmLabel="Delete?" onConfirm={() => void mutate({ action: 'delete_journal', id: e.entry_id })} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
