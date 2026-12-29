import { expect, test } from 'vitest';
import { DIFFICULTIES } from '../src/core/difficulty';
import { LineClear } from '../src/core/lineClear';
import { Simulation } from '../src/core/simulation';
import { parseTimetable } from '../src/core/timetable';

const NEVER = () => 0.99;
const ALWAYS = () => 0;

test('while the last train is still ahead the line is busy, then it clears', () => {
  const line = new LineClear({ ...DIFFICULTIES.easy }, NEVER);
  line.trainEntered(0);
  line.ask(0);
  expect(line.status(10)).toEqual({ kind: 'busy', wait: 170 });
  line.update(180);
  expect(line.status(180).kind).toBe('granted');
});

test('the next station can refuse, and the line clears by itself after the wait', () => {
  const line = new LineClear({ ...DIFFICULTIES.easy, refusalChance: 0.5 }, ALWAYS);
  line.ask(0);
  expect(line.update(15)).toBe('refused');
  const { kind, wait } = line.status(15);
  expect(kind).toBe('refused');
  expect(wait).toBeGreaterThan(0);
  expect(line.update(15 + wait)).toBe('granted');
});

test('waiting for a line that is not clear costs no points', () => {
  const services = parseTimetable('number,name,type,from,to,arrive,depart,track\n1,Local,passenger,PUNE,Daund,,17:10,1');
  const sim = new Simulation(services, { ...DIFFICULTIES.easy, refusalChance: 1 }, NEVER);
  while (sim.now < (17 * 60 + 10) * 60) sim.step(0.25);
  sim.execute({ kind: 'askLineClear', side: 'B' });
  while (sim.lineClear.B.state !== 'granted') sim.step(0.25);
  expect(sim.now).toBeGreaterThan((17 * 60 + 12) * 60);
  sim.execute({ kind: 'dispatch', track: 1, side: 'B' });
  while (!sim.outcome) sim.step(0.25);
  expect(sim.score).toBe(1000);
});
