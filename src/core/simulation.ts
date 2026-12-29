import { findCollision } from './collision';
import type { Difficulty } from './difficulty';
import { linesUsed, trackById } from './layout';
import { LineClear } from './lineClear';
import { PUNE, type Station } from './stations';
import { formatClock, MINUTE } from './time';
import { Train, TRAIN_SPECS } from './train';
import {
  needsPlatform,
  type Command, type CommandResult, type Outcome, type Service, type Side, type TrackId,
} from './types';

export const START_SCORE = 1000;
export const UNFINISHED_PENALTY = 50;
/** For a train on time, more for each one in a row. */
const BONUS_FIRST = 10;
const BONUS_STEP = 5;
const BONUS_MOST = 30;
/** How far ahead an endless timetable is known. */
export const FEED_AHEAD = 30 * MINUTE;
const POINTS_MOVE_SECONDS = 10;
const QUEUE_GAP = 60;
const REFUSAL_REASONS = ['a goods train is in the way', 'workers are on the track', 'there are cattle on the track', 'a signal has failed there'];
const OVERTIME = 30 * MINUTE;

/**
 * Why points were lost. signal: no track in time. held: kept at the next station
 * because the player had the single line. lineClear: ready, but no Line Clear.
 * platform: ready, with nothing in the way. unfinished: still here at the end.
 */
export type Cause = 'signal' | 'held' | 'lineClear' | 'platform' | 'unfinished';

/** Gives trains as the shift goes on, so that it has no end. */
export interface TrainFeed {
  /** The trains, not given before, that come up to this time. */
  upTo(time: number): Service[];
}

export type SimulationEvent =
  | { kind: 'message'; text: string }
  | { kind: 'train'; what: 'waiting' | 'departed' }
  | { kind: 'bonus'; train: Train; points: number; streak: number }
  | { kind: 'ended'; outcome: Outcome };

/**
 * The whole game without a screen. The view sends commands and reads the public
 * fields; it never changes them. The same timetable, random numbers, commands and
 * steps always give the same result.
 */
export class Simulation {
  now: number;
  /** Starts at 1000, grows with bonuses and shrinks with delays. At 0 the shift is lost. */
  score = START_SCORE;
  bonus = 0;
  /** Trains on time in a row, up to now and at best. */
  streak = 0;
  bestStreak = 0;
  /** Routes set although the game showed DANGER. */
  dangers = 0;
  readonly lostTo: Record<Cause, number> = { signal: 0, held: 0, lineClear: 0, platform: 0, unfinished: 0 };
  outcome: Outcome | null = null;
  /** Grows during an endless shift. */
  readonly trains: Train[];
  readonly lineClear: Record<Side, LineClear>;
  readonly endsAt: number;
  private readonly listeners: ((event: SimulationEvent) => void)[] = [];

  constructor(services: Service[], private readonly difficulty: Difficulty, private readonly random: () => number, readonly station: Station = PUNE, private readonly feed: TrainFeed | null = null) {
    this.trains = services.map((service) => this.makeTrain(service));
    const block = () => new LineClear(difficulty, random);
    this.lineClear = { A: block(), B: block() };
    this.now = Math.max(0, Math.min(...services.map((s) => (s.arrive === null ? s.depart! - 10 * MINUTE : s.arrive - 4 * MINUTE))));
    this.endsAt = feed ? Infinity : Math.max(...services.map((s) => s.depart ?? s.arrive!)) + OVERTIME;
    this.placeFirstTrains();
  }

  /** Points lost to delay. */
  get lost(): number {
    return Object.values(this.lostTo).reduce((sum, points) => sum + points, 0);
  }

  /** Trains sent on their way, or brought to their last platform. */
  get handled(): number {
    return this.trains.filter((train) => train.finished).length;
  }

  on(listener: (event: SimulationEvent) => void): void {
    this.listeners.push(listener);
  }

  execute(command: Command): CommandResult {
    if (this.outcome) return refuse('The shift is over.');
    switch (command.kind) {
      case 'receive': return this.receive(command.side, command.track);
      case 'dispatch': return this.dispatch(command.track, command.side);
      case 'askLineClear': return this.askLineClear(command.side);
      case 'cancel': return this.cancel(command.trainNumber);
    }
  }

  step(seconds: number): void {
    if (this.outcome) return;
    this.now += seconds;
    if (this.feed) this.trains.push(...this.feed.upTo(this.now + FEED_AHEAD).map((service) => this.makeTrain(service)));
    this.updateLineClear(seconds);
    for (const train of this.trains) this.updateTrain(train, seconds);
    this.chargeDelays();
    this.checkEnd();
  }

