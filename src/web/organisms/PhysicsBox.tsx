import type { JSX } from 'react';
import { comOffsetFromPivot, svgRotationDeg } from '../lib/geometry';

/** Rotates a rectangle about its lower-right pivot (positive tilt leans toward the pivot side). Presentation only. */
export function PhysicsBox({ widthCm, heightCm, angleDeg, lean = 'right' }: { widthCm: number; heightCm: number; angleDeg: number; lean?: 'left' | 'right' }): JSX.Element {
  const scale = 10; // px per cm
  const w = widthCm * scale;
  const h = heightCm * scale;
  const px = 40 + w + 20; // pivot x
  const py = 40 + h + 10; // pivot y (table surface)
  // box occupies x in [px-w, px], y in [py-h, py]; rotate clockwise about the pivot (box leans toward the pivot side).
  const rot = svgRotationDeg(angleDeg);
  const totalW = px + 80;
  const mirror = lean === 'left' ? `translate(${totalW} 0) scale(-1 1)` : undefined;
  const vertical = comOffsetFromPivot(widthCm, heightCm, angleDeg) > 0 ? 'over the threshold' : 'below the threshold';
  return (
    <svg className="physics-svg" viewBox={`0 0 ${totalW} ${py + 40}`} role="img" aria-label={`Box ${widthCm} by ${heightCm} cm tilted ${angleDeg.toFixed(1)} degrees, ${vertical}`}>
      <g {...(mirror ? { transform: mirror } : {})}>
      <line x1="10" y1={py} x2={px + 70} y2={py} className="svg-table" />
      <g transform={`rotate(${rot} ${px} ${py})`}>
        <rect x={px - w} y={py - h} width={w} height={h} className="svg-box" />
        <circle cx={px - w / 2} cy={py - h / 2} r="4" className="svg-com" />
      </g>
      <circle cx={px} cy={py} r="4" className="svg-pivot" />
      <line x1={px} y1={py} x2={px} y2={py - h - 10} className="svg-vertical" strokeDasharray="4 4" />
      </g>
      <text x="10" y="14" className="svg-text">dashed line: vertical through the pivot (red dot = centre of mass)</text>
    </svg>
  );
}
