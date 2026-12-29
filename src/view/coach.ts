import { s } from './dom';

export interface Livery {
  engine: string;
  coach: string;
  stripe: string;
}

/** Light falls across a curved roof: bright near the sun, dark on the far side. */
export const coachPaint = s('defs', {},
  s('linearGradient', { id: 'coach-curve', x1: 0, y1: 0, x2: 0, y2: 1 },
    s('stop', { offset: 0, 'stop-color': '#000', 'stop-opacity': 0.3 }), s('stop', { offset: 0.2, 'stop-color': '#fff', 'stop-opacity': 0.18 }),
    s('stop', { offset: 0.4, 'stop-color': '#fff', 'stop-opacity': 0.36 }), s('stop', { offset: 0.65, 'stop-color': '#000', 'stop-opacity': 0.05 }), s('stop', { offset: 1, 'stop-color': '#000', 'stop-opacity': 0.5 })),
  s('linearGradient', { id: 'coach-beam' }, s('stop', { offset: 0, 'stop-color': '#fff3c4', 'stop-opacity': 0.6 }), s('stop', { offset: 1, 'stop-color': '#fff3c4', 'stop-opacity': 0 })));

const box = (x: number, y: number, width: number, height: number, fill: string, rx = 0.8) => [
  s('rect', { x: x + 0.7, y: y + 0.9, width, height, rx, fill: '#000', opacity: 0.38 }),
  s('rect', { x, y, width, height, rx, fill }),
  s('rect', { x, y, width, height: height * 0.35, rx, fill: '#fff', opacity: 0.22 }),
];

/** One engine, coach or wagon seen from above, pointing right. */
export function drawCoach(livery: Livery, index: number, goods: 'mixed' | 'lorries' | null): SVGGElement {
  const engine = index === 0;
  const shadow = s('rect', { x: -24, y: -6.5, width: 53, height: 20, rx: 3, fill: '#000', opacity: 0.36 });
  const link = s('rect', { x: 24, y: -3.5, width: 7, height: 7, fill: '#1d1d1f' });
  if (goods && !engine) return goods === 'lorries' ? drawLorry(index, shadow, link) : drawWagon(index, shadow, link);
  const color = engine ? livery.engine : livery.coach;
  const rx = engine ? 5 : 1.8;
  const body = [
    s('rect', { x: -26, y: -10, width: 52, height: 20, rx, fill: color, stroke: '#15171a', 'stroke-width': 0.7 }),
    s('rect', { x: -25.4, y: -8.6, width: 50.8, height: 0.9, fill: livery.stripe, opacity: 0.85 }),
    s('rect', { x: -25.4, y: 7.7, width: 50.8, height: 0.9, fill: livery.stripe, opacity: 0.85 }),
    // Dust greys the middle of the roof, but the colour still tells the kind of train.
    s('rect', { x: -24.5, y: -6.2, width: 49, height: 12.4, rx: 2, fill: '#a9aca9', opacity: 0.26 }),
    ...(engine ? [] : Array.from({ length: 12 }, (_, i) => s('rect', { x: -23 + i * 4, y: -8, width: 0.5, height: 16, fill: '#000', opacity: 0.16 }))),
    s('rect', { x: -26, y: -10, width: 52, height: 20, rx, fill: 'url(#coach-curve)' }),
  ];
  const details = engine
    ? [...box(-20, -4.5, 8, 9, '#6b7074'), ...box(6, -4, 5, 8, '#5f6467'),
        // Pantograph.
        s('path', { d: 'M-8,-4L-2,0L-8,4M4,-4L-2,0L4,4M-2,-6.5V6.5', fill: 'none', stroke: '#1d2023', 'stroke-width': 1 }), s('path', { d: 'M-3,-6.5V6.5', stroke: '#c9ced1', 'stroke-width': 0.7 }),
        s('path', { d: 'M17,-7.4Q23.2,-5.5 23.2,0Q23.2,5.5 17,7.4L16,6Q19.5,4 19.5,0Q19.5,-4 16,-6Z', fill: '#17222b' }), s('path', { d: 'M18,-6.4Q21.8,-4.6 22.2,-1.4L20,-1.2Q19.6,-3.8 17.4,-5.4Z', fill: '#8fb0c4', opacity: 0.8 })]
    : [...box(-19, -3.6, 9, 7.2, '#9ba1a3'), ...box(10, -3.6, 9, 7.2, '#9ba1a3'), ...[-6, -1.5, 3].flatMap((x) => box(x, -1.3, 2.4, 2.6, '#7f8688', 1.2))];
  return s('g', {}, shadow, ...(engine ? [] : [link]), ...body, ...details, night(), ...(engine ? headlights() : []));

}

