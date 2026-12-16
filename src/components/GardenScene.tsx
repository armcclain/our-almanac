import type { ReactNode } from 'react';
import scene from '../assets/landing-scene.webp';
import worm from '../assets/worm.png';
import ladybug from '../assets/ladybug.png';

/** On tall phones the ladybug flies above the title instead (see TitleLadybug). */
export function TitleLadybug() {
  return <img className="title-ladybug" src={ladybug} alt="" aria-hidden="true" />;
}

/**
 * The painted garden: the scene plus the worm as its own layer, so the worm can
 * move to the middle of the frame on phones (where the scene is cropped) while
 * keeping its painted spot on wide screens. Children are positioned in % of the
 * painting (the gnomes on the landing page).
 */
export function GardenScene({ className = '', children }: { className?: string; children?: ReactNode }) {
  return (
    <div className={`scene ${className}`}>
      <img className="scene-art" src={scene} alt="" />
      <img className="scene-worm" src={worm} alt="" />
      <img className="scene-ladybug" src={ladybug} alt="" />
      {children}
    </div>
  );
}
