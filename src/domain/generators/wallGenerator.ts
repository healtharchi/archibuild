import type { Room, Wall, WallSpec } from "../model/types";
import { newId } from "../model/factory";
import { ensureClockwise } from "../geometry/polygon";
import { collinearOverlap } from "../geometry/segment";
import type { Segment } from "../geometry/segment";
import { sub, length } from "../geometry/vec2";

export interface WallGenInput {
  rooms: Room[];
  masters: WallSpec[];
  defaultWallSpecId: string;
  existingWalls: Wall[];
  tolerance?: number;
}

/** Generate walls for one story from its rooms.
 *  - Adjacent room edges become a single shared wall
 *  - Manually placed walls (no generatedFrom) are preserved
 */
export function generateWalls(input: WallGenInput): Wall[] {
  const { rooms, defaultWallSpecId, existingWalls, tolerance = 1.0 } = input;

  // Preserve manually created walls
  const manualWalls = existingWalls.filter((w) => !w.generatedFrom);

  if (rooms.length === 0) return manualWalls;

  // Step 1: Normalize room polygons to clockwise
  const normalizedRooms = rooms.map((r) => ({
    ...r,
    outline: ensureClockwise(r.outline),
  }));

  // Step 2: Extract all edges with room ownership
  type RoomEdge = { seg: Segment; roomId: string };
  const edges: RoomEdge[] = [];
  for (const room of normalizedRooms) {
    const pts = room.outline;
    for (let i = 0; i < pts.length; i++) {
      edges.push({
        seg: { a: pts[i], b: pts[(i + 1) % pts.length] },
        roomId: room.id,
      });
    }
  }

  // Step 3: Detect shared edges (collinear + overlapping between different rooms)
  const usedIndices = new Set<number>();
  const sharedWalls: Wall[] = [];
  const outerEdges: RoomEdge[] = [];

  for (let i = 0; i < edges.length; i++) {
    for (let j = i + 1; j < edges.length; j++) {
      if (edges[i].roomId === edges[j].roomId) continue;
      if (usedIndices.has(i) || usedIndices.has(j)) continue;

      const overlap = collinearOverlap(edges[i].seg, edges[j].seg, tolerance);
      if (overlap) {
        const segLen = length(sub(overlap.b, overlap.a));
        if (segLen < tolerance) continue;

        sharedWalls.push({
          id: newId("wall"),
          start: overlap.a,
          end: overlap.b,
          specId: defaultWallSpecId,
          isShared: true,
          generatedFrom: edges[i].roomId,
        });
        usedIndices.add(i);
        usedIndices.add(j);
      }
    }
  }

  // Step 4: Remaining edges become outer walls
  for (let i = 0; i < edges.length; i++) {
    if (!usedIndices.has(i)) {
      outerEdges.push(edges[i]);
    }
  }

  const outerWalls: Wall[] = outerEdges.map((e) => ({
    id: newId("wall"),
    start: e.seg.a,
    end: e.seg.b,
    specId: defaultWallSpecId,
    isShared: false,
    generatedFrom: e.roomId,
  }));

  return [...manualWalls, ...sharedWalls, ...outerWalls];
}
