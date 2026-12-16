import { useEffect, useRef, useState, type RefObject } from 'react';
import { gardenTime, setEffects, skyState, useEffectsOn, useWeather, type SkyState } from '../lib/weather';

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
  const fx = useEffectsOn();

  useEffect(() => {
    // the landing page reads these to change title colour and the cast
    const el = host.current; if (!el) return;
    // with effects off the scene keeps its daytime look; the arc and reading stay
    el.dataset.sky = fx ? s?.sky ?? '' : '';
    el.dataset.night = fx && s?.night ? '1' : '';
    return () => { delete el.dataset.sky; delete el.dataset.night; };
  }, [host, s?.sky, s?.night, fx]);

  if (!s) return null;
  return (
    <>
      {size && <Arc s={s} w={size.w} h={size.h} band={size.band} />}
      <div className="wx-cast" aria-hidden="true" />
      {fx && s.sky === 'rain' && !reducedMotion() && size && <Rain w={size.w} h={size.h} heavy={s.heavy} night={s.night} />}
      <WeatherCard s={s} wx={wx} />
      {/* at the bottom of the page, on the soil */}
      <button className="wx-toggle" role="switch" aria-checked={fx} onClick={() => setEffects(!fx)}>
        Weather effects {fx ? 'on' : 'off'}
      </button>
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
  // phones: a wider arc whose ends run off the screen edges, so it isn't a tall narrow loop
  const cx = w / 2, rx = w < 600 ? w * 0.62 : w * 0.44;
  // keep the top of the arc clear of the weather reading (which is relatively larger on phones)
  const top = w < 600 ? 205 : Math.max(56, h * 0.09);
  const ry = Math.max(40, horizon - top);
  const a = Math.PI * s.t;
  const x = cx - rx * Math.cos(a), y = horizon - ry * Math.sin(a);
  const r = Math.max(14, Math.min(30, w * 0.018));
  // sunrise/sunset labels at the arc's ends, or at the screen edge when the ends are off screen
  const end = (side: -1 | 1) => ({ x: Math.min(w - 10, Math.max(10, cx + side * rx)), y: horizon - 14 });
  const anchor = (side: -1 | 1) => (cx + side * rx < 10 ? 'start' : cx + side * rx > w - 10 ? 'end' : 'middle');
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
      <text className="wx-tick" x={end(-1).x} y={end(-1).y} textAnchor={anchor(-1)}>{gardenTime(s.rise)}</text>
      <text className="wx-tick" x={end(1).x} y={end(1).y} textAnchor={anchor(1)}>{gardenTime(s.set)}</text>
      <circle cx={x} cy={y} r={r * 2.6} fill="url(#wx-glow)" className="wx-glow" />
      {s.night
        ? <circle cx={x} cy={y} r={r} fill="#efe6cf" stroke="#2b2a24" strokeOpacity=".35" strokeWidth="1.2" mask="url(#wx-crescent)" className="wx-body" />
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
      <div className="wx-head">Your microclimate forecast for today</div>
      <div className="wx-now">
        <span className="wx-temp">{Math.round(wx.tempF)}°</span>
        <span className="wx-cond">{s.label}</span>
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
