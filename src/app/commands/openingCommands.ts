import type { BuildingModel, Opening } from "../../domain/model/types";
import { newId } from "../../domain/model/factory";
import type { Command } from "./types";

export function addOpeningCommand(
  storyId: string,
  wallId: string,
  specId: string,
  position: number,
  sillHeight: number,
): Command {
  const openingId = newId("opening");
  return {
    description: "開口部を追加",
    execute(model: BuildingModel): BuildingModel {
      return {
        ...model,
        stories: model.stories.map((s) =>
          s.id !== storyId
            ? s
            : {
                ...s,
                openings: [
                  ...s.openings,
                  { id: openingId, wallId, specId, position, sillHeight },
                ],
              }
        ),
      };
    },
    undo(model: BuildingModel): BuildingModel {
      return {
        ...model,
        stories: model.stories.map((s) =>
          s.id !== storyId
            ? s
            : { ...s, openings: s.openings.filter((o) => o.id !== openingId) }
        ),
      };
    },
  };
}

export function deleteOpeningCommand(storyId: string, openingId: string): Command {
  let saved: Opening | null = null;
  return {
    description: "開口部を削除",
    execute(model: BuildingModel): BuildingModel {
      return {
        ...model,
        stories: model.stories.map((s) => {
          if (s.id !== storyId) return s;
          saved = s.openings.find((o) => o.id === openingId) ?? null;
          return { ...s, openings: s.openings.filter((o) => o.id !== openingId) };
        }),
      };
    },
    undo(model: BuildingModel): BuildingModel {
      if (!saved) return model;
      const op = saved;
      return {
        ...model,
        stories: model.stories.map((s) =>
          s.id !== storyId ? s : { ...s, openings: [...s.openings, op] }
        ),
      };
    },
  };
}

export function changeOpeningSpecCommand(storyId: string, openingId: string, newSpecId: string): Command {
  let oldSpecId = "";
  return {
    description: "開口部種別変更",
    execute(model: BuildingModel): BuildingModel {
      return {
        ...model,
        stories: model.stories.map((s) => {
          if (s.id !== storyId) return s;
          return {
            ...s,
            openings: s.openings.map((o) => {
              if (o.id !== openingId) return o;
              oldSpecId = o.specId;
              return { ...o, specId: newSpecId };
            }),
          };
        }),
      };
    },
    undo(model: BuildingModel): BuildingModel {
      const prev = oldSpecId;
      return {
        ...model,
        stories: model.stories.map((s) =>
          s.id !== storyId ? s : {
            ...s,
            openings: s.openings.map((o) => o.id !== openingId ? o : { ...o, specId: prev }),
          }
        ),
      };
    },
  };
}

export function moveOpeningCommand(storyId: string, openingId: string, newPosition: number): Command {
  let oldPos = 0;
  return {
    description: "開口部位置変更",
    execute(model: BuildingModel): BuildingModel {
      return {
        ...model,
        stories: model.stories.map((s) => {
          if (s.id !== storyId) return s;
          return {
            ...s,
            openings: s.openings.map((o) => {
              if (o.id !== openingId) return o;
              oldPos = o.position;
              return { ...o, position: newPosition };
            }),
          };
        }),
      };
    },
    undo(model: BuildingModel): BuildingModel {
      const p = oldPos;
      return {
        ...model,
        stories: model.stories.map((s) =>
          s.id !== storyId ? s : {
            ...s,
            openings: s.openings.map((o) => o.id !== openingId ? o : { ...o, position: p }),
          }
        ),
      };
    },
  };
}
