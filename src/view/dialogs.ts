import { BADGES, type Badge } from '../app/badges';
import { endlessAt, LEVELS, levelsAt, stationOf, type Level } from '../app/levels';
import { isOpen } from '../app/progress';
import { completed, type Result } from '../app/results';
import { goalOf } from '../app/shift';
import { storage, type SoundGroup } from '../app/storage';
import { DIFFICULTIES, type DifficultyName } from '../core/difficulty';
import { goalText, parseGoal } from '../core/goals';
import { START_SCORE, type Simulation } from '../core/simulation';
import { PUNE, STATIONS, type Station } from '../core/stations';
import { parseTimetable, TimetableError } from '../core/timetable';
import type { Outcome } from '../core/types';
import puneSmall from '../ground/small/pune.webp';
import ratnagiriSmall from '../ground/small/ratnagiri.webp';
import { byId, h } from './dom';
import { knowMore } from './knowMore';
import { CAUSE_TEXT, TIP_TEXT } from './resultText';
import { canVibrate } from './vibration';
import { plannedTime, trainTable } from './trainText';

const MAX_FILE_BYTES = 100_000;

const ABOUT: Record<Station['id'], { picture: string; text: string }> = {
  pune: { picture: puneSmall, text: '5 platforms, 8 tracks. A line for each direction.' },
  ratnagiri: { picture: ratnagiriSmall, text: '4 platforms, 9 tracks. One line for both directions.' },
};

const MOST_STARS = 3;

/** Such as ★★☆, and ★★☆ +★ once the goal is met. */
const starText = (stars: number, goalMet: boolean): string => '★'.repeat(stars) + '☆'.repeat(MOST_STARS - stars) + (goalMet ? ' +★' : '');

interface Page {
  title: string;
  keys: string[];
  text: string[];
}

const HELP: Page[] = [
  { title: 'You are the station manager', keys: [], text: [
    'Trains come from the left and from the right. Give each train a track, then send it on its way.',
    'Every minute of delay you cause costs points. At zero points the shift is over.',
    'A train less than 2 minutes late is on time and earns a bonus. The bonus grows with every train on time in a row.',
    'Complete a level for up to three stars. Meet its goal for one more.'] },
  { title: 'Bring a train in', keys: ['A', '1'], text: [
    'Press the junction where the train is, then a track. A is on the left, B on the right.',
    'Trains that stop need a track beside a platform. The top corners list the next trains, each with its time and planned track. Red means it is waiting for you.'] },
  { title: 'Send a train out', keys: ['Ask Line Clear', '1', 'B'], text: [
    'First ask the next station for Line Clear. When it is green, press the track, then the junction the train leaves by. Each Line Clear is for one train.',
    'Line busy means your last train is still ahead. Not clear means the next station needs time; that wait costs no points. Both turn green after the countdown.',
    'The bottom corners list the next trains to leave. Green there, or on a track button, means the train is ready. Trains that end here go to the yard by B, with no Line Clear.'] },
  { title: 'Pass a train through', keys: ['A', '6', 'B'], text: [
    'Non-stop trains use a track without a platform, such as 2. Get Line Clear, then press all three buttons without a long pause.',
    'Goods trains can also run through, or wait on such a track.'] },
  { title: 'Ratnagiri: one line for both ways', keys: [], text: [
    'Here trains to Goa and trains from Goa share one line, and so do trains to and from Mumbai. They can pass each other only in your station.',
    'While you have Line Clear, the next station holds its train back. Press the green button again to give the line back.',
    'While a train is coming in, you cannot send one out on that side. So choose: who goes first?'] },
  { title: 'Trains can crash', keys: [], text: [
    'A red track button means the track is taken. If a message says DANGER, two trains may meet. If they touch, you lose.',
    'Tap the white route line to cancel it while the train can still stop.',
    'Best practice at Pune: tracks 1 to 4 for Daund trains, 5 to 8 for Mumbai trains. Then two trains can use a junction together.'] },
];

