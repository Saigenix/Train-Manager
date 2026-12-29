import { BERTH, pointAt } from '../core/layout';
import type { Simulation } from '../core/simulation';
import { COACH_SPACING, TRAIN_SPECS, type Train } from '../core/train';
import { isNonStop } from '../core/types';
import { s } from './dom';

interface Livery {
  engine: string;
  coach: string;
  stripe: string;
}

function liveryFor({ service }: Train): Livery {
  if (/vande bharat/i.test(service.name)) return { engine: '#1f5fa8', coach: '#f4f4f0', stripe: '#1f5fa8' };
  if (/deccan queen/i.test(service.name)) return { engine: '#c2402e', coach: '#2f6b46', stripe: '#f0e2b6' };
  if (service.type === 'goods') return { engine: '#c2402e', coach: '#7a4a2c', stripe: '#3d3d3d' };
  if (service.type === 'passenger') return { engine: '#e7d23a', coach: '#7b2f8f', stripe: '#e7d23a' };
  if (isNonStop(service)) return { engine: '#e08a2e', coach: '#9c2f3b', stripe: '#f0c9a0' };
  return { engine: '#c2402e', coach: '#2f63a8', stripe: '#cfd8dc' };
}

interface Drawing {
  group: SVGGElement;
  coaches: SVGGElement[];
  label: SVGTextElement;
}

export class TrainsView {
  readonly layer = s('g', { 'pointer-events': 'none' });
  private readonly drawings = new Map<Train, Drawing>();

  clear(): void {
    this.drawings.clear();
    this.layer.replaceChildren();
  }

  draw(sim: Simulation, blend: number): void {
    for (const train of sim.trains) {
      const existing = this.drawings.get(train);
      if (!train.active) {
        existing?.group.remove();
        this.drawings.delete(train);
        continue;
      }
      this.place(train, existing ?? this.create(train), blend);
    }
  }

  private create(train: Train): Drawing {
    const livery = liveryFor(train);
    const goods = train.service.type === 'goods';
    const coaches = Array.from({ length: TRAIN_SPECS[train.service.type].coaches }, (_, i) => drawCoach(livery, i, goods));
    const label = s('text', { class: 'train-name' }, train.service.name);
    const group = s('g', {}, ...coaches, label);
    this.layer.append(group);
    const drawing = { group, coaches, label };
    this.drawings.set(train, drawing);
    return drawing;
  }

  private place(train: Train, { coaches, label }: Drawing, blend: number): void {
    const front = train.previousPosition + (train.position - train.previousPosition) * blend;
    coaches.forEach((coach, i) => {
      const middle = front - COACH_SPACING / 2 - i * COACH_SPACING;
      coach.style.display = middle < 14 ? 'none' : '';
      if (middle < 14) return;
      const a = pointAt(train.geometry, middle - 14);
      const b = pointAt(train.geometry, middle + 14);
      const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
      coach.setAttribute('transform', `translate(${((a.x + b.x) / 2).toFixed(2)},${((a.y + b.y) / 2).toFixed(2)}) rotate(${angle.toFixed(2)})`);
    });

    // The name is painted on the roof, left of the track button.
    const standing = train.state === 'standing';
    label.style.display = standing ? '' : 'none';
    if (standing) {
      label.setAttribute('x', String((BERTH.left + 880) / 2 + 12));
      label.setAttribute('y', String(pointAt(train.geometry, front).y));
    }
  }
}

function drawCoach(livery: Livery, index: number, goods: boolean): SVGGElement {
  const engine = index === 0;
  const body = s('rect', { x: -26, y: -10, width: 52, height: 20, rx: engine ? 6 : 2, fill: engine ? livery.engine : livery.coach, stroke: '#1b1b1b', 'stroke-width': 1.2 });
  if (goods && !engine) return s('g', {}, body, s('rect', { x: -20, y: -6, width: 40, height: 12, fill: index % 2 ? '#23201d' : '#9c7a55' }));
  return s('g', {},
    body,
    s('rect', { x: -24, y: -2, width: 48, height: 4, fill: livery.stripe, opacity: 0.8 }),
    ...[-15, 0, 15].map((x) => s('rect', { x: x - 4, y: -6, width: 8, height: 12, fill: '#9aa5a8', opacity: 0.55 })),
    ...(engine ? [s('circle', { cx: 23, cy: -5, r: 2, fill: '#fff6c8' }), s('circle', { cx: 23, cy: 5, r: 2, fill: '#fff6c8' })] : []),
  );
}
