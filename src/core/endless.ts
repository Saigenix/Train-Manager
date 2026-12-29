import { trackById } from './layout';
import type { TrainFeed } from './simulation';
import type { Station } from './stations';
import { MINUTE } from './time';
import { UNLOAD_SECONDS, YARD_LEAD } from './train';
import type { Service, TrackId } from './types';

/** Endless mode starts at six in the morning. */
export const ENDLESS_START = 6 * 60 * MINUTE;
/** Each gap between two trains is this much of the one before. */
const FASTER = 0.97;
const SHORTEST_GAP = MINUTE;
/** A track is planned for the next train only this long after the last one leaves it. */
const TRACK_REST = 3 * MINUTE;

/** When a train comes in sight of the plan: its arrival, or the time it comes from the yard. */
const comesAt = (service: Service): number => service.arrive ?? service.depart! - YARD_LEAD;

/** Average time between two trains of a timetable. */
export function averageGap(services: Service[]): number {
  const times = services.map((s) => s.arrive ?? s.depart!);
  return services.length < 2 ? 5 * MINUTE : (Math.max(...times) - Math.min(...times)) / (services.length - 1);
}

/**
 * Trains without end, faster and faster. It invents no train: all come from
 * the timetables of the station, in a mixed order and with new times.
 */
export class EndlessFeed implements TrainFeed {
  private readonly pool: Service[];
  private bag: Service[] = [];
  private nextAt = ENDLESS_START;
  private readonly trackFreeAt = new Map<TrackId, number>();

  constructor(services: Service[], private gap: number, private readonly random: () => number, private readonly station: Station) {
    // Well-known trains are in more than one timetable.
    this.pool = [...new Map(services.map((service) => [service.number, service])).values()];
  }

  /** The trains, not given before, that come up to this time. */
  upTo(time: number): Service[] {
    const services: Service[] = [];
    while (this.nextAt <= time) {
      services.push(this.plan(this.draw(), this.nextAt));
      this.nextAt += Math.round(this.gap * (0.8 + 0.4 * this.random()));
      this.gap = Math.max(SHORTEST_GAP, this.gap * FASTER);
    }
    return services;
  }

  /** Every train of the pool comes once before any comes again. */
  private draw(): Service {
    if (!this.bag.length) this.bag = [...this.pool];
    return this.bag.splice(Math.floor(this.random() * this.bag.length), 1)[0];
  }

  private plan(service: Service, at: number): Service {
    const shift = at - comesAt(service);
    const moved = (time: number | null) => (time === null ? null : time + shift);
    const arrive = moved(service.arrive);
    const depart = moved(service.depart);
    const track = this.freeTrack(service.track, at);
    this.trackFreeAt.set(track, (depart ?? arrive! + UNLOAD_SECONDS) + TRACK_REST);
    return { ...service, arrive, depart, track };
  }

  /** Its own track, or one like it if another train is planned there. */
  private freeTrack(own: TrackId, at: number): TrackId {
    const { line, platform } = trackById(this.station, own);
    const alike = this.station.tracks.filter((t) => t.line === line && (t.platform === null) === (platform === null)).map((t) => t.id);
    return [own, ...alike].find((id) => (this.trackFreeAt.get(id) ?? 0) <= at) ?? own;
  }
}
