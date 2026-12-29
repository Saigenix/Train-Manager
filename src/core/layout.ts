import type { Line, Station, Track } from './stations';
import { entrySide, type Direction, type Point, type Side, type TrackId } from './types';

/**
 * The shape of a station, in drawing units (1800 wide, side A on the left).
 * The view draws these same curves, so what the player sees is what can collide.
 */
export const WORLD = { width: 1800, height: 640 };

export const BERTH = { left: 640, right: 1160 };

const OFFSTAGE = 900;

export const trackById = (station: Station, id: TrackId): Track => station.tracks[id - 1];

/** Trains keep to the left on a double line. */
const homeLine = (station: Station, direction: Direction): Line => (station.singleLine || direction === 'E' ? 'down' : 'up');

/** The halves of a junction that a move uses. Crossing over uses both. */
export function linesUsed(station: Station, direction: Direction, track: TrackId): Line[] {
  const home = homeLine(station, direction);
  return trackById(station, track).line === home ? [home] : ['down', 'up'];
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

export function routeGeometry(station: Station, track: TrackId, direction: Direction): RouteGeometry {
  const key = `${station.id}${track}${direction}`;
  let geometry = cache.get(key);
  if (!geometry) cache.set(key, (geometry = buildGeometry(station, track, direction)));
  return geometry;
}

function buildGeometry(station: Station, id: TrackId, direction: Direction): RouteGeometry {
  const { y, line, lead } = trackById(station, id);
  const outside = station.mainY[homeLine(station, direction)];
  const inside = station.mainY[line];
  const { from, to } = station.spread;
  const { width } = WORLD;

  // Drawn left to right, then mirrored for trains running the other way.
  const points: Point[] = [{ x: -OFFSTAGE, y: outside }, { x: 200, y: outside }, { x: from, y: inside }];
  curve(points, to, lead);
  points.push({ x: to + 10, y: lead });
  curve(points, BERTH.left, y);
  points.push({ x: BERTH.right, y });
  curve(points, width - to - 10, lead);
  points.push({ x: width - to, y: lead });
  curve(points, width - from, inside);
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
