import type { Packet } from '../types';
import { displayName, seedAge, typeColor } from '../lib/packets';
import { useStore } from '../lib/store';

interface Props {
  packet: Packet;
  href?: string;
  badges?: { label: string; kind?: 'sow' | 'old' | '' }[];
}

/**
 * Seed packet card. The `.art` window shows the uploaded cover (art or photo);
 * without one it shows the plant's initial as a placeholder.
 */
export function PacketCard({ packet: p, href, badges = [] }: Props) {
  const { covers } = useStore();
  const cover = covers[p.packet_id] || p.cover_image || '';
  const age = seedAge(p);
  const variety = p.plant_variety && p.plant_variety.toLowerCase() !== p.plant_name.toLowerCase() ? p.plant_variety : '';
  const body = (
    <>
      <div className="flap" />
      {badges.length > 0 && (
        <div className="badges">
          {badges.map((b) => <span key={b.label} className={`badge ${b.kind ?? ''}`}>{b.label}</span>)}
        </div>
      )}
      <div className={`art ${cover ? 'has-img' : ''}`} aria-hidden>
        {cover ? <img src={cover} alt="" loading="lazy" /> : <span>{displayName(p).charAt(0).toUpperCase()}</span>}
      </div>
      <div className="label">
        {/* name + variety share one block, clamped to 3 lines in total */}
        <div className="title">
          <span className="name">{displayName(p)}</span>
          {variety && <><br /><span className="variety">{variety}</span></>}
        </div>
        <div className="meta">
          <span>{p.distributor || '—'}</span>
          <span>{p.packed_for}{age != null && age >= 4 ? ' ·' : ''}</span>
        </div>
      </div>
    </>
  );
  const style = { ['--tc' as string]: typeColor(p.plant_type) };
  return href
    ? <a className="packet" href={href} style={style}>{body}</a>
    : <div className="packet" style={style}>{body}</div>;
}
