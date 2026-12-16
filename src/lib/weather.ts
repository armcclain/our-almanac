import { useEffect, useState } from 'react';

/*
 * Weather for the garden (Mt. Pleasant, DC) from Open-Meteo: free, no key,
 * CORS-enabled. Times come back as Unix seconds, so sun maths is independent of
 * the device's time zone; labels are formatted in the garden's zone.

 */
export const GARDEN = { lat: 38.931, lon: -77.0386, tz: 'America/New_York', name: 'Mt. Pleasant' };
const CACHE = 'wx:v2';
const MAX_AGE = 20 * 60 * 1000;

export type Sky = 'clear' | 'overcast' | 'fog' | 'rain';

export interface Weather {
  tempF: number;
  code: number;
  precipIn: number;          // falling in the current hour
  rainChance: number | null; // today's max precipitation probability, %
  hiF: number | null; loF: number | null; // today's high and low
  rain24In: number;          // total over the last 24 h
  days: { sunrise: number; sunset: number }[]; // yesterday, today, tomorrow (ms)
  fetchedAt: number;
}

/** WMO weather codes → the four looks the scene has, plus a plain label. */
export function describe(code: number): { sky: Sky; label: string } {
  if (code === 0) return { sky: 'clear', label: 'Clear' };
  if (code === 1) return { sky: 'clear', label: 'Mostly clear' };
  if (code === 2) return { sky: 'clear', label: 'Partly cloudy' };
  if (code === 3) return { sky: 'overcast', label: 'Overcast' };
  if (code === 45 || code === 48) return { sky: 'fog', label: 'Fog' };
  if (code >= 51 && code <= 57) return { sky: 'rain', label: 'Drizzle' };
  if (code === 61 || code === 80) return { sky: 'rain', label: 'Light rain' };
  if (code === 63 || code === 81) return { sky: 'rain', label: 'Rain' };
  if (code === 65 || code === 82) return { sky: 'rain', label: 'Heavy rain' };
  if (code === 66 || code === 67) return { sky: 'rain', label: 'Freezing rain' };
  // snow and thunder weren't given their own looks: snow reads as overcast, storms as rain
  if (code >= 71 && code <= 77) return { sky: 'overcast', label: 'Snow' };
  if (code === 85 || code === 86) return { sky: 'overcast', label: 'Snow showers' };
  if (code >= 95) return { sky: 'rain', label: 'Thunderstorms' };
  return { sky: 'overcast', label: 'Cloudy' };
}

async function fetchWeather(): Promise<Weather> {
  const q = new URLSearchParams({
    latitude: String(GARDEN.lat), longitude: String(GARDEN.lon), timezone: GARDEN.tz,
    current: 'temperature_2m,weather_code,precipitation',
    hourly: 'precipitation', daily: 'sunrise,sunset,precipitation_probability_max,temperature_2m_max,temperature_2m_min',
    past_days: '1', forecast_days: '2', timeformat: 'unixtime',
    temperature_unit: 'fahrenheit', precipitation_unit: 'inch',
  });
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`);
  if (!r.ok) throw new Error(`weather ${r.status}`);
  const d = await r.json();
  const now = Date.now() / 1000;
  const rain24In = (d.hourly.time as number[]).reduce(
    (sum, t, i) => (t > now - 86400 && t <= now ? sum + (d.hourly.precipitation[i] ?? 0) : sum), 0);
  return {
    tempF: d.current.temperature_2m,
    code: d.current.weather_code,
    precipIn: d.current.precipitation ?? 0,
    rainChance: d.daily.precipitation_probability_max?.[1] ?? null,
    hiF: d.daily.temperature_2m_max?.[1] ?? null,
    loF: d.daily.temperature_2m_min?.[1] ?? null,
    rain24In,
    days: (d.daily.sunrise as number[]).map((s, i) => ({ sunrise: s * 1000, sunset: d.daily.sunset[i] * 1000 })),
    fetchedAt: Date.now(),
  };
}

function readCache(): Weather | null {
  try { return JSON.parse(localStorage.getItem(CACHE) || 'null'); } catch { return null; }
}

/** Cached weather, refreshed every 20 minutes. */
export function useWeather(): { wx: Weather | null } {
  const [wx, setWx] = useState<Weather | null>(readCache);
  useEffect(() => {
    let alive = true;
    const load = () => {
      const c = readCache();
      if (c && Date.now() - c.fetchedAt < MAX_AGE) { setWx(c); return; }
      fetchWeather()
        .then((w) => { if (!alive) return; setWx(w); try { localStorage.setItem(CACHE, JSON.stringify(w)); } catch { /* ignore */ } })
        .catch(() => { /* offline: keep whatever is cached; the card hides if there is nothing */ });
    };
    load();
    const a = setInterval(load, 5 * 60 * 1000);
    return () => { alive = false; clearInterval(a); };
  }, []);
  return { wx };
}
