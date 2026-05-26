import type { BuildingModel, SectionLine, SectionLookDirection } from "../../domain/model/types";
import type { Vec2 } from "../../domain/model/types";
import type { Command } from "./types";
import { newId } from "../../domain/model/factory";

export function addSectionLineCommand(
  storyId: string,
  p1: Vec2,
  p2: Vec2,
  lookDirection: SectionLookDirection,
  name: string,
): Command {
  const id = newId("sl");
  const newLine: SectionLine = { id, name, p1, p2, lookDirection };
  return {
    description: `断面線追加 ${name}`,
    execute(model: BuildingModel): BuildingModel {
      return {
        ...model,
        stories: model.stories.map((s) =>
          s.id !== storyId ? s : { ...s, sectionLines: [...s.sectionLines, newLine] },
        ),
      };
    },
    undo(model: BuildingModel): BuildingModel {
      return {
        ...model,
        stories: model.stories.map((s) =>
          s.id !== storyId ? s : { ...s, sectionLines: s.sectionLines.filter((sl) => sl.id !== id) },
        ),
      };
    },
  };
}

export function deleteSectionLineCommand(storyId: string, sectionLineId: string): Command {
  let saved: SectionLine | undefined;
  return {
    description: "断面線削除",
    execute(model: BuildingModel): BuildingModel {
      return {
        ...model,
        stories: model.stories.map((s) => {
          if (s.id !== storyId) return s;
          saved = s.sectionLines.find((sl) => sl.id === sectionLineId);
          return { ...s, sectionLines: s.sectionLines.filter((sl) => sl.id !== sectionLineId) };
        }),
      };
    },
    undo(model: BuildingModel): BuildingModel {
      if (!saved) return model;
      const sl = saved;
      return {
        ...model,
        stories: model.stories.map((s) =>
          s.id !== storyId ? s : { ...s, sectionLines: [...s.sectionLines, sl] },
        ),
      };
    },
  };
}
