import { goalState, goalText } from '../core/goals';
import { reportOf, type Report } from '../core/report';
import type { Simulation } from '../core/simulation';
import { BADGES, type Badge } from './badges';
import { stationOf, levelsAt, type Level } from './levels';
import { starsFor } from './progress';
import { goalOf } from './shift';
import { storage } from './storage';

export interface Result {
  won: boolean;
  /** The best so far, by score or by trains handled. */
  record: boolean;
  /** 0 if the shift was lost. */
  stars: number;
  goal: { text: string; met: boolean } | null;
  badges: Badge[];
  report: Report;
  /** The level after this one, and whether this shift opened it. */
  next: { level: Level; place: number; opened: boolean } | null;
}

export const completed = (id: string): boolean => storage.best(id) !== undefined;

/** Works out what a shift that has ended earned, and saves it. Call it once for each shift. */
export function settle(sim: Simulation, level: Level): Result {
  const won = sim.outcome?.kind === 'complete';
  const first = won && !completed(level.id);
  const stars = won ? starsFor(sim.lost) : 0;
  const goal = goalOf(level);
  const met = won && goal !== null && goalState(goal, sim) === 'met';
  if (won) storage.recordStars(level.id, stars);
  if (met) storage.recordGoal(level.id);
  const record = level.endless ? sim.handled > 0 && storage.recordScore(level.id, sim.handled) : won && storage.recordScore(level.id, sim.score);
  const badges = BADGES.filter((badge) => !storage.hasBadge(badge.id) && badge.earned({ level, sim, goalMet: met, completed }));
  for (const badge of badges) storage.addBadge(badge.id);

  const here = levelsAt(stationOf(level));
  const place = here.indexOf(level);
  const next = place < 0 ? undefined : here[place + 1];
  return {
    won, record, stars, badges, report: reportOf(sim),
    goal: goal && { text: goalText(goal, sim.trains.map((train) => train.service)), met },
    next: next ? { level: next, place: place + 2, opened: first } : null,
  };
}
