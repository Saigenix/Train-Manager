import type { Button } from '../core/panel';
import { exitSide, pointAt, routeGeometry, trackById } from '../core/layout';
import type { Simulation } from '../core/simulation';
import type { Station } from '../core/stations';
import type { Train } from '../core/train';
import { entrySide, type Direction, type Side, type TrackId } from '../core/types';
import { s } from './dom';
import { pathData } from './scenery';

const SIGNAL = { red: '#e2362b', yellow: '#ffc21a', green: '#35c46a' };

/** What a track button shows: free, taken, or holding a train that may leave. */
export type TrackLamp = 'free' | 'taken' | 'ready';

export function trackLamp(sim: Simulation, track: TrackId): TrackLamp {
  const trains = sim.trains.filter((train) => train.occupiedTrack === track);
  if (trains.some((t) => t.state === 'standing' && !t.departure && sim.now >= t.readyAt)) return 'ready';
  return trains.length ? 'taken' : 'free';
}

interface RouteDrawing {
  group: SVGGElement;
  way: SVGPathElement;
  occupied: SVGPathElement;
  geometry: Train['geometry'] | null;
}

/** The control panel laid over the station: routes, signals and buttons. */
export class PanelView {
  readonly routes = s('g');
  readonly buttons = s('g');
  private readonly drawings = new Map<Train, RouteDrawing>();
  private readonly lamps = new Map<Button, SVGGElement>();
  private readonly homes = new Map<Side, SVGCircleElement>();
  private readonly starters = new Map<string, SVGCircleElement>();

  constructor(private readonly station: Station, private readonly onPress: (button: Button) => void, private readonly onCancel: (trainNumber: string) => void) {
    for (const direction of ['E', 'W'] as const) this.addSignals(direction);
    for (const side of ['A', 'B'] as const) this.addButton(side, station.junctions[side].x, station.junctions[side].y, 24);
    for (const track of station.tracks) this.addButton(track.id, 900, track.y, 14);
  }

  clear(): void {
    this.drawings.clear();
    this.routes.replaceChildren();
  }

  draw(sim: Simulation, armed: Button | null): void {
    for (const train of sim.trains) this.drawRoute(sim, train);
    for (const [button, lamp] of this.lamps) {
      const state = typeof button === 'number' ? trackLamp(sim, button) : 'free';
      const name = `lamp ${state}${button === armed ? ' armed' : ''}`;
      if (lamp.getAttribute('class') !== name) lamp.setAttribute('class', name);
    }
    this.drawSignals(sim);
  }

  private drawRoute(sim: Simulation, train: Train): void {
    let drawing = this.drawings.get(train);
    const { arrival, departure } = train;
    const shown = train.active && train.track !== null && (arrival || departure || train.state === 'standing');
    if (!shown) {
      drawing?.group.remove();
      this.drawings.delete(train);
      return;
    }
    if (!drawing) {
      const occupied = s('path', { class: 'occupied' });
      const way = s('path', { class: 'route', click: () => this.onCancel(train.service.number) });
      drawing = { group: s('g', {}, occupied, way), way, occupied, geometry: null };
      this.routes.append(drawing.group);
      this.drawings.set(train, drawing);
    }
    const { geometry } = train;
    if (drawing.geometry !== geometry) {
      drawing.geometry = geometry;
      const d = pathData(geometry);
      drawing.way.setAttribute('d', d);
      drawing.occupied.setAttribute('d', d);
    }
    const from = Math.max(train.position, arrival && !departure ? geometry.home : 0);
    const to = departure ? geometry.gone : arrival ? geometry.starter : 0;
    showPart(drawing.way, from, to, geometry.length);
    showPart(drawing.occupied, Math.max(geometry.home, train.tail), train.position, geometry.length);
    const latest = departure ?? arrival;
    drawing.way.classList.toggle('setting', latest !== null && sim.now < latest.readyAt);
  }

  private addSignals(direction: Direction): void {
    const side = entrySide(direction);
    const down = direction === 'E' ? -1 : 1;
    const light = (x: number, y: number, r: number) => {
      const lamp = s('circle', { cx: x, cy: y, r, fill: SIGNAL.red, stroke: '#111', 'stroke-width': r > 6 ? 3 : 2 });
      this.buttons.append(lamp);
      return lamp;
    };
    const first = routeGeometry(this.station, 1, direction);
    const home = pointAt(first, first.home);
    this.homes.set(side, light(home.x, home.y + down * 25, 8));
    for (const track of this.station.tracks) {
      const geometry = routeGeometry(this.station, track.id, direction);
      const end = pointAt(geometry, geometry.starter + 14);
      this.starters.set(`${track.id}${direction}`, light(end.x, end.y + down * 14, 4.5));
    }
  }

  private drawSignals(sim: Simulation): void {
    const home = { A: SIGNAL.red, B: SIGNAL.red };
    const starter = new Map<string, string>();
    for (const train of sim.trains) {
      if (!train.active || train.track === null) continue;
      if (train.arrival && sim.now >= train.arrival.readyAt && train.position < train.geometry.home + 40) {
        const through = trackById(this.station, train.track).platform === null && train.departure;
        home[entrySide(train.direction)] = through ? SIGNAL.green : SIGNAL.yellow;
      }
      if (train.departure && sim.now >= train.departure.readyAt && train.position < train.geometry.starter + 40) {
        starter.set(`${train.track}${exitSide(train.direction) === 'B' ? 'E' : 'W'}`, SIGNAL.green);
      }
    }
    for (const [side, lamp] of this.homes) lamp.setAttribute('fill', home[side]);
    for (const [key, lamp] of this.starters) lamp.setAttribute('fill', starter.get(key) ?? SIGNAL.red);
  }

  private addButton(button: Button, x: number, y: number, r: number): void {
    const press = () => this.onPress(button);
    const lamp = s('g', {
      class: 'lamp free', role: 'button', tabindex: 0,
      'aria-label': typeof button === 'number' ? `Track ${button}` : `Junction ${button}`,
      click: press,
      keydown: (event) => {
        if (!['Enter', ' '].includes((event as KeyboardEvent).key)) return;
        event.preventDefault();
        event.stopPropagation();
        press();
      },
    },
      s('circle', { cx: x, cy: y, r: r + 3, class: 'rim' }),
      s('circle', { cx: x, cy: y, r, class: 'face' }),
      s('text', { x, y, class: r > 20 ? 'big' : '' }, String(button)));
    this.lamps.set(button, lamp);
    this.buttons.append(lamp);
  }
}

function showPart(path: SVGPathElement, from: number, to: number, length: number): void {
  const visible = to > from + 1;
  path.style.display = visible ? '' : 'none';
  if (visible) path.setAttribute('stroke-dasharray', `0 ${from.toFixed(1)} ${(to - from).toFixed(1)} ${Math.ceil(length)}`);
}
