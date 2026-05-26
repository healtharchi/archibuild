import type { BuildingModel, SectionLine } from "../model/types";
import type { Vec2 } from "../model/types";

export interface SectionRect {
  x: number;   // mm along section axis from p1
  y: number;   // mm above GL (bottom of rect)
  w: number;   // mm wide
  h: number;   // mm tall
  kind: "wall" | "window" | "door";
  cut: boolean; // true = section plane passes through this; false = visible beyond cut
}

export interface SectionData {
  label: string;
  rects: SectionRect[];
  floorLevels: number[];
  sectionLength: number; // |p2 - p1| mm
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
}

function segSegIntersect(
  ax: number, ay: number, bx: number, by: number,
  cx: number, cy: number, dx: number, dy: number,
): { t1: number; t2: number } | null {
  const d1x = bx - ax, d1y = by - ay;
  const d2x = dx - cx, d2y = dy - cy;
  const denom = d1x * d2y - d1y * d2x;
  if (Math.abs(denom) < 1e-10) return null;
  const ex = cx - ax, ey = cy - ay;
  const t1 = (ex * d2y - ey * d2x) / denom;
  const t2 = (ex * d1y - ey * d1x) / denom;
  if (t1 < -1e-6 || t1 > 1 + 1e-6 || t2 < -1e-6 || t2 > 1 + 1e-6) return null;
  return { t1: Math.max(0, Math.min(1, t1)), t2: Math.max(0, Math.min(1, t2)) };
}

