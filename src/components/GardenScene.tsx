import type { ReactNode } from 'react';
import scene from '../assets/landing-scene.webp';
import worm from '../assets/worm.png';
import ladybug from '../assets/ladybug.png';
import edgeL from '../assets/edge-left.png';
import edgeR from '../assets/edge-right.png';

/** On tall phones the ladybug flies above the title instead (see the CSS). */
export function TitleLadybug() {
  return <img className="title-ladybug" src={ladybug} alt="" aria-hidden="true" />;
}

/**
 * The painted garden in a full-width band. The painting keeps its proportions;
 * when it is narrower than the screen, strips of grass and soil sampled from its
 * edges fill the sides. The worm and ladybug are separate layers so they can
 * move on phones. Children are positioned in % of the painting (the gnomes).
 */
export function GardenScene({ children }: { children?: ReactNode }) {
  return (
    <div className="garden-band">
      <div className="band-fill l" style={{ backgroundImage: `url(${edgeL})` }} />
      <div className="band-fill r" style={{ backgroundImage: `url(${edgeR})` }} />
      <div className="scene">
        <img className="scene-art" src={scene} alt="" />
        <img className="scene-worm" src={worm} alt="" />
        <img className="scene-ladybug" src={ladybug} alt="" />
        {children}
      </div>
    </div>
  );
}
