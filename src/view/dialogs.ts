import { LEVELS, type Level } from '../app/levels';
import { storage } from '../app/storage';
import { DIFFICULTIES, type DifficultyName } from '../core/difficulty';
import { ON_TIME_MINUTES, START_SCORE, type Simulation } from '../core/simulation';
import { parseTimetable, TimetableError } from '../core/timetable';
import type { Outcome } from '../core/types';
import { byId, h } from './dom';
import { plannedTime, trainTable } from './trainText';

const MAX_FILE_BYTES = 100_000;

export function starsFor(score: number): string {
  const stars = score >= START_SCORE * 0.9 ? 3 : score >= START_SCORE * 0.7 ? 2 : score > 0 ? 1 : 0;
  return '★'.repeat(stars) + '☆'.repeat(3 - stars);
}

interface Page {
  title: string;
  keys: string[];
  text: string[];
}

const HELP: Page[] = [
  { title: 'You are the station master', keys: [], text: [
    'Trains come from Mumbai (left) and Daund (right). Give each train a track, then send it on its way.',
    'Every minute of delay you cause costs points. At zero points the shift is over.'] },
  { title: 'Bring a train in', keys: ['A', '1'], text: [
    'Press the junction where the train is, then a track. A is the Mumbai side, B the Daund side.',
    'Trains that stop need a platform: tracks 1, 3, 4, 5 or 8. The corner card shows the planned track.'] },
  { title: 'Send a train out', keys: ['Ask Line Clear', '1', 'B'], text: [
    'First ask the next station for Line Clear. When it is green, press the track, then the junction the train leaves by. Each Line Clear is for one train.',
    'Line busy means your last train is still ahead. Not clear means the next station needs time; that wait costs no points. Both turn green after the countdown.',
    'A green track button means its train is ready to leave. Trains that end here go to the yard by B, with no Line Clear.'] },
  { title: 'Pass a train through', keys: ['A', '6', 'B'], text: [
    'Non-stop trains use a middle track: 2, 6 or 7. Get Line Clear, then press all three buttons without a long pause.',
    'Goods trains can also run through, or wait on a middle track.'] },
  { title: 'Trains can crash', keys: [], text: [
    'A red track button means the track is taken. If a message says DANGER, two trains may meet. If they touch, you lose.',
    'Tap the white route line to cancel it while the train can still stop.',
    'Best practice: tracks 1 to 4 for Daund trains, 5 to 8 for Mumbai trains. Then two trains can use a junction together.',
    'Sounds are real recordings from Indian stations, by arundasstp (CC BY 4.0), egovind and TRP on freesound.org.'] },
];

/** All pop-ups. The game stands still while one is open. */
export class Dialogs {
  private readonly help = byId<HTMLDialogElement>('help');
  private readonly levels = byId<HTMLDialogElement>('levels');
  private readonly timetable = byId<HTMLDialogElement>('timetable');
  private readonly result = byId<HTMLDialogElement>('result');

  constructor(private readonly actions: { play(level: Level): void; restart(): void; hasGame(): boolean }) {
    // Escape must not leave the player looking at an empty station.
    this.levels.addEventListener('cancel', (event) => { if (!actions.hasGame()) event.preventDefault(); });
    this.result.addEventListener('cancel', (event) => event.preventDefault());
    this.help.addEventListener('close', () => { if (!actions.hasGame()) this.openLevels(); });
  }

  get open(): boolean {
    return [this.help, this.levels, this.timetable, this.result].some((dialog) => dialog.open);
  }

  openHelp(index = 0): void {
    storage.markHelpSeen();
    const page = HELP[index];
    const last = index === HELP.length - 1;
    this.show(this.help,
      h('h2', {}, page.title),
      h('div', { class: 'demo' }, ...page.keys.map((key) => h('span', {}, key))),
      ...page.text.map((text) => h('p', {}, text)),
      h('footer', {},
        h('span', { class: 'grow' }, `${index + 1} of ${HELP.length}`),
        ...(index ? [h('button', { click: () => this.openHelp(index - 1) }, 'Back')] : [h('button', { click: () => this.help.close() }, 'Skip')]),
        h('button', { class: 'main', click: () => (last ? this.help.close() : this.openHelp(index + 1)) }, last ? 'Got it' : 'Next')));
  }

