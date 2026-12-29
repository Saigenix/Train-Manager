import type { Look } from '../app/levels';
import { WORLD } from '../core/layout';
import dry from '../ground/dry.webp';
import evening from '../ground/evening.webp';
import monsoon from '../ground/monsoon.webp';
import { s } from './dom';
import { drawPlainGround } from './scenery';

const PICTURES: Record<Look, string> = { dry, monsoon, evening };
/** The part of the world that the pictures cover, in drawing units. See tools/paint_ground.py. */
const COVERS = { x: -400, y: -520, width: 2600, height: 1680 };

/** The painted ground. It has its own layer, so a moving train never makes the browser draw it again. */
export class Ground {
  look: Look | null = null;
  private readonly picture = s('image', { id: 'ground-picture', ...COVERS, preserveAspectRatio: 'none' });

  constructor(svg: SVGSVGElement) {
    svg.setAttribute('viewBox', `0 0 ${WORLD.width} ${WORLD.height}`);
    // Very tall windows see past the picture, so mirror images carry it on above and below.
    const mirrors = [COVERS.y, COVERS.y + COVERS.height].map((edge) => s('use', { href: '#ground-picture', transform: `translate(0,${2 * edge}) scale(1,-1)` }));
    svg.append(drawPlainGround(), ...mirrors, this.picture);
  }

  /** Loads only the picture that is asked for, and keeps the old one until the new one is ready. */
  show(look: Look): void {
    if (look === this.look) return;
    this.look = look;
    const loader = new Image();
    loader.src = PICTURES[look];
    loader.decode().then(() => {
      if (this.look === look) this.picture.setAttribute('href', PICTURES[look]);
    }).catch(() => { if (this.look === look) this.look = null; });
  }
}
