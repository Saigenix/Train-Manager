import type { Level } from './levels';

/** Trains: horns, bells, wheels. Station: announcements and the crowd. */
export type SoundGroup = 'trains' | 'station';

/** Best scores and the player's own timetables, kept in this browser only. */
// The game's first name. Changing it would lose every player's progress.
const KEY = 'pune-station-master';

interface Saved {
  best: Record<string, number>;
  ownLevels: Level[];
  seenHelp: boolean;
  sound: boolean;
  /** Loudness, 0 to 1. */
  volume: Record<SoundGroup, number>;
}

const empty = (): Saved => ({ best: {}, ownLevels: [], seenHelp: false, sound: true, volume: { trains: 1, station: 1 } });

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
  get ownLevels(): readonly Level[] {
    return saved.ownLevels;
  },
  addLevel(level: Level): void {
    saved.ownLevels.push(level);
    save();
  },
  removeLevel(id: string): void {
    saved.ownLevels = saved.ownLevels.filter((level) => level.id !== id);
    delete saved.best[id];
    save();
  },
  get sound(): boolean {
    return saved.sound;
  },
  setSound(on: boolean): void {
    saved.sound = on;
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