  /** The next train that can be given a track at this junction. */
  nextArrival(side: Side): Train | undefined {
    return this.trains
      .filter((t) => (t.state === 'approaching' || t.state === 'waiting') && !t.arrival && t.entersBy === side)
      .sort((a, b) => b.position - a.position)[0];
  }

  // Commands

  private receive(side: Side, track: TrackId): CommandResult {
    const train = this.nextArrival(side);
    if (!train) return refuse(`No train is waiting at ${side}.`);
    const { name } = train.service;
    if (needsPlatform(train.service) && trackById(this.station, track).platform === null && !this.mayStopAnywhere()) {
      return refuse(`${name} must stop, and track ${track} has no platform.`);
    }
    const danger = this.trains.some((other) => other !== train && other.occupiedTrack === track)
      ? `Track ${track} is occupied`
      : this.junctionDanger(train, side, track);
    train.useTrack(track);
    train.arrival = { side, readyAt: this.now + POINTS_MOVE_SECONDS, released: false };
    return this.setRoute(`${name}: route set to track ${track}.`, danger);
  }

  private dispatch(track: TrackId, side: Side): CommandResult {
    const train = this.trains.find((t) => t.track === track && t.active && !t.departure);
    if (!train) return refuse(`No train on track ${track}.`);
    const { name } = train.service;
    if (train.leavesBy !== side) return refuse(`${name} leaves by ${train.leavesBy}, not ${side}.`);
    if (!train.canRunThrough && this.now < train.readyAt) {
      return refuse(
        train.state === 'standing' ? `${name} is ready at ${formatClock(train.readyAt + 59)}.` : `${name} has not arrived yet.`,
      );
    }
    const toYard = train.endsHere;
    if (!toYard && this.lineClear[side].state !== 'granted') {
      return refuse(`Ask the ${this.station.sides[side]} side for Line Clear first.`);
    }
    const coming = toYard && this.comingOnSingleLine(side);
    if (coming) return refuse(`${coming.service.name} is on the line at ${side}. Bring it in first.`);
    const danger = this.junctionDanger(train, side, track);
    if (!toYard) this.lineClear[side].use();
    train.departure = { side, readyAt: this.now + POINTS_MOVE_SECONDS, released: false };
    return this.setRoute(`${name}: route set from track ${track} to ${toYard ? 'the yard' : this.station.sides[side]}.`, danger);
  }

  private setRoute(message: string, danger: string | null): CommandResult {
    if (!danger) return accept(message);
    this.dangers++;
    return { ok: true, warning: true, message: `DANGER! ${danger}. ${message}` };
  }

  private askLineClear(side: Side): CommandResult {
    if (this.station.singleLine) {
      if (this.lineClear[side].state === 'granted') {
        this.lineClear[side].use();
        return accept(`Line Clear given back to the ${this.station.sides[side]} side.`);
      }
      const coming = this.comingOnSingleLine(side);
      if (coming) return refuse(`${coming.service.name} is on the line from ${this.station.sides[side]}. Bring it in first.`);
    }
    if (this.lineClear[side].ask(this.now)) return accept(`Line Clear asked from the ${this.station.sides[side]} side.`);
    return refuse(this.lineClear[side].state === 'granted' ? 'You already have Line Clear.' : 'Already asked. Wait for the line to clear.');
  }

  /** Takes back a route while the train can still stop at the signal. */
  private cancel(trainNumber: string): CommandResult {
    const train = this.trains.find((t) => t.active && t.service.number === trainNumber);
    if (!train) return refuse('No such train.');
    const { name } = train.service;
    const front = train.position + train.brakingDistance;
    if (train.departure && train.state !== 'leaving' && front <= train.geometry.starter + 1) {
      if (!train.endsHere) this.lineClear[train.departure.side].giveBack(this.now);
      train.departure = null;
      return accept(`${name}: departure route cancelled.`);
    }
    if (train.arrival && !train.departure && front <= train.geometry.home + 1) {
      train.arrival = null;
      train.track = null;
      return accept(`${name}: arrival route cancelled.`);
    }
    return refuse(`${name}: too late to cancel.`);
  }

  private junctionDanger(train: Train, side: Side, track: TrackId): string | null {
    const wanted = linesUsed(this.station, train.direction, track);
    const busy = this.trains.some((other) => {
      if (other === train || !other.active || other.track === null) return false;
      const uses = [other.arrival, other.departure].some((route) => route && !route.released && route.side === side);
      return uses && linesUsed(this.station, other.direction, other.track).some((line) => wanted.includes(line));
    });
    return busy ? `Junction ${side} is in use` : null;
  }

