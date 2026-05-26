import * as THREE from "three";
import earcut from "earcut";
import type { BuildingModel, Wall, WallSpec, Opening, OpeningSpec, RoomUse } from "../model/types";
import type { Vec2 } from "../model/types";
import { sub, normalize, perp, scale, add } from "../geometry/vec2";
import { buildRoofMesh } from "./roofGenerator";

// Shared materials (created once, reused across meshes)
const WALL_MAT = new THREE.MeshStandardMaterial({ color: 0xece8de, roughness: 0.75 });
const GLASS_MAT = new THREE.MeshStandardMaterial({
  color: 0x88ccee,
  roughness: 0.05,
  transparent: true,
  opacity: 0.4,
  depthWrite: false,
});
const DOOR_MAT = new THREE.MeshStandardMaterial({ color: 0xa07850, roughness: 0.65 });
const FLOOR_MAT = new THREE.MeshStandardMaterial({ color: 0xd4c9a8, roughness: 0.9 });

const FLOOR_MAT_BY_USE: Record<RoomUse, THREE.MeshStandardMaterial> = {
  living:   new THREE.MeshStandardMaterial({ color: 0xc8b898, roughness: 0.85 }),
  dining:   new THREE.MeshStandardMaterial({ color: 0xb0c8b0, roughness: 0.85 }),
  kitchen:  new THREE.MeshStandardMaterial({ color: 0xc8c8a0, roughness: 0.7 }),
  bedroom:  new THREE.MeshStandardMaterial({ color: 0xb8b0d0, roughness: 0.9 }),
  bathroom: new THREE.MeshStandardMaterial({ color: 0xa0c0d0, roughness: 0.3 }),
  toilet:   new THREE.MeshStandardMaterial({ color: 0xa8b8c8, roughness: 0.4 }),
  entrance: new THREE.MeshStandardMaterial({ color: 0xb0a888, roughness: 0.7 }),
  corridor: new THREE.MeshStandardMaterial({ color: 0xb8b8b0, roughness: 0.8 }),
  storage:  new THREE.MeshStandardMaterial({ color: 0x989888, roughness: 0.9 }),
  balcony:  new THREE.MeshStandardMaterial({ color: 0x909890, roughness: 0.6 }),
  other:    new THREE.MeshStandardMaterial({ color: 0xd4c9a8, roughness: 0.9 }),
};

function buildBoxGeometry(pts: Vec2[], yBottom: number, yTop: number): THREE.BufferGeometry {
  const flatCoords = pts.flatMap((p) => [p.x, p.y]);
  const triIndices = earcut(flatCoords);

  const verts: number[] = [];
  const faces: number[] = [];
  let vi = 0;

  // Bottom face
  for (const p of pts) verts.push(p.x, yBottom, -p.y);
  for (const idx of triIndices) faces.push(vi + idx);
  vi += pts.length;

  // Top face (reversed winding)
  for (const p of pts) verts.push(p.x, yTop, -p.y);
  for (let i = 0; i < triIndices.length; i += 3)
    faces.push(vi + triIndices[i + 2], vi + triIndices[i + 1], vi + triIndices[i]);
  vi += pts.length;

  // Side faces
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    const p0 = pts[i], p1 = pts[j];
    verts.push(p0.x, yBottom, -p0.y);
    verts.push(p1.x, yBottom, -p1.y);
    verts.push(p1.x, yTop, -p1.y);
    verts.push(p0.x, yTop, -p0.y);
    faces.push(vi, vi + 1, vi + 2, vi, vi + 2, vi + 3);
    vi += 4;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  return geo;
}

function wallFootprint(wall: Wall, spec: WallSpec, uStart: number, uEnd: number, thicknessFactor = 1.0): Vec2[] {
  const d = normalize(sub(wall.end, wall.start));
  const n = perp(d);
  const half = (spec.thickness / 2) * thicknessFactor;
  const a = add(wall.start, scale(d, uStart));
  const b = add(wall.start, scale(d, uEnd));
  return [
    add(a, scale(n, half)),
    add(a, scale(n, -half)),
    add(b, scale(n, -half)),
    add(b, scale(n, half)),
  ];
}

