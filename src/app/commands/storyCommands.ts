import type { BuildingModel, Story } from "../../domain/model/types";
import type { Command } from "./types";
import { createStory } from "../../domain/model/factory";

export function addStoryCommand(): Command {
  let newStory: Story | null = null;
  return {
    description: "階追加",
    execute(model: BuildingModel): BuildingModel {
      const maxLevel = Math.max(...model.stories.map((s) => s.level));
      const level = maxLevel + 1;
      const name = `${level + 1}F`;
      newStory = createStory(level, name);
      return { ...model, stories: [...model.stories, newStory] };
    },
    undo(model: BuildingModel): BuildingModel {
      if (!newStory) return model;
      const id = newStory.id;
      return { ...model, stories: model.stories.filter((s) => s.id !== id) };
    },
  };
}

export function updateStoryCommand(
  storyId: string,
  changes: { ceilingHeight?: number; height?: number; name?: string },
): Command {
  let oldValues: { ceilingHeight: number; height: number; name: string } | null = null;
  return {
    description: "階情報変更",
    execute(model: BuildingModel): BuildingModel {
      return {
        ...model,
        stories: model.stories.map((s) => {
          if (s.id !== storyId) return s;
          oldValues = { ceilingHeight: s.ceilingHeight, height: s.height, name: s.name };
          return { ...s, ...changes };
        }),
      };
    },
    undo(model: BuildingModel): BuildingModel {
      if (!oldValues) return model;
      const ov = oldValues;
      return {
        ...model,
        stories: model.stories.map((s) => s.id !== storyId ? s : { ...s, ...ov }),
      };
    },
  };
}

export function deleteStoryCommand(storyId: string): Command {
  let saved: Story | undefined;
  let savedIndex = -1;
  return {
    description: "階削除",
    execute(model: BuildingModel): BuildingModel {
      savedIndex = model.stories.findIndex((s) => s.id === storyId);
      saved = model.stories[savedIndex];
      return { ...model, stories: model.stories.filter((s) => s.id !== storyId) };
    },
    undo(model: BuildingModel): BuildingModel {
      if (!saved) return model;
      const stories = [...model.stories];
      stories.splice(savedIndex, 0, saved);
      return { ...model, stories };
    },
  };
}
