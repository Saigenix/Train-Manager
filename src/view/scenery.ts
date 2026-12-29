import { BERTH, routeGeometry, TRACKS, WORLD, type RouteGeometry } from '../core/layout';
import { s } from './dom';

export const pathData = (geometry: RouteGeometry): string =>
  'M' + geometry.points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join('L');

/** Everything that never moves: ground, rails, platforms and the station building. */
export function drawScenery(): SVGGElement {
  const scene = s('g', { 'pointer-events': 'none' });
  scene.append(s('rect', { x: -1000, y: -1000, width: 3800, height: 2640, fill: '#7c8a5b' }));
  for (let i = 0; i < 70; i++) {
    const y = i % 2 ? (i * 53) % 62 : 578 + ((i * 31) % 60);
    scene.append(s('circle', { cx: (i * 397) % WORLD.width, cy: y, r: 9 + (i % 9), fill: i % 3 ? '#4e6a3b' : '#5d7a45' }));
  }
  // More trees above and below, where the picture runs on under the controls.
  for (let i = 0; i < 90; i++) {
    const y = i % 2 ? -14 - ((i * 47) % 170) : 654 + ((i * 37) % 260);
    scene.append(s('circle', { cx: (i * 613) % WORLD.width, cy: y, r: 11 + (i % 11), fill: i % 3 ? '#4e6a3b' : '#5d7a45' }));
  }
  scene.append(s('path', {
    d: 'M-1000,245H280C380,245 370,110 470,110H1330C1430,110 1420,245 1520,245H2800V360H1520C1420,360 1430,530 1330,530H470C370,530 380,360 280,360H-1000Z',
    fill: '#8d8478',
  }));
  scene.append(...drawTracks(), drawBuilding());

  scene.append(
    drawPlatform(84, 46, [['Platform 1', 112]]),
    drawPlatform(230, 62, [['Platform 2', 256], ['Platform 3', 279]]),
    drawPlatform(324, 52, [['Platform 4', 355]]),
    drawPlatform(510, 46, [['Platform 5', 538]]),
  );
  return scene;
}

function drawTracks(): SVGElement[] {
  const paths = TRACKS.flatMap((track) => (['E', 'W'] as const).map((direction) => pathData(routeGeometry(track.id, direction))));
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
    s('rect', { x: 745, y: 22, width: 310, height: 38, rx: 3, fill: '#f2c230', stroke: '#1b1b1b', 'stroke-width': 2 }),
    s('text', { x: 900, y: 48, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 700, fill: '#1b1b1b' }, 'PUNE JN.  पुणे जंक्शन'),
  );
}

function drawPlatform(y: number, height: number, labels: [string, number][]): SVGElement {
  const width = BERTH.right - BERTH.left;
  const people = Array.from({ length: 16 }, (_, i) =>
    s('circle', {
      cx: i % 2 ? BERTH.left + 8 + ((i * 7) % 46) : BERTH.right - 54 + ((i * 11) % 48),
      cy: y + 10 + ((i * 13) % (height - 19)),
      r: 2.8,
      fill: ['#b3392f', '#2c5d8f', '#e08a2e', '#3a3a3a'][i % 4],
    }));
  const ribs = Array.from({ length: 19 }, (_, i) =>
    s('line', { x1: 720 + i * 20, x2: 720 + i * 20, y1: y + 9, y2: y + height - 9, stroke: '#98a3a7' }));
  return s('g', {},
    s('rect', { x: BERTH.left, y, width, height, fill: '#cfc7b4' }),
    s('rect', { x: BERTH.left, y: y + 2, width, height: 3, fill: '#f2c230' }),
    s('rect', { x: BERTH.left, y: y + height - 5, width, height: 3, fill: '#f2c230' }),
    s('rect', { x: 700, y: y + 9, width: 400, height: height - 18, fill: '#b4bdc0' }),
    ...ribs, ...people,
    ...labels.map(([text, at]) => s('text', { x: 960, y: at, class: 'platform-name' }, text)),
  );
}
