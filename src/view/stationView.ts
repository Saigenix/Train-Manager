import { WORLD } from '../core/layout';
import type { Button } from '../core/panel';
import type { Simulation } from '../core/simulation';
import { MINUTE } from '../core/time';
import type { Point } from '../core/types';
import { s } from './dom';
import { PanelView } from './panelView';
import { drawScenery } from './scenery';
import { TrainsView } from './trainsView';

/** The top-down picture. It only reads the simulation. */
export class StationView {
  private readonly trains = new TrainsView();
  private readonly panel: PanelView;
  private readonly dusk = s('rect', { x: -1000, y: -1000, width: 3800, height: 2640, fill: '#141b3d', opacity: 0, 'pointer-events': 'none' });
  private readonly effects = s('g', { 'pointer-events': 'none' });

  constructor(private readonly svg: SVGSVGElement, onPress: (button: Button) => void, onCancel: (trainNumber: string) => void) {
    this.panel = new PanelView(onPress, onCancel);
    svg.setAttribute('viewBox', `0 0 ${WORLD.width} ${WORLD.height}`);
    svg.append(drawScenery(), this.dusk, this.panel.routes, this.trains.layer, this.panel.buttons, this.effects);
  }

  reset(): void {
    this.trains.clear();
    this.panel.clear();
    this.effects.replaceChildren();
    this.svg.classList.remove('shake');
  }

  draw(sim: Simulation, blend: number, armed: Button | null): void {
    this.trains.draw(sim, blend);
    this.panel.draw(sim, armed);
    const hour = sim.now / (60 * MINUTE);
    this.dusk.setAttribute('opacity', (0.34 * darkness(hour)).toFixed(2));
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
    this.svg.classList.add('shake');
  }
}

/** 0 by day, 1 by night, with dawn from 05:00 to 06:30 and dusk from 18:00 to 19:20. */
function darkness(hour: number): number {
  const part = hour < 12 ? (6.5 - hour) / 1.5 : (hour - 18) / 1.33;
  return Math.max(0, Math.min(1, part));
}
