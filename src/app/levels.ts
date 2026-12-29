import type { DifficultyName } from '../core/difficulty';
import list from '../../levels/levels.json';

/** How the station looks. Each one is a picture in src/ground. */
export type Look = 'dry' | 'monsoon' | 'evening';

export interface Level {
  id: string;
  name: string;
  description: string;
  difficulty: DifficultyName;
  look?: Look;
  csv: string;
}

const files = import.meta.glob('../../levels/timetables/*.csv', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

/** The levels in levels/levels.json, in order, each with its timetable. */
export const LEVELS: Level[] = list.levels.map(({ timetable, ...level }) => {
  const csv = files[`../../levels/timetables/${timetable}`];
  if (csv === undefined) throw new Error(`levels.json: no file levels/timetables/${timetable}`);
  return { ...level, id: timetable, difficulty: level.difficulty as DifficultyName, look: level.look as Look, csv };
});

const LOOK_BY_DIFFICULTY: Record<DifficultyName, Look> = { easy: 'dry', medium: 'monsoon', hard: 'evening' };

/** A player's own timetable names no look, so its difficulty decides. */
export const lookOf = ({ look, difficulty }: Level): Look => look ?? LOOK_BY_DIFFICULTY[difficulty];
