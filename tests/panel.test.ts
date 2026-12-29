import { expect, test } from 'vitest';
import { Panel } from '../src/core/panel';

test('A, track, B passes a train through', () => {
  const panel = new Panel();
  expect(panel.press('A', 0)).toBeNull();
  expect(panel.press(6, 500)).toEqual({ kind: 'receive', side: 'A', track: 6 });
  expect(panel.press('B', 1000)).toEqual({ kind: 'dispatch', track: 6, side: 'B' });
});

test('a press is forgotten after four seconds', () => {
  const panel = new Panel();
  panel.press(5, 0);
  expect(panel.press('A', 4001)).toBeNull();
  expect(panel.press(1, 4500)).toEqual({ kind: 'receive', side: 'A', track: 1 });
});

test('after bringing a train in, the same junction starts a new arrival', () => {
  const panel = new Panel();
  panel.press('A', 0);
  panel.press(1, 100);
  expect(panel.press('A', 200)).toBeNull();
  expect(panel.press(3, 300)).toEqual({ kind: 'receive', side: 'A', track: 3 });
});
