import { LEVELS } from '../app/levels';
import { h } from './dom';

const REPO = 'https://github.com/Saigenix/Train-Manager';
const GUIDE = `${REPO}/blob/main/levels/HOW_TO_ADD_TIMETABLES.md`;

const link = (href: string, text: string) => h('a', { href, target: '_blank', rel: 'noopener' }, text);
const list = (...items: (string | Node)[][]) => h('ul', {}, ...items.map((item) => h('li', {}, ...item)));

const COLUMNS: [string, string][] = [
  ['number', 'Any number or code. Use each one only once.'],
  ['name', 'The name of the train.'],
  ['type', 'express, passenger or goods'],
  ['from, to', 'At Pune: Mumbai or Daund, and PUNE if the train starts or ends here. At Ratnagiri: Mumbai or Goa, and RATNAGIRI.'],
  ['arrive, depart', 'Times such as 17:05. Leave arrive empty if it starts here, and depart empty if it ends here.'],
  ['track', 'The planned track: 1 to 8 at Pune, 1 to 9 at Ratnagiri.'],
];

/** What the "Know more" pop-up says. */
export function knowMore(openStations: () => void): Node[] {
  const example = `data:text/csv;charset=utf-8,${encodeURIComponent(LEVELS[0].csv)}`;
  return [
    h('h3', {}, 'Make your own level'),
    h('p', {}, 'A level is a timetable: a simple table with one train on each line. You need no code.'),
    h('ol', {},
      h('li', {}, h('a', { href: example, download: 'my-timetable.csv' }, 'Download the example timetable'), '. It is the first level.'),
      h('li', {}, 'Open it in Excel, Google Sheets or any text editor. Change the trains, and save it as CSV.'),
      h('li', {}, 'Choose a station to open its levels. Then choose easy, medium or hard, and press Load a timetable.')),
    h('p', {}, 'If something is wrong, the game tells you the line and the problem. Your level stays in this browser and is never locked.'),
    h('table', { class: 'columns' }, h('tbody', {}, ...COLUMNS.map(([name, about]) => h('tr', {}, h('th', {}, name), h('td', {}, about))))),
    h('p', {}, 'For a non-stop train, write the same time in arrive and depart. Trains that stop need a platform: track 1, 3, 4, 5 or 8 at Pune, and 1, 3, 4 or 6 at Ratnagiri. Goods trains do not.'),
    h('p', {}, 'To give your level a goal for an extra star, add a line such as “# goal: on time 12124”, “# goal: streak 5” or “# goal: no danger”.'),
    h('p', {}, h('button', { click: openStations }, 'Choose a station'), ' ', link(GUIDE, 'Read the full guide')),

    h('h3', {}, 'Coming soon: station editor'),
    h('p', {}, 'Draw your own station, with your own tracks and platforms, and play it. It is not ready yet.'),

    h('h3', {}, 'About the project'),
    h('p', {}, 'All the code is on GitHub, and anyone can read it: ', link(REPO, 'Saigenix/Train-Manager'), '.'),
    list(
      ['levels: the timetables, and the list of levels'],
      ['src/core: the rules of the railway'],
      ['src/view: the picture, the buttons and the sounds'],
      [link(`${REPO}/blob/main/SOUL.md`, 'SOUL.md'), ': what the game is, and how it is built'],
      [link(`${REPO}/issues`, 'Issues'), ': report a problem, or share a level or an idea']),
    h('p', {}, 'To add a level for everyone, put your file in levels/timetables, add it to levels/levels.json, and open a pull request.'),

    h('h3', {}, 'Real and made up'),
    h('p', {}, 'Known trains use published or approximate times, which may be out of date. Ratnagiri has four platforms and nine tracks here; the real one has three and six. Trains numbered 90xxx, 91xxx, L-, P- and G- are made up. This is a game, not a travel guide.'),
    h('p', {}, 'Sounds are real recordings from Indian stations, by arundasstp (CC BY 4.0), egovind and TRP on freesound.org.'),
  ];
}
