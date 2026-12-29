import { START_SCORE } from '../core/simulation';
import type { Level } from './levels';
import { starsFor } from './progress';

/** Trains: horns, bells, wheels. Station: announcements and the crowd. */
export type SoundGroup = 'trains' | 'station';

/** Best scores and the player's own timetables, kept in this browser only. */
// The game's first name. Changing it would lose every player's progress.
const KEY = 'pune-station-master';

interface Saved {
  /** For an endless level this is the number of trains handled. */
  best: Record<string, number>;
  /** Most stars for each level. Levels last played before stars were saved have none here. */
  stars: Record<string, number>;
  /** Levels whose goal was met. */
  goals: Record<string, boolean>;
  badges: string[];
  ownLevels: Level[];
  seenHelp: boolean;
  sound: boolean;
  vibration: boolean;
  /** Loudness, 0 to 1. */
  volume: Record<SoundGroup, number>;
}

const empty = (): Saved => ({ best: {}, stars: {}, goals: {}, badges: [], ownLevels: [], seenHelp: false, sound: true, vibration: true, volume: { trains: 1, station: 1 } });

function load(): Saved {
  try {
    return { ...empty(), ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return empty(); // Storage may be blocked or damaged; the game still works.
  }
}

const saved = load();

function save(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // Nothing is lost but the record.
  }
}

export const storage = {
  best: (id: string): number | undefined => saved.best[id],
  recordScore(id: string, score: number): boolean {
    if (score <= (saved.best[id] ?? -1)) return false;
    saved.best[id] = score;
    save();
    return true;
  },
  /** Before bonuses, stars came from the score, and it could not go above 1000. */
  stars: (id: string): number => saved.stars[id] ?? starsFor(START_SCORE - (saved.best[id] ?? 0)),
  recordStars(id: string, stars: number): void {
    // Read the old stars first: they count as much as new ones.
    saved.stars[id] = saved.best[id] === undefined ? stars : Math.max(stars, storage.stars(id));
    save();
  },
  goalMet: (id: string): boolean => saved.goals[id] === true,
  recordGoal(id: string): void {
    saved.goals[id] = true;
    save();
  },
  hasBadge: (id: string): boolean => saved.badges.includes(id),
  addBadge(id: string): void {
    saved.badges.push(id);
    save();
  },
  get ownLevels(): readonly Level[] {
    return saved.ownLevels;
  },
  addLevel(level: Level): void {
    saved.ownLevels.push(level);
    save();
  },
  removeLevel(id: string): void {
    saved.ownLevels = saved.ownLevels.filter((level) => level.id !== id);
    for (const record of [saved.best, saved.stars, saved.goals]) delete record[id];
    save();
  },
  get sound(): boolean {
    return saved.sound;
  },
  setSound(on: boolean): void {
    saved.sound = on;
    save();
  },
  get vibration(): boolean {
    return saved.vibration;
  },
  setVibration(on: boolean): void {
    saved.vibration = on;
    save();
  },
  volume: (group: SoundGroup): number => saved.volume[group],
  setVolume(group: SoundGroup, volume: number): void {
    saved.volume[group] = volume;
    save();
  },
  get seenHelp(): boolean {
    return saved.seenHelp;
  },
  markHelpSeen(): void {
    saved.seenHelp = true;
    save();
  },
};
