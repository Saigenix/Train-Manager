export type Buzz = 'danger' | 'waiting';

const PATTERNS: Record<Buzz, number[]> = { danger: [90, 60, 90], waiting: [50] };

/** iPhones and most computers cannot. */
export const canVibrate = (): boolean => typeof navigator.vibrate === 'function' && matchMedia('(pointer: coarse)').matches;

/** Short buzzes, for players who do not hear the game. */
export class Vibration {
  constructor(private enabled: boolean) {}

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (enabled) this.buzz('waiting');
  }

  buzz(what: Buzz): void {
    if (this.enabled && canVibrate()) navigator.vibrate(PATTERNS[what]);
  }
}
