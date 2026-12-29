import type { Report } from '../core/report';
import type { Cause } from '../core/simulation';

/** Where the points went, as the player sees it. */
export const CAUSE_TEXT: Record<Cause, string> = {
  signal: 'Trains waiting for a track',
  held: 'Trains held at the next station',
  lineClear: 'Ready trains without Line Clear',
  platform: 'Ready trains not sent out',
  unfinished: 'Trains still here at the end',
};

export const TIP_TEXT: Record<Report['tip'], string> = {
  signal: 'Give a train its track as soon as it is in sight. Keep one platform free for the next one.',
  held: 'While you have Line Clear, no train can come in on that side. Give it back if your train is not ready.',
  lineClear: 'Ask for Line Clear about a minute before a train is ready, so that it can leave on time.',
  platform: 'When a track button turns green, send that train out first.',
  unfinished: 'Send every train on its way before the shift ends. Clear the oldest ones first.',
  crash: 'After a DANGER message, tap the white line at once to cancel the route.',
  none: 'No points lost. Now try a harder level, or endless mode.',
};
