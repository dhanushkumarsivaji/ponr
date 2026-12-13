// Pure geometry for the physics illustration (browser-safe, no I/O).
const RAD = Math.PI / 180;

/**
 * Horizontal offset of the centre of mass from the pivot, in the same units as w and h, for a box that tips
 * about its lower-right bottom edge. Screen convention: x right. Positive means the centre of mass is on the
 * far side of the vertical through the pivot, i.e. past the tipping threshold.
 * Derivation: COM is at (-w/2, -h/2) from the pivot (y down). A clockwise screen rotation by θ gives
 * x' = x·cosθ − y·sinθ = −(w/2)cosθ + (h/2)sinθ.
 */
export function comOffsetFromPivot(w: number, h: number, angleDeg: number): number {
  const t = angleDeg * RAD;
  return -(w / 2) * Math.cos(t) + (h / 2) * Math.sin(t);
}

/** SVG rotate() angle: positive is clockwise on screen, which lifts the left side of a box pivoting on its right edge. */
export const svgRotationDeg = (angleDeg: number): number => angleDeg;
