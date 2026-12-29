import { BERTH, routeGeometry, WORLD, type RouteGeometry } from '../core/layout';
import type { Station } from '../core/stations';
import { s } from './dom';

export const pathData = (geometry: RouteGeometry): string =>
  'M' + geometry.points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join('L');

/** A plain drawing of the ground. The player sees it only until the painted picture has loaded. */
export function drawPlainGround(station: Station): SVGGElement {
  const scene = s('g', { 'pointer-events': 'none' });
  scene.append(s('rect', { x: -1000, y: -1000, width: 3800, height: 2640, fill: '#7c8a5b' }));
  for (let i = 0; i < 70; i++) {
    const y = i % 2 ? (i * 53) % 62 : 578 + ((i * 31) % 60);
    scene.append(s('circle', { cx: (i * 397) % WORLD.width, cy: y, r: 9 + (i % 9), fill: i % 3 ? '#4e6a3b' : '#5d7a45' }));
  }
  scene.append(s('path', { d: yardShape(station), fill: station.singleLine ? '#9a6248' : '#8d8478' }));
  scene.append(...drawTracks(station), drawBuilding(), ...station.platforms.map(({ y, height }) => drawPlatform(y, height)));
  return scene;
}

/** The bare earth around the tracks: narrow outside, wide in the middle. */
function yardShape({ mainY, tracks, spread }: Station): string {
  const [top, bottom] = [mainY.down - 35, mainY.up + 35];
  const [high, low] = [tracks[0].y - 36, tracks[tracks.length - 1].y + 36];
  const [out, far] = [spread.from - 20, spread.to + 10];
  const [right, near] = [WORLD.width - out, WORLD.width - far];
  return `M-1000,${top}H${out}C${out + 100},${top} ${far - 100},${high} ${far},${high}H${near}C${near + 100},${high} ${right - 100},${top} ${right},${top}H2800` +
    `V${bottom}H${right}C${right - 100},${bottom} ${near + 100},${low} ${near},${low}H${far}C${far - 100},${low} ${out + 100},${bottom} ${out},${bottom}H-1000Z`;
}

function drawTracks(station: Station): SVGElement[] {
  const paths = station.tracks.flatMap((track) => (['E', 'W'] as const).map((direction) => pathData(routeGeometry(station, track.id, direction))));
  const layer = (stroke: string, width: number, dash = '', shift = 0) =>
    paths.map((d) => s('path', { d, fill: 'none', stroke, 'stroke-width': width, 'stroke-dasharray': dash, transform: `translate(0,${shift})` }));
  return [
    ...layer('#54493d', 18, '4 7'), // sleepers
    ...layer('#d3d7d8', 1.3, '', -4.5),
    ...layer('#d3d7d8', 1.3, '', 4.5),
  ];
}

function drawBuilding(): SVGElement {
  return s('g', {},
    s('rect', { x: 600, y: 8, width: 600, height: 66, fill: '#a5533b' }),
    s('rect', { x: 600, y: 39, width: 600, height: 3, fill: '#7f3c2a' }),
    ...Array.from({ length: 14 }, (_, i) => s('rect', { x: 614 + i * 42, y: i % 2 ? 14 : 52, width: 22, height: 16, fill: '#8b4430' })),
  );
}

function drawPlatform(y: number, height: number): SVGElement {
  const width = BERTH.right - BERTH.left;
  const ribs = Array.from({ length: 19 }, (_, i) =>
    s('line', { x1: 720 + i * 20, x2: 720 + i * 20, y1: y + 9, y2: y + height - 9, stroke: '#98a3a7' }));
  return s('g', {},
    s('rect', { x: BERTH.left, y, width, height, fill: '#cfc7b4' }),
    s('rect', { x: BERTH.left, y: y + 2, width, height: 3, fill: '#f2c230' }),
    s('rect', { x: BERTH.left, y: y + height - 5, width, height: 3, fill: '#f2c230' }),
    s('rect', { x: 700, y: y + 9, width: 400, height: height - 18, fill: '#b4bdc0' }),
    ...ribs,
  );
}

/** Yellow boards with black letters, as on a real station. */
export function drawSigns(station: Station): SVGGElement {
  const sign = (text: string, x: number, y: number, width: number, height: number, size: number) => s('g', {},
    s('rect', { x: x - width / 2, y: y - height / 2, width, height, rx: 1.5, fill: '#f0c02c', stroke: '#1b1b1b', 'stroke-width': 1.2 }),
    s('text', { x, y: y + size * 0.36, 'text-anchor': 'middle', 'font-size': size, 'font-weight': 700, fill: '#1b1b1b' }, text));
  const platforms = station.boards.map((y, i) => sign(`Platform ${i + 1}`, 1018, y, 84, 16, 12));
  return s('g', { 'pointer-events': 'none' }, sign(station.sign, 900, 41, 270, 34, 20), ...platforms);
}
