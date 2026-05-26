import type { BuildingModel, Story } from "../../domain/model/types";

function dxfHeader(units = 4): string {
  // units=4 → mm
  return `0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1009\n9\n$INSUNITS\n70\n${units}\n0\nENDSEC\n`;
}

function dxfLayerDef(name: string, color: number): string {
  return `0\nLAYER\n2\n${name}\n70\n0\n62\n${color}\n6\nCONTINUOUS\n`;
}

function dxfTables(): string {
  return (
    `0\nSECTION\n2\nTABLES\n` +
    `0\nTABLE\n2\nLAYER\n70\n6\n` +
    dxfLayerDef("WALLS", 7) +
    dxfLayerDef("ROOMS", 3) +
    dxfLayerDef("OPENINGS", 5) +
    dxfLayerDef("FURNITURE", 4) +
    dxfLayerDef("DIMS", 2) +
    dxfLayerDef("SECTION_LINES", 6) +
    `0\nENDTAB\n0\nENDSEC\n`
  );
}

function fmt(n: number): string {
  return n.toFixed(3);
}

function dxfLine(layer: string, x1: number, y1: number, x2: number, y2: number): string {
  return `0\nLINE\n8\n${layer}\n10\n${fmt(x1)}\n20\n${fmt(y1)}\n11\n${fmt(x2)}\n21\n${fmt(y2)}\n`;
}

function dxfPolyline(layer: string, pts: Array<{ x: number; y: number }>, closed = true): string {
  let s = `0\nPOLYLINE\n8\n${layer}\n70\n${closed ? 1 : 0}\n`;
  for (const p of pts) {
    s += `0\nVERTEX\n8\n${layer}\n10\n${fmt(p.x)}\n20\n${fmt(p.y)}\n`;
  }
  s += `0\nSEQEND\n`;
  return s;
}

function dxfText(layer: string, x: number, y: number, height: number, text: string): string {
  return `0\nTEXT\n8\n${layer}\n10\n${fmt(x)}\n20\n${fmt(y)}\n40\n${fmt(height)}\n1\n${text}\n72\n1\n11\n${fmt(x)}\n21\n${fmt(y)}\n`;
}

function dxfRotatedRect(
  layer: string, cx: number, cy: number, w: number, d: number, rotDeg: number
): string {
  const r = (rotDeg * Math.PI) / 180;
  const cos = Math.cos(r);
  const sin = Math.sin(r);
  const hw = w / 2, hd = d / 2;
  const corners = [
    [-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd],
  ].map(([lx, ly]) => ({
    x: cx + lx * cos - ly * sin,
    y: cy + lx * sin + ly * cos,
  }));
  return dxfPolyline(layer, corners, true);
}

function storyToDxf(
  story: Story,
  wallSpecMap: Map<string, { thickness: number }>,
  furnSpecMap: Map<string, { width: number; depth: number; name: string }>,
): string {
  let entities = "";

  // Rooms
  for (const room of story.rooms) {
    entities += dxfPolyline("ROOMS", room.outline, true);
    const cx = room.outline.reduce((a, p) => a + p.x, 0) / room.outline.length;
    const cy = room.outline.reduce((a, p) => a + p.y, 0) / room.outline.length;
    entities += dxfText("ROOMS", cx, cy, 200, room.name);
  }

  // Walls (double lines showing thickness)
  for (const wall of story.walls) {
    const dx = wall.end.x - wall.start.x;
    const dy = wall.end.y - wall.start.y;
    const len = Math.hypot(dx, dy);
    if (len < 1) continue;
    const nx = -dy / len, ny = dx / len;
    const half = (wallSpecMap.get(wall.specId)?.thickness ?? 120) / 2;
    entities += dxfLine("WALLS",
      wall.start.x + nx * half, wall.start.y + ny * half,
      wall.end.x   + nx * half, wall.end.y   + ny * half,
    );
    entities += dxfLine("WALLS",
      wall.start.x - nx * half, wall.start.y - ny * half,
      wall.end.x   - nx * half, wall.end.y   - ny * half,
    );
    entities += dxfLine("WALLS",
      wall.start.x + nx * half, wall.start.y + ny * half,
      wall.start.x - nx * half, wall.start.y - ny * half,
    );
    entities += dxfLine("WALLS",
      wall.end.x + nx * half, wall.end.y + ny * half,
      wall.end.x - nx * half, wall.end.y - ny * half,
    );
  }

  // Furniture
  for (const furn of story.furnitures) {
    const spec = furnSpecMap.get(furn.specId);
    if (!spec) continue;
    entities += dxfRotatedRect("FURNITURE",
      furn.position.x, furn.position.y,
      spec.width, spec.depth, furn.rotation,
    );
    entities += dxfText("FURNITURE",
      furn.position.x, furn.position.y, 150, spec.name,
    );
  }

  // Section lines
  for (const sl of story.sectionLines) {
    entities += dxfLine("SECTION_LINES", sl.p1.x, sl.p1.y, sl.p2.x, sl.p2.y);
    entities += dxfText("SECTION_LINES", sl.p1.x + 100, sl.p1.y + 100, 200, sl.name);
  }

  return entities;
}

export function exportDxf(model: BuildingModel): string {
  const wallSpecMap = new Map(model.masters.walls.map((s) => [s.id, { thickness: s.thickness }]));
  const furnSpecMap = new Map(
    (model.masters.furnitures ?? []).map((s) => [s.id, { width: s.width, depth: s.depth, name: s.name }])
  );

  let dxf = dxfHeader();
  dxf += dxfTables();
  dxf += "0\nSECTION\n2\nENTITIES\n";

  for (const story of model.stories) {
    dxf += storyToDxf(story, wallSpecMap, furnSpecMap);
  }

  dxf += "0\nENDSEC\n0\nEOF\n";
  return dxf;
}

export function downloadDxf(model: BuildingModel): void {
  const content = exportDxf(model);
  const blob = new Blob([content], { type: "application/dxf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${model.name || "archibuild"}.dxf`;
  a.click();
  URL.revokeObjectURL(url);
}
