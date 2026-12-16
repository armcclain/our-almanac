import { useStore } from '../lib/store';
import { GNOMES, type Gnome } from '../lib/gardeners';

/**
 * A gnome portrait: the uploaded illustration if there is one (local copy first,
 * then the shared Drive copy from settings), otherwise an outline placeholder.
 * Illustrations should be transparent PNGs of the gnome alone, no background.
 */
export function GnomeAvatar({ who, size = 120, name = false }: { who: Gnome['id']; size?: number; name?: boolean }) {
  const { avatars, snap } = useStore();
  const g = GNOMES.find((x) => x.id === who)!;
  // Drive thumbnails are stored at 800px; ask for 1600 so the large footer gnome stays sharp
  const src = avatars[who] || (snap.settings[`avatar_${who}`] || '').replace(/sz=w\d+/, 'sz=w1600');
  return (
    <figure className="gnome" style={{ width: size }}>
      <div className="gnome-img" style={{ width: size, height: size * 1.35 }}>
        {src ? <img src={src} alt={`${g.name} the gnome`} /> : <Placeholder tint={g.tint} label={g.name} />}
      </div>
      {name && <figcaption>{g.name}</figcaption>}
    </figure>
  );
}

/** Deliberately plain outline gnome; stands in until the real illustration is uploaded. */
function Placeholder({ tint, label }: { tint: string; label: string }) {
  return (
    <svg viewBox="0 0 100 135" role="img" aria-label={`${label} (placeholder)`}>
      <g fill="none" stroke="var(--ink-3)" strokeWidth="1.4" strokeLinejoin="round">
        <path d="M50 6 L30 58 H70 Z" fill={tint} fillOpacity="0.28" />
        <circle cx="50" cy="66" r="12" />
        <path d="M36 66 C34 92 46 100 50 100 C54 100 66 92 64 66" />
        <path d="M34 92 C30 104 30 118 32 126 H68 C70 118 70 104 66 92" />
        <path d="M38 126 v4 M62 126 v4" />
      </g>
      <text x="50" y="132" textAnchor="middle" fontSize="0" />
    </svg>
  );
}
