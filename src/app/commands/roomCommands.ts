import type { BuildingModel, Room, Vec2, RoomUse } from "../../domain/model/types";
import { newId } from "../../domain/model/factory";
import { generateWalls } from "../../domain/generators/wallGenerator";
import type { Command } from "./types";

function updateStoryWalls(model: BuildingModel, storyId: string): BuildingModel {
  return {
    ...model,
    stories: model.stories.map((s) => {
      if (s.id !== storyId) return s;
      const walls = generateWalls({
        rooms: s.rooms,
        masters: model.masters.walls,
        defaultWallSpecId: model.masters.walls[0]?.id ?? "",
        existingWalls: s.walls,
      });
      return { ...s, walls };
    }),
  };
}

export function addRoomCommand(storyId: string, outline: Vec2[], name: string): Command {
  const roomId = newId("room");
  return {
    description: `Add room "${name}"`,
    execute(model) {
      const updated = {
        ...model,
        stories: model.stories.map((s) =>
          s.id !== storyId
            ? s
            : { ...s, rooms: [...s.rooms, { id: roomId, name, outline }] }
        ),
      };
      return updateStoryWalls(updated, storyId);
    },
    undo(model) {
      const updated = {
        ...model,
        stories: model.stories.map((s) =>
          s.id !== storyId
            ? s
            : { ...s, rooms: s.rooms.filter((r) => r.id !== roomId) }
        ),
      };
      return updateStoryWalls(updated, storyId);
    },
  };
}

export function deleteRoomCommand(storyId: string, roomId: string): Command {
  let savedRoom: Room | null = null;
  return {
    description: "部屋を削除",
    execute(model) {
      savedRoom =
        model.stories.find((s) => s.id === storyId)?.rooms.find((r) => r.id === roomId) ?? null;
      const updated = {
        ...model,
        stories: model.stories.map((s) =>
          s.id !== storyId ? s : { ...s, rooms: s.rooms.filter((r) => r.id !== roomId) }
        ),
      };
      return updateStoryWalls(updated, storyId);
    },
    undo(model) {
      if (!savedRoom) return model;
      const room = savedRoom;
      const updated = {
        ...model,
        stories: model.stories.map((s) =>
          s.id !== storyId ? s : { ...s, rooms: [...s.rooms, room] }
        ),
      };
      return updateStoryWalls(updated, storyId);
    },
  };
}

export function updateRoomOutlineCommand(storyId: string, roomId: string, newOutline: Vec2[]): Command {
  let oldOutline: Vec2[] = [];
  return {
    description: "部屋形状変更",
    execute(model) {
      const updated = {
        ...model,
        stories: model.stories.map((s) => {
          if (s.id !== storyId) return s;
          oldOutline = s.rooms.find((r) => r.id === roomId)?.outline ?? [];
          return { ...s, rooms: s.rooms.map((r) => r.id !== roomId ? r : { ...r, outline: newOutline }) };
        }),
      };
      return updateStoryWalls(updated, storyId);
    },
    undo(model) {
      const ol = oldOutline;
      const updated = {
        ...model,
        stories: model.stories.map((s) =>
          s.id !== storyId ? s : { ...s, rooms: s.rooms.map((r) => r.id !== roomId ? r : { ...r, outline: ol }) }
        ),
      };
      return updateStoryWalls(updated, storyId);
    },
  };
}

export function setRoomUseCommand(storyId: string, roomId: string, newUse: RoomUse | undefined, oldUse: RoomUse | undefined): Command {
  return {
    description: "部屋用途変更",
    execute(model) {
      return {
        ...model,
        stories: model.stories.map((s) =>
          s.id !== storyId ? s : {
            ...s,
            rooms: s.rooms.map((r) => r.id !== roomId ? r : { ...r, use: newUse }),
          }
        ),
      };
    },
    undo(model) {
      return {
        ...model,
        stories: model.stories.map((s) =>
          s.id !== storyId ? s : {
            ...s,
            rooms: s.rooms.map((r) => r.id !== roomId ? r : { ...r, use: oldUse }),
          }
        ),
      };
    },
  };
}

export function renameRoomCommand(storyId: string, roomId: string, newName: string, oldName: string): Command {
  return {
    description: "部屋名変更",
    execute(model) {
      return {
        ...model,
        stories: model.stories.map((s) =>
          s.id !== storyId ? s : {
            ...s,
            rooms: s.rooms.map((r) => r.id !== roomId ? r : { ...r, name: newName }),
          }
        ),
      };
    },
    undo(model) {
      return {
        ...model,
        stories: model.stories.map((s) =>
          s.id !== storyId ? s : {
            ...s,
            rooms: s.rooms.map((r) => r.id !== roomId ? r : { ...r, name: oldName }),
          }
        ),
      };
    },
  };
}

export function moveWallCommand(
  storyId: string,
  wallId: string,
  newStart: Vec2,
  newEnd: Vec2,
  oldStart: Vec2,
  oldEnd: Vec2
): Command {
  return {
    description: "Move wall",
    execute(model) {
      return {
        ...model,
        stories: model.stories.map((s) =>
          s.id !== storyId
            ? s
            : {
                ...s,
                walls: s.walls.map((w) =>
                  w.id !== wallId
                    ? w
                    : { ...w, start: newStart, end: newEnd, generatedFrom: undefined }
                ),
              }
        ),
      };
    },
    undo(model) {
      return {
        ...model,
        stories: model.stories.map((s) =>
          s.id !== storyId
            ? s
            : {
                ...s,
                walls: s.walls.map((w) =>
                  w.id !== wallId
                    ? w
                    : { ...w, start: oldStart, end: oldEnd }
                ),
              }
        ),
      };
    },
  };
}
