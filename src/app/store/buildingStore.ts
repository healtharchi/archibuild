import { create } from "zustand";
import type { BuildingModel } from "../../domain/model/types";
import { createNewModel, defaultMasters } from "../../domain/model/factory";
import type { Command } from "../commands/types";

const MAX_HISTORY = 100;
const STORAGE_KEY = "archibuild_v1";

function migrateModel(m: BuildingModel): BuildingModel {
  return {
    ...m,
    masters: {
      ...m.masters,
      furnitures: m.masters.furnitures ?? defaultMasters().furnitures,
    },
    stories: m.stories.map((s) => ({
      ...s,
      furnitures: (s as { furnitures?: [] }).furnitures ?? [],
    })),
  };
}

function loadFromStorage(): BuildingModel {
  try {
    const s = localStorage.getItem(STORAGE_KEY);
    if (s) return migrateModel(JSON.parse(s) as BuildingModel);
  } catch {}
  return createNewModel();
}

function persist(model: BuildingModel) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(model)); } catch {}
}

interface BuildingStore {
  model: BuildingModel;
  past: BuildingModel[];
  future: BuildingModel[];
  selectedStoryId: string | null;
  selectedObjectId: string | null;

  dispatch(cmd: Command): void;
  undo(): void;
  redo(): void;
  setModel(model: BuildingModel): void;
  selectStory(id: string | null): void;
  selectObject(id: string | null): void;
}

export const useBuildingStore = create<BuildingStore>((set, get) => ({
  model: loadFromStorage(),
  past: [],
  future: [],
  selectedStoryId: null,
  selectedObjectId: null,

  dispatch(cmd: Command) {
    const { model, past } = get();
    const next = cmd.execute(model);
    const saved = { ...next, meta: { ...next.meta, updatedAt: new Date().toISOString() } };
    persist(saved);
    set({ model: saved, past: [...past.slice(-MAX_HISTORY + 1), model], future: [] });
  },

  undo() {
    const { model, past, future } = get();
    if (past.length === 0) return;
    const prev = past[past.length - 1];
    persist(prev);
    set({ model: prev, past: past.slice(0, -1), future: [model, ...future.slice(0, MAX_HISTORY - 1)] });
  },

  redo() {
    const { model, past, future } = get();
    if (future.length === 0) return;
    const next = future[0];
    persist(next);
    set({ model: next, past: [...past.slice(-MAX_HISTORY + 1), model], future: future.slice(1) });
  },

  setModel(model: BuildingModel) {
    persist(model);
    set({ model, past: [], future: [] });
  },

  selectStory(id) {
    set({ selectedStoryId: id });
  },

  selectObject(id) {
    set({ selectedObjectId: id });
  },
}));
