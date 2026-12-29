import type { Simulation } from './simulation';
import { TimetableError } from './timetable';
import type { Service, TrainType } from './types';

/** What a level asks for beyond completing it. Written in the timetable file as `# goal: ...`. */
export type Goal =
  /** One train by its number, every train of a type, or all of them. */
  | { kind: 'onTime'; who: string }
  | { kind: 'streak'; trains: number }
  | { kind: 'lose'; points: number }
  | { kind: 'noDanger' };

const TYPES: TrainType[] = ['express', 'passenger', 'goods'];
const EXAMPLES = 'Write one of: on time 12124, on time express, on time all, streak 5, lose 50, no danger.';

const isMeant = (who: string, service: Service, services: Service[]): boolean =>
  services.some((s) => s.number === who) ? service.number === who : who === 'all' || service.type === who;

/** Reads the goal of a timetable file, if it has one. Throws a TimetableError if it makes no sense. */
export function parseGoal(text: string, services: Service[]): Goal | null {
  let goal: Goal | null = null;
  text.split(/\r\n|\n|\r/).forEach((line, index) => {
    // A spreadsheet adds empty cells to the end of the line, and may put it in quotes.
    const match = /^[\uFEFF\s"]*#\s*goal\s*:(.*?)[,;\s"]*$/i.exec(line);
    if (!match) return;
    const fail = (problem: string) => { throw new TimetableError([`Line ${index + 1}: ${problem}`]); };
    if (goal) fail('a timetable can have only one goal.');
    goal = readGoal(match[1].trim().replace(/\s+/g, ' '), services) ?? fail(`this goal is not clear. ${EXAMPLES}`)!;
    if (goal.kind === 'onTime' && !services.some((s) => isMeant((goal as { who: string }).who, s, services))) fail('no train in this file fits the goal.');
    if (goal.kind === 'streak' && goal.trains > services.length) fail(`the goal needs ${goal.trains} trains, and the file has ${services.length}.`);
  });
  return goal;
}

function readGoal(words: string, services: Service[]): Goal | null {
  if (/^no danger$/i.test(words)) return { kind: 'noDanger' };
  const count = /^(streak|lose) (\d{1,4})$/i.exec(words);
  if (count) {
    const amount = Number(count[2]);
    if (count[1].toLowerCase() === 'lose') return { kind: 'lose', points: amount };
    return amount > 0 ? { kind: 'streak', trains: amount } : null;
  }
  const who = /^on time (.+)$/i.exec(words)?.[1];
  if (!who) return null;
  return { kind: 'onTime', who: services.some((s) => s.number === who) ? who : who.toLowerCase() };
}

/** The goal in words for the player. */
export function goalText(goal: Goal, services: Service[]): string {
  switch (goal.kind) {
    case 'streak': return `${goal.trains} trains on time in a row`;
    case 'lose': return `Lose no more than ${goal.points} points`;
    case 'noDanger': return 'Never set a route that shows DANGER';
    case 'onTime': {
      const train = services.find((s) => s.number === goal.who);
      if (train) return `${train.name} must be on time`;
      const type = TYPES.find((t) => t === goal.who);
      return type ? `Every ${type} train must be on time` : 'Every train must be on time';
    }
  }
}

/** `lost` as soon as it cannot be met any more. Most goals are met only at the end. */
export function goalState(goal: Goal, sim: Simulation): 'open' | 'met' | 'lost' {
  const complete = sim.outcome?.kind === 'complete';
  const atEnd = complete ? 'met' : sim.outcome ? 'lost' : 'open';
  switch (goal.kind) {
    case 'streak': return sim.bestStreak >= goal.trains ? 'met' : sim.outcome ? 'lost' : 'open';
    case 'lose': return sim.lost > goal.points ? 'lost' : atEnd;
    case 'noDanger': return sim.dangers > 0 ? 'lost' : atEnd;
    case 'onTime': {
      const services = sim.trains.map((t) => t.service);
      const meant = sim.trains.filter((t) => isMeant(goal.who, t.service, services));
      if (meant.some((t) => !t.onTime)) return 'lost';
      return meant.every((t) => t.finished) ? 'met' : atEnd === 'met' ? 'lost' : atEnd;
    }
  }
}

