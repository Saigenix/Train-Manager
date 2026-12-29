import { MINUTE } from './time';

export interface Difficulty {
  /** Chance, 0 to 1, that a train arrives late. */
  lateChance: number;
  lateMaxMinutes: number;
  /** How long the next station takes to answer. */
  lineClearSeconds: number;
  /** Line Clear lapses if no train uses it in this time. 0 means never. */
  lineClearLastsSeconds: number;
  /** Chance, 0 to 1, that the next station first answers "not clear". */
  refusalChance: number;
  /** Multiplies the points lost for delay. */
  penalty: number;
}

export type DifficultyName = 'easy' | 'medium' | 'hard';

export const DIFFICULTIES: Record<DifficultyName, Difficulty> = {
  easy: { lateChance: 0, lateMaxMinutes: 0, lineClearSeconds: 15, lineClearLastsSeconds: 0, refusalChance: 0, penalty: 1 },
  medium: { lateChance: 0.25, lateMaxMinutes: 4, lineClearSeconds: 30, lineClearLastsSeconds: 6 * MINUTE, refusalChance: 0.2, penalty: 3 },
  hard: { lateChance: 0.45, lateMaxMinutes: 7, lineClearSeconds: 40, lineClearLastsSeconds: 4 * MINUTE, refusalChance: 0.35, penalty: 4 },
};
