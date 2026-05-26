import * as THREE from "three";
import type { Story } from "../model/types";

const ROOF_MAT = new THREE.MeshStandardMaterial({ color: 0x8b6347, roughness: 0.85, side: THREE.DoubleSide });
const EAVE_MAT = new THREE.MeshStandardMaterial({ color: 0x6a4a2e, roughness: 0.9 });

export function buildRoofMesh(story: Story): THREE.Group | null {
  // Compute footprint from walls, fall back to rooms
  const pts = story.walls.length > 0
    ? story.walls.flatMap((w) => [w.start, w.end])
    : story.rooms.flatMap((r) => r.outline);
  if (pts.length === 0) return null;

  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const W = maxX - minX, D = maxY - minY;
  if (W < 100 || D < 100) return null;

  const OVERHANG = story.roof?.eaveOverhang ?? 600;
  const PITCH = story.roof?.pitch ?? 0.3;
  const roofBaseY = story.height; // local y (above story base)

  // Eave rectangle with overhang
  const ex0 = minX - OVERHANG, ex1 = maxX + OVERHANG;
  const ey0 = minY - OVERHANG, ey1 = maxY + OVERHANG;
  const EW = ex1 - ex0, ED = ey1 - ey0;

  // Work with longer axis = W2, shorter = D2
  const swapped = ED > EW;
  const W2 = swapped ? ED : EW;
  const D2 = swapped ? EW : ED;
  const ox = swapped ? ey0 : ex0;
  const oy = swapped ? ex0 : ey0;

  const ridgeH = (D2 / 2) * PITCH;

  // World coordinate helper (local to storyGroup)
  const v3 = (u: number, vv: number, h: number): THREE.Vector3 => {
    const wx = swapped ? oy + vv : ox + u;
    const wy = roofBaseY + h;
    const wz = swapped ? -(ox + u) : -(oy + vv);
    return new THREE.Vector3(wx, wy, wz);
  };

  // Eave corners
  const c0 = v3(0,  0,  0);
  const c1 = v3(W2, 0,  0);
  const c2 = v3(W2, D2, 0);
  const c3 = v3(0,  D2, 0);

  // Ridge vertices
  const r0 = v3(D2 / 2,       D2 / 2, ridgeH);
  const r1 = v3(W2 - D2 / 2,  D2 / 2, ridgeH);

  // Faces: [c0,c1,r1,r0] front, [c1,c2,r1] right end, [c2,c3,r0,r1] back, [c3,c0,r0] left end
  type Face = THREE.Vector3[];
  const faces: Face[] = [
    [c0, c1, r1, r0],
    [c1, c2, r1],
    [c2, c3, r0, r1],
    [c3, c0, r0],
  ];

  const verts: number[] = [];
  const idxs: number[] = [];
  let vi = 0;

  for (const face of faces) {
    if (face.length === 3) {
      for (const p of face) verts.push(p.x, p.y, p.z);
      idxs.push(vi, vi + 1, vi + 2);
      vi += 3;
    } else {
      for (const p of face) verts.push(p.x, p.y, p.z);
      idxs.push(vi, vi + 1, vi + 2, vi, vi + 2, vi + 3);
      vi += 4;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  geo.setIndex(idxs);
  geo.computeVertexNormals();

  const group = new THREE.Group();
  group.name = "roof";
  group.add(new THREE.Mesh(geo, ROOF_MAT));

  // Eave fascia board (thin box around perimeter)
  const FASCIA_H = 120;
  const fasciaPoints: [THREE.Vector3, THREE.Vector3][] = [
    [c0, c1], [c1, c2], [c2, c3], [c3, c0],
  ];
  for (const [a, b] of fasciaPoints) {
    const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    const len = a.distanceTo(b);
    const dir = new THREE.Vector3().subVectors(b, a).normalize();
    const boxGeo = new THREE.BoxGeometry(
      Math.abs(dir.x) > 0.5 ? len : 60,
      FASCIA_H,
      Math.abs(dir.z) > 0.5 ? len : 60,
    );
    const mesh = new THREE.Mesh(boxGeo, EAVE_MAT);
    mesh.position.set(mid.x, roofBaseY - FASCIA_H / 2, mid.z);
    group.add(mesh);
  }

  return group;
}
