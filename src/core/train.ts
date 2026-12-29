import { exitSide, pointAt, routeGeometry, trackById, type RouteGeometry } from './layout';
import type { Station } from './stations';
import { MINUTE } from './time';
import { isNonStop, type Direction, type Point, type Service, type Side, type TrackId, type TrainType } from './types';

export const COACH_SPACING = 54;

interface TypeSpec {
  coaches: number;
  /** Units per game second. */
  speed: number;
  pointsPerMinute: number;
}

export const TRAIN_SPECS: Record<TrainType, TypeSpec> = {
  express: { coaches: 8, speed: 26, pointsPerMinute: 3 },
  passenger: { coaches: 6, speed: 20, pointsPerMinute: 2 },
  goods: { coaches: 9, speed: 15, pointsPerMinute: 1 },
};

const LOOP_SPEED = 17;
const ACCELERATION = 0.9;
const BRAKING = 1.1;
const MIN_HALT = 2 * MINUTE;
const MAX_HALT = 5 * MINUTE;
/** A train less late than this is on time. */
export const ON_TIME_MINUTES = 2;
/** Trains reach the home signal this long before their arrival time. */
const HOME_LEAD = MINUTE;
const APPROACH_SECONDS = 2 * MINUTE;
export const YARD_LEAD = 25 * MINUTE;
export const UNLOAD_SECONDS = 10 * MINUTE;

/**
 * scheduled -> approaching <-> waiting -> arriving -> standing -> leaving -> gone
 */
export type TrainState = 'scheduled' | 'approaching' | 'waiting' | 'arriving' | 'standing' | 'leaving' | 'gone';

/** One half of a journey: into the station, or out of it. */
export interface Route {
  side: Side;
  /** The points have moved and the signal is clear from this time. */
  readyAt: number;
  released: boolean;
}

export class Train {
  state: TrainState = 'scheduled';
  direction: Direction;
  track: TrackId | null = null;
  geometry: RouteGeometry;
  /** Distance of the front of the train along its geometry. */
  position = 0;
  previousPosition = 0;
  speed = 0;
  arrival: Route | null = null;
  departure: Route | null = null;
  /** When the train may leave. Known once it stands at a platform. */
  readyAt = Infinity;
  /** The part the timetable asks for is done. */
  finished = false;
  minutesLate = 0;
  /** Kept at the next station because the player has the line. */
  held = false;
  wasHeld = false;
  /** Seconds spent waiting for what the player cannot help, which cost nothing. */
  excused = 0;
  readonly length: number;
  readonly appearsAt: number;

  constructor(readonly service: Service, readonly lateBy: number, private readonly station: Station) {
    // Empty trains that start here come from the yard, on the B side.
    this.direction = this.entersBy === 'A' ? 'E' : 'W';
    this.geometry = routeGeometry(station, service.track, this.direction);
    this.length = TRAIN_SPECS[service.type].coaches * COACH_SPACING;
    this.appearsAt = this.startsHere
      ? service.depart! - YARD_LEAD
      : service.arrive! + lateBy - HOME_LEAD - APPROACH_SECONDS;
  }

  get startsHere(): boolean {
    return this.service.from === this.station.home;
  }
  get endsHere(): boolean {
    return this.service.to === this.station.home;
  }
  /** Trains that end here go on to the yard. */
  get leavesBy(): Side {
    return this.service.to === this.station.sides.A ? 'A' : 'B';
  }
  get entersBy(): Side {
    return this.service.from === this.station.sides.A ? 'A' : 'B';
  }
  get onTime(): boolean {
    return this.minutesLate < ON_TIME_MINUTES;
  }
  /** May run through without stopping. */
  get canRunThrough(): boolean {
    return isNonStop(this.service) || (this.service.type === 'goods' && !this.startsHere && !this.endsHere);
  }
  /** Has not yet stopped or passed through. */
  get inbound(): boolean {
    return this.state === 'approaching' || this.state === 'waiting' || this.state === 'arriving';
  }
  get active(): boolean {
    return this.state !== 'scheduled' && this.state !== 'gone';
  }
  get tail(): number {
    return this.position - this.length;
  }
  get brakingDistance(): number {
    return this.speed ** 2 / (2 * BRAKING);
  }
  /** Delay is counted from here. Late running that the player did not cause is allowed for. */
  get dueAt(): number {
    return this.plannedDueAt + this.excused;
  }
  private get plannedDueAt(): number {
    const { arrive, depart } = this.service;
    if (arrive === null) return depart!;
    if (depart === null) return arrive + this.lateBy + MINUTE;
    return isNonStop(this.service)
      ? arrive + this.lateBy
      : Math.max(depart, arrive + this.lateBy + this.haltSeconds + MINUTE);
  }
  /** When the timetable, and any late running, bring the train here. */
  get expectedArrival(): number {
    return this.appearsAt + APPROACH_SECONDS + HOME_LEAD;
  }
  /** When it should leave, for its next station or for the yard. */
  get expectedDeparture(): number {
    return this.endsHere ? this.service.arrive! + this.lateBy + UNLOAD_SECONDS : this.plannedDueAt;
  }
  /** Still on its platform track, or booked to it. */
  get occupiedTrack(): TrackId | null {
    const cleared = this.state === 'leaving' && this.tail > this.geometry.starter + 20;
    return this.active && !cleared ? this.track : null;
  }

