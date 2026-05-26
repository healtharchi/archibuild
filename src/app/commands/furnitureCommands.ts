import type { BuildingModel, FurnitureItem, Vec2 } from "../../domain/model/types";
import { newId } from "../../domain/model/factory";
import type { Command } from "./types";

export function addFurnitureCommand(
  storyId: string, specId: string, position: Vec2, rotation: number,
): Command {
  const id = newId("furn");
  return {
    description: "家具を追加",
    execute(model: BuildingModel): BuildingModel {
      return {
        ...model,
        stories: model.stories.map((s) =>
          s.id !== storyId ? s : { ...s, furnitures: [...s.furnitures, { id, specId, position, rotation }] }
        ),
      };
    },
    undo(model: BuildingModel): BuildingModel {
      return {
        ...model,
        stories: model.stories.map((s) =>
          s.id !== storyId ? s : { ...s, furnitures: s.furnitures.filter((f) => f.id !== id) }
        ),
      };
    },
  };
}

export function deleteFurnitureCommand(storyId: string, furnitureId: string): Command {
  let saved: FurnitureItem | null = null;
  return {
    description: "家具を削除",
    execute(model: BuildingModel): BuildingModel {
      return {
        ...model,
        stories: model.stories.map((s) => {
          if (s.id !== storyId) return s;
          saved = s.furnitures.find((f) => f.id === furnitureId) ?? null;
          return { ...s, furnitures: s.furnitures.filter((f) => f.id !== furnitureId) };
        }),
      };
    },
    undo(model: BuildingModel): BuildingModel {
      if (!saved) return model;
      const item = saved;
      return {
        ...model,
        stories: model.stories.map((s) =>
          s.id !== storyId ? s : { ...s, furnitures: [...s.furnitures, item] }
        ),
      };
    },
  };
}

export function moveFurnitureCommand(storyId: string, furnitureId: string, newPos: Vec2): Command {
  let oldPos: Vec2 = { x: 0, y: 0 };
  return {
    description: "家具を移動",
    execute(model: BuildingModel): BuildingModel {
      return {
        ...model,
        stories: model.stories.map((s) =>
          s.id !== storyId ? s : {
            ...s,
            furnitures: s.furnitures.map((f) => {
              if (f.id !== furnitureId) return f;
              oldPos = f.position;
              return { ...f, position: newPos };
            }),
          }
        ),
      };
    },
    undo(model: BuildingModel): BuildingModel {
      const p = oldPos;
      return {
        ...model,
        stories: model.stories.map((s) =>
          s.id !== storyId ? s : {
            ...s,
            furnitures: s.furnitures.map((f) => f.id !== furnitureId ? f : { ...f, position: p }),
          }
        ),
      };
    },
  };
}

export function rotateFurnitureCommand(storyId: string, furnitureId: string, newRotation: number): Command {
  let oldRot = 0;
  return {
    description: "家具を回転",
    execute(model: BuildingModel): BuildingModel {
      return {
        ...model,
        stories: model.stories.map((s) =>
          s.id !== storyId ? s : {
            ...s,
            furnitures: s.furnitures.map((f) => {
              if (f.id !== furnitureId) return f;
              oldRot = f.rotation;
              return { ...f, rotation: newRotation };
            }),
          }
        ),
      };
    },
    undo(model: BuildingModel): BuildingModel {
      const r = oldRot;
      return {
        ...model,
        stories: model.stories.map((s) =>
          s.id !== storyId ? s : {
            ...s,
            furnitures: s.furnitures.map((f) => f.id !== furnitureId ? f : { ...f, rotation: r }),
          }
        ),
      };
    },
  };
}
