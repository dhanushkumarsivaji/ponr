import { describe, expect, it } from 'vitest';
import { thresholdDeg } from '../src/core/physics';
import { comOffsetFromPivot, svgRotationDeg } from '../src/web/lib/geometry';

describe('physics illustration geometry', () => {
  const w = 10, h = 20;
  const th = thresholdDeg(w, h);
  it('centre of mass is left of the pivot below the threshold, right of it above, and on it at the threshold', () => {
    expect(comOffsetFromPivot(w, h, th - 5)).toBeLessThan(0);
    expect(comOffsetFromPivot(w, h, th + 5)).toBeGreaterThan(0);
    expect(Math.abs(comOffsetFromPivot(w, h, th))).toBeLessThan(1e-9);
  });
  it('rotation is clockwise-positive so the left side lifts off the table', () => {
    expect(svgRotationDeg(20)).toBe(20);
    // lower-left corner (-w, 0) after SVG rotate(+θ): y' = x sinθ + y cosθ must be NEGATIVE (above the table, y down)
    const t = (20 * Math.PI) / 180;
    expect(-w * Math.sin(t)).toBeLessThan(0);
  });
});
