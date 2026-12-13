// Signed tilt from four image points. Pure. Image coordinates: x right, y DOWN.
import type { AngleReading } from './schemas/capture';
import type { Pt } from './schemas/common';

export const MIN_SEGMENT_PX = 100;
const DEG = 180 / Math.PI;

export interface FourPoints {
  tableLeft: Pt;
  tableRight: Pt;
  edgeNear: Pt; // end of the box edge nearer the table
  edgeFar: Pt; // end farther from the table
}

/**
 * Table vector defines the horizontal (cancels camera roll). Tilt = angle of the edge from the table's
 * normal, positive when the far end leans toward image right.
 */
export function signedTiltFromPoints(p: FourPoints): number {
  for (const q of [p.tableLeft, p.tableRight, p.edgeNear, p.edgeFar]) {
    if (!Number.isFinite(q.xPx) || !Number.isFinite(q.yPx)) throw new Error('non-finite point');
  }
  const tx = p.tableRight.xPx - p.tableLeft.xPx;
  const ty = p.tableRight.yPx - p.tableLeft.yPx;
  const tLen = Math.hypot(tx, ty);
  if (tLen < MIN_SEGMENT_PX) throw new Error('table segment shorter than 100 px');
  const ex = p.edgeFar.xPx - p.edgeNear.xPx;
  const ey = p.edgeFar.yPx - p.edgeNear.yPx;
  const eLen = Math.hypot(ex, ey);
  if (eLen < MIN_SEGMENT_PX) throw new Error('edge segment shorter than 100 px');
  // Unit table direction u (toward image right along the table) and "up" normal n (perpendicular, toward
  // smaller image y when the table is level: n = (ty, -tx)/|t| rotated so that n.y < 0 for level table).
  const ux = tx / tLen;
  const uy = ty / tLen;
  const nx = uy;
  const ny = -ux;
  const along = ex * ux + ey * uy; // component toward table-right
  const up = ex * nx + ey * ny; // component along the normal (up)
  return Math.atan2(along, up) * DEG;
}

export const UNCERTAINTY_DEFAULTS = { fourPointDeg: 1, directReadingDeg: 2 } as const;

export function directReading(magnitudeDeg: number, direction: 'left' | 'right'): number {
  if (!Number.isFinite(magnitudeDeg) || magnitudeDeg < 0 || magnitudeDeg > 90) throw new Error('direct reading must be within 0..90');
  return direction === 'right' ? magnitudeDeg : -magnitudeDeg;
}

export function parsePointsArg(s: string): FourPoints {
  const pts = s.split(';').map((pair) => {
    const [x, y] = pair.split(',').map((n) => Number(n.trim()));
    if (x === undefined || y === undefined || !Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`bad point "${pair}"`);
    return { xPx: x, yPx: y };
  });
  if (pts.length !== 4) throw new Error('--points needs exactly 4 points "x1,y1;x2,y2;x3,y3;x4,y4"');
  const [tableLeft, tableRight, edgeNear, edgeFar] = pts as [Pt, Pt, Pt, Pt];
  return { tableLeft, tableRight, edgeNear, edgeFar };
}

export interface ReadingArgs {
  frameIndex: number;
  timestampSec: number | null;
  timestampSource: AngleReading['timestampSource'];
  points?: string;
  directDeg?: number;
  direction?: 'left' | 'right';
  measuredBy: string;
  fourPointUncertaintyDeg?: number;
  directReadingUncertaintyDeg?: number;
}

export function buildReading(a: ReadingArgs): AngleReading {
  const base = {
    frameIndex: a.frameIndex,
    timestampSec: a.timestampSec,
    timestampSource: a.timestampSource,
    measuredBy: a.measuredBy,
    measuredAt: new Date().toISOString(),
  };
  if (a.points !== undefined) {
    const fp = parsePointsArg(a.points);
    return {
      ...base,
      method: 'FOUR_POINT',
      points: { table: [fp.tableLeft, fp.tableRight], edge: [fp.edgeNear, fp.edgeFar] },
      signedAngleDeg: signedTiltFromPoints(fp),
      uncertaintyDeg: a.fourPointUncertaintyDeg ?? UNCERTAINTY_DEFAULTS.fourPointDeg,
    };
  }
  if (a.directDeg !== undefined && a.direction !== undefined) {
    return {
      ...base,
      method: 'DIRECT_READING',
      signedAngleDeg: directReading(a.directDeg, a.direction),
      uncertaintyDeg: a.directReadingUncertaintyDeg ?? UNCERTAINTY_DEFAULTS.directReadingDeg,
    };
  }
  throw new Error('provide --points or --direct-deg with --direction');
}
