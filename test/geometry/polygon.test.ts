import { describe, it, expect } from "vitest";
import { signedArea, area, ensureClockwise } from "../../src/domain/geometry/polygon";

describe("polygon", () => {
  const square = [
    { x: 0, y: 0 },
    { x: 4000, y: 0 },
    { x: 4000, y: 5000 },
    { x: 0, y: 5000 },
  ];

  it("calculates area of 4m×5m room", () => {
    expect(area(square)).toBeCloseTo(20_000_000); // mm² = 20㎡
  });

  it("ensureClockwise reverses CCW polygon", () => {
    const cw = ensureClockwise(square);
    expect(signedArea(cw)).toBeLessThan(0);
  });

  it("ensureClockwise keeps CW polygon as-is", () => {
    const cwSquare = [...square].reverse();
    const result = ensureClockwise(cwSquare);
    expect(signedArea(result)).toBeLessThan(0);
  });
});
