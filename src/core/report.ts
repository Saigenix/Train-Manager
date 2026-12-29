import type { Cause, Simulation } from './simulation';

export interface Report {
  /** Where the points went, the biggest loss first. */
  losses: { cause: Cause; points: number }[];
  /** What the player should work on next. */
  tip: Cause | 'crash' | 'none';
}

export function reportOf(sim: Simulation): Report {
  const losses = (Object.entries(sim.lostTo) as [Cause, number][])
    .map(([cause, points]) => ({ cause, points }))
    .filter(({ points }) => points > 0)
    .sort((a, b) => b.points - a.points);
  return { losses, tip: sim.outcome?.kind === 'crash' ? 'crash' : losses[0]?.cause ?? 'none' };
}
