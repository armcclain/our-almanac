import { GARDENERS, setGardener } from '../lib/gardeners';
import { GardenScene, TitleLadybug } from './GardenScene';
import { WeatherCard } from './WeatherCard';

/* First screen on a device: the painting, today's forecast, and the gardeners' names to choose from. */
export function Landing() {
  return (
    <div className="landing">
      <WeatherCard />
      <div className="landing-title">
        <TitleLadybug />
        <h1>Mt. Pleasant Seed Co.</h1>
        <p className="landing-q">Who’s in the garden today?</p>
        <div className="landing-names">
          {GARDENERS.map((g) => (
            <button key={g.id} className="name-pick" onClick={() => setGardener(g.id)}>{g.name}</button>
          ))}
        </div>
      </div>
      <GardenScene />
    </div>
  );
}
