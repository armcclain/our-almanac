import { useEffect, useRef, useState, type RefObject } from 'react';
import { gardenTime, skyState, useWeather, type SkyState } from '../lib/weather';

const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Landing-page weather: the sun's (or moon's) path as an arc from the horizon
 * on the left (east) to the right (west), a colour cast for night / overcast /
 * fog / rain, falling rain, and a small reading in the top left.
 * `host` is the landing element, used to size the arc to the screen and the grass line.
 */
export function WeatherLayer({ host }: { host: RefObject<HTMLElement | null> }) {
  const { wx, now } = useWeather();
  const s = skyState(wx, now);
  const size = useHostSize(host);

  useEffect(() => {
    // the landing page reads these to change title colour and the cast
    const el = host.current; if (!el) return;
    el.dataset.sky = s?.sky ?? '';
    el.dataset.night = s?.night ? '1' : '';
    return () => { delete el.dataset.sky; delete el.dataset.night; };
  }, [host, s?.sky, s?.night]);

  if (!s) return null;
  return (
    <>
      {size && <Arc s={s} w={size.w} h={size.h} band={size.band} />}
      <div className="wx-cast" aria-hidden="true" />
      {s.sky === 'rain' && !reducedMotion() && size && <Rain w={size.w} h={size.h} heavy={s.heavy} night={s.night} />}
      <WeatherCard s={s} wx={wx} />
    </>
  );
}

function useHostSize(host: RefObject<HTMLElement | null>) {
  const [size, setSize] = useState<{ w: number; h: number; band: number } | null>(null);
  useEffect(() => {
    const el = host.current; if (!el) return;
    const measure = () => {
      const band = el.querySelector('.garden-band')?.getBoundingClientRect().height ?? 0;
      setSize({ w: el.clientWidth, h: el.clientHeight, band });
    };
    const ro = new ResizeObserver(measure); ro.observe(el); measure();
    return () => ro.disconnect();
  }, [host]);
  return size;
}

/* The arc is half an ellipse whose ends sit on the grass line. Position along it
   is the fraction of daylight (or darkness) elapsed, so noon is the top. */
function Arc({ s, w, h, band }: { s: SkyState; w: number; h: number; band: number }) {
  const horizon = h - band * 0.18;
  const cx = w / 2, rx = w * 0.44;
  // keep the top of the arc clear of the weather reading (which is relatively larger on phones)
  const top = w < 600 ? 140 : Math.max(56, h * 0.09);
  const ry = Math.max(40, horizon - top);
  const a = Math.PI * s.t;
  const x = cx - rx * Math.cos(a), y = horizon - ry * Math.sin(a);
  const r = Math.max(14, Math.min(30, w * 0.018));
  const end = (side: -1 | 1) => ({ x: cx + side * rx, y: horizon - 14 });
  return (
    <svg className="wx-arc" width={w} height={h} aria-hidden="true">
      <defs>
        <radialGradient id="wx-glow">
          <stop offset="0" stopColor={s.night ? '#f3eee3' : '#f2c55c'} stopOpacity=".55" />
          <stop offset="1" stopColor={s.night ? '#f3eee3' : '#f2c55c'} stopOpacity="0" />
        </radialGradient>
        <mask id="wx-crescent">
          <circle cx={x} cy={y} r={r} fill="#fff" />
          <circle cx={x + r * 0.45} cy={y - r * 0.2} r={r * 0.9} fill="#000" />
        </mask>
      </defs>
      <path className="wx-path" d={`M ${cx - rx} ${horizon} A ${rx} ${ry} 0 0 1 ${cx + rx} ${horizon}`} />
      <text className="wx-tick" x={end(-1).x} y={end(-1).y} textAnchor="middle">{gardenTime(s.rise)}</text>
      <text className="wx-tick" x={end(1).x} y={end(1).y} textAnchor="middle">{gardenTime(s.set)}</text>
      <circle cx={x} cy={y} r={r * 2.6} fill="url(#wx-glow)" className="wx-glow" />
      {s.night
        ? <circle cx={x} cy={y} r={r} fill="#efe6cf" mask="url(#wx-crescent)" className="wx-body" />
        : <circle cx={x} cy={y} r={r} fill="#e3b85c" stroke="#2b2a24" strokeWidth="1.2" className="wx-body" />}
    </svg>
  );
}

/* Rain: thin slanted streaks on a canvas, recycled as they leave the bottom. */
function Rain({ w, h, heavy, night }: { w: number; h: number; heavy: boolean; night: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = w * dpr; c.height = h * dpr;
    const g = c.getContext('2d'); if (!g) return;
    g.scale(dpr, dpr);
    const n = Math.round((heavy ? 0.00032 : 0.00016) * w * h);
    const drops = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, v: 650 + Math.random() * 350, l: 12 + Math.random() * 12 }));
    const slant = 0.18;
    let raf = 0, last = performance.now();
    const frame = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000); last = t;
      g.clearRect(0, 0, w, h);
      g.strokeStyle = night ? 'rgba(210, 220, 235, .35)' : 'rgba(80, 92, 104, .42)';
      g.lineWidth = 1.1; g.beginPath();
      for (const d of drops) {
        d.y += d.v * dt; d.x -= d.v * dt * slant;
        if (d.y > h) { d.y = -d.l; d.x = Math.random() * (w + h * slant); }
        g.moveTo(d.x, d.y); g.lineTo(d.x + d.l * slant, d.y - d.l);
      }
      g.stroke();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    const vis = () => { cancelAnimationFrame(raf); if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };
    document.addEventListener('visibilitychange', vis);
    return () => { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', vis); };
  }, [w, h, heavy, night]);
  return <canvas ref={ref} className="wx-rain" style={{ width: w, height: h }} aria-hidden="true" />;
}

function WeatherCard({ s, wx }: { s: SkyState; wx: ReturnType<typeof useWeather>['wx'] }) {
  if (!wx) return null;
  const chance = wx.rainChance;
  const fell = wx.rain24In;
  return (
    <div className="wx-card" role="status" aria-label="Weather in the garden">
      <div className="wx-now">
        <span className="wx-temp">{Math.round(wx.tempF)}°</span>
        <span className="wx-cond">{s.label}</span>
      </div>
      <div className="wx-line">
        {chance == null ? '' : chance < 10 ? 'No rain expected today' : `${chance}% chance of rain today`}
      </div>
      <div className="wx-line">
        {fell < 0.005 ? 'Dry for the last 24 hours' : `${fell < 1 ? fell.toFixed(2) : fell.toFixed(1)} in. of rain in the last 24 hours`}
      </div>
    </div>
  );
}