  /** On a single line: the train that has the line on this side, on its way in. */
  comingOnSingleLine(side: Side): Train | undefined {
    if (!this.station.singleLine) return undefined;
    return this.trains.find((t) => t.inbound && t.entersBy === side && !t.arrival?.released);
  }

  /**
   * On a single line, a train that cannot come in also keeps others from going out.
   * With every platform full that would lock the station up, so passengers may then
   * get down on any track.
   */
  private mayStopAnywhere(): boolean {
    return this.station.singleLine &&
      this.station.tracks.every((track) => track.platform === null || this.trains.some((t) => t.occupiedTrack === track.id));
  }

  // Each step

  private updateLineClear(seconds: number): void {
    for (const side of ['A', 'B'] as const) {
      const change = this.lineClear[side].update(this.now, this.comingOnSingleLine(side) !== undefined);
      if (change === 'granted') this.say(`Line Clear received from the ${this.station.sides[side]} side.`);
      if (change === 'refused') {
        const reason = REFUSAL_REASONS[Math.floor(this.random() * REFUSAL_REASONS.length)];
        this.say(`Line NOT clear on the ${this.station.sides[side]} side: ${reason}. Wait, it will clear.`);
      }
      if (this.lineClear[side].state === 'refused' || this.stillRunningIn(side)) this.excuseHeldTrains(side, seconds);
      if (change === 'lapsed') this.say(`Line Clear from the ${this.station.sides[side]} side has lapsed. Ask again.`);
    }
  }

  /** A train at the signal waits for the player; one that is moving is nobody's fault. */
  private stillRunningIn(side: Side): boolean {
    const coming = this.comingOnSingleLine(side);
    return coming !== undefined && coming.state !== 'waiting';
  }

  /** Trains that could leave now, but for the line, are not charged for the wait. */
  private excuseHeldTrains(side: Side, seconds: number): void {
    for (const train of this.trains) {
      if (!train.active || train.finished || train.departure || train.endsHere || train.leavesBy !== side) continue;
      if (train.canRunThrough || this.now >= train.readyAt) train.excused += seconds;
    }
  }

  private updateTrain(train: Train, seconds: number): void {
    if (train.state === 'gone') return;
    if (train.state === 'scheduled') {
      if (this.now >= train.appearsAt && this.lineOpenFor(train, seconds)) {
        const tails = this.trains.filter((t) => t.inbound && t.entersBy === train.entersBy).map((t) => t.tail);
        train.appear(Math.min(...tails) - QUEUE_GAP);
      }
      return;
    }

    const entering = train.arrival !== null && this.now >= train.arrival.readyAt;
    const leaving = train.departure !== null && this.now >= train.departure.readyAt;
    const { home, starter, berthStart, exitClear, gone } = train.geometry;
    let stopAt = leaving ? Infinity : entering || train.state === 'standing' ? starter : home;
    stopAt = Math.min(stopAt, this.queueLimit(train));

    if (train.state !== 'standing' || leaving) train.move(seconds, stopAt);
    else train.previousPosition = train.position;

    if (outsideHome(train) && !train.arrival) {
      const stopped = train.speed === 0;
      if (stopped && train.state === 'approaching') {
        this.say(`${train.service.name} is waiting at ${train.entersBy}.`);
        this.emit({ kind: 'train', what: 'waiting' });
      }
      train.state = stopped ? 'waiting' : 'approaching';
    } else if (entering && (train.state === 'approaching' || train.state === 'waiting')) {
      train.state = 'arriving';
    }
    if (train.state === 'arriving' && !leaving && train.position >= starter - 0.5) {
      train.stand(this.now);
      if (train.endsHere) this.finish(train);
      this.say(`${train.service.name} has arrived on track ${train.track}.`);
    }
    if (leaving && train.state !== 'leaving' && train.position > (train.state === 'standing' ? 0 : starter)) {
      train.state = 'leaving';
      this.emit({ kind: 'train', what: 'departed' });
      // A train that ends here was finished when it arrived, and the yard needs no Line Clear.
      if (!train.endsHere) {
        this.finish(train);
        this.lineClear[train.departure!.side].trainEntered(this.now);
      }
    }
    if (train.arrival && !train.arrival.released && train.state !== 'approaching' && train.tail > berthStart) train.arrival.released = true;
    if (train.state === 'standing' && train.arrival) train.arrival.released = true;
    if (train.departure && !train.departure.released && train.tail > exitClear) train.departure.released = true;
    if (train.tail > gone) train.state = 'gone';
  }

