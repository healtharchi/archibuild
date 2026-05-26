import type { BuildingModel } from "../../domain/model/types";

const CURRENT_FORMAT_VERSION = 1;
const APP_NAME = "ArchiBuild";

export interface ProjectFile {
  formatVersion: number;
  app: typeof APP_NAME;
  savedAt: string;
  model: BuildingModel;
}

export function serialize(model: BuildingModel): ProjectFile {
  return {
    formatVersion: CURRENT_FORMAT_VERSION,
    app: APP_NAME,
    savedAt: new Date().toISOString(),
    model,
  };
}

export function deserialize(file: unknown): BuildingModel {
  if (typeof file !== "object" || file === null) {
    throw new Error("Invalid project file");
  }
  const f = file as ProjectFile;
  if (f.app !== APP_NAME) {
    throw new Error(`Unknown app: ${f.app}`);
  }
  const migrated = migrate(f);
  return migrated.model;
}

function migrate(file: ProjectFile): ProjectFile {
  if (file.formatVersion === CURRENT_FORMAT_VERSION) return file;
  // Future migration hooks go here
  throw new Error(`Unsupported format version: ${file.formatVersion}`);
}

export function toJSON(model: BuildingModel): string {
  return JSON.stringify(serialize(model), null, 2);
}

export function fromJSON(json: string): BuildingModel {
  return deserialize(JSON.parse(json));
}
