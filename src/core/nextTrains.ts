import type { Simulation } from './simulation';
import type { Train } from './train';
import type { Side } from './types';

/** One line of the small lists in the corners of the screen. */
export interface NextTrain {
  train: Train;
  /** Expected time, with any late running the timetable already knows of. */
  at: number;
  /** later: not here yet. held: kept at the next station, because the player has the line. coming: in sight. waiting: held at the signal. ready: may leave now. */
  state: 'later' | 'held' | 'coming' | 'waiting' | 'ready';
}

const byTime = (a: NextTrain, b: NextTrain) => a.at - b.at;

/** Trains that still need a track at this junction, first one first. */
export function comingIn(sim: Simulation, side: Side): NextTrain[] {
  return sim.trains
    .filter((t) => t.entersBy === side && !t.arrival && (t.state === 'scheduled' || t.state === 'approaching' || t.state === 'waiting'))
    .map((train): NextTrain => ({
      train,
      at: train.expectedArrival + (train.state === 'scheduled' ? Math.max(0, sim.now - train.appearsAt) : 0),
      state: train.state === 'waiting' ? 'waiting' : train.state === 'approaching' ? 'coming' : train.held ? 'held' : 'later',
    }))
    .sort(byTime);
}

/** Trains that still need a route out by this junction, first one first. */
export function goingOut(sim: Simulation, side: Side): NextTrain[] {
  return sim.trains
    .filter((t) => t.leavesBy === side && !t.departure && t.state !== 'gone' && t.state !== 'leaving')
    .map((train): NextTrain => {
      const standing = train.state === 'standing';
      return {
        train,
        at: standing ? Math.max(train.readyAt, train.expectedDeparture) : train.expectedDeparture,
        state: standing && sim.now >= train.readyAt ? 'ready' : 'later',
      };
    })
    .sort(byTime);
}
