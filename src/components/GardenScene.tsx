import type { ReactNode } from 'react';
import scene from '../assets/landing-scene.webp';
import worm from '../assets/worm.png';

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
      {children}
    </div>
  );
}