interface Actions {
  play(level: Level): void;
  restart(): void;
  /** A shift is under way. */
  playing(): boolean;
  setSound(on: boolean): void;
  setVolume(group: SoundGroup, volume: number): void;
  setVibration(on: boolean): void;
  /** Play a short piece, so the player hears the new loudness. */
  tryOut(group: SoundGroup): void;
}

const idsAt = (station: Station) => levelsAt(station).map((level) => level.id);
const levelOpen = (level: Level) => isOpen(idsAt(stationOf(level)), level.id, completed);
const countDone = (station: Station) => `${idsAt(station).filter(completed).length} of ${idsAt(station).length} completed`;

const badgeItem = ({ name, about }: Badge, earned: boolean) =>
  h('li', { class: earned ? 'earned' : '' }, h('strong', {}, `${earned ? '★' : '☆'} ${name}`), h('span', {}, about),
    ...(earned ? [h('span', { class: 'hidden-text' }, 'Earned')] : []));

/** All pop-ups. The game stands still while one is open. */
export class Dialogs {
  private readonly start = byId<HTMLDialogElement>('start');
  private readonly settings = byId<HTMLDialogElement>('settings');
  private readonly more = byId<HTMLDialogElement>('more');
  private readonly help = byId<HTMLDialogElement>('help');
  private readonly levels = byId<HTMLDialogElement>('levels');
  private readonly timetable = byId<HTMLDialogElement>('timetable');
  private readonly result = byId<HTMLDialogElement>('result');
  private readonly badges = byId<HTMLDialogElement>('badges');

  private readonly stations = byId<HTMLDialogElement>('stations');
  private readonly all = [this.start, this.stations, this.help, this.levels, this.timetable, this.result, this.settings, this.more, this.badges];
  /** The station whose levels are shown. */
  private station = PUNE;
  /** The level a new player goes to once the first help is closed. */
  private playAfterHelp: Level | null = null;

  constructor(private readonly actions: Actions) {
    // Escape must not leave the player looking at an empty station.
    this.start.addEventListener('cancel', (event) => { if (!actions.playing()) event.preventDefault(); });
    this.result.addEventListener('cancel', (event) => event.preventDefault());
    for (const dialog of [this.stations, this.levels]) dialog.addEventListener('close', () => { if (!actions.playing() && !this.open) this.openStart(); });
    this.help.addEventListener('close', () => {
      const level = this.playAfterHelp;
      this.playAfterHelp = null;
      if (level) this.play(level);
    });
  }

  get open(): boolean {
    return this.all.some((dialog) => dialog.open);
  }

  openStart(): void {
    const playing = this.actions.playing();
    this.show(this.start,
      h('div', { class: 'title' }, h('h1', {}, 'Indian Station Manager'), h('p', {}, 'पुणे  ·  रत्नागिरी'),
        h('p', {}, 'Bring the trains in. Send them out. Do not let them meet.')),
      h('div', { class: 'menu' },
        ...(playing ? [h('button', { class: 'main big', click: () => this.start.close() }, 'Continue shift')] : []),
        h('button', { class: playing ? 'across' : 'main big', click: () => this.openStations() }, playing ? 'Change station' : 'Play',
          h('small', {}, `${STATIONS.length} stations, ${LEVELS.length} levels`)),
        h('button', { class: 'across endless', click: () => this.openStations('endless') }, 'Endless', h('small', {}, 'Trains come faster and faster')),
        h('button', { click: () => this.openHelp() }, 'How to play'),
        h('button', { click: () => this.openBadges() }, `Badges ${BADGES.filter(({ id }) => storage.hasBadge(id)).length} of ${BADGES.length}`),
        h('button', { click: () => this.openSettings() }, 'Settings'),
        h('button', { click: () => this.openMore() }, 'Know more'),
        h('button', { class: 'across', disabled: true }, 'Station editor', h('small', {}, 'Coming soon'))));
    // Not on a button, so no focus ring greets the player.
    this.start.focus();
  }