  /** On a single line, the next station sends a train only when nothing else has the line. */
  private lineOpenFor(train: Train, seconds: number): boolean {
    if (!this.station.singleLine) return true;
    const side = train.entersBy;
    if (this.comingOnSingleLine(side)) {
      if (this.stillRunningIn(side)) train.excused += seconds;
      return false;
    }
    const open = !this.lineClear[side].taken(this.now) && !this.trains.some((t) => t.active && t.departure?.side === side);
    if (!open && !train.held) this.say(`${train.service.name} is held at the next station: you have the line at ${side}.`);
    train.held = !open;
    if (!open) train.wasHeld = true;
    return open;
  }

  /** Drivers outside the station see the train ahead and keep behind it. */
  private queueLimit(train: Train): number {
    let limit = Infinity;
    for (const ahead of this.trains) {
      if (ahead === train || !ahead.active) continue;
      if (train.inbound && train.position <= train.geometry.home && ahead.inbound && ahead.entersBy === train.entersBy && ahead.position > train.position) {
        limit = Math.min(limit, ahead.tail - QUEUE_GAP);
      }
      const beyond = (t: Train) => t.geometry.length - t.position;
      if (
        ahead.direction === train.direction && train.position > train.geometry.exitClear &&
        ahead.position > ahead.geometry.exitClear && beyond(ahead) < beyond(train)
      ) {
        limit = Math.min(limit, train.geometry.length - beyond(ahead) - ahead.length - QUEUE_GAP);
      }
    }
    return limit;
  }

  private chargeDelays(): void {
    for (const train of this.trains) {
      if (train.finished) continue;
      const minutes = Math.max(train.minutesLate, Math.floor((this.now - train.dueAt) / MINUTE));
      this.lose((minutes - train.minutesLate) * TRAIN_SPECS[train.service.type].pointsPerMinute * this.difficulty.penalty, this.causeOfDelay(train));
      train.minutesLate = minutes;
    }
  }

  private causeOfDelay(train: Train): Cause {
    // A train that came in late is not ready on time either, so what kept it out is still the cause.
    if (train.state !== 'standing' || this.now < train.readyAt) return train.wasHeld && train.state !== 'waiting' ? 'held' : 'signal';
    const allowed = train.departure !== null || train.endsHere || this.lineClear[train.leavesBy].state === 'granted';
    return allowed ? 'platform' : 'lineClear';
  }

  private finish(train: Train): void {
    train.finished = true;
    this.streak = train.onTime ? this.streak + 1 : 0;
    if (!train.onTime) return;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    const points = Math.min(BONUS_MOST, BONUS_FIRST + BONUS_STEP * (this.streak - 1));
    this.bonus += points;
    this.score += points;
    this.emit({ kind: 'bonus', train, points, streak: this.streak });
  }

  private checkEnd(): void {
    const crash = findCollision(this.trains);
    if (crash) {
      const [first, second] = crash.trains;
      this.end({ kind: 'crash', trains: [first.service.name, second.service.name], at: crash.at });
      return;
    }
    const unfinished = this.trains.filter((train) => !train.finished).length;
    if ((this.feed || unfinished) && this.now < this.endsAt) {
      if (this.score === 0) this.end({ kind: 'dismissed' });
      return;
    }
    this.lose(unfinished * UNFINISHED_PENALTY, 'unfinished');
    this.end(this.score === 0 ? { kind: 'dismissed' } : { kind: 'complete' });
  }

  private placeFirstTrains(): void {
    const free = new Set(this.station.tracks.filter((track) => track.platform !== null).map((track) => track.id));
    for (const train of this.trains) {
      if (!train.startsHere || train.appearsAt > this.now) continue;
      const track = free.has(train.service.track) || train.service.type === 'goods' ? train.service.track : [...free][0];
      if (track === undefined) continue; // No room: it comes from the yard instead.
      free.delete(track);
      train.placeOn(track, this.now);
    }
  }

  private lose(points: number, cause: Cause): void {
    const taken = Math.min(this.score, points);
    this.score -= taken;
    this.lostTo[cause] += taken;
  }

  private makeTrain(service: Service): Train {
    const { random, difficulty, station } = this;
    const late = service.from !== station.home && random() < difficulty.lateChance;
    return new Train(service, late ? (1 + Math.floor(random() * difficulty.lateMaxMinutes)) * MINUTE : 0, station);
  }

  private end(outcome: Outcome): void {
    this.outcome = outcome;
    this.emit({ kind: 'ended', outcome });
  }

  private say(text: string): void {
    this.emit({ kind: 'message', text });
  }

  private emit(event: SimulationEvent): void {
    for (const listener of this.listeners) listener(event);
  }
}

const outsideHome = (train: Train): boolean =>
  (train.state === 'approaching' || train.state === 'waiting') && train.position <= train.geometry.home + 1;
const refuse = (message: string): CommandResult => ({ ok: false, message });
const accept = (message: string): CommandResult => ({ ok: true, message });
