import { MINUTE } from './time';

/** A block holds one train; it is free again this long after the train leaves. */
const BLOCK_SECONDS = 3 * MINUTE;

/** Permission from the next station to send one train into the block between us. */
export class LineClear {
  state: 'none' | 'asked' | 'granted' = 'none';
  private changesAt = Infinity;
  private blockFreeAt = 0;

  constructor(private readonly answerSeconds: number, private readonly lastsSeconds: number) {}

  ask(now: number): boolean {
    if (this.state !== 'none') return false;
    this.state = 'asked';
    this.changesAt = Math.max(now + this.answerSeconds, this.blockFreeAt);
    return true;
  }

  /** Returns what changed, if anything. */
  update(now: number): 'granted' | 'lapsed' | null {
    if (now < this.changesAt) return null;
    if (this.state === 'asked') {
      this.grant(now);
      return 'granted';
    }
    this.state = 'none';
    this.changesAt = Infinity;
    return 'lapsed';
  }

  /** Given to a train whose route has been set. */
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
    if (this.state === 'asked') this.changesAt = Math.max(this.changesAt, this.blockFreeAt);
  }

  private grant(now: number): void {
    this.state = 'granted';
    this.changesAt = this.lastsSeconds ? now + this.lastsSeconds : Infinity;
  }
}
