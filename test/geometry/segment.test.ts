import { describe, it, expect } from "vitest";
import { collinearOverlap, offsetSegment } from "../../src/domain/geometry/segment";

describe("segment", () => {
  describe("collinearOverlap", () => {
    it("detects overlap of two horizontal segments", () => {
      const s1 = { a: { x: 0, y: 0 }, b: { x: 4000, y: 0 } };
      const s2 = { a: { x: 2000, y: 0 }, b: { x: 6000, y: 0 } };
      const ov = collinearOverlap(s1, s2);
      expect(ov).not.toBeNull();
      expect(ov!.a.x).toBeCloseTo(2000);
      expect(ov!.b.x).toBeCloseTo(4000);
    });

    it("returns null for parallel but non-collinear segments", () => {
      const s1 = { a: { x: 0, y: 0 }, b: { x: 4000, y: 0 } };
      const s2 = { a: { x: 0, y: 200 }, b: { x: 4000, y: 200 } };
      expect(collinearOverlap(s1, s2)).toBeNull();
    });

    it("returns null for perpendicular segments", () => {
      const s1 = { a: { x: 0, y: 0 }, b: { x: 4000, y: 0 } };
      const s2 = { a: { x: 2000, y: -1000 }, b: { x: 2000, y: 1000 } };
      expect(collinearOverlap(s1, s2)).toBeNull();
    });

    it("detects overlap within tolerance", () => {
      const s1 = { a: { x: 0, y: 0 }, b: { x: 4000, y: 0 } };
      const s2 = { a: { x: 2000, y: 0.5 }, b: { x: 6000, y: 0.5 } };
      expect(collinearOverlap(s1, s2, 1.0)).not.toBeNull();
    });
  });

  describe("offsetSegment", () => {
    it("offsets a horizontal segment to the left", () => {
      const seg = { a: { x: 0, y: 0 }, b: { x: 1000, y: 0 } };
      const off = offsetSegment(seg, 60);
      expect(off.a.y).toBeCloseTo(60);
      expect(off.b.y).toBeCloseTo(60);
    });
  });
});
