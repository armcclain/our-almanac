import type { ReactNode } from 'react';
import { useStore } from '../lib/store';
import scene from '../assets/landing-scene.webp';
import worm from '../assets/worm.png';
import bone from '../assets/bone.png';
import ladybug from '../assets/ladybug.png';
import stretch1 from '../assets/stretch-1.png';
import stretch2 from '../assets/stretch-2.png';
import type { CSSProperties } from 'react';

/* Cut points (fraction of the painting's width) where the grass and soil are plain,
   and how the extra width is shared between them. Each stretch is the painting's
   own one-pixel column at that point, drawn wider. */
const CUTS = [0.195, 0.568];
const SHARE = [0.4, 0.6];
const STRETCH = [stretch1, stretch2];

/** Only plain web links from the sheet are used; anything else leaves the item unclickable. */
function safeUrl(v: string | undefined): string {
  const s = (v ?? '').trim();
  return /^https?:\/\//i.test(s) ? s : '';
}

/** A painted item that becomes a link when the sheet's settings tab gives it a web address. */
function Hotspot({ className, src, href, label }: { className: string; src: string; href: string; label: string }) {
  return href
    ? <a className={`${className} scene-link`} href={href} target="_blank" rel="noopener noreferrer" aria-label={label}><img src={src} alt="" /></a>
    : <img className={className} src={src} alt="" />;
}

/**
 * The painted garden in a full-width band, at its own proportions; on wide, short
 * screens plain grass and soil are added at two points to fill the width. The worm,
 * bone and ladybug are separate layers: the worm moves on phones, and the worm and
 * bone open the links set in the seed bank sheet (settings tab: link_worm, link_bone).
 * Children are positioned in % of the painting (the gardener's gnome).
 */
export function GardenScene({ children }: { children?: ReactNode }) {
  const { snap } = useStore();
  return (
    <div className="garden-band">
      <div className="scene">
        {[0, ...CUTS].map((from, i) => {
          const to = CUTS[i] ?? 1;
          return [
            <div key={`s${i}`} className="slice" aria-hidden="true"
              style={{ backgroundImage: `url(${scene})`, '--from': from, '--to': to } as CSSProperties} />,
            i < CUTS.length && (
              <div key={`g${i}`} className="stretch" aria-hidden="true"
                style={{ backgroundImage: `url(${STRETCH[i]})`, '--k': SHARE[i] } as CSSProperties} />
            ),
          ];
        })}
        <Hotspot className="scene-worm" src={worm} href={safeUrl(snap.settings.link_worm)} label="The worm (opens a link)" />
        <Hotspot className="scene-bone" src={bone} href={safeUrl(snap.settings.link_bone)} label="The bone (opens a link)" />
        <img className="scene-ladybug" src={ladybug} alt="" />
        {children}
      </div>
    </div>
  );
}
