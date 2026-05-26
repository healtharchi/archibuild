import type { BuildingModel, Wall, WallSpec } from "../model/types";
import type { Vec2 } from "../model/types";
import { normalize, sub, perp, scale, add } from "../geometry/vec2";

export type ElevationDirection = "south" | "north" | "east" | "west";

export const ELEVATION_LABELS: Record<ElevationDirection, string> = {
  south: "南立面図",
  north: "北立面図",
  east:  "東立面図",
  west:  "西立面図",
};

export interface ElevRect {
  x: number;   // horizontal position in elevation space (mm)
  y: number;   // bottom of rect (mm above ground, 0 = GL)
  w: number;   // width (mm)
  h: number;   // height (mm)
  kind: "wall" | "window" | "door";
}

export interface ElevDim {
  x1: number; x2: number; y: number; // horizontal dimension line
  label: string;
}

export interface ElevationData {
  direction: ElevationDirection;
  label: string;
  rects: ElevRect[];
  floorLevels: number[];         // world Y of each story base (for floor markers)
  bounds: {
    minX: number; maxX: number;  // horizontal range in elevation space
    minY: number; maxY: number;  // vertical range (mm)
  };
}

// Project world X/Y → elevation horizontal axis
function projH(wx: number, wy: number, dir: ElevationDirection): number {
  switch (dir) {
    case "south": return wx;
    case "north": return -wx;
    case "east":  return -wy;
    case "west":  return wy;
  }
}

// Should openings on this wall be visible from this direction?
// True when the wall runs predominantly parallel to the projection plane
// (e.g., an E-W wall's openings are visible in S/N elevations).
function openingVisible(wall: Wall, dir: ElevationDirection): boolean {
  const dx = Math.abs(wall.end.x - wall.start.x);
  const dy = Math.abs(wall.end.y - wall.start.y);
  const len = Math.hypot(dx, dy);
  if (len < 1) return false;
  switch (dir) {
    case "south":
    case "north": return dx / len > 0.45; // wall has E-W component
    case "east":
    case "west":  return dy / len > 0.45; // wall has N-S component
  }
}

// Width foreshortening factor for an opening on a wall seen from a direction
function openingWidthFactor(wall: Wall, dir: ElevationDirection): number {
  const dx = wall.end.x - wall.start.x;
  const dy = wall.end.y - wall.start.y;
  const len = Math.hypot(dx, dy);
  if (len < 1) return 0;
  switch (dir) {
    case "south":
    case "north": return Math.abs(dx) / len;
    case "east":
    case "west":  return Math.abs(dy) / len;
  }
}

export function generateElevation(
  model: BuildingModel,
  dir: ElevationDirection,
): ElevationData {
  const rects: ElevRect[] = [];
  const floorLevels: number[] = [];

  const specMap    = new Map(model.masters.walls.map((s) => [s.id, s]));
  const openingMap = new Map(model.masters.openings.map((s) => [s.id, s]));

  for (const story of model.stories) {
    floorLevels.push(story.baseElevation);

    for (const wall of story.walls) {
      const spec  = specMap.get(wall.specId) ?? [...specMap.values()][0];
      if (!spec) continue;

      const wallH = wall.heightOverride ?? spec.height ?? story.height;
      const base  = story.baseElevation;
      const half  = spec.thickness / 2;

      // Compute the 4 footprint corners in world XY
      const d = normalize(sub(wall.end, wall.start));
      const n = perp(d);
      const corners: Vec2[] = [
        add(wall.start, scale(n,  half)),
        add(wall.start, scale(n, -half)),
        add(wall.end,   scale(n,  half)),
        add(wall.end,   scale(n, -half)),
      ];

      // Project each corner onto the elevation horizontal axis
      const exValues = corners.map((c) => projH(c.x, c.y, dir));
      const minEx = Math.min(...exValues);
      const maxEx = Math.max(...exValues);
      const exW   = maxEx - minEx;

      // Skip walls that are completely edge-on (< 1mm wide in elevation)
      if (exW < 1) continue;

      rects.push({ x: minEx, y: base, w: exW, h: wallH, kind: "wall" });

      // Openings
      if (openingVisible(wall, dir)) {
        const factor = openingWidthFactor(wall, dir);
        const wallLen = Math.hypot(
          wall.end.x - wall.start.x,
          wall.end.y - wall.start.y,
        );

        for (const op of story.openings.filter((o) => o.wallId === wall.id)) {
          const opSpec = openingMap.get(op.specId);
          if (!opSpec) continue;

          // Center of opening in world XY
          const t   = op.position / wallLen;
          const cx  = wall.start.x + t * (wall.end.x - wall.start.x);
          const cy  = wall.start.y + t * (wall.end.y - wall.start.y);
          const ecx = projH(cx, cy, dir);

          const projW = opSpec.width * factor;
          const opH   = Math.min(opSpec.height, wallH - op.sillHeight);

          if (projW < 1 || opH < 1) continue;

          rects.push({
            x: ecx - projW / 2,
            y: base + op.sillHeight,
            w: projW,
            h: opH,
            kind: opSpec.kind,
          });
        }
      }
    }
  }

  // Bounding box (with margin)
  const MARGIN = 800; // mm
  const wallRects = rects.filter((r) => r.kind === "wall");
  const allX = wallRects.flatMap((r) => [r.x, r.x + r.w]);
  const allY = wallRects.flatMap((r) => [r.y, r.y + r.h]);

  const minX = allX.length > 0 ? Math.min(...allX) - MARGIN : -MARGIN;
  const maxX = allX.length > 0 ? Math.max(...allX) + MARGIN :  MARGIN;
  const minY = 0;
  const maxY = allY.length > 0 ? Math.max(...allY) + MARGIN :  4000;

  return {
    direction: dir,
    label: ELEVATION_LABELS[dir],
    rects,
    floorLevels,
    bounds: { minX, maxX, minY, maxY },
  };
}
