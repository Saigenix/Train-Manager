import { entrySide, type Direction, type Point, type Side, type TrackId } from './types';

/**
 * The shape of the station, in drawing units (1800 wide, Mumbai on the left).
 * The view draws these same curves, so what the player sees is what can collide.
 */
export const WORLD = { width: 1800, height: 640 };

/** Tracks 1-4 hang off the Down line (to Daund), 5-8 off the Up line (to Mumbai). */
export type Line = 'down' | 'up';

export interface Track {
  id: TrackId;
  y: number;
  platform: number | null;
  line: Line;
}

export const TRACKS: Track[] = [
  { id: 1, y: 146, platform: 1, line: 'down' },
  { id: 2, y: 180, platform: null, line: 'down' },
  { id: 3, y: 214, platform: 2, line: 'down' },
  { id: 4, y: 308, platform: 3, line: 'down' },
  { id: 5, y: 392, platform: 4, line: 'up' },
  { id: 6, y: 426, platform: null, line: 'up' },
  { id: 7, y: 460, platform: null, line: 'up' },
  { id: 8, y: 494, platform: 5, line: 'up' },
];
export const trackById = (id: TrackId): Track => TRACKS[id - 1];

/** Height of each main line outside the station, and of its straight middle track. */
export const MAIN_Y: Record<Line, number> = { down: 280, up: 325 };
const MIDDLE_Y: Record<Line, number> = { down: 180, up: 426 };
export const BERTH = { left: 640, right: 1160 };

const OFFSTAGE = 900;
const homeLine = (direction: Direction): Line => (direction === 'E' ? 'down' : 'up');

/** The halves of a junction that a move uses. Crossing over uses both. */
export function linesUsed(direction: Direction, track: TrackId): Line[] {
  const home = homeLine(direction);
  return trackById(track).line === home ? [home] : ['down', 'up'];
}

/** The way through the station on one track, with the places that matter along it. */
export interface RouteGeometry {
  points: Point[];
  distances: number[];
  length: number;
  /** Front of a train waiting at the home signal. */
  home: number;
  /** Start of the platform straight: the entry junction ends here. */
  berthStart: number;
  /** Front of a train standing at the starter signal. */
  starter: number;
  /** The exit junction ends here. */
  exitClear: number;
  /** A train whose tail is past this point has left the picture. */
  gone: number;
}

const cache = new Map<string, RouteGeometry>();

export function routeGeometry(track: TrackId, direction: Direction): RouteGeometry {
  const key = `${track}${direction}`;
  let geometry = cache.get(key);
  if (!geometry) cache.set(key, (geometry = buildGeometry(track, direction)));
  return geometry;
}

function buildGeometry(id: TrackId, direction: Direction): RouteGeometry {
  const { y, line } = trackById(id);
  const outside = MAIN_Y[homeLine(direction)];
  const inside = MAIN_Y[line];
  const middle = MIDDLE_Y[line];
  const { width } = WORLD;

  // Drawn left to right, then mirrored for trains running the other way.
  const points: Point[] = [{ x: -OFFSTAGE, y: outside }, { x: 200, y: outside }, { x: 300, y: inside }];
  curve(points, 460, middle);
  points.push({ x: 470, y: middle });
  curve(points, BERTH.left, y);
  points.push({ x: BERTH.right, y });
  curve(points, width - 470, middle);
  points.push({ x: width - 460, y: middle });
  curve(points, width - 300, inside);
  points.push({ x: width - 200, y: outside }, { x: width + OFFSTAGE, y: outside });

  const distances = [0];
  for (let i = 1; i < points.length; i++) {
    distances.push(distances[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  }
  const at = (x: number) => {
    const next = points.findIndex((point) => point.x >= x);
    if (next <= 0) return 0;
    const ratio = (x - points[next - 1].x) / (points[next].x - points[next - 1].x);
    return distances[next - 1] + ratio * (distances[next] - distances[next - 1]);
  };

  return {
    points: direction === 'E' ? points : points.map((point) => ({ x: width - point.x, y: point.y })),
    distances,
    length: distances[distances.length - 1],
    home: at(170),
    berthStart: at(BERTH.left),
    starter: at(BERTH.right - 6),
    exitClear: at(width - 190),
    gone: at(width),
  };
}

/** Adds a smooth S-curve from the last point to (x, y). */
function curve(points: Point[], x: number, y: number): void {
  const from = points[points.length - 1];
  const STEPS = 20;
  for (let i = 1; i <= STEPS; i++) {
    const t = i / STEPS;
    const across = 1.5 * t * (1 - t) + t ** 3;
    const down = 3 * t ** 2 - 2 * t ** 3;
    points.push({ x: from.x + (x - from.x) * across, y: from.y + (y - from.y) * down });
  }
}

export function pointAt(geometry: RouteGeometry, distance: number): Point {
  const { points, distances, length } = geometry;
  const s = Math.max(0, Math.min(length, distance));
  let low = 1;
  let high = points.length - 1;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (distances[middle] < s) low = middle + 1;
    else high = middle;
  }
  const ratio = (s - distances[low - 1]) / (distances[low] - distances[low - 1]);
  const a = points[low - 1];
  const b = points[low];
  return { x: a.x + (b.x - a.x) * ratio, y: a.y + (b.y - a.y) * ratio };
}

/** Which junction lies ahead of a train that is inside the station. */
export const exitSide = (direction: Direction): Side => (entrySide(direction) === 'A' ? 'B' : 'A');
