import { GAME_SECONDS_PER_SECOND, type Game, type Tone } from '../app/game';
import type { Button } from '../core/panel';
import type { Simulation } from '../core/simulation';
import { comingIn, goingOut, type NextTrain } from '../core/nextTrains';
import { formatClock, MINUTE } from '../core/time';
import { isNonStop, SIDE_NAME, type Side } from '../core/types';
import { byId, h, setText } from './dom';
import { trackLamp } from './panelView';
import { plannedTime, trainTable } from './trainText';

const BUTTONS: Button[] = ['A', 1, 2, 3, 4, 5, 6, 7, 8, 'B'];
const BOARD_AHEAD = 20 * MINUTE;
/** How many trains the corner lists show. More would cover the tracks. */
const COMING_SHOWN = 3;
const GOING_SHOWN = 2;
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
      this.drawNext(`in-${side}`, `In from ${SIDE_NAME[side]}`, comingIn(sim, side).slice(0, COMING_SHOWN));
      this.drawNext(`out-${side}`, `Out to ${SIDE_NAME[side]}`, goingOut(sim, side).slice(0, GOING_SHOWN));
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

  /** A corner list. Rebuilt only when something in it changed. */
  private drawNext(id: string, title: string, trains: NextTrain[]): void {
    const list = byId(id);
    const key = trains.map(({ train, at, state }) => `${train.service.number} ${state} ${train.track} ${formatClock(at)}`).join() || 'none';
    if (list.dataset.key === key) return;
    list.dataset.key = key;
    const rows = trains.map(({ train, at, state }) => {
      const toYard = id.startsWith('out') && train.endsHere;
      return h('div', { class: `row ${state}` },
        h('time', {}, formatClock(at)),
        h('b', {}, train.service.name),
        ...(isNonStop(train.service) ? [h('i', { role: 'img', 'aria-label': 'non-stop' }, '»')] : []),
        ...(toYard ? [h('i', {}, 'yard')] : []),
        h('span', { 'aria-label': `track ${train.track ?? train.service.track}` }, String(train.track ?? train.service.track)));
    });
    list.replaceChildren(h('small', {}, title), ...(rows.length ? rows : [h('div', { class: 'row' }, 'No more trains')]));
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
