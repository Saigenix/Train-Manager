import { DIFFICULTIES } from '../core/difficulty';
import { averageGap, ENDLESS_START, EndlessFeed } from '../core/endless';
import { parseGoal, type Goal } from '../core/goals';
import { createRandom } from '../core/random';
import { FEED_AHEAD, Simulation } from '../core/simulation';
import { parseTimetable } from '../core/timetable';
import { levelsAt, stationOf, type Level } from './levels';

/** Makes the shift of a level. The same seed always makes the same one. */
export function newShift(level: Level, seed: number): Simulation {
  const station = stationOf(level);
  const random = createRandom(seed);
  if (!level.endless) return new Simulation(parseTimetable(level.csv, station), DIFFICULTIES[level.difficulty], random, station);
  const timetables = levelsAt(station).map(({ csv }) => parseTimetable(csv, station));
  // The first level of a station shows what an easy pace is there.
  const feed = new EndlessFeed(timetables.flat(), averageGap(timetables[0]), random, station);
  return new Simulation(feed.upTo(ENDLESS_START + FEED_AHEAD), DIFFICULTIES[level.difficulty], random, station, feed);
}

export function goalOf(level: Level): Goal | null {
  if (level.endless) return null;
  try {
    return parseGoal(level.csv, parseTimetable(level.csv, stationOf(level)));
  } catch {
    return null; // A player's timetable from before there were goals may have a comment that looks like one.
  }
}
