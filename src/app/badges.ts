import type { Simulation } from '../core/simulation';
import { STATIONS } from '../core/stations';
import { levelsAt, stationOf, type Level } from './levels';

/** All that a badge may ask about a shift that has just ended. */
export interface EndedShift {
  level: Level;
  sim: Simulation;
  goalMet: boolean;
  /** Whether a level has been completed, now or before. */
  completed(id: string): boolean;
}

export interface Badge {
  /** Saved in the player's browser, so it must never change. */
  id: string;
  name: string;
  about: string;
  /** The heading it stands under. */
  group: string;
  earned(shift: EndedShift): boolean;
}

const won = ({ sim }: EndedShift) => sim.outcome?.kind === 'complete';
const allOnTime = (shift: EndedShift) => won(shift) && shift.sim.trains.every((train) => train.finished && train.onTime);

const GENERAL: Omit<Badge, 'group'>[] = [
  { id: 'first-shift', name: 'First Shift', about: 'Complete a level.', earned: won },
  { id: 'goal', name: 'Goal Getter', about: 'Meet the goal of a level.', earned: (shift) => won(shift) && shift.goalMet },
  { id: 'streak-10', name: 'Ten in a Row', about: 'Send 10 trains on time in a row.', earned: ({ sim }) => sim.bestStreak >= 10 },
  { id: 'streak-20', name: 'Twenty in a Row', about: 'Send 20 trains on time in a row.', earned: ({ sim }) => sim.bestStreak >= 20 },
  { id: 'no-delays', name: 'No Delays', about: 'Complete a level without losing a point.', earned: (shift) => won(shift) && shift.sim.lost === 0 },
  { id: 'hard-day', name: 'Hard Day', about: 'Complete a hard level.', earned: (shift) => won(shift) && shift.level.difficulty === 'hard' },
  ...[25, 50, 100].map((trains) => ({
    id: `endless-${trains}`, name: `Endless ${trains}`, about: `Handle ${trains} trains in one endless shift.`,
    earned: ({ level, sim }: EndedShift) => level.endless === true && sim.handled >= trains,
  })),
];

/** Made from the lists of stations and levels, so new ones get their badges by themselves. */
export const BADGES: Badge[] = [
  ...GENERAL.map((badge) => ({ ...badge, group: 'At any station' })),
  ...STATIONS.flatMap((station): Badge[] => [
    {
      id: `station-${station.id}`, name: `${station.name} Station Master`, about: `Complete every level at ${station.name}.`, group: station.name,
      earned: ({ level, completed }) => stationOf(level) === station && levelsAt(station).every(({ id }) => completed(id)),
    },
    ...levelsAt(station).map((level): Badge => ({
      id: `perfect-${level.id}`, name: `Perfect ${level.name}`, about: `Complete ${level.name} with every train on time.`, group: station.name,
      earned: (shift) => shift.level.id === level.id && allOnTime(shift),
    })),
  ]),
];
