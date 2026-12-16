import { GARDENERS, setGardener } from '../lib/gardeners';
import { GardenScene } from './GardenScene';
import { WeatherCard } from './WeatherCard';

/* First screen on a device: title, the gardeners' names and today's forecast in one
   column in the painting's open sky, so the whole page fits on one screen where possible. */
export function Landing() {
  return (
    <div className="landing">
      <div className="landing-title">
        <h1>Mt. Pleasant Seed Co.</h1>
        <p className="landing-q">Who’s in the garden today?</p>
        <div className="landing-names">
          {GARDENERS.map((g) => (
            <button key={g.id} className="name-pick" onClick={() => setGardener(g.id)}>{g.name}</button>
          ))}
        </div>
        <WeatherCard />
      </div>
      <GardenScene />
    </div>
  );
}
