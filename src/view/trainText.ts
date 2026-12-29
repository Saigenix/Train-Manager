import type { Simulation } from '../core/simulation';
import { formatClock, MINUTE } from '../core/time';
import type { Train } from '../core/train';
import { h } from './dom';

export function statusText(sim: Simulation, train: Train): string {
  const status = {
    scheduled: 'Not here yet',
    approaching: train.track === null || !train.arrival ? `Coming to ${train.entersBy}` : `Coming to track ${train.track}`,
    waiting: `Waiting at ${train.entersBy}`,
    arriving: `Arriving, track ${train.track}`,
    standing: sim.now >= train.readyAt ? `Ready, track ${train.track}` : `On track ${train.track}`,
    leaving: 'Leaving',
    gone: 'Left',
  }[train.state];
  if (train.minutesLate) return `${status} (${train.minutesLate} min delay)`;
  if (train.state === 'scheduled' && train.lateBy) return `Running ${train.lateBy / MINUTE} min late`;
  return status;
}

const HEADINGS = ['No.', 'Train', 'Type', 'From', 'To', 'Arrive', 'Depart', 'Track', 'Status'];

/** The table used by both the board and the full timetable. */
export function trainTable(sim: Simulation, trains: Train[]): HTMLTableElement {
  const clock = (time: number | null) => (time === null ? '–' : formatClock(time));
  const rows = trains.map((train) => {
    const { number, name, type, from, to, arrive, depart, track } = train.service;
    const row = h('tr', { class: train.state === 'gone' ? 'done' : train.minutesLate ? 'late' : '' });
    [number, name, type, from, to, clock(arrive), clock(depart), String(track), statusText(sim, train)]
      .forEach((text) => row.append(h('td', {}, text)));
    return row;
  });
  return h('table', {}, h('thead', {}, h('tr', {}, ...HEADINGS.map((text) => h('th', {}, text)))), h('tbody', {}, ...rows));
}

export const plannedTime = (train: Train): number => train.service.arrive ?? train.service.depart!;
