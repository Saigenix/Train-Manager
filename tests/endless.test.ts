import { describe, expect, test } from 'vitest';
import { endlessAt, levelsAt } from '../src/app/levels';
import { newShift } from '../src/app/shift';
import { EndlessFeed } from '../src/core/endless';
import { createRandom } from '../src/core/random';
import { STATIONS } from '../src/core/stations';
import { parseTimetable } from '../src/core/timetable';
import { playCarefully } from './helpers/scriptedStationMaster';

describe.each(STATIONS)('endless mode at $name', (station) => {
  const pool = levelsAt(station).flatMap((level) => parseTimetable(level.csv, station));

  test('takes every train from the timetables, and they come faster and faster', () => {
    const feed = new EndlessFeed(pool, 6 * 60, createRandom(1), station);
    const trains = feed.upTo(16 * 3600);
    const known = new Set(pool.map((s) => `${s.number} ${s.name} ${s.type} ${s.from} ${s.to}`));
    expect(trains.every((s) => known.has(`${s.number} ${s.name} ${s.type} ${s.from} ${s.to}`))).toBe(true);
    const times = trains.map((s) => s.arrive ?? s.depart! - 25 * 60);
    const span = (from: number) => times[from + 20] - times[from];
    expect(span(40)).toBeLessThan(span(0) / 2);
    expect(feed.upTo(16 * 3600)).toEqual([]);
  });

  test.each([1, 2, 3])('careful play gets far, then loses by delay and never by a crash (%i)', (seed) => {
    const sim = newShift(endlessAt(station), seed);
    playCarefully(sim, 20);
    expect(sim.outcome).toEqual({ kind: 'dismissed' });
    expect(sim.handled).toBeGreaterThan(20);
  }, 60_000);

  test('doing nothing ends it soon', () => {
    const sim = newShift(endlessAt(station), 1);
    while (!sim.outcome) sim.step(1);
    expect(sim.trains.length).toBeLessThan(60);
  });
});
