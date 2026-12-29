import type { Simulation } from '../../src/core/simulation';
import { linesUsed } from '../../src/core/layout';
import { MINUTE } from '../../src/core/time';
import type { Train } from '../../src/core/train';
import { needsPlatform, type Side, type TrackId } from '../../src/core/types';

/**
 * Plays a shift the way a careful player would: planned track first, then any
 * other free one, and never a move that the panel would mark as dangerous.
 * A longer time between looks makes a slower player.
 */
export function playCarefully(sim: Simulation, secondsBetweenLooks = 2): void {
  let steps = 0;
  while (!sim.outcome) {
    if (steps++ % (secondsBetweenLooks * 4) === 0) act(sim);
    sim.step(0.25);
  }
}

function act(sim: Simulation): void {
  const { tracks, singleLine } = sim.station;
  for (const side of ['A', 'B'] as const) {
    const leaving = sim.trains
      .filter((t) => t.active && t.track !== null && !t.departure && t.leavesBy === side && (t.canRunThrough || sim.now >= t.readyAt))
      .sort((a, b) => a.dueAt - b.dueAt);
    const soon = sim.trains
      .filter((t) => t.active && !t.departure && !t.endsHere && t.leavesBy === side && t.track !== null && (t.canRunThrough || t.readyAt - sim.now < 60))
      .sort((a, b) => a.dueAt - b.dueAt)[0];
    if (soon && sim.lineClear[side].state === 'none' && (!singleLine || goesFirst(sim, soon, side))) sim.execute({ kind: 'askLineClear', side });
    for (const train of leaving) {
      if (train.endsHere && singleLine && !goesFirst(sim, train, side)) continue;
      if (junctionFree(sim, side, train, train.track!)) sim.execute({ kind: 'dispatch', track: train.track!, side });
    }

    const next = sim.nextArrival(side);
    if (!next) continue;
    const planned = next.service.track;
    const free = (id: TrackId) => !sim.trains.some((t) => t !== next && t.occupiedTrack === id) && junctionFree(sim, side, next, id);
    const sameSide = tracks.filter((t) => linesUsed(sim.station, next.direction, t.id).length === 1);
    const choices = [planned, ...sameSide.map((t) => t.id), ...tracks.map((t) => t.id)].filter(free);
    const suits = (id: TrackId) => {
      const platform = tracks[id - 1].platform !== null;
      return needsPlatform(next.service) ? platform : !platform || id === planned;
    };
    const track = choices.find(suits) ?? (singleLine ? choices[0] : undefined);
    if (track) sim.execute({ kind: 'receive', side, track });
  }
}

/** On a single line: is there time to send this train before the next one is due the other way? */
function goesFirst(sim: Simulation, train: Train, side: Side): boolean {
  const others = sim.trains.filter((t) => t.state === 'scheduled' && t.entersBy === side).map((t) => t.appearsAt);
  const next = Math.min(...others);
  return next > sim.now + 4 * MINUTE || train.dueAt < next;
}

function junctionFree(sim: Simulation, side: Side, train: Train, track: TrackId): boolean {
  const wanted = linesUsed(sim.station, train.direction, track);
  return !sim.trains.some((t) => t.active && t.track !== null &&
    [t.arrival, t.departure].some((route) => route && !route.released && route.side === side) &&
    linesUsed(sim.station, t.direction, t.track).some((line) => wanted.includes(line)));
}
