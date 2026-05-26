import { describe, it, expect } from "vitest";
import { generateWalls } from "../../src/domain/generators/wallGenerator";
import { Room } from "../../src/domain/model/types";

const DEFAULT_SPEC_ID = "ws_default";

function makeRoom(id: string, x: number, y: number, w: number, h: number, name = "部屋"): Room {
  return {
    id,
    name,
    outline: [
      { x, y },
      { x: x + w, y },
      { x: x + w, y: y + h },
      { x, y: y + h },
    ],
  };
}

describe("wallGenerator", () => {
  it("single rectangular room produces 4 outer walls", () => {
    const rooms = [makeRoom("r1", 0, 0, 4000, 5000)];
    const walls = generateWalls({ rooms, masters: [], defaultWallSpecId: DEFAULT_SPEC_ID, existingWalls: [] });
    expect(walls).toHaveLength(4);
    expect(walls.every((w) => !w.isShared)).toBe(true);
  });

  it("two adjacent rooms share 1 wall — total 7 walls", () => {
    const rooms = [
      makeRoom("r1", 0, 0, 4000, 5000),
      makeRoom("r2", 4000, 0, 3000, 5000),
    ];
    const walls = generateWalls({ rooms, masters: [], defaultWallSpecId: DEFAULT_SPEC_ID, existingWalls: [] });
    expect(walls).toHaveLength(7);
    const shared = walls.filter((w) => w.isShared);
    expect(shared).toHaveLength(1);
  });

  it("manual walls are preserved", () => {
    const rooms = [makeRoom("r1", 0, 0, 4000, 5000)];
    const manual = [
      {
        id: "manual1",
        start: { x: 1000, y: 1000 },
        end: { x: 3000, y: 1000 },
        specId: DEFAULT_SPEC_ID,
      },
    ];
    const walls = generateWalls({
      rooms,
      masters: [],
      defaultWallSpecId: DEFAULT_SPEC_ID,
      existingWalls: manual,
    });
    expect(walls.some((w) => w.id === "manual1")).toBe(true);
  });

  it("adjacent edges with sub-mm tolerance are treated as shared", () => {
    const rooms = [
      makeRoom("r1", 0, 0, 4000, 5000),
      { id: "r2", name: "部屋2", outline: [
        { x: 4000.5, y: 0 },
        { x: 7000, y: 0 },
        { x: 7000, y: 5000 },
        { x: 4000.5, y: 5000 },
      ]},
    ];
    const walls = generateWalls({ rooms, masters: [], defaultWallSpecId: DEFAULT_SPEC_ID, existingWalls: [] });
    const shared = walls.filter((w) => w.isShared);
    expect(shared).toHaveLength(1);
  });
});
