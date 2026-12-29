/** Words shared by the whole game. */

/** Junction A is on the Mumbai side, junction B on the Daund side. */
export type Side = 'A' | 'B';
/** E runs from Mumbai towards Daund, W the other way. */
export type Direction = 'E' | 'W';
export type TrackId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
export type TrainType = 'express' | 'passenger' | 'goods';
export type Place = 'Mumbai' | 'Daund' | 'PUNE';

/** One line of a timetable. Times are seconds after midnight. */
export interface Service {
  number: string;
  name: string;
  type: TrainType;
  from: Place;
  to: Place;
  arrive: number | null;
  depart: number | null;
  track: TrackId;
}

/** Everything the player can do. */
export type Command =
  | { kind: 'receive'; side: Side; track: TrackId }
  | { kind: 'dispatch'; track: TrackId; side: Side }
  | { kind: 'askLineClear'; side: Side }
  | { kind: 'cancel'; trainNumber: string };

export interface CommandResult {
  ok: boolean;
  message: string;
  /** The command was carried out, but it is dangerous. */
  warning?: boolean;
}

export type Outcome =
  | { kind: 'complete' }
  | { kind: 'dismissed' }
  | { kind: 'crash'; trains: [string, string]; at: Point };

export interface Point {
  x: number;
  y: number;
}

export const SIDE_NAME: Record<Side, string> = { A: 'Mumbai', B: 'Daund' };
export const oppositeSide = (side: Side): Side => (side === 'A' ? 'B' : 'A');
/** The junction a train meets first when running in this direction. */
export const entrySide = (direction: Direction): Side => (direction === 'E' ? 'A' : 'B');
export const isNonStop = (service: Service): boolean =>
  service.arrive !== null && service.arrive === service.depart;
/** Passenger trains, and expresses that stop, need a platform. Goods trains never do. */
export const needsPlatform = (service: Service): boolean =>
  service.type !== 'goods' && !isNonStop(service);