function buildWallGroup(
  wall: Wall,
  specMap: Map<string, WallSpec>,
  openings: Opening[],
  openingSpecMap: Map<string, OpeningSpec>,
  storyHeight: number,
): THREE.Group {
  const group = new THREE.Group();
  group.name = wall.id;

  const spec = specMap.get(wall.specId) ?? [...specMap.values()][0];
  if (!spec) return group;

  const wallH = wall.heightOverride ?? spec.height ?? storyHeight;
  const wallLen = Math.hypot(wall.end.x - wall.start.x, wall.end.y - wall.start.y);

  // Collect openings for this wall, clamped to wall bounds
  const wallOpenings = openings
    .filter((o) => o.wallId === wall.id)
    .map((o) => {
      const opSpec = openingSpecMap.get(o.specId);
      const w = opSpec?.width ?? 900;
      return { o, opSpec, left: o.position - w / 2, right: o.position + w / 2 };
    })
    .filter(({ left, right }) => left >= 0 && right <= wallLen)
    .sort((a, b) => a.left - b.left);

  const addSection = (uStart: number, uEnd: number, y0: number, y1: number) => {
    if (uEnd - uStart < 1 || y1 - y0 < 1) return;
    const pts = wallFootprint(wall, spec, uStart, uEnd);
    const geo = buildBoxGeometry(pts, y0, y1);
    group.add(new THREE.Mesh(geo, WALL_MAT));
  };

  if (wallOpenings.length === 0) {
    addSection(0, wallLen, 0, wallH);
    return group;
  }

  let u = 0;
  for (const { o, opSpec, left, right } of wallOpenings) {
    const opH = opSpec?.height ?? 2000;
    const sh = o.sillHeight;
    const headerH = Math.min(sh + opH, wallH);

    // Solid section before this opening
    addSection(u, left, 0, wallH);

    // Sill (below opening)
    addSection(left, right, 0, sh);

    // Lintel (above opening)
    addSection(left, right, headerH, wallH);

    // Opening fill — thin panel (glass or door)
    const mat = opSpec?.kind === "door" ? DOOR_MAT : GLASS_MAT;
    const pts = wallFootprint(wall, spec, left, right, 0.25);
    const geo = buildBoxGeometry(pts, sh, headerH);
    group.add(new THREE.Mesh(geo, mat));

    u = right;
  }

  // Solid section after last opening
  addSection(u, wallLen, 0, wallH);

  return group;
}

function buildFloorMesh(pts: Vec2[], elevation: number, mat: THREE.MeshStandardMaterial = FLOOR_MAT): THREE.Mesh | null {
  if (pts.length < 3) return null;
  const flat = pts.flatMap((p) => [p.x, p.y]);
  const indices = earcut(flat);
  if (indices.length === 0) return null;

  const verts = pts.flatMap((p) => [p.x, elevation, -p.y]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  return new THREE.Mesh(geo, mat);
}

export function toMesh3D(model: BuildingModel): THREE.Group {
  const group = new THREE.Group();

  for (const story of model.stories) {
    const storyGroup = new THREE.Group();
    storyGroup.position.y = story.baseElevation;
    storyGroup.name = story.id;

    const specMap = new Map(model.masters.walls.map((s) => [s.id, s]));
    const openingSpecMap = new Map(model.masters.openings.map((s) => [s.id, s]));

    for (const wall of story.walls) {
      storyGroup.add(buildWallGroup(wall, specMap, story.openings, openingSpecMap, story.height));
    }

    for (const room of story.rooms) {
      const mat = room.use ? FLOOR_MAT_BY_USE[room.use] : FLOOR_MAT;
      const floor = buildFloorMesh(room.outline, 0, mat);
      if (floor) {
        floor.name = `floor_${room.id}`;
        storyGroup.add(floor);
      }
    }

    group.add(storyGroup);
  }

  // Add roof to the top story
  const topStory = model.stories.reduce((best, s) => s.level > best.level ? s : best);
  const topGroup = group.children.find((c) => c.name === topStory.id) as THREE.Group | undefined;
  if (topGroup) {
    const roofGroup = buildRoofMesh(topStory);
    if (roofGroup) topGroup.add(roofGroup);
  }

  return group;
}
