import type { Look } from '../app/levels';
import { WORLD } from '../core/layout';
import { PUNE, type Station } from '../core/stations';
import { s } from './dom';
import { drawPlainGround } from './scenery';

const PICTURES = import.meta.glob('../ground/*-*.webp', { import: 'default', eager: true }) as Record<string, string>;
/** The part of the world that the pictures cover, in drawing units. See tools/paint_ground.py. */
const COVERS = { x: -400, y: -520, width: 2600, height: 1680 };

/** The painted ground. It has its own layer, so a moving train never makes the browser draw it again. */
export class Ground {
  private wanted = '';
  private station = PUNE;
  private plain = drawPlainGround(PUNE);
  private readonly picture = s('image', { id: 'ground-picture', ...COVERS, preserveAspectRatio: 'none' });

  constructor(svg: SVGSVGElement) {
    svg.setAttribute('viewBox', `0 0 ${WORLD.width} ${WORLD.height}`);
    // Very tall windows see past the picture, so mirror images carry it on above and below.
    const mirrors = [COVERS.y, COVERS.y + COVERS.height].map((edge) => s('use', { href: '#ground-picture', transform: `translate(0,${2 * edge}) scale(1,-1)` }));
    svg.append(this.plain, ...mirrors, this.picture);
  }

  /** Loads only the picture that is asked for. Until it is ready, the plain drawing or this station's last picture stays. */
  show(station: Station, look: Look): void {
    const file = PICTURES[`../ground/${station.id}-${look}.webp`];
    if (file === this.wanted) return;
    this.wanted = file;
    if (station !== this.station) {
      // The other station's picture would show tracks that are not there.
      this.station = station;
      this.picture.removeAttribute('href');
      const plain = drawPlainGround(station);
      this.plain.replaceWith(plain);
      this.plain = plain;
    }
    const loader = new Image();
    loader.src = file;
    loader.decode().then(() => {
      if (this.wanted === file) this.picture.setAttribute('href', file);
    }).catch(() => { if (this.wanted === file) this.wanted = ''; });
  }
}
