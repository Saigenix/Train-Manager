import { expect, test } from 'vitest';
import painted from '../tools/tracks.json';
import { LEVELS, lookOf } from '../src/app/levels';
import { routeGeometry, TRACKS } from '../src/core/layout';

test('the ground pictures are painted from the same curves the trains run on', () => {
  const real = TRACKS.flatMap(({ id }) => (['E', 'W'] as const).map((direction) =>
    routeGeometry(id, direction).points.map(({ x, y }) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10])));
  expect(painted).toEqual(real);
});

test('a level uses the look it names, and a player timetable gets one from its difficulty', () => {
  expect(LEVELS.map(lookOf)).toEqual(['dry', 'dry', 'monsoon', 'evening', 'evening']);
  expect(lookOf({ ...LEVELS[0], look: undefined, difficulty: 'hard' })).toBe('evening');
});
