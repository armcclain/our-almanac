import { useState } from 'react';
import type { Packet, Planting, ScheduleRow, Settings } from '../types';
import { frostFor } from '../lib/schedule';
import { SeasonTimeline } from './SeasonTimeline';

interface Props { packet: Packet; schedule?: ScheduleRow; settings: Settings; plantings: Planting[] }

export function GrowPanel({ packet: p, schedule, settings, plantings }: Props) {
  // After October, planning is about next season.
  const now = new Date();
  const defaultYear = now.getMonth() >= 9 ? now.getFullYear() + 1 : now.getFullYear();
  const [year, setYear] = useState(defaultYear);
  const frost = frostFor(settings, year);
  return (
    <div className="panel">
      <div className="panel-head">
        <h2>When to plant</h2>
        <div className="yearpick">
          {[defaultYear - 1, defaultYear].map((y) => (
            <button key={y} className={y === year ? 'on' : ''} onClick={() => setYear(y)}>{y}</button>
          ))}
        </div>
        <span className="muted">Frost dates {settings.last_frost} → {settings.first_frost} (edit in Settings)</span>
      </div>
      <SeasonTimeline packet={p} schedule={schedule} frost={frost} plantings={plantings} />
      {schedule?.basis && <div className="basis">Timing basis: {schedule.basis}</div>}
      {p.planting_window && <div className="basis">Packet window: “{p.planting_window}”</div>}
    </div>
  );
}
