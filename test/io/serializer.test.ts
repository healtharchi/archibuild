import { describe, it, expect } from "vitest";
import { toJSON, fromJSON } from "../../src/app/io/projectSerializer";
import { createNewModel } from "../../src/domain/model/factory";

describe("projectSerializer", () => {
  it("round-trip: serialize then deserialize produces identical model", () => {
    const model = createNewModel("テスト物件");
    const json = toJSON(model);
    const restored = fromJSON(json);
    expect(restored.id).toBe(model.id);
    expect(restored.name).toBe(model.name);
    expect(restored.stories).toHaveLength(model.stories.length);
    expect(restored.masters.walls).toHaveLength(model.masters.walls.length);
  });

  it("throws on invalid JSON structure", () => {
    expect(() => fromJSON('{"app":"Unknown"}')).toThrow();
  });

  it("saved JSON contains formatVersion and app fields", () => {
    const model = createNewModel();
    const parsed = JSON.parse(toJSON(model));
    expect(parsed.formatVersion).toBe(1);
    expect(parsed.app).toBe("ArchiBuild");
    expect(parsed.savedAt).toBeTruthy();
  });
});
