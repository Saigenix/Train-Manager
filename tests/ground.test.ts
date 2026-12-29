import { expect, test } from 'vitest';
import painted from '../tools/tracks.json';
import { LEVELS, lookOf } from '../src/app/levels';
import { routeGeometry } from '../src/core/layout';
import { STATIONS } from '../src/core/stations';

test.each(STATIONS)('the pictures of $name are painted from the same curves the trains run on', (station) => {
  const real = station.tracks.flatMap(({ id }) => (['E', 'W'] as const).map((direction) =>
    routeGeometry(station, id, direction).points.map(({ x, y }) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10])));
  expect(painted[station.id]).toEqual(real);
});

test('a level uses the look it names, and a player timetable gets one from its difficulty', () => {
  expect(lookOf({ ...LEVELS[0], look: 'monsoon' })).toBe('monsoon');
  expect(lookOf({ ...LEVELS[0], look: undefined, difficulty: 'hard' })).toBe('evening');
});
