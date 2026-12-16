import type { ReactNode } from 'react';
import { useStore } from '../lib/store';
import scene from '../assets/landing-scene.webp';
import worm from '../assets/worm.png';
import bone from '../assets/bone.png';
import ladybug from '../assets/ladybug.png';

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
 * The painted garden in a full-width band, always at its own proportions. The worm,
 * bone and ladybug are separate layers: the worm moves on phones, and the worm and
 * bone open the links set in the seed bank sheet (settings tab: link_worm, link_bone).
 * Children are positioned in % of the painting (the gardener's gnome).
 */
export function GardenScene({ children }: { children?: ReactNode }) {
  const { snap } = useStore();
  return (
    <div className="garden-band">
      <div className="scene">
        <img className="scene-art" src={scene} alt="" />
        <Hotspot className="scene-worm" src={worm} href={safeUrl(snap.settings.link_worm)} label="The worm (opens a link)" />
        <Hotspot className="scene-bone" src={bone} href={safeUrl(snap.settings.link_bone)} label="The bone (opens a link)" />
        <img className="scene-ladybug" src={ladybug} alt="" />
        {children}
      </div>
    </div>
  );
}
