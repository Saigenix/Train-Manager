import { GAME_SECONDS_PER_SECOND, type Game, type Tone } from '../app/game';
import type { Button } from '../core/panel';
import type { Simulation } from '../core/simulation';
import { formatClock, MINUTE } from '../core/time';
import { isNonStop, SIDE_NAME, type Side } from '../core/types';
import { byId, h, setText } from './dom';
import { trackLamp } from './panelView';
import { plannedTime, trainTable } from './trainText';

const BUTTONS: Button[] = ['A', 1, 2, 3, 4, 5, 6, 7, 8, 'B'];
const BOARD_AHEAD = 20 * MINUTE;
const REFRESH_MS = 200;

/** Text and buttons around the station picture. */
export class Hud {
  private readonly keys = new Map<Button, HTMLButtonElement>();
  private readonly message = byId('message');
  private lastRefresh = 0;
  private boardKey = '';

  constructor(private readonly game: Game) {
    for (const button of BUTTONS) {
      const label = typeof button === 'number' ? `Track ${button}` : `Junction ${button}`;
      const key = h('button', { 'aria-label': label, class: 'free', click: () => game.press(button) }, String(button));
      this.keys.set(button, key);
      byId('keys').append(key);
    }
    for (const side of ['A', 'B'] as const) byId(`clear-${side}`).addEventListener('click', () => game.askLineClear(side));
  }

  reset(levelName: string): void {
    setText(byId('level-name'), levelName);
    this.boardKey = '';
    this.lastRefresh = 0;
  }

  say(text: string, tone: Tone): void {
    this.message.className = tone;
    this.message.textContent = text;
  }

  draw(sim: Simulation, now: number, armed: Button | null): void {
    for (const [button, key] of this.keys) {
      const name = `${typeof button === 'number' ? trackLamp(sim, button) : 'free'}${button === armed ? ' armed' : ''}`;
      if (key.className !== name) key.className = name;
    }
    if (now - this.lastRefresh < REFRESH_MS) return;
    this.lastRefresh = now;
    setText(byId('clock'), formatClock(sim.now));
    setText(byId('score'), String(sim.score));
    setText(byId('speed'), `${this.game.speed}x`);
    setText(byId('pause'), this.game.paused ? 'Play' : 'Pause');
    for (const side of ['A', 'B'] as const) {
      this.drawLineClear(sim, side);
      this.drawArrivals(sim, side);
    }
    this.drawBoard(sim);
  }

  private drawLineClear(sim: Simulation, side: Side): void {
    const button = byId(`clear-${side}`);
    const { kind, wait } = sim.lineClear[side].status(sim.now);
    const countdown = `${Math.ceil(wait / (GAME_SECONDS_PER_SECOND * this.game.speed))}s`;
    const text = {
      none: 'Ask Line Clear', asked: 'Asking…', busy: `Line busy ${countdown}`, refused: `Not clear ${countdown}`, granted: 'Line is clear',
    }[kind];
    if (button.dataset.state !== kind) button.dataset.state = kind;
    setText(button, `${text} (${SIDE_NAME[side]})`);
  }

  private drawArrivals(sim: Simulation, side: Side): void {
    const next = sim.nextArrival(side);
    const others = sim.trains.filter((t) => t !== next && t.inbound && !t.arrival && t.entersBy === side).length;
    const kind = !next ? '' : isNonStop(next.service) ? 'non-stop' : next.startsHere ? 'from the yard' : next.service.type;
    setText(byId(`next-${side}`), next ? next.service.name : 'No train');
    setText(byId(`plan-${side}`), next ? `Track ${next.service.track}, ${kind}${others ? `, +${others} more` : ''}` : '');
    byId(`card-${side}`).classList.toggle('waiting', next?.state === 'waiting');
  }

  /** Rebuilt only when something in it changed. */
  private drawBoard(sim: Simulation): void {
    const trains = sim.trains
      .filter((t) => t.state !== 'gone' && !(t.state === 'leaving') && (t.active || plannedTime(t) - sim.now < BOARD_AHEAD))
      .sort((a, b) => a.dueAt - b.dueAt);
    const key = trains.map((t) => `${t.service.number}${t.state}${t.track}${t.minutesLate}${sim.now >= t.readyAt}`).join();
    if (key === this.boardKey) return;
    this.boardKey = key;
    byId('board').replaceChildren(trainTable(sim, trains));
  }
}
