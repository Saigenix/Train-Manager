import { describe, expect, test } from 'vitest';
import { parseTimetable, TimetableError } from '../src/core/timetable';

const HEADER = 'number,name,type,from,to,arrive,depart,track';
const problemsIn = (...rows: string[]): string[] => {
  try {
    parseTimetable([HEADER, ...rows].join('\n'));
    return [];
  } catch (error) {
    if (error instanceof TimetableError) return error.problems;
    throw error;
  }
};

describe('reading a timetable', () => {
  test('reads a stopping train', () => {
    const [train] = parseTimetable(`${HEADER}\n22225,Vande Bharat,express,Mumbai,Daund,19:10,19:15,3`);
    expect(train).toEqual({
      number: '22225', name: 'Vande Bharat', type: 'express', from: 'Mumbai', to: 'Daund',
      arrive: (19 * 60 + 10) * 60, depart: (19 * 60 + 15) * 60, track: 3,
    });
  });

  test('accepts the file the way Excel saves it', () => {
    const [train] = parseTimetable(
      '\uFEFFnumber;name;type;from;to;arrive;depart;track\r\nL-01;"Lonavala; Local";Passenger;pune;mumbai;;7:15:00;5\r\n\r\n',
    );
    expect(train).toMatchObject({ name: 'Lonavala; Local', type: 'passenger', from: 'PUNE', to: 'Mumbai', arrive: null, depart: 7.25 * 3600 });
  });

  test('names the line and the problem, for every bad line', () => {
    const problems = problemsIn(
      '1,Good,goods,Mumbai,Daund,17:00,17:10,7',
      '1,Same number,goods,Mumbai,Daund,17:00,17:10,7',
      '2,Backwards,express,Mumbai,Daund,17:20,17:10,1',
      '3,No platform,passenger,Mumbai,Daund,17:00,17:05,6',
      '4,Bad track,goods,Mumbai,Daund,17:00,17:05,9',
    );
    expect(problems).toHaveLength(4);
    expect(problems[0]).toMatch(/Line 3.*number/);
    expect(problems[1]).toMatch(/Line 4.*depart/);
    expect(problems[2]).toMatch(/Line 5.*platform/);
    expect(problems[3]).toMatch(/Line 6.*track/);
  });

  test('lets a non-stop express use a middle track', () => {
    expect(problemsIn('9,Non-stop,express,Mumbai,Daund,17:00,17:00,6')).toEqual([]);
  });

  test('requires the right times for trains that start or end here', () => {
    expect(problemsIn('1,Starts,express,PUNE,Daund,17:00,17:10,1')[0]).toMatch(/arrive.*empty/);
    expect(problemsIn('1,Ends,express,Mumbai,PUNE,17:00,17:10,1')[0]).toMatch(/depart.*empty/);
  });
});