  /** For the levels, a station leads to its list. Endless mode starts at once. */
  openStations(mode: 'levels' | 'endless' = 'levels'): void {
    const endless = mode === 'endless';
    const open = (station: Station) => {
      if (endless) return this.choose(endlessAt(station));
      this.station = station;
      this.openLevels();
      this.stations.close();
    };
    const record = (station: Station) => {
      const best = storage.best(endlessAt(station).id);
      return best === undefined ? 'No record yet' : `Best: ${best} trains`;
    };
    this.show(this.stations,
      h('header', {}, h('h2', {}, endless ? 'Endless: choose a station' : 'Choose a station'),
        h('button', { click: () => { this.openStart(); this.stations.close(); } }, 'Start screen'), this.closeButton(this.stations)),
      h('div', { class: 'stations' }, ...STATIONS.map((station) =>
        h('button', { class: 'station', click: () => open(station) },
          h('img', { src: ABOUT[station.id].picture, alt: '', width: 640, height: 260 }),
          h('strong', {}, station.name), h('span', { class: 'stars' }, endless ? record(station) : countDone(station)),
          h('span', { class: 'about' }, ABOUT[station.id].text)))));
  }

  openSettings(): void {
    const { actions } = this;
    const slider = (group: SoundGroup, label: string) => {
      const input = h('input', { type: 'range', min: 0, max: 100, step: 5, value: Math.round(storage.volume(group) * 100), id: `volume-${group}`, disabled: !storage.sound });
      input.addEventListener('input', () => actions.setVolume(group, Number(input.value) / 100));
      input.addEventListener('change', () => actions.tryOut(group));
      return h('div', { class: 'setting' }, h('label', { for: input.id }, label), input);
    };
    const toggle = (id: string, label: string, on: boolean, set: (on: boolean) => void) => h('div', { class: 'setting' },
      h('span', { id: `${id}-label` }, label),
      h('button', { role: 'switch', 'aria-checked': String(on), 'aria-labelledby': `${id}-label`, id, click: () => {
        set(!on);
        this.openSettings();
        byId(id).focus();
      } }, on ? 'On' : 'Off'));
    this.show(this.settings,
      h('header', {}, h('h2', {}, 'Settings'), this.closeButton(this.settings)),
      toggle('sound', 'Sound', storage.sound, actions.setSound),
      slider('trains', 'Trains: horns, bells, wheels'),
      slider('station', 'Station: announcements, crowd'),
      ...(canVibrate() ? [toggle('vibration', 'Vibration: DANGER, waiting trains', storage.vibration, actions.setVibration)] : []));
  }

  openBadges(): void {
    const groups = [...new Set(BADGES.map((badge) => badge.group))];
    this.show(this.badges,
      h('header', {}, h('h2', {}, 'Badges'), this.closeButton(this.badges)),
      h('div', { class: 'scroll', tabindex: 0 }, ...groups.flatMap((group) => [
        h('h3', {}, group),
        h('ul', { class: 'badges' }, ...BADGES.filter((badge) => badge.group === group).map((badge) => badgeItem(badge, storage.hasBadge(badge.id)))),
      ])));
  }

