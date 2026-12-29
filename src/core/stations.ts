import type { Side, TrackId } from './types';

/** The two halves of a junction at a station with a double line. */
export type Line = 'down' | 'up';

export interface Track {
  id: TrackId;
  y: number;
  platform: number | null;
  line: Line;
  /** Height of the middle track of its group, which leads to it. */
  lead: number;
}

/** All that makes one station different from another. Heights and places are in drawing units. */
export interface Station {
  id: 'pune' | 'ratnagiri';
  name: string;
  /** The word a timetable uses for a train that starts or ends here. */
  home: string;
  /** The place on each side. Side A is on the left. */
  sides: Record<Side, string>;
  /** One line outside the station, used by trains in both directions. */
  singleLine: boolean;
  tracks: Track[];
  /** Height of each main line outside the station. The same twice for a single line. */
  mainY: Record<Line, number>;
  /** Where the tracks start to spread, and where they have reached their group. */
  spread: { from: number; to: number };
  sign: string;
  platforms: { y: number; height: number }[];
  /** Height of each platform's number board. */
  boards: number[];
  junctions: Record<Side, { x: number; y: number }>;
}

type TrackRow = [y: number, platform: number | null, line: Line, lead: number];
const tracks = (...rows: TrackRow[]): Track[] =>
  rows.map(([y, platform, line, lead], i) => ({ id: (i + 1) as TrackId, y, platform, line, lead }));

export const PUNE: Station = {
  id: 'pune',
  name: 'Pune',
  home: 'PUNE',
  sides: { A: 'Mumbai', B: 'Daund' },
  singleLine: false,
  // Tracks 1-4 hang off the Down line (to Daund), 5-8 off the Up line (to Mumbai).
  tracks: tracks(
    [146, 1, 'down', 180], [180, null, 'down', 180], [214, 2, 'down', 180], [308, 3, 'down', 180],
    [392, 4, 'up', 426], [426, null, 'up', 426], [460, null, 'up', 426], [494, 5, 'up', 426]),
  mainY: { down: 280, up: 325 },
  spread: { from: 300, to: 460 },
  sign: 'PUNE JN.  पुणे जंक्शन',
  platforms: [{ y: 84, height: 46 }, { y: 230, height: 62 }, { y: 324, height: 52 }, { y: 510, height: 46 }],
  boards: [107, 251, 271, 350, 533],
  junctions: { A: { x: 250, y: 212 }, B: { x: 1550, y: 394 } },
};

export const RATNAGIRI: Station = {
  id: 'ratnagiri',
  name: 'Ratnagiri',
  home: 'RATNAGIRI',
  sides: { A: 'Mumbai', B: 'Goa' },
  singleLine: true,
  // Tracks 1-6 are the station, 7-9 the goods yard.
  tracks: tracks(
    [146, 1, 'down', 180], [180, null, 'down', 180], [214, 2, 'down', 180],
    [308, 3, 'down', 342], [342, null, 'down', 342], [376, 4, 'down', 342],
    [466, null, 'down', 500], [500, null, 'down', 500], [534, null, 'down', 500]),
  mainY: { down: 342, up: 342 },
  spread: { from: 330, to: 490 },
  sign: 'RATNAGIRI  रत्नागिरी',
  platforms: [{ y: 84, height: 46 }, { y: 230, height: 62 }, { y: 392, height: 46 }],
  boards: [107, 251, 271, 415],
  junctions: { A: { x: 200, y: 292 }, B: { x: 1600, y: 392 } },
};

export const STATIONS: Station[] = [PUNE, RATNAGIRI];
export const stationById = (id: string): Station => STATIONS.find((station) => station.id === id) ?? PUNE;
