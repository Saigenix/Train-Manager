import type { Command, Side, TrackId } from './types';

export type Button = Side | TrackId;

/** How long, in real milliseconds, a press waits for its partner. */
const FORGET_AFTER = 4000;

/**
 * Turns button presses into commands, as on a route-setting panel:
 * junction then track brings a train in, track then junction sends one out.
 */
export class Panel {
  private armed: { button: Button; at: number; receivedFrom?: Side } | null = null;

  press(button: Button, now: number): Command | null {
    const previous = this.armedButton(now) === null ? null : this.armed;
    this.armed = { button, at: now };
    if (!previous) return null;

    if (typeof button === 'number' && typeof previous.button === 'string') {
      this.armed.receivedFrom = previous.button;
      return { kind: 'receive', side: previous.button, track: button };
    }
    if (typeof button === 'string' && typeof previous.button === 'number') {
      // Same junction again after bringing a train in: the player is starting another arrival.
      if (previous.receivedFrom === button) return null;
      this.armed = null;
      return { kind: 'dispatch', track: previous.button, side: button };
    }
    return null;
  }

  /** The button now waiting for a partner, for lighting its lamp. */
  armedButton(now: number): Button | null {
    if (this.armed && now - this.armed.at > FORGET_AFTER) this.armed = null;
    return this.armed?.button ?? null;
  }

  clear(): void {
    this.armed = null;
  }
}
