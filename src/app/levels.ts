import type { DifficultyName } from '../core/difficulty';
import list from '../../levels/levels.json';

export interface Level {
  id: string;
  name: string;
  description: string;
  difficulty: DifficultyName;
  csv: string;
}

const files = import.meta.glob('../../levels/timetables/*.csv', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

/** The levels in levels/levels.json, in order, each with its timetable. */
export const LEVELS: Level[] = list.levels.map(({ timetable, ...level }) => {
  const csv = files[`../../levels/timetables/${timetable}`];
  if (csv === undefined) throw new Error(`levels.json: no file levels/timetables/${timetable}`);
  return { ...level, id: timetable, difficulty: level.difficulty as DifficultyName, csv };
});
