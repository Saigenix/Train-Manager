import './style.css';
import { Game } from './app/game';
import { LEVELS, lookOf, stationOf, type Level } from './app/levels';
import { settle } from './app/results';
import { storage } from './app/storage';
import type { TrackId } from './core/types';
import { Dialogs } from './view/dialogs';
import { byId } from './view/dom';
import { Hud } from './view/hud';
import { Sounds } from './view/sounds';
import { StationView } from './view/stationView';
import { Vibration } from './view/vibration';

/** Joins the parts together. Nothing else knows about all of them. */
const tooNarrow = matchMedia('(orientation: portrait) and (max-width: 700px) and (pointer: fine)');
const CRASH_PAUSE_MS = 1400;
const END_PAUSE_MS = 600;

const game: Game = new Game({
  started({ station: place }, level, goal) {
    station.reset();
    station.show(place, lookOf(level));
    hud.reset(level.name, place);
    hud.say(goal ? `Goal: ${goal}.` : `${level.name}: the corners show the next trains.`, 'info');
  },
  message(text, tone) {
    hud.say(text, tone);
    if (tone === 'danger') vibration.buzz('danger');
  },
  train(what) {
    sounds.play(what === 'departed' ? 'horn' : 'chime');
    if (what === 'waiting') vibration.buzz('waiting');
  },
  bonus: (train, points) => station.showBonus(train, points),
  ended(outcome) {
    const { sim, level } = game;
    const result = settle(sim!, level!);
    if (outcome.kind === 'crash') {
      hud.say('CRASH!', 'danger');
      station.showCrash(outcome.at);
      sounds.crash();
    }
    setTimeout(() => {
      // The player may already have started another shift.
      if (game.sim === sim) dialogs.openResult(sim!, level!, outcome, result);
    }, outcome.kind === 'crash' ? CRASH_PAUSE_MS : END_PAUSE_MS);
  },
  draw(sim, blend) {
    const now = performance.now();
    const armed = game.panel.armedButton(now);
    station.draw(sim, blend, armed);
    hud.draw(sim, now, armed);
    sounds.update(sim, !game.paused && !dialogs.open);
  },
  covered: () => dialogs.open || tooNarrow.matches,
});

const sounds = new Sounds(storage.sound, { trains: storage.volume('trains'), station: storage.volume('station') });
const vibration = new Vibration(storage.vibration);
const hud = new Hud(game);
const station = new StationView(byId('stage'), byId<SVGSVGElement>('station'), byId<SVGSVGElement>('ground'), (button) => game.press(button), (number) => game.cancelRoute(number));
const dialogs = new Dialogs({
  play,
  restart: () => { if (game.level) play(game.level); },
  playing: () => game.sim !== null && !game.sim.outcome,
  setSound(on) {
    storage.setSound(on);
    sounds.setEnabled(on);
  },
  setVolume(group, volume) {
    storage.setVolume(group, volume);
    sounds.setVolume(group, volume);
  },
  setVibration(on) {
    storage.setVibration(on);
    vibration.setEnabled(on);
  },
  tryOut: (group) => void sounds.tryOut(group),
});

function play(level: Level): void {
  goLandscape();
  sounds.startShift();
  game.start(level);
}

/** Phones only, and only where the browser allows it. */
function goLandscape(): void {
  if (!matchMedia('(pointer: coarse)').matches || document.fullscreenElement) return;
  const orientation = screen.orientation as ScreenOrientation & { lock?(to: string): Promise<void> };
  document.documentElement.requestFullscreen?.().then(() => orientation.lock?.('landscape')).catch(() => {});
}

const togglePause = () => { game.paused = !game.paused; };
const showTimetable = () => { if (game.sim) dialogs.openTimetable(game.sim, game.goalWords); };
byId('pause').addEventListener('click', togglePause);
byId('speed').addEventListener('click', () => game.changeSpeed());
byId('show-settings').addEventListener('click', () => dialogs.openSettings());
byId('show-timetable').addEventListener('click', showTimetable);
byId('show-help').addEventListener('click', () => dialogs.openHelp());
byId('show-levels').addEventListener('click', () => dialogs.openLevels());

addEventListener('keydown', (event) => {
  if (dialogs.open || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
  const key = event.key.toLowerCase();
  if (key >= '1' && key <= '9' && key.length === 1) {
    const track = Number(key) as TrackId;
    if (game.sim?.station.tracks[track - 1]) game.press(track);
  }
  else if (key === 'a' || key === 'b') game.press(key.toUpperCase() as 'A' | 'B');
  else if (key === 'm') game.askLineClear('A');
  else if (key === 'd') game.askLineClear('B');
  else if (key === 't') showTimetable();
  else if (key === 'p') togglePause();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.sim && !game.sim.outcome) game.paused = true;
  if (document.hidden) sounds.silence();
  else sounds.wake();
});

station.show(stationOf(LEVELS[0]), lookOf(LEVELS[0]));
dialogs.openStart();

requestAnimationFrame(function loop(now) {
  game.frame(now);
  requestAnimationFrame(loop);
});
