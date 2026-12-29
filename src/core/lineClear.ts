import type { Difficulty } from './difficulty';
import { MINUTE } from './time';

/** A block holds one train; it is free again this long after the train leaves. */
const BLOCK_SECONDS = 3 * MINUTE;
const REFUSAL_MIN = MINUTE;
const REFUSAL_EXTRA = 2 * MINUTE;

type Rules = Pick<Difficulty, 'lineClearSeconds' | 'lineClearLastsSeconds' | 'refusalChance'>;

export interface LineStatus {
  /** `busy` is `asked` while our own last train is still in the block. */
  kind: 'none' | 'asked' | 'busy' | 'refused' | 'granted';
  /** Seconds until the line clears, for `busy` and `refused`. */
  wait: number;
}

/**
 * Permission from the next station to send one train into the block between us.
 * none -> asked -> granted, or none -> asked -> refused -> granted
 */
export class LineClear {
  state: 'none' | 'asked' | 'refused' | 'granted' = 'none';
  private changesAt = Infinity;
  private blockFreeAt = 0;

  constructor(private readonly rules: Rules, private readonly random: () => number) {}

  ask(now: number): boolean {
    if (this.state !== 'none') return false;
    this.state = 'asked';
    this.changesAt = Math.max(now + this.rules.lineClearSeconds, this.blockFreeAt);
    return true;
  }

  /** The line is ours, or about to be, so no train may come the other way on a single line. */
  taken(now: number): boolean {
    return this.state === 'asked' || this.state === 'granted' || now < this.blockFreeAt;
  }

  /** Returns what changed, if anything. */
  update(now: number, trainComing = false): 'granted' | 'refused' | 'lapsed' | null {
    if (now < this.changesAt) return null;
    // On a single line, a train on its way here has the line until it is inside.
    if (trainComing && this.state !== 'granted') return null;
    // A busy line always clears after its countdown; only a fresh request can be refused.
    const wasBusy = this.changesAt === this.blockFreeAt;
    if (this.state === 'asked' && !wasBusy && this.random() < this.rules.refusalChance) {
      this.state = 'refused';
      this.changesAt = now + REFUSAL_MIN + this.random() * REFUSAL_EXTRA;
      return 'refused';
    }
    if (this.state !== 'granted') {
      this.grant(now);
      return 'granted';
    }
    this.use();
    return 'lapsed';
  }

  status(now: number): LineStatus {
    const wait = Math.max(0, this.changesAt - now);
    if (this.state === 'asked' && this.blockFreeAt > now) return { kind: 'busy', wait };
    return { kind: this.state, wait: this.state === 'refused' ? wait : 0 };
  }

  /** Given to a train whose route has been set, or no longer wanted. */
  use(): void {
    this.state = 'none';
    this.changesAt = Infinity;
  }

  /** Handed back because the route was cancelled. */
  giveBack(now: number): void {
    this.grant(now);
  }

  trainEntered(now: number): void {
    this.blockFreeAt = now + BLOCK_SECONDS;
    if (this.state === 'asked' || this.state === 'refused') this.changesAt = Math.max(this.changesAt, this.blockFreeAt);
  }

  private grant(now: number): void {
    this.state = 'granted';
    this.changesAt = this.rules.lineClearLastsSeconds ? now + this.rules.lineClearLastsSeconds : Infinity;
  }
}
