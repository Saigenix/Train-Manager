import type { Look } from '../app/levels';
import { pointAt, WORLD } from '../core/layout';
import type { Button } from '../core/panel';
import { PUNE, type Station } from '../core/stations';
import type { Simulation } from '../core/simulation';
import { MINUTE } from '../core/time';
import type { Train } from '../core/train';
import type { Point } from '../core/types';
import { coachPaint } from './coach';
import { s } from './dom';
import { PanelView } from './panelView';
import { Ground } from './ground';
import { drawSigns } from './scenery';
import { TrainsView } from './trainsView';

/** As long as its animation in style.css. */
const BONUS_SHOWN_MS = 1600;

/** The top-down picture. It only reads the simulation. */
export class StationView {
  private readonly trains = new TrainsView();
  private panel: PanelView;
  private signs: SVGGElement;
  private station = PUNE;
  private readonly ground: Ground;
  private readonly dusk = s('rect', { x: -1000, y: -1000, width: 3800, height: 2640, fill: '#141b3d', opacity: 0, 'pointer-events': 'none' });
  private readonly effects = s('g', { 'pointer-events': 'none' });

  constructor(private readonly stage: HTMLElement, private readonly svg: SVGSVGElement, ground: SVGSVGElement, private readonly onPress: (button: Button) => void, private readonly onCancel: (trainNumber: string) => void) {
    this.panel = new PanelView(this.station, onPress, onCancel);
    this.signs = drawSigns(this.station);
    this.ground = new Ground(ground);
    svg.setAttribute('viewBox', `0 0 ${WORLD.width} ${WORLD.height}`);
    svg.append(coachPaint);
    this.stack();
  }

  /** Puts the layers in order, lowest first. */
  private stack(): void {
    this.svg.append(this.dusk, this.signs, this.panel.routes, this.trains.layer, this.panel.buttons, this.effects);
  }

  show(station: Station, look: Look): void {
    if (station !== this.station) {
      for (const old of [this.signs, this.panel.routes, this.panel.buttons]) old.remove();
      this.station = station;
      this.panel = new PanelView(station, this.onPress, this.onCancel);
      this.signs = drawSigns(station);
      this.stack();
    }
    this.stage.dataset.look = look;
    this.ground.show(station, look);
  }

  reset(): void {
    this.trains.clear();
    this.panel.clear();
    this.effects.replaceChildren();
    this.stage.classList.remove('crashed');
  }

  draw(sim: Simulation, blend: number, armed: Button | null): void {
    this.trains.draw(sim, blend);
    this.panel.draw(sim, armed);
    const hour = sim.now / (60 * MINUTE);
    // The evening picture is dark already.
    this.dusk.setAttribute('opacity', this.stage.dataset.look === 'evening' ? '0' : (0.34 * darkness(hour)).toFixed(2));
  }

  /** The points float up from the train that earned them. */
  showBonus(train: Train, points: number): void {
    const { x, y } = pointAt(train.geometry, train.position);
    const text = s('text', { class: 'bonus', x, y: y - 16 }, `+${points}`);
    this.effects.append(text);
    setTimeout(() => text.remove(), BONUS_SHOWN_MS);
  }

  showCrash({ x, y }: Point): void {
    const star = (radius: number, inner: number, fill: string) => {
      const points = Array.from({ length: 20 }, (_, i) => {
        const r = i % 2 ? inner : radius;
        const angle = (i * Math.PI) / 10;
        return `${(x + r * Math.cos(angle)).toFixed(1)},${(y + r * Math.sin(angle)).toFixed(1)}`;
      });
      return s('polygon', { points: points.join(' '), fill, stroke: '#1b1b1b', 'stroke-width': 2 });
    };
    this.effects.append(star(70, 38, '#e2362b'), star(44, 24, '#ffc21a'));
    this.stage.classList.add('crashed');
  }
}

/** 0 by day, 1 by night, with dawn from 05:00 to 06:30 and dusk from 18:00 to 19:20. */
function darkness(hour: number): number {
  const part = hour < 12 ? (6.5 - hour) / 1.5 : (hour - 18) / 1.33;
  return Math.max(0, Math.min(1, part));
}
