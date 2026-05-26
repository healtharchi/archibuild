import type { BuildingModel } from "../../domain/model/types";

export interface Command {
  execute(model: BuildingModel): BuildingModel;
  undo(model: BuildingModel): BuildingModel;
  description: string;
}
