import { expect, test } from 'vitest';
import { LEVELS, levelsAt, stationOf } from '../src/app/levels';
import { DIFFICULTIES } from '../src/core/difficulty';
import { createRandom } from '../src/core/random';
import { Simulation } from '../src/core/simulation';
import { STATIONS } from '../src/core/stations';
import { parseTimetable } from '../src/core/timetable';
import { playCarefully } from './helpers/scriptedStationMaster';

// Different numbers make different trains late.
const SEEDS = [1, 2, 3, 4, 5];

test.each(LEVELS)('careful play completes "$name" at $station without a crash', (level) => {
  const station = stationOf(level);
  for (const seed of SEEDS) {
    const sim = new Simulation(parseTimetable(level.csv, station), DIFFICULTIES[level.difficulty], createRandom(seed), station);
    playCarefully(sim);
    expect(sim.outcome).toEqual({ kind: 'complete' });
    expect(sim.trains.every((train) => train.finished)).toBe(true);
  }
});

test('doing nothing loses the first level points but the shift still ends', () => {
  const sim = new Simulation(parseTimetable(LEVELS[0].csv), DIFFICULTIES.easy, createRandom(1));
  while (!sim.outcome) sim.step(1);
  expect(sim.score).toBeLessThan(500);
});

test('each station has ten levels, and scores saved before there were two stations still count', () => {
  for (const station of STATIONS) expect(levelsAt(station)).toHaveLength(10);
  const ids = LEVELS.map((level) => level.id);
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids).toEqual(expect.arrayContaining(['01-first-day.csv', '02-morning-locals.csv', '03-goods-and-expresses.csv', '04-evening-shift.csv', '05-festival-rush.csv']));
});
