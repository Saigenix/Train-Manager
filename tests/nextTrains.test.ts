import { describe, expect, test } from 'vitest';
import { comingIn, goingOut, type NextTrain } from '../src/core/nextTrains';
import { DIFFICULTIES } from '../src/core/difficulty';
import { Simulation } from '../src/core/simulation';
import { formatClock } from '../src/core/time';
import { parseTimetable } from '../src/core/timetable';

const start = (rows: string[], late = false) => new Simulation(
  parseTimetable(['number,name,type,from,to,arrive,depart,track', ...rows].join('\n')),
  late ? { ...DIFFICULTIES.easy, lateChance: 1, lateMaxMinutes: 5 } : DIFFICULTIES.easy,
  () => 0.5,
);
const run = (sim: Simulation, minutes: number) => {
  for (let t = 0; t < minutes * 60; t += 0.25) sim.step(0.25);
};
const lines = (trains: NextTrain[]) => trains.map(({ train, at, state }) => `${formatClock(at)} ${train.service.name} ${state}`);

const ROWS = [
  '2,Second,express,Mumbai,Daund,17:20,17:26,1',
  '1,First,express,Mumbai,Daund,17:10,17:15,3',
  '3,Other way,express,Daund,Mumbai,17:12,17:12,6',
  '4,Ends here,passenger,Mumbai,PUNE,17:30,,4',
];

describe('the next trains', () => {
  test('are listed by side, in order of time', () => {
    const sim = start(ROWS);
    expect(lines(comingIn(sim, 'A'))).toEqual(['17:10 First later', '17:20 Second later', '17:30 Ends here later']);
    expect(lines(goingOut(sim, 'A'))).toEqual(['17:12 Other way later']);
    expect(lines(goingOut(sim, 'B'))).toEqual(['17:15 First later', '17:26 Second later', '17:40 Ends here later']);
  });

  test('move from coming in to going out, and off the list once their route is set', () => {
    const sim = start(ROWS);
    run(sim, 4);
    expect(comingIn(sim, 'A')[0].state).toBe('waiting');
    sim.execute({ kind: 'receive', side: 'A', track: 3 });
    expect(comingIn(sim, 'A')[0].train.service.name).toBe('Second');
    sim.execute({ kind: 'askLineClear', side: 'B' });
    run(sim, 6);
    expect(goingOut(sim, 'B')[0]).toMatchObject({ state: 'ready' });
    sim.execute({ kind: 'dispatch', track: 3, side: 'B' });
    expect(goingOut(sim, 'B')[0].train.service.name).toBe('Second');
  });

  test('show the expected time of a late train', () => {
    const sim = start(['1,Late,express,Mumbai,Daund,17:10,17:10,2'], true);
    const { train, at } = comingIn(sim, 'A')[0];
    expect(train.lateBy).toBeGreaterThan(0);
    expect(at).toBe(train.service.arrive! + train.lateBy);
    expect(goingOut(sim, 'B')[0].at).toBe(at);
  });
});