/** Goods trains carry coal, sand and tanks in turn. */
function drawWagon(index: number, shadow: SVGElement, link: SVGElement): SVGGElement {
  const kind = (['coal', 'sand', 'tank'] as const)[index % 3];
  if (kind === 'tank') {
    return s('g', {}, shadow, link,
      s('rect', { x: -26, y: -8, width: 52, height: 16, rx: 7, fill: '#8f9599' }),
      s('rect', { x: -26, y: -8, width: 52, height: 16, rx: 7, fill: 'url(#coach-curve)' }),
      ...[-13, 0, 13].map((x) => s('rect', { x, y: -8, width: 0.8, height: 16, fill: '#3b3f42', opacity: 0.6 })),
      s('circle', { r: 3, fill: '#5c6165' }), s('circle', { cx: -0.5, cy: -0.5, r: 1.8, fill: '#b9bfc2' }), night());
  }
  const [floor, ...lumpColors] = kind === 'coal' ? ['#26241f', '#3a3733', '#15140f', '#4a463f'] : ['#a98257', '#c09a6b', '#8f6c45', '#b38c5e'];
  const lumps = Array.from({ length: 30 }, (_, i) =>
    s('circle', { cx: -21 + ((i * 17.3) % 42), cy: -5.6 + ((i * 7.7 + index) % 11.4), r: 1.2 + (i % 3) * 0.5, fill: lumpColors[i % 3] }));
  return s('g', {}, shadow, link,
    s('rect', { x: -26, y: -9.5, width: 52, height: 19, rx: 1, fill: '#74432a' }),
    s('rect', { x: -26, y: -9.5, width: 52, height: 1.4, fill: '#a56a47' }),
    s('rect', { x: -23.4, y: -7.2, width: 46.8, height: 14.4, fill: floor }), ...lumps,
    s('rect', { x: -23.4, y: -7.2, width: 46.8, height: 2, fill: '#000', opacity: 0.45 }), night());
}

/** On the Konkan line whole lorries ride on flat wagons. */
function drawLorry(index: number, shadow: SVGElement, link: SVGElement): SVGGElement {
  const load = ['#c8743a', '#3f7d8c', '#8a8f5a', '#b9b2a2'][index % 4];
  const cab = ['#e2a32b', '#c43d2f', '#2f62a0'][index % 3];
  return s('g', {}, shadow, link,
    s('rect', { x: -26, y: -9, width: 52, height: 18, rx: 1, fill: '#4b4f52' }),
    s('path', { d: 'M-26,-7.5H26M-26,7.5H26', stroke: '#8b9094', 'stroke-width': 1 }),
    ...box(-21, -6.5, 30, 13, load), ...[-14, -7, 0, 6].map((x) => s('rect', { x, y: -6.5, width: 0.7, height: 13, fill: '#000', opacity: 0.25 })),
    ...box(11, -5.8, 10, 11.6, cab, 2), s('rect', { x: 16.6, y: -4.8, width: 2.6, height: 9.6, rx: 1, fill: '#1c2730' }), night());
}

/** Shown only in the evening look: the darkness on a roof, then the light in front of the engine. */
const night = () => s('rect', { class: 'evening-only', x: -26, y: -10, width: 52, height: 20, rx: 2, fill: '#14183a', opacity: 0.36 });
const headlights = () => [
  ...[-5, 5].map((cy) => s('circle', { cx: 24.4, cy, r: 1.3, fill: '#fffbe0' })),
  s('path', { class: 'evening-only', d: 'M25,-4L110,-22V22L25,4Z', fill: 'url(#coach-beam)' }),
];
