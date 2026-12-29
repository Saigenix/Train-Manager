import type { DifficultyName } from '../core/difficulty';
import { stationById, type Station } from '../core/stations';
import list from '../../levels/levels.json';

/** How the station looks. Each one is a picture in src/ground. */
export type Look = 'dry' | 'monsoon' | 'evening';

export interface Level {
  /** Scores are saved under this, so it must never change. */
  id: string;
  /** Timetables that players saved before there were two stations have none. */
  station?: Station['id'];
  name: string;
  description: string;
  difficulty: DifficultyName;
  look?: Look;
  csv: string;
  /** Trains without end, from all timetables of the station. Such a level has no `csv` of its own. */
  endless?: boolean;
}

const files = import.meta.glob('../../levels/timetables/*/*.csv', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

/** The levels in levels/levels.json, in order, each with its timetable. */
export const LEVELS: Level[] = Object.entries(list).flatMap(([station, levels]) => levels.map(({ timetable, ...level }) => {
  const csv = files[`../../levels/timetables/${station}/${timetable}`];
  if (csv === undefined) throw new Error(`levels.json: no file levels/timetables/${station}/${timetable}`);
  return { ...level, station: station as Station['id'], difficulty: level.difficulty as DifficultyName, look: level.look as Look, csv };
}));

export const stationOf = (level: Level): Station => stationById(level.station ?? 'pune');
export const levelsAt = (station: Station): Level[] => LEVELS.filter((level) => level.station === station.id);

/** Every station has an endless mode, made from its own levels. */
export const endlessAt = (station: Station): Level => ({
  id: `endless-${station.id}`, station: station.id, name: `Endless ${station.name}`,
  description: 'Trains come faster and faster. How many can you handle?', difficulty: 'medium', look: 'dry', csv: '', endless: true,
});

const LOOK_BY_DIFFICULTY: Record<DifficultyName, Look> = { easy: 'dry', medium: 'monsoon', hard: 'evening' };

/** A player's own timetable names no look, so its difficulty decides. */
export const lookOf = ({ look, difficulty }: Level): Look => look ?? LOOK_BY_DIFFICULTY[difficulty];
