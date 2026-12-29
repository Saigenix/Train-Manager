import { describe, expect, test } from 'vitest';
import { isOpen } from '../src/app/progress';

const LEVELS = ['one', 'two', 'three', 'four'];
const openWith = (...completed: string[]) => LEVELS.filter((id) => isOpen(LEVELS, id, (other) => completed.includes(other)));

describe('locked levels', () => {
  test('a new player can play only the first level', () => {
    expect(openWith()).toEqual(['one']);
  });

  test('completing a level opens the next one and no more', () => {
    expect(openWith('one')).toEqual(['one', 'two']);
  });

  test('a player who completed a later level before there were locks keeps the levels up to it', () => {
    expect(openWith('three')).toEqual(['one', 'two', 'three', 'four']);
  });

  test("the player's own timetables are never locked", () => {
    expect(isOpen(LEVELS, 'own-123', () => false)).toBe(true);
  });
});
