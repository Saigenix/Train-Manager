import type { Simulation } from '../../src/core/simulation';
import { linesUsed, TRACKS } from '../../src/core/layout';
import { needsPlatform, type Direction, type Side, type TrackId } from '../../src/core/types';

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
  for (const side of ['A', 'B'] as const) {
    const leaving = sim.trains
      .filter((t) => t.active && t.track !== null && !t.departure && t.leavesBy === side && (t.canRunThrough || sim.now >= t.readyAt))
      .sort((a, b) => a.dueAt - b.dueAt);
    const soon = sim.trains.some((t) => t.active && !t.departure && !t.endsHere && t.leavesBy === side && t.track !== null && (t.canRunThrough || t.readyAt - sim.now < 60));
    if (soon) sim.execute({ kind: 'askLineClear', side });
    for (const train of leaving) {
      if (junctionFree(sim, side, train.direction, train.track!)) sim.execute({ kind: 'dispatch', track: train.track!, side });
    }

    const next = sim.nextArrival(side);
    if (!next) continue;
    const planned = next.service.track;
    const sameSide = TRACKS.filter((t) => linesUsed(next.direction, t.id).length === 1);
    const choices = [planned, ...sameSide.map((t) => t.id), ...TRACKS.map((t) => t.id)];
    const track = choices.find((id) => {
      const platform = TRACKS.find((t) => t.id === id)!.platform !== null;
      return (needsPlatform(next.service) ? platform : !platform || id === planned) &&
        !sim.trains.some((t) => t !== next && t.occupiedTrack === id) && junctionFree(sim, side, next.direction, id);
    });
    if (track) sim.execute({ kind: 'receive', side, track });
  }
}

function junctionFree(sim: Simulation, side: Side, direction: Direction, track: TrackId): boolean {
  const wanted = linesUsed(direction, track);
  return !sim.trains.some((t) => t.active && t.track !== null &&
    [t.arrival, t.departure].some((route) => route && !route.released && route.side === side) &&
    linesUsed(t.direction, t.track).some((line) => wanted.includes(line)));
}
