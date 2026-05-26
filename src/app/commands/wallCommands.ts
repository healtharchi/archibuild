import type { BuildingModel, Wall } from "../../domain/model/types";
import type { Vec2 } from "../../domain/model/types";
import type { Command } from "./types";
import { newId } from "../../domain/model/factory";

export function addWallCommand(storyId: string, start: Vec2, end: Vec2, specId: string): Command {
  const wall: Wall = { id: newId("wall"), start, end, specId, isShared: false };
  return {
    description: "壁追加",
    execute(model: BuildingModel): BuildingModel {
      return {
        ...model,
        stories: model.stories.map((s) =>
          s.id !== storyId ? s : { ...s, walls: [...s.walls, wall] }
        ),
      };
    },
    undo(model: BuildingModel): BuildingModel {
      return {
        ...model,
        stories: model.stories.map((s) =>
          s.id !== storyId ? s : { ...s, walls: s.walls.filter((w) => w.id !== wall.id) }
        ),
      };
    },
  };
}

export function changeWallSpecCommand(storyId: string, wallId: string, newSpecId: string): Command {
  let oldSpecId = "";
  return {
    description: "壁種別変更",
    execute(model) {
      return {
        ...model,
        stories: model.stories.map((s) => {
          if (s.id !== storyId) return s;
          return {
            ...s,
            walls: s.walls.map((w) => {
              if (w.id !== wallId) return w;
              oldSpecId = w.specId;
              return { ...w, specId: newSpecId };
            }),
          };
        }),
      };
    },
    undo(model) {
      return {
        ...model,
        stories: model.stories.map((s) =>
          s.id !== storyId ? s : {
            ...s,
            walls: s.walls.map((w) => w.id !== wallId ? w : { ...w, specId: oldSpecId }),
          }
        ),
      };
    },
  };
}

export function deleteWallCommand(storyId: string, wallId: string): Command {
  let saved: Wall | undefined;
  return {
    description: "壁削除",
    execute(model: BuildingModel): BuildingModel {
      return {
        ...model,
        stories: model.stories.map((s) => {
          if (s.id !== storyId) return s;
          saved = s.walls.find((w) => w.id === wallId);
          return { ...s, walls: s.walls.filter((w) => w.id !== wallId) };
        }),
      };
    },
    undo(model: BuildingModel): BuildingModel {
      if (!saved) return model;
      const w = saved;
      return {
        ...model,
        stories: model.stories.map((s) =>
          s.id !== storyId ? s : { ...s, walls: [...s.walls, w] }
        ),
      };
    },
  };
}
