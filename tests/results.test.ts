import { expect, test } from 'vitest';
import { BADGES } from '../src/app/badges';
import { levelsAt, LEVELS, stationOf } from '../src/app/levels';
import { starsFor } from '../src/app/progress';
import { settle } from '../src/app/results';
import { goalOf, newShift } from '../src/app/shift';
import { storage } from '../src/app/storage';
import { goalState } from '../src/core/goals';
import { STATIONS } from '../src/core/stations';
import { playCarefully } from './helpers/scriptedStationMaster';

const played = (level: (typeof LEVELS)[number], seed = 1) => {
  const sim = newShift(level, seed);
  playCarefully(sim);
  return sim;
};

test.each(LEVELS)('the goal of "$name" at $station can be met', (level) => {
  const goal = goalOf(level);
  expect(goal).not.toBeNull();
  expect([1, 2, 3, 4, 5].some((seed) => goalState(goal!, played(level, seed)) === 'met')).toBe(true);
});

test('stars come from points lost, so a bonus cannot hide delays', () => {
  expect([0, 100, 101, 300, 301, 2000].map(starsFor)).toEqual([3, 3, 2, 2, 1, 1]);
});

test('a score saved before there were bonuses keeps its stars, and a worse shift takes none away', () => {
  storage.recordScore('old', 950);
  expect(storage.stars('old')).toBe(3);
  storage.recordStars('old', 1);
  storage.recordScore('old', 1200);
  expect(storage.stars('old')).toBe(3);
});

test('a good first shift earns its stars, goal and badges once', () => {
  const [level, second] = levelsAt(STATIONS[1]);
  const result = settle(played(level), level);
  expect(result).toMatchObject({ won: true, record: true, stars: 3, goal: { met: true }, next: { level: second, opened: true } });
  expect(result.badges.map((badge) => badge.id)).toEqual(['first-shift', 'goal', 'no-delays', `perfect-${level.id}`]);
  expect(settle(played(level), level)).toMatchObject({ badges: [], record: false, next: { opened: false } });
});

test('a lost shift gives no stars, goal or level badge', () => {
  const level = LEVELS[1];
  const sim = newShift(level, 1);
  while (!sim.outcome) sim.step(1);
  sim.outcome = { kind: 'dismissed' };
  expect(settle(sim, level)).toMatchObject({ won: false, stars: 0, goal: { met: false }, badges: [] });
});

test('every station and every level has a badge, each with its own id', () => {
  expect(new Set(BADGES.map((badge) => badge.id)).size).toBe(BADGES.length);
  for (const station of STATIONS) expect(BADGES.filter((badge) => badge.group === station.name)).toHaveLength(levelsAt(station).length + 1);
  expect(LEVELS.every((level) => BADGES.some((badge) => badge.id === `perfect-${level.id}` && badge.group === stationOf(level).name))).toBe(true);
});
