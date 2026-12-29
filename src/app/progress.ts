/**
 * Whether the player may play a level. The first is always open, and completing
 * one opens the next. Completing a later level also opens all before it, so that
 * nobody loses levels they had. Timetables that are not in the list are the
 * player's own, and always open.
 */
export function isOpen(levelIds: string[], id: string, completed: (id: string) => boolean): boolean {
  const index = levelIds.indexOf(id);
  return index <= 0 || levelIds.slice(index - 1).some(completed);
}

/** One to three stars for a completed shift. Bonuses do not count, so they cannot hide delays. */
export const starsFor = (pointsLost: number): number => (pointsLost <= 100 ? 3 : pointsLost <= 300 ? 2 : 1);
