import { TRACKS } from './layout';
import { parseClock } from './time';
import { needsPlatform, type Place, type Service, type TrackId, type TrainType } from './types';

const COLUMNS = ['number', 'name', 'type', 'from', 'to', 'arrive', 'depart', 'track'] as const;
const TYPES: TrainType[] = ['express', 'passenger', 'goods'];
const PLACES: Place[] = ['Mumbai', 'Daund', 'PUNE'];
const MAX_TRAINS = 100;
const MAX_NAME = 40;

export class TimetableError extends Error {
  constructor(readonly problems: string[]) {
    super(problems.join('\n'));
    this.name = 'TimetableError';
  }
}

/** Reads a timetable file. Throws a TimetableError that lists every problem found. */
export function parseTimetable(text: string): Service[] {
  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r\n|\n|\r/)
    .map((content, index) => ({ content: content.trim(), lineNumber: index + 1 }))
    .filter(({ content }) => content.replace(/[,;\s]/g, '') !== '' && !content.startsWith('#'));

  const header = lines.shift();
  if (!header) throw new TimetableError(['The file is empty.']);
  const separator = header.content.includes(';') ? ';' : ',';
  const names = splitLine(header.content, separator).map((name) => name.toLowerCase());
  const missing = COLUMNS.filter((column) => !names.includes(column));
  if (missing.length) {
    throw new TimetableError([`Line ${header.lineNumber}: missing column ${missing.join(', ')}.`]);
  }
  if (!lines.length) throw new TimetableError(['The file has no trains.']);
  if (lines.length > MAX_TRAINS) throw new TimetableError([`The file has more than ${MAX_TRAINS} trains.`]);

  const problems: string[] = [];
  const services: Service[] = [];
  const seen = new Set<string>();
  for (const { content, lineNumber } of lines) {
    const values = splitLine(content, separator);
    const cell = (column: (typeof COLUMNS)[number]) => values[names.indexOf(column)] ?? '';
    const result = readService(cell);
    const number = cell('number');
    if (typeof result !== 'string' && seen.has(number)) {
      problems.push(`Line ${lineNumber}: number ${number} is used twice.`);
    } else if (typeof result === 'string') {
      problems.push(`Line ${lineNumber}: ${result}`);
    } else {
      services.push(result);
    }
    seen.add(number);
  }
  if (problems.length) throw new TimetableError(problems);
  return services;
}

/** Returns the train, or a sentence that describes the first problem. */
function readService(cell: (column: (typeof COLUMNS)[number]) => string): Service | string {
  const find = <T extends string>(options: T[], text: string) =>
    options.find((option) => option.toLowerCase() === text.toLowerCase());

  const number = cell('number');
  const name = cell('name');
  if (!number || number.length > 12) return 'number must have 1 to 12 characters.';
  if (!name || name.length > MAX_NAME) return `name must have 1 to ${MAX_NAME} characters.`;
  const type = find(TYPES, cell('type'));
  if (!type) return `type must be ${TYPES.join(', ')}.`;
  const from = find(PLACES, cell('from'));
  const to = find(PLACES, cell('to'));
  if (!from || !to) return `from and to must be ${PLACES.join(', ')}.`;
  if (from === to) return 'from and to must be different.';

  const arrive = parseClock(cell('arrive'));
  const depart = parseClock(cell('depart'));
  if (from === 'PUNE' ? cell('arrive') !== '' : arrive === null) {
    return from === 'PUNE' ? 'arrive must be empty for a train that starts at PUNE.' : 'arrive must be a time such as 17:05.';
  }
  if (to === 'PUNE' ? cell('depart') !== '' : depart === null) {
    return to === 'PUNE' ? 'depart must be empty for a train that ends at PUNE.' : 'depart must be a time such as 17:05.';
  }
  if (arrive !== null && depart !== null && depart < arrive) return 'depart is before arrive.';

  const trackNumber = Number(cell('track'));
  const track = TRACKS.find((candidate) => candidate.id === trackNumber);
  if (!track) return 'track must be a number from 1 to 8.';

  const service: Service = { number, name, type, from, to, arrive, depart, track: trackNumber as TrackId };
  if (needsPlatform(service) && track.platform === null) {
    const platformTracks = TRACKS.filter((t) => t.platform !== null).map((t) => t.id).join(', ');
    return `this train stops, so track ${trackNumber} is wrong: it has no platform. Use ${platformTracks}.`;
  }
  return service;
}

/** Splits one line of CSV. Cells in double quotes may contain the separator. */
function splitLine(line: string, separator: string): string[] {
  const cells: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (quoted && line[i + 1] === '"') {
        cell += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (char === separator && !quoted) {
      cells.push(cell.trim());
      cell = '';
    } else {
      cell += char;
    }
  }
  cells.push(cell.trim());
  return cells;
}
