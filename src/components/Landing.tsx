import { GARDENERS, setGardener } from '../lib/gardeners';
import { GnomeAvatar } from './GnomeAvatar';

/** First screen on a device: pick who is gardening. */
export function Landing() {
  return (
    <div className="landing">
      <div className="landing-elliot">
        <GnomeAvatar who="elliot" size={150} name />
      </div>
      <h1>Mt. Pleasant Seed Co.</h1>
      <p className="landing-q">Who’s in the garden today?</p>
      <div className="landing-pick">
        {GARDENERS.map((g) => (
          <button key={g.id} className="pick" onClick={() => setGardener(g.id)} aria-label={`Continue as ${g.name}`}>
            <GnomeAvatar who={g.id} size={120} name />
          </button>
        ))}
      </div>
    </div>
  );
}
