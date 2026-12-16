import { describe, useWeather } from '../lib/weather';

/** Today's forecast for the garden, top left of the landing page. Hidden until there is data. */
export function WeatherCard() {
  const { wx } = useWeather();
  if (!wx) return null;
  const chance = wx.rainChance;
  const fell = wx.rain24In;
  return (
    <div className="wx-card" role="status" aria-label="Weather in the garden">
      <div className="wx-now">
        <span className="wx-temp">{Math.round(wx.tempF)}°</span>
        <span className="wx-cond">{describe(wx.code).label}</span>
      </div>
      {wx.hiF != null && wx.loF != null && (
        <div className="wx-hilo">High {Math.round(wx.hiF)}° · Low {Math.round(wx.loF)}°</div>
      )}
      {chance != null && (
        <div className="wx-line wx-precip">
          <Drop pct={chance} />
          {chance < 10 ? 'No rain expected today' : `${chance}% chance of rain today`}
        </div>
      )}
      <div className="wx-line">
        {fell < 0.005 ? 'Dry for the last 24 hours' : `${fell < 1 ? fell.toFixed(2) : fell.toFixed(1)} in. of rain in the last 24 hours`}
      </div>
    </div>
  );
}

/* Precipitation indicator: a raindrop filled from the bottom to today's chance of rain. */
function Drop({ pct }: { pct: number }) {
  const p = Math.max(0, Math.min(100, pct));
  const fillTop = 2 + 20 * (1 - p / 100); // drop spans y 2–22
  return (
    <svg className="wx-drop" viewBox="0 0 16 24" width="13" height="19" aria-hidden="true">
      <defs><clipPath id="wx-drop-clip"><path d="M8 2 C8 2 2 10 2 15 a6 6 0 0 0 12 0 C14 10 8 2 8 2 Z" /></clipPath></defs>
      <rect x="0" y={fillTop} width="16" height="24" fill="#5c7f9a" clipPath="url(#wx-drop-clip)" />
      <path d="M8 2 C8 2 2 10 2 15 a6 6 0 0 0 12 0 C14 10 8 2 8 2 Z" fill="none" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}
