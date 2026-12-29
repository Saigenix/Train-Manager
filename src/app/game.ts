import { goalState, goalText, type Goal } from '../core/goals';
import { Panel, type Button } from '../core/panel';
import type { Simulation } from '../core/simulation';
import type { Train } from '../core/train';
import type { Command, Outcome, Side } from '../core/types';
import type { Level } from './levels';
import { goalOf, newShift } from './shift';

const STEP = 0.25;
export const GAME_SECONDS_PER_SECOND = 10;
export const SPEEDS = [1, 2, 4] as const;

export type Tone = 'info' | 'good' | 'refused' | 'danger';

export interface GameEvents {
  /** `goal` is in words, if the level has one. */
  started(sim: Simulation, level: Level, goal: string | null): void;
  message(text: string, tone: Tone): void;
  /** Something the player should hear. */
  train(what: 'waiting' | 'departed'): void;
  /** A train on time earned points. */
  bonus(train: Train, points: number): void;
  ended(outcome: Outcome): void;
  /** Draw now. `blend` (0 to 1) is how far we are between the last two steps. */
  draw(sim: Simulation, blend: number): void;
  /** True while something covers the station, such as a pop-up. */
  covered(): boolean;
}

/** Runs one shift: turns time into fixed steps and button presses into commands. */
export class Game {
  sim: Simulation | null = null;
  level: Level | null = null;
  goal: Goal | null = null;
  speed: (typeof SPEEDS)[number] = 1;
  paused = false;
  readonly panel = new Panel();
  private lastFrame = 0;
  private unspent = 0;
  private goalOpen = false;

  constructor(private readonly events: GameEvents) {}

  start(level: Level): void {
    this.level = level;
    this.sim = newShift(level, Date.now());
    this.goal = goalOf(level);
    this.goalOpen = this.goal !== null;
    this.sim.on((event) => {
      if (event.kind === 'message') this.events.message(event.text, 'info');
      else if (event.kind === 'train') this.events.train(event.what);
      else if (event.kind === 'bonus') this.events.bonus(event.train, event.points);
      else this.events.ended(event.outcome);
    });
    this.panel.clear();
    this.paused = false;
    this.unspent = 0;
    this.events.started(this.sim, level, this.goalWords);
  }

  /** The goal of this level in words. */
  get goalWords(): string | null {
    return this.goal && this.sim && goalText(this.goal, this.sim.trains.map((train) => train.service));
  }

  press(button: Button): void {
    if (!this.canAct()) return;
    const command = this.panel.press(button, performance.now());
    if (command) this.execute(command);
    else if (typeof button === 'string') this.events.message(`${button} pressed. Now press a track.`, 'info');
    else this.events.message(`Track ${button} pressed. Now press A or B to send its train out.`, 'info');
  }

  askLineClear(side: Side): void {
    if (this.canAct()) this.execute({ kind: 'askLineClear', side });
  }

  cancelRoute(trainNumber: string): void {
    if (this.canAct()) this.execute({ kind: 'cancel', trainNumber });
  }

  changeSpeed(): void {
    this.speed = SPEEDS[(SPEEDS.indexOf(this.speed) + 1) % SPEEDS.length];
  }

  frame(now: number): void {
    const elapsed = Math.min(0.1, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    if (!this.sim) return;
    if (!this.paused && !this.events.covered()) this.unspent += elapsed * GAME_SECONDS_PER_SECOND * this.speed;
    while (this.unspent >= STEP) {
      this.sim.step(STEP);
      this.unspent -= STEP;
    }
    this.watchGoal();
    this.events.draw(this.sim, this.unspent / STEP);
  }

  /** Says once when the goal is met or lost. After the end, the result says it. */
  private watchGoal(): void {
    if (!this.goalOpen || !this.goal || !this.sim || this.sim.outcome) return;
    const state = goalState(this.goal, this.sim);
    if (state === 'open') return;
    this.goalOpen = false;
    this.events.message(state === 'met' ? 'Goal met! Now complete the shift.' : 'The goal is lost, but the shift goes on.', state === 'met' ? 'good' : 'refused');
  }

  private canAct(): boolean {
    if (!this.sim || this.sim.outcome) return false;
    if (this.paused) this.events.message('The game is paused. Press Play first.', 'refused');
    return !this.paused;
  }

  private execute(command: Command): void {
    const result = this.sim!.execute(command);
    if (!result.ok) this.panel.clear();
    this.events.message(result.message, result.warning ? 'danger' : result.ok ? 'info' : 'refused');
  }
}
