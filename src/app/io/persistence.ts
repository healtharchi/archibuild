import type { BuildingModel } from "../../domain/model/types";
import { toJSON, fromJSON } from "./projectSerializer";

const DB_NAME = "ArchiBuild";
const STORE_NAME = "autosave";
const AUTOSAVE_KEY = "current";

// ── File System Access API ──────────────────────────────────────────

export async function saveToFile(model: BuildingModel): Promise<void> {
  const json = toJSON(model);
  const blob = new Blob([json], { type: "application/json" });

  if ("showSaveFilePicker" in window) {
    const handle = await (window as any).showSaveFilePicker({
      suggestedName: `${model.name}.archibuild.json`,
      types: [{ description: "ArchiBuild Project", accept: { "application/json": [".archibuild.json", ".json"] } }],
    });
    const writable = await handle.createWritable();
    await writable.write(blob);
    await writable.close();
  } else {
    // Fallback for browsers without File System Access API
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${model.name}.archibuild.json`;
    a.click();
    URL.revokeObjectURL(url);
  }
}

export function loadFromFile(): Promise<BuildingModel> {
  return new Promise((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,.archibuild.json";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) { reject(new Error("No file selected")); return; }
      const text = await file.text();
      try { resolve(fromJSON(text)); }
      catch (e) { reject(e); }
    };
    input.click();
  });
}

// ── IndexedDB autosave ──────────────────────────────────────────────

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE_NAME);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function autosave(model: BuildingModel): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(toJSON(model), AUTOSAVE_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadAutosave(): Promise<BuildingModel | null> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).get(AUTOSAVE_KEY);
    req.onsuccess = () => {
      if (req.result == null) { resolve(null); return; }
      try { resolve(fromJSON(req.result as string)); }
      catch { resolve(null); }
    };
    req.onerror = () => reject(req.error);
  });
}