export function generateSection(
  model: BuildingModel,
  sl: SectionLine,
): SectionData {
  const rects: SectionRect[] = [];
  const floorLevels: number[] = [];

  const sdx = sl.p2.x - sl.p1.x, sdy = sl.p2.y - sl.p1.y;
  const sectionLength = Math.hypot(sdx, sdy);
  if (sectionLength < 1) {
    return { label: sl.name, rects: [], floorLevels: [], sectionLength: 0,
      bounds: { minX: -1000, maxX: 1000, minY: 0, maxY: 4000 } };
  }
  const sux = sdx / sectionLength, suy = sdy / sectionLength;

  // Look-direction normal (left of p1→p2 = (-suy, sux), right = (suy, -sux))
  const lookNx = sl.lookDirection === "left" ? -suy :  suy;
  const lookNy = sl.lookDirection === "left" ?  sux : -sux;

  const onLookSide = (p: Vec2) =>
    (p.x - sl.p1.x) * lookNx + (p.y - sl.p1.y) * lookNy > -50;

  const specMap    = new Map(model.masters.walls.map((s) => [s.id, s]));
  const openingMap = new Map(model.masters.openings.map((s) => [s.id, s]));

  for (const story of model.stories) {
    floorLevels.push(story.baseElevation);

    for (const wall of story.walls) {
      const spec = specMap.get(wall.specId) ?? model.masters.walls[0];
      if (!spec) continue;

      const wallH = wall.heightOverride ?? spec.height ?? story.height;
      const base  = story.baseElevation;

      // Project wall endpoints onto section axis
      const projStart = (wall.start.x - sl.p1.x) * sux + (wall.start.y - sl.p1.y) * suy;
      const projEnd   = (wall.end.x   - sl.p1.x) * sux + (wall.end.y   - sl.p1.y) * suy;

      const hit = segSegIntersect(
        sl.p1.x, sl.p1.y, sl.p2.x, sl.p2.y,
        wall.start.x, wall.start.y, wall.end.x, wall.end.y,
      );

      if (hit) {
        // ── Cut wall ──────────────────────────────────────────────────────
        const xPos = hit.t1 * sectionLength;
        const wallLen = Math.hypot(wall.end.x - wall.start.x, wall.end.y - wall.start.y);
        const wdx = (wall.end.x - wall.start.x) / wallLen;
        const wdy = (wall.end.y - wall.start.y) / wallLen;
        const sinA = Math.abs(sux * wdy - suy * wdx);
        const cutW = sinA > 0.08
          ? Math.min(spec.thickness / sinA, spec.thickness * 4)
          : spec.thickness;

        rects.push({ x: xPos - cutW / 2, y: base, w: cutW, h: wallH, kind: "wall", cut: true });

        // Openings cut by section plane
        const wallCutPos = hit.t2 * wallLen;
        for (const op of story.openings.filter((o) => o.wallId === wall.id)) {
          const opSpec = openingMap.get(op.specId);
          if (!opSpec) continue;
          if (Math.abs(op.position - wallCutPos) > opSpec.width / 2 + 1) continue;
          const opH = Math.min(opSpec.height, wallH - op.sillHeight);
          if (opH < 1) continue;
          rects.push({ x: xPos - cutW / 2, y: base + op.sillHeight, w: cutW, h: opH,
            kind: opSpec.kind, cut: true });
        }
      } else {
        // ── Visible wall beyond cut ────────────────────────────────────────
        if (!onLookSide(wall.start) && !onLookSide(wall.end)) continue;

        const wdx = wall.end.x - wall.start.x;
        const wdy = wall.end.y - wall.start.y;
        const wLen = Math.hypot(wdx, wdy);
        if (wLen < 1) continue;
        const nx = -wdy / wLen, ny = wdx / wLen;

        // 4 footprint corners
        const half = spec.thickness / 2;
        const corners = [
          { x: wall.start.x + nx * half, y: wall.start.y + ny * half },
          { x: wall.start.x - nx * half, y: wall.start.y - ny * half },
          { x: wall.end.x   + nx * half, y: wall.end.y   + ny * half },
          { x: wall.end.x   - nx * half, y: wall.end.y   - ny * half },
        ];
        const projVals = corners.map(
          (c) => (c.x - sl.p1.x) * sux + (c.y - sl.p1.y) * suy,
        );
        const minProj = Math.min(...projVals);
        const maxProj = Math.max(...projVals);
        if (maxProj < -500 || minProj > sectionLength + 500) continue;

        const clamped = Math.max(0, minProj);
        const clampedMax = Math.min(sectionLength, maxProj);
        if (clampedMax - clamped < 1) continue;

        rects.push({ x: clamped, y: base, w: clampedMax - clamped, h: wallH, kind: "wall", cut: false });

        // Openings visible (not cut)
        for (const op of story.openings.filter((o) => o.wallId === wall.id)) {
          const opSpec = openingMap.get(op.specId);
          if (!opSpec) continue;
          const t   = op.position / wLen;
          const ocx = wall.start.x + t * wdx;
          const ocy = wall.start.y + t * wdy;
          const ecx = (ocx - sl.p1.x) * sux + (ocy - sl.p1.y) * suy;
          const projW = opSpec.width * (Math.abs(sux * wdx / wLen + suy * wdy / wLen));
          const opH   = Math.min(opSpec.height, wallH - op.sillHeight);
          if (projW < 1 || opH < 1) continue;
          rects.push({ x: ecx - projW / 2, y: base + op.sillHeight, w: projW, h: opH,
            kind: opSpec.kind, cut: false });
        }
      }
    }
  }

  const MARGIN = 800;
  const wallRects = rects.filter((r) => r.kind === "wall");
  const allX = wallRects.flatMap((r) => [r.x, r.x + r.w]);
  const allY = wallRects.flatMap((r) => [r.y, r.y + r.h]);
  const minX = allX.length > 0 ? Math.min(...allX) - MARGIN : -MARGIN;
  const maxX = allX.length > 0 ? Math.max(...allX) + MARGIN : sectionLength + MARGIN;
  const maxY = allY.length > 0 ? Math.max(...allY) + MARGIN : 4000;

  return { label: sl.name, rects, floorLevels, sectionLength,
    bounds: { minX, maxX, minY: 0, maxY } };
}
