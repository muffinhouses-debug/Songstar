/* Game screens are drawn on a virtual stage and scaled to the window, like a console game on a TV. */
export type Layout = 'wide' | 'compact' | 'tall';

/** The smallest stage each layout is designed for, in virtual pixels. */
const BASE = {
  wide: [1080, 660],
  compact: [640, 340],
  tall: [360, 640],
  tablet: [640, 860],
} as const;

export interface Fit { layout: Layout; width: number; height: number; scale: number }

/** Picks the layout for a window and the stage size that fills it completely at one scale. */
export function fitStage(w: number, h: number): Fit {
  const landscape = w >= h * 1.2;
  const layout: Layout = !landscape ? 'tall' : w < 860 || h < 560 ? 'compact' : 'wide';
  const [bw, bh] = BASE[layout === 'tall' && w >= 700 ? 'tablet' : layout];
  const scale = Math.min(w / bw, h / bh) || 1;
  return { layout, width: w / scale, height: h / scale, scale };
}
