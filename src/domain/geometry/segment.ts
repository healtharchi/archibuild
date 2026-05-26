import type { Vec2 } from "../model/types";
import { dot, sub, length, scale, add, cross } from "./vec2";

export interface Segment {
  a: Vec2;
  b: Vec2;
}

/** Parameter t along segment where p is closest. Clamps to [0,1]. */
export function closestT(seg: Segment, p: Vec2): number {
  const d = sub(seg.b, seg.a);
  const len2 = d.x * d.x + d.y * d.y;
  if (len2 < 1e-12) return 0;
  return Math.max(0, Math.min(1, dot(sub(p, seg.a), d) / len2));
}

export function closestPoint(seg: Segment, p: Vec2): Vec2 {
  const t = closestT(seg, p);
  return add(seg.a, scale(sub(seg.b, seg.a), t));
}

export function distToSegment(p: Vec2, seg: Segment): number {
  return length(sub(p, closestPoint(seg, p)));
}

/** Check if two segments are collinear and overlapping.
 *  Returns the overlap segment or null if none. */
export function collinearOverlap(
  s1: Segment,
  s2: Segment,
  tol = 1.0
): Segment | null {
  const d1 = sub(s1.b, s1.a);
  const len1 = length(d1);
  if (len1 < 1e-10) return null;
  const u = { x: d1.x / len1, y: d1.y / len1 };

  // Check collinearity: perpendicular distance from s2 endpoints to s1 line
  const distA2 = Math.abs(cross(u, sub(s2.a, s1.a)));
  const distB2 = Math.abs(cross(u, sub(s2.b, s1.a)));
  if (distA2 > tol || distB2 > tol) return null;

  // Project onto s1 axis
  const t1a = dot(u, sub(s1.a, s1.a));   // 0
  const t1b = dot(u, sub(s1.b, s1.a));   // len1
  const t2a = dot(u, sub(s2.a, s1.a));
  const t2b = dot(u, sub(s2.b, s1.a));

  const overlapMin = Math.max(Math.min(t1a, t1b), Math.min(t2a, t2b));
  const overlapMax = Math.min(Math.max(t1a, t1b), Math.max(t2a, t2b));

  if (overlapMax - overlapMin < tol) return null;

  return {
    a: add(s1.a, scale(u, overlapMin)),
    b: add(s1.a, scale(u, overlapMax)),
  };
}

/** Parallel offset of a segment (positive = left side). */
export function offsetSegment(seg: Segment, offset: number): Segment {
  const d = sub(seg.b, seg.a);
  const len = length(d);
  if (len < 1e-10) return seg;
  const n = { x: -d.y / len, y: d.x / len };
  return {
    a: add(seg.a, scale(n, offset)),
    b: add(seg.b, scale(n, offset)),
  };
}

/** Intersection point of two infinite lines defined by segments. Returns null if parallel. */
export function lineIntersect(
  s1: Segment,
  s2: Segment
): Vec2 | null {
  const d1 = sub(s1.b, s1.a);
  const d2 = sub(s2.b, s2.a);
  const denom = cross(d1, d2);
  if (Math.abs(denom) < 1e-10) return null;
  const diff = sub(s2.a, s1.a);
  const t = cross(diff, d2) / denom;
  return add(s1.a, scale(d1, t));
}
