import type { Train } from './train';
import type { Point } from './types';

/** Coaches are 20 units wide and tracks are at least 34 apart. */
const TOUCHING = 19;

export function findCollision(trains: Train[]): { trains: [Train, Train]; at: Point } | null {
  const shapes = trains.filter((train) => train.active).map((train) => ({ train, points: train.outline() }));
  for (let i = 0; i < shapes.length; i++) {
    for (let j = i + 1; j < shapes.length; j++) {
      for (const a of shapes[i].points) {
        for (const b of shapes[j].points) {
          if (Math.abs(a.x - b.x) < TOUCHING && Math.hypot(a.x - b.x, a.y - b.y) < TOUCHING) {
            return { trains: [shapes[i].train, shapes[j].train], at: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
          }
        }
      }
    }
  }
  return null;
}
