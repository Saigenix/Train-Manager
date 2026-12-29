import { describe, expect, test } from 'vitest';
import { DIFFICULTIES } from '../src/core/difficulty';
import { Simulation } from '../src/core/simulation';
import { parseTimetable } from '../src/core/timetable';

const start = (rows: string[], late = false) =>
  new Simulation(
    parseTimetable(['number,name,type,from,to,arrive,depart,track', ...rows].join('\n')),
    late ? { ...DIFFICULTIES.easy, lateChance: 1, lateMaxMinutes: 5 } : DIFFICULTIES.easy,
    () => 0.5,
  );
const run = (sim: Simulation, minutes: number) => {
  for (let t = 0; t < minutes * 60; t += 0.25) sim.step(0.25);
};
const train = (sim: Simulation, number: string) => sim.trains.find((t) => t.service.number === number)!;

const NON_STOP = '1,Non-stop,express,Mumbai,Daund,17:10,17:10,6';
const STOPPING = '2,Stopping,express,Mumbai,Daund,17:10,17:15,1';

describe('moving trains', () => {
  test('a train waits outside until it gets a track', () => {
    const sim = start([STOPPING]);
    run(sim, 8);
    expect(train(sim, '2').state).toBe('waiting');
    expect(sim.execute({ kind: 'receive', side: 'A', track: 1 }).ok).toBe(true);
    run(sim, 3);
    expect(train(sim, '2').state).toBe('standing');
    expect(train(sim, '2').track).toBe(1);
  });

  test('a non-stop train runs through without stopping and finishes on time', () => {
    const sim = start([NON_STOP]);
    sim.execute({ kind: 'askLineClear', side: 'B' });
    run(sim, 2);
    sim.execute({ kind: 'receive', side: 'A', track: 6 });
    expect(sim.execute({ kind: 'dispatch', track: 6, side: 'B' }).ok).toBe(true);
    run(sim, 5);
    expect(sim.outcome?.kind).toBe('complete');
    expect(sim.score).toBe(1000);
  });

  test('a train cannot leave without Line Clear, or before its time', () => {
    const sim = start([STOPPING]);
    run(sim, 2);
    sim.execute({ kind: 'receive', side: 'A', track: 1 });
    run(sim, 4);
    expect(sim.execute({ kind: 'dispatch', track: 1, side: 'B' }).message).toMatch(/17:15/);
    run(sim, 5);
    expect(sim.execute({ kind: 'dispatch', track: 1, side: 'B' }).message).toMatch(/Line Clear/);
  });

  test('a stopping express is refused a track with no platform', () => {
    const sim = start([STOPPING]);
    run(sim, 3);
    expect(sim.execute({ kind: 'receive', side: 'A', track: 6 })).toMatchObject({ ok: false });
  });
});

describe('crashes', () => {
  test('sending a train to an occupied track warns, then loses the game', () => {
    const sim = start([STOPPING, '3,Second,express,Mumbai,Daund,17:14,17:20,3']);
    run(sim, 2);
    sim.execute({ kind: 'receive', side: 'A', track: 1 });
    run(sim, 5);
    const result = sim.execute({ kind: 'receive', side: 'A', track: 1 });
    expect(result).toMatchObject({ ok: true, warning: true });
    run(sim, 5);
    expect(sim.outcome?.kind).toBe('crash');
  });

  test('trains crossing in the same junction collide', () => {
    const sim = start([
      '4,Leaving,express,PUNE,Mumbai,,17:10,1',
      '5,Coming,express,Mumbai,Daund,17:11,17:11,2',
    ]);
    sim.execute({ kind: 'askLineClear', side: 'A' });
    while (train(sim, '5').state !== 'waiting') sim.step(0.25);
    run(sim, 1);
    expect(sim.execute({ kind: 'dispatch', track: 1, side: 'A' }).ok).toBe(true);
    expect(sim.execute({ kind: 'receive', side: 'A', track: 2 }).warning).toBe(true);
    run(sim, 3);
    expect(sim.outcome?.kind).toBe('crash');
  });

  test('trains on neighbouring tracks pass safely', () => {
    const sim = start([STOPPING, '6,Beside,goods,Mumbai,Daund,17:13,17:13,2']);
    run(sim, 2);
    sim.execute({ kind: 'receive', side: 'A', track: 1 });
    run(sim, 5);
    sim.execute({ kind: 'askLineClear', side: 'B' });
    run(sim, 1);
    sim.execute({ kind: 'receive', side: 'A', track: 2 });
    expect(sim.execute({ kind: 'dispatch', track: 2, side: 'B' }).ok).toBe(true);
    run(sim, 6);
    expect(train(sim, '6').finished).toBe(true);
    expect(sim.outcome).toBeNull();
  });
});

test('a fast train outside the station keeps behind a slow one', () => {
  const sim = start(['7,Slow,goods,Mumbai,Daund,17:10,17:10,2', '8,Fast,express,Mumbai,Daund,17:10,17:15,3']);
  while (train(sim, '8').state === 'scheduled') sim.step(0.25);
  sim.execute({ kind: 'receive', side: 'A', track: 2 });
  sim.execute({ kind: 'receive', side: 'A', track: 3 });
  run(sim, 5);
  expect(sim.outcome).toBeNull();
  expect(train(sim, '8').state).toBe('standing');
});

describe('scoring', () => {
  test('points drain for every full minute a train is kept waiting', () => {
    const sim = start([NON_STOP]);
    while (sim.now < (17 * 60 + 13) * 60 + 1) sim.step(0.25);
    expect(sim.score).toBe(1000 - 3 * 3);
  });

  test('a train that comes late does not cost the player points', () => {
    const sim = start([NON_STOP], true);
    sim.execute({ kind: 'askLineClear', side: 'B' });
    expect(train(sim, '1').lateBy).toBeGreaterThan(0);
    while (!sim.execute({ kind: 'receive', side: 'A', track: 6 }).ok) sim.step(0.25);
    sim.execute({ kind: 'dispatch', track: 6, side: 'B' });
    run(sim, 6);
    expect(sim.outcome?.kind).toBe('complete');
    expect(sim.score).toBe(1000);
  });
});
