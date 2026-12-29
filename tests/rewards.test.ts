import { describe, expect, test } from 'vitest';
import { DIFFICULTIES } from '../src/core/difficulty';
import { goalState, goalText, parseGoal } from '../src/core/goals';
import { reportOf } from '../src/core/report';
import { Simulation } from '../src/core/simulation';
import { parseTimetable } from '../src/core/timetable';
import { playCarefully } from './helpers/scriptedStationMaster';

const HEADER = 'number,name,type,from,to,arrive,depart,track';
const THREE = [HEADER, '1,One,express,PUNE,Daund,,17:10,1', '2,Two,express,PUNE,Mumbai,,17:10,5', '3,Three,express,PUNE,Daund,,17:20,3'].join('\n');
const start = (csv: string) => new Simulation(parseTimetable(csv), DIFFICULTIES.easy, () => 0.5);
const wait = (sim: Simulation) => { while (!sim.outcome) sim.step(0.25); };

describe('on-time bonus', () => {
  test('grows with each train on time in a row', () => {
    const sim = start(THREE);
    const bonuses: number[] = [];
    sim.on((event) => { if (event.kind === 'bonus') bonuses.push(event.points); });
    playCarefully(sim);
    expect(bonuses).toEqual([10, 15, 20]);
    expect(sim).toMatchObject({ score: 1045, bonus: 45, lost: 0, bestStreak: 3 });
  });

  test('a late train earns nothing and ends the streak', () => {
    const sim = start(THREE);
    while (sim.now < (17 * 60 + 9) * 60) sim.step(0.25);
    sim.execute({ kind: 'askLineClear', side: 'A' });
    while (sim.now < (17 * 60 + 10) * 60) sim.step(0.25);
    sim.execute({ kind: 'dispatch', track: 5, side: 'A' });
    while (sim.now < (17 * 60 + 14) * 60) sim.step(0.25);
    expect(sim.streak).toBe(1);
    playCarefully(sim);
    expect(sim.trains[0].minutesLate).toBeGreaterThan(2);
    expect(sim).toMatchObject({ bonus: 20, streak: 1, bestStreak: 1 });
  });
});

describe('the report', () => {
  test('adds up to the score, and names the biggest cause', () => {
    const sim = start(THREE);
    wait(sim);
    const { losses, tip } = reportOf(sim);
    expect(1000 + sim.bonus - losses.reduce((sum, loss) => sum + loss.points, 0)).toBe(sim.score);
    expect(losses[0].cause).toBe('lineClear');
    expect(tip).toBe('lineClear');
  });

  test('blames the signal when a train was never given a track', () => {
    const sim = start(`${HEADER}\n1,One,express,Mumbai,Daund,17:10,17:15,1`);
    wait(sim);
    expect(reportOf(sim).losses[0].cause).toBe('signal');
  });
});

describe('goals in a timetable file', () => {
  const read = (line: string) => {
    const csv = `${line}\n${THREE}`;
    return parseGoal(csv, parseTimetable(csv));
  };

  test('are read in plain words, also after Excel has added empty cells', () => {
    expect(goalText(read('# Goal: on time 2,,,,,,,')!, start(THREE).trains.map((t) => t.service))).toBe('Two must be on time');
    expect(read('# goal: on time express')).toEqual({ kind: 'onTime', who: 'express' });
    expect(read('# goal: streak 3')).toEqual({ kind: 'streak', trains: 3 });
    expect(read('# goal: lose 50')).toEqual({ kind: 'lose', points: 50 });
    expect(read('# goal: no danger')).toEqual({ kind: 'noDanger' });
    expect(read('# only a note')).toBeNull();
  });

  test('that cannot be met or understood are reported with their line', () => {
    for (const goal of ['on time 99', 'on time goods', 'streak 9', 'win', 'lose', 'streak 0']) expect(() => read(`# goal: ${goal}`)).toThrow(/^Line 1:/);
    expect(() => read('# goal: no danger\n# goal: streak 2')).toThrow(/^Line 2:.*one goal/);
  });

  test('are met by good play and lost as soon as it is too late', () => {
    const goal = read('# goal: on time 1')!;
    const good = start(THREE);
    expect(goalState(goal, good)).toBe('open');
    playCarefully(good);
    expect(goalState(goal, good)).toBe('met');
    const bad = start(THREE);
    while (bad.now < (17 * 60 + 13) * 60) bad.step(0.25);
    expect(bad.outcome).toBeNull();
    expect(goalState(goal, bad)).toBe('lost');
  });
});
