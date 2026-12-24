import { describe, expect, it } from 'vitest';
import { fitStage } from './fit';

describe('fitStage', () => {
  it('fills the window exactly and never goes below the size a layout is designed for', () => {
    const min = { wide: [1080, 660], compact: [640, 340], tall: [360, 640] };
    for (let w = 280; w <= 3840; w += 89)
      for (let h = 240; h <= 2160; h += 83) {
        const f = fitStage(w, h);
        expect(f.width * f.scale).toBeCloseTo(w);
        expect(f.height * f.scale).toBeCloseTo(h);
        expect(f.width).toBeGreaterThanOrEqual(min[f.layout][0] - 0.01);
        expect(f.height).toBeGreaterThanOrEqual(min[f.layout][1] - 0.01);
      }
  });

  it.each([
    [1920, 1080, 'wide'], [1024, 768, 'wide'], [844, 390, 'compact'], [390, 664, 'tall'], [820, 1180, 'tall'],
  ])('%i x %i uses the %s layout', (w, h, layout) => expect(fitStage(w, h).layout).toBe(layout));
});