  openLevels(problems: string[] = []): void {
    const file = h('input', { type: 'file', accept: '.csv,text/csv,text/plain', id: 'own-file' });
    const difficulty = h('select', { id: 'own-difficulty', 'aria-label': 'Difficulty' },
      ...Object.keys(DIFFICULTIES).map((name) => h('option', { value: name, selected: name === 'medium' }, name)));
    file.addEventListener('change', () => void this.loadFile(file, difficulty.value as DifficultyName));

    this.show(this.levels,
      h('header', {}, h('h2', {}, 'Choose a level'), ...(this.actions.hasGame() ? [this.closeButton(this.levels)] : [])),
      h('div', { class: 'levels' }, ...LEVELS.map((level, i) => this.levelButton(level, `${i + 1}. `)),
        ...storage.ownLevels.map((level) => h('div', { class: 'own' }, this.levelButton(level, ''),
          h('button', { 'aria-label': `Remove ${level.name}`, click: () => { storage.removeLevel(level.id); this.openLevels(); } }, 'Remove')))),
      h('h3', {}, 'Your own timetable'),
      h('p', {}, 'Choose a CSV file with the columns number, name, type, from, to, arrive, depart, track. It stays in this browser.'),
      ...(problems.length ? [h('ul', { class: 'problems', role: 'alert' }, ...problems.slice(0, 12).map((text) => h('li', {}, text)))] : []),
      h('footer', {}, difficulty, h('label', { class: 'file' }, 'Load a timetable', file), h('span', { class: 'grow' }),
        h('button', { click: () => { this.openHelp(); } }, 'How to play')));
  }

  openTimetable(sim: Simulation): void {
    const trains = [...sim.trains].sort((a, b) => plannedTime(a) - plannedTime(b));
    this.show(this.timetable,
      h('header', {}, h('h2', {}, 'Timetable'), this.closeButton(this.timetable)),
      h('div', { class: 'scroll', tabindex: 0 }, trainTable(sim, trains)));
  }

  openResult(sim: Simulation, level: Level, outcome: Outcome): void {
    const won = outcome.kind === 'complete';
    const record = won && storage.recordScore(level.id, sim.score);
    const onTime = sim.trains.filter((t) => t.finished && t.minutesLate < ON_TIME_MINUTES).length;
    const worst = sim.trains.filter((t) => t.minutesLate > 0).sort((a, b) => b.minutesLate - a.minutesLate).slice(0, 3);
    const next = LEVELS[LEVELS.findIndex((candidate) => candidate.id === level.id) + 1];

    const title = { complete: 'Shift complete', dismissed: 'You lost the shift', crash: 'Trains crashed' }[outcome.kind];
    const story = outcome.kind === 'crash'
      ? `${outcome.trains[0]} and ${outcome.trains[1]} hit each other. The station is closed.`
      : won ? `${onTime} of ${sim.trains.length} trains were on time.` : 'Too many delays. You have no points left.';
    this.show(this.result,
      h('h2', {}, title),
      ...(won ? [h('p', { class: 'stars' }, `${starsFor(sim.score)}  ${sim.score} points${record ? ' (new best)' : ''}`)] : []),
      h('p', {}, story),
      ...(worst.length ? [h('p', {}, `Longest delays: ${worst.map((t) => `${t.service.name} ${t.minutesLate} min`).join(', ')}.`)] : []),
      h('footer', {},
        h('button', { click: () => { this.result.close(); this.openLevels(); } }, 'Levels'),
        h('button', { class: won && next ? '' : 'main', click: () => { this.result.close(); this.actions.restart(); } }, won ? 'Play again' : 'Restart'),
        ...(won && next ? [h('button', { class: 'main', click: () => { this.result.close(); this.actions.play(next); } }, 'Next level')] : [])));
  }

  private levelButton(level: Level, prefix: string): HTMLButtonElement {
    const best = storage.best(level.id);
    return h('button', { class: 'level', click: () => { this.levels.close(); this.actions.play(level); } },
      h('strong', {}, prefix + level.name), h('span', { class: 'stars' }, best === undefined ? level.difficulty : `${starsFor(best)} ${best}`),
      h('span', { class: 'about' }, level.description));
  }

  private async loadFile(input: HTMLInputElement, difficulty: DifficultyName): Promise<void> {
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) return this.openLevels(['The file is too big for a timetable.']);
    try {
      const csv = await file.text();
      const trains = parseTimetable(csv).length;
      const name = file.name.replace(/\.[^.]*$/, '').slice(0, 40) || 'My timetable';
      storage.addLevel({ id: `own-${Date.now()}`, name, description: `Your timetable, ${trains} trains, ${difficulty}.`, difficulty, csv });
      this.openLevels();
    } catch (error) {
      this.openLevels(error instanceof TimetableError ? error.problems : ['The file could not be read.']);
    }
  }

  private closeButton(dialog: HTMLDialogElement): HTMLButtonElement {
    return h('button', { click: () => dialog.close() }, 'Close');
  }

  private show(dialog: HTMLDialogElement, ...content: Node[]): void {
    for (const other of [this.help, this.levels, this.timetable, this.result]) if (other !== dialog && other.open && dialog === this.help) other.close();
    dialog.replaceChildren(...content);
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }
}