  private get haltSeconds(): number {
    const { arrive, depart } = this.service;
    // A minute is kept back so that a train on time is ready at its departure time.
    return Math.min(MAX_HALT, Math.max(MIN_HALT, (depart ?? 0) - (arrive ?? 0) - MINUTE));
  }

  appear(position?: number): void {
    const { speed } = TRAIN_SPECS[this.service.type];
    this.state = 'approaching';
    this.speed = speed;
    this.setPosition(Math.min(this.geometry.home - speed * APPROACH_SECONDS, position ?? Infinity));
  }

  /** Puts a train that starts here on its track before the shift begins. */
  placeOn(track: TrackId, now: number): void {
    this.useTrack(track);
    this.setPosition(this.geometry.starter);
    this.stand(now);
    this.readyAt = this.service.depart!;
  }

  useTrack(track: TrackId): void {
    this.track = track;
    this.geometry = routeGeometry(this.station, track, this.direction);
  }

  /** The train has stopped at the starter signal. */
  stand(now: number): void {
    this.state = 'standing';
    this.speed = 0;
    if (this.canRunThrough) {
      this.readyAt = now;
    } else if (this.endsHere) {
      this.readyAt = now + UNLOAD_SECONDS;
    } else {
      this.readyAt = Math.max(this.service.depart!, now + (this.startsHere ? MIN_HALT : this.haltSeconds));
    }
    if (exitSide(this.direction) !== this.leavesBy) this.reverse();
  }

  /** The engine moves to the other end; the coaches stay where they are. */
  private reverse(): void {
    const tailX = pointAt(this.geometry, this.tail).x;
    this.direction = this.direction === 'E' ? 'W' : 'E';
    this.geometry = routeGeometry(this.station, this.track!, this.direction);
    const starterX = pointAt(this.geometry, this.geometry.starter).x;
    this.setPosition(this.geometry.starter - Math.abs(tailX - starterX));
  }

  /** Moves towards the stopping point, braking in time to stop there. */
  move(seconds: number, stopAt: number): void {
    const onLoop = this.track !== null && trackById(this.station, this.track).platform !== null;
    const insideStation = this.position > this.geometry.home && this.tail < this.geometry.exitClear;
    const line = TRAIN_SPECS[this.service.type].speed;
    const limit = onLoop && insideStation ? Math.min(line, LOOP_SPEED) : line;
    const remaining = Math.max(0, stopAt - this.position);

    const wanted = Math.min(limit, Math.sqrt(2 * BRAKING * remaining));
    this.speed = Math.min(this.speed + ACCELERATION * seconds, Math.max(wanted, this.speed - 1.5 * BRAKING * seconds));
    this.previousPosition = this.position;
    this.position += Math.min(this.speed * seconds, remaining);
    if (stopAt - this.position < 0.5) this.speed = 0;
  }

  /** Points along the train, close enough together that nothing slips between them. */
  outline(): Point[] {
    const points: Point[] = [];
    for (let s = this.position - 4; s > Math.max(0, this.tail + 4); s -= 18) points.push(pointAt(this.geometry, s));
    return points;
  }

  private setPosition(position: number): void {
    this.position = position;
    this.previousPosition = position;
  }
}
