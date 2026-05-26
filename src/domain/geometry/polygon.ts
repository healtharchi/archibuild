import type { Vec2 } from "../model/types";
import { cross, sub } from "./vec2";

/** Signed area (positive = counter-clockwise). */
export function signedArea(pts: Vec2[]): number {
  let area = 0;
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    area += cross(pts[i], pts[j]);
  }
  return area / 2;
}

export function area(pts: Vec2[]): number {
  return Math.abs(signedArea(pts));
}

/** Ensure clockwise order (positive signed area in screen coords with y-down).
 *  Domain uses y=North (math coords), so clockwise = negative signed area. */
export function ensureClockwise(pts: Vec2[]): Vec2[] {
  return signedArea(pts) > 0 ? [...pts].reverse() : pts;
}

export function centroid(pts: Vec2[]): Vec2 {
  const n = pts.length;
  let sx = 0, sy = 0;
  for (const p of pts) { sx += p.x; sy += p.y; }
  return { x: sx / n, y: sy / n };
}

/** Axis-aligned bounding box. */
export function bbox(pts: Vec2[]): { min: Vec2; max: Vec2 } {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { min: { x: minX, y: minY }, max: { x: maxX, y: maxY } };
}

/** Offset polygon outward by `amount` (positive = expand). */
export function offsetPolygon(pts: Vec2[], amount: number): Vec2[] {
  const n = pts.length;
  const result: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n];
    const curr = pts[i];
    const next = pts[(i + 1) % n];
    const d1 = sub(curr, prev);
    const d2 = sub(next, curr);
    const len1 = Math.sqrt(d1.x * d1.x + d1.y * d1.y);
    const len2 = Math.sqrt(d2.x * d2.x + d2.y * d2.y);
    const n1 = len1 > 1e-10 ? { x: -d1.y / len1, y: d1.x / len1 } : { x: 0, y: 0 };
    const n2 = len2 > 1e-10 ? { x: -d2.y / len2, y: d2.x / len2 } : { x: 0, y: 0 };
    const nx = (n1.x + n2.x) / 2;
    const ny = (n1.y + n2.y) / 2;
    const miterLen = Math.sqrt(nx * nx + ny * ny);
    const scale = miterLen > 1e-10 ? amount / (miterLen * miterLen) : amount;
    result.push({ x: curr.x + nx * scale, y: curr.y + ny * scale });
  }
  return result;
}
