import { useRef, useState } from 'react';
import { GARDENERS, setGardener } from '../lib/gardeners';
import { GnomeAvatar } from './GnomeAvatar';
import { GardenScene, TitleLadybug } from './GardenScene';
import { WeatherLayer } from './WeatherLayer';

/*
 * First screen on a device: the garden scene, with the gnomes standing on the
 * grass. Clicking one plays a hop, then signs in as that gardener.
 *
 * Gnome positions are percentages of the scene image, so they stay on the
 * grass at any width: x is where along the bed they stand, and the scene's
 * grass line sits ~17.5% up from the image bottom.
 */
const SPOTS: Record<string, number> = { abby: 45, kyle: 62 };
const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function Landing() {
  const [chosen, setChosen] = useState('');
  const host = useRef<HTMLDivElement>(null);
  const pick = (id: string) => {
    if (chosen) return;
    setChosen(id);
    // let the jump play before the page changes
    setTimeout(() => setGardener(id), reduced() ? 0 : 620);
  };

  return (
    <div className="landing" ref={host}>
      <WeatherLayer host={host} />
      <div className="landing-title">
        <TitleLadybug />
        <h1>Mt. Pleasant Seed Co.</h1>
        <p className="landing-q">Who’s in the garden today?</p>
      </div>
      <GardenScene>
        {GARDENERS.map((g) => (
          <button
            key={g.id}
            className={`scene-gnome ${chosen === g.id ? 'jump' : ''}`}
            style={{ left: `${SPOTS[g.id]}%` }}
            onClick={() => pick(g.id)}
            aria-label={`Continue as ${g.name}`}
          >
            <span className="body"><GnomeAvatar who={g.id} size={100} /></span>
            <span className="name">{g.name}</span>
          </button>
        ))}
      </GardenScene>
    </div>
  );
}
