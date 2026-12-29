import { expect, test } from 'vitest';
import { LEVELS } from '../src/app/levels';
import { DIFFICULTIES } from '../src/core/difficulty';
import { createRandom } from '../src/core/random';
import { Simulation } from '../src/core/simulation';
import { parseTimetable } from '../src/core/timetable';
import { playCarefully } from './helpers/scriptedStationMaster';

// Different numbers make different trains late.
const SEEDS = [1, 2, 3, 4, 5];

test.each(LEVELS)('careful play completes "$name" without a crash', (level) => {
  for (const seed of SEEDS) {
    const sim = new Simulation(parseTimetable(level.csv), DIFFICULTIES[level.difficulty], createRandom(seed));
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