  openMore(): void {
    this.show(this.more,
      h('header', {}, h('h2', {}, 'Know more'), this.closeButton(this.more)),
      h('div', { class: 'scroll', tabindex: 0 }, ...knowMore(() => { this.more.close(); this.help.close(); this.openStations(); })));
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
        h('button', { click: () => this.openMore() }, 'Know more'),
        ...(index ? [h('button', { click: () => this.openHelp(index - 1) }, 'Back')] : [h('button', { click: () => this.help.close() }, 'Skip')]),
        h('button', { class: 'main', click: () => (last ? this.help.close() : this.openHelp(index + 1)) }, last ? 'Got it' : 'Next')));
  }

  /** The levels of the station in play, or of the one just chosen. */
  openLevels(problems: string[] = []): void {
    const { station } = this;
    const file = h('input', { type: 'file', accept: '.csv,text/csv,text/plain', id: 'own-file' });
    const difficulty = h('select', { id: 'own-difficulty', 'aria-label': 'Difficulty' },
      ...Object.keys(DIFFICULTIES).map((name) => h('option', { value: name, selected: name === 'medium' }, name)));
    file.addEventListener('change', () => void this.loadFile(file, difficulty.value as DifficultyName));

    this.show(this.levels,
      h('header', {}, h('h2', {}, station.name),
        h('button', { click: () => { this.openStations(); this.levels.close(); } }, 'Stations'), this.closeButton(this.levels)),
      h('p', {}, `Complete a level to open the next one. ${countDone(station)}.`),
      h('div', { class: 'levels' }, ...levelsAt(station).map((level, i) => this.levelButton(level, `${i + 1}. `)),
        ...storage.ownLevels.filter((level) => stationOf(level) === station).map((level) => h('div', { class: 'own' }, this.levelButton(level, ''),
          h('button', { 'aria-label': `Remove ${level.name}`, click: () => { storage.removeLevel(level.id); this.openLevels(); } }, 'Remove')))),
      h('h3', {}, `Your own timetable for ${station.name}`),
      h('p', {}, 'Choose a CSV file with the columns number, name, type, from, to, arrive, depart, track. It stays in this browser.'),
      ...(problems.length ? [h('ul', { class: 'problems', role: 'alert' }, ...problems.slice(0, 12).map((text) => h('li', {}, text)))] : []),
      h('footer', {}, difficulty, h('label', { class: 'file' }, 'Load a timetable', file), h('span', { class: 'grow' }),
        h('button', { click: () => { this.openHelp(); } }, 'How to play')));
  }

  openTimetable(sim: Simulation, goal: string | null): void {
    // An endless shift would make the list endless too.
    const trains = sim.trains.filter((t) => sim.endsAt !== Infinity || t.state !== 'gone').sort((a, b) => plannedTime(a) - plannedTime(b));
    this.show(this.timetable,
      h('header', {}, h('h2', {}, 'Timetable'), this.closeButton(this.timetable)),
      ...(goal ? [h('p', { class: 'goal' }, `Goal: ${goal}.`)] : []),
      h('div', { class: 'scroll', tabindex: 0 }, trainTable(sim, trains)));
  }

  openResult(sim: Simulation, level: Level, outcome: Outcome, { won, record, stars, goal, badges, report, next }: Result): void {
    const onTime = sim.trains.filter((t) => t.finished && t.onTime).length;
    const worst = sim.trains.filter((t) => t.minutesLate > 0).sort((a, b) => b.minutesLate - a.minutesLate).slice(0, 3);
    const best = record ? ' (new best)' : '';

    const title = { complete: 'Shift complete', dismissed: level.endless ? 'The endless shift is over' : 'You lost the shift', crash: 'Trains crashed' }[outcome.kind];
    const story = outcome.kind === 'crash'
      ? `${outcome.trains[0]} and ${outcome.trains[1]} hit each other. The station is closed.`
      : level.endless && !sim.handled ? 'No train was sent on its way.'
      : won || level.endless ? `${onTime} of ${won ? sim.trains.length : sim.handled} trains were on time.` : 'Too many delays. You have no points left.';
    const row = (name: string, points: number) => h('tr', {}, h('td', {}, name), h('td', {}, points > 0 ? `+${points}` : `−${-points}`));
    this.show(this.result,
      h('h2', {}, title),
      ...(level.endless ? [h('p', { class: 'stars' }, `${sim.handled} trains handled${best}`)] : []),
      ...(won ? [h('p', { class: 'stars' }, `${starText(stars, goal?.met ?? false)}  ${sim.score} points${best}`)] : []),
      h('p', {}, story),
      ...(goal && outcome.kind !== 'crash' ? [h('p', { class: goal.met ? 'goal met' : 'goal' }, `${goal.met ? 'Goal met' : 'Goal missed'}: ${goal.text}.`)] : []),
      ...badges.map((badge) => h('p', { class: 'new-badge' }, h('strong', {}, `New badge: ${badge.name}`), ` ${badge.about}`)),
      ...(next?.opened ? [h('p', { class: 'opened' }, `You opened level ${next.place}: ${next.level.name}.`)] : []),
      h('table', { class: 'points' }, h('tbody', {},
        row('Start', START_SCORE),
        ...(sim.bonus ? [row(`On-time bonus, best streak ${sim.bestStreak}`, sim.bonus)] : []),
        ...report.losses.map(({ cause, points }) => row(CAUSE_TEXT[cause], -points)))),
      ...(worst.length ? [h('p', {}, `Longest delays: ${worst.map((t) => `${t.service.name} ${t.minutesLate} min`).join(', ')}.`)] : []),
      h('p', { class: 'tip' }, h('strong', {}, 'Tip: '), TIP_TEXT[report.tip]),
      h('footer', {},
        level.endless
          ? h('button', { click: () => { this.result.close(); this.openStations('endless'); } }, 'Stations')
          : h('button', { click: () => { this.result.close(); this.openLevels(); } }, 'Levels'),
        h('button', { class: won && next ? '' : 'main', click: () => { this.result.close(); this.actions.restart(); } }, won || level.endless ? 'Play again' : 'Restart'),
        ...(won && next ? [h('button', { class: 'main', click: () => { this.result.close(); this.play(next.level); } }, 'Next level')] : [])));
  }

  private levelButton(level: Level, prefix: string): HTMLButtonElement {
    const best = storage.best(level.id);
    const open = levelOpen(level);
    const about = open ? level.description : `Complete level ${idsAt(stationOf(level)).indexOf(level.id)} to open this one.`;
    const goal = open && goalOf(level);
    return h('button', { class: `level${open ? '' : ' locked'}`, disabled: !open, click: () => this.choose(level) },
      h('strong', {}, prefix + level.name),
      h('span', { class: 'stars' }, !open ? 'Locked' : best === undefined ? level.difficulty : `${starText(storage.stars(level.id), storage.goalMet(level.id))} ${best}`),
      h('span', { class: 'about' }, about),
      ...(goal ? [h('span', { class: 'about goal' }, `Goal: ${goalText(goal, parseTimetable(level.csv, stationOf(level)))}`)] : []));
  }

  private async loadFile(input: HTMLInputElement, difficulty: DifficultyName): Promise<void> {
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) return this.openLevels(['The file is too big for a timetable.']);
    try {
      const csv = await file.text();
      const services = parseTimetable(csv, this.station);
      parseGoal(csv, services);
      const trains = services.length;
      const name = file.name.replace(/\.[^.]*$/, '').slice(0, 40) || 'My timetable';
      storage.addLevel({ id: `own-${Date.now()}`, station: this.station.id, name, description: `Your timetable, ${trains} trains, ${difficulty}.`, difficulty, csv });
      this.openLevels();
    } catch (error) {
      this.openLevels(error instanceof TimetableError ? error.problems : ['The file could not be read.']);
    }
  }

  /** A new player reads the help first. */
  private choose(level: Level): void {
    if (storage.seenHelp) return this.play(level);
    this.playAfterHelp = level;
    this.openHelp();
  }

  private play(level: Level): void {
    this.station = stationOf(level);
    this.actions.play(level);
    for (const dialog of this.all) dialog.close();
  }

  private closeButton(dialog: HTMLDialogElement): HTMLButtonElement {
    return h('button', { click: () => dialog.close() }, 'Close');
  }

  private show(dialog: HTMLDialogElement, ...content: Node[]): void {
    dialog.replaceChildren(...content);
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }
}
