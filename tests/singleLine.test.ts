import { describe, expect, test } from 'vitest';
import { DIFFICULTIES } from '../src/core/difficulty';
import { Simulation } from '../src/core/simulation';
import { RATNAGIRI } from '../src/core/stations';
import { parseTimetable } from '../src/core/timetable';

const start = (...rows: string[]) => new Simulation(
  parseTimetable(['number,name,type,from,to,arrive,depart,track', ...rows].join('\n'), RATNAGIRI), DIFFICULTIES.easy, () => 0.5, RATNAGIRI);
const run = (sim: Simulation, minutes: number) => {
  for (let t = 0; t < minutes * 60; t += 0.25) sim.step(0.25);
};
const train = (sim: Simulation, number: string) => sim.trains.find((t) => t.service.number === number)!;
const ask = (sim: Simulation) => sim.execute({ kind: 'askLineClear', side: 'B' });

const LEAVING = '1,Leaving,express,RATNAGIRI,Goa,,17:10,1';
const COMING = '2,Coming,express,Goa,Mumbai,17:14,17:20,3';

describe('at a station on a single line', () => {
  test('the next station keeps its train back while you have the line', () => {
    const sim = start(LEAVING, COMING);
    ask(sim);
    run(sim, 15); // The other train was due in sight at 17:11.
    expect(train(sim, '2').state).toBe('scheduled');
    expect(sim.execute({ kind: 'dispatch', track: 1, side: 'B' }).ok).toBe(true);
    run(sim, 7);
    expect(train(sim, '1').state).toBe('gone');
    expect(train(sim, '2').active).toBe(true);
  });

  test('Line Clear can be handed back, and then the other train comes', () => {
    const sim = start(LEAVING, COMING);
    ask(sim);
    run(sim, 12);
    expect(sim.lineClear.B.state).toBe('granted');
    expect(ask(sim).message).toMatch(/given back/);
    run(sim, 1);
    expect(train(sim, '2').active).toBe(true);
  });

  test('no Line Clear is given while a train is coming, until it is inside', () => {
    const sim = start(LEAVING, COMING);
    run(sim, 12);
    expect(train(sim, '2').state).toBe('approaching');
    expect(ask(sim)).toMatchObject({ ok: false, message: expect.stringMatching(/Coming is on the line/) });
    run(sim, 1);
    sim.execute({ kind: 'receive', side: 'B', track: 3 });
    run(sim, 3);
    expect(ask(sim).ok).toBe(true);
  });

  test('waiting for a train that is coming costs nothing, keeping it at the signal does', () => {
    const late = '1,Leaving,express,RATNAGIRI,Goa,,17:12,1';
    const cost = (minutesAtSignal: number) => {
      const sim = start(late, COMING);
      while (train(sim, '2').state !== 'waiting') sim.step(0.25);
      const excused = train(sim, '1').excused;
      expect(excused).toBeGreaterThan(30);
      run(sim, minutesAtSignal);
      return train(sim, '1').excused - excused;
    };
    expect(cost(4)).toBe(0);
  });

  test('when all platforms are full a stopping train may use a plain track, so nothing locks up', () => {
    const full = [1, 3, 4, 6].map((track, i) => `${10 + i},Local ${i},passenger,RATNAGIRI,Mumbai,,17:${10 + i * 5},${track}`);
    const sim = start(...full, '2,Coming,express,Mumbai,Goa,17:10,17:15,1');
    while (train(sim, '2').state !== 'waiting') sim.step(0.25);
    expect(sim.execute({ kind: 'receive', side: 'A', track: 2 }).ok).toBe(true);
  });
});

test('a train for the other station is refused with the right names', () => {
  expect(() => parseTimetable('number,name,type,from,to,arrive,depart,track\n1,X,goods,Daund,Mumbai,17:00,17:05,9', RATNAGIRI)).toThrow(/Mumbai, Goa, RATNAGIRI/);
});
