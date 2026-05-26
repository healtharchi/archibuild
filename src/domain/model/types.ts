// ArchiBuild — Domain Model (Single Source of Truth)
// Unit: mm. Coordinate system: x=East, y=North, z=Up

export type Vec2 = { x: number; y: number };
export type Vec3 = { x: number; y: number; z: number };

export type ConstructionMethod = "wood_post_beam" | "wood_2x4" | "steel" | "rc";
export type RoofShape = "gable" | "hip" | "shed" | "flat";
export type OpeningKind = "window" | "door";
export type AnnotationType = "text" | "dim" | "line";
export type SectionLookDirection = "left" | "right";
export type RoomUse = "living" | "dining" | "kitchen" | "bedroom" | "bathroom" | "toilet" | "entrance" | "corridor" | "storage" | "balcony" | "other";

export type FurnitureShape = "toilet" | "sink" | "bathtub" | "kitchen" | "washing" | "fridge" | "bed_s" | "bed_d" | "table" | "sofa" | "stair";
export type FurnitureCategory = "sanitary" | "kitchen" | "furniture" | "stair";

export interface FurnitureSpec {
  id: string;
  name: string;
  category: FurnitureCategory;
  width: number;
  depth: number;
  shape: FurnitureShape;
}

export interface FurnitureItem {
  id: string;
  specId: string;
  position: Vec2;
  rotation: number;
}

export interface WallSpec {
  id: string;
  name: string;
  thickness: number;
  height: number;
  innerFinish: string;
  outerFinish: string;
  isBearing?: boolean;
  bearingType?: string;
}

export interface OpeningSpec {
  id: string;
  name: string;
  kind: OpeningKind;
  width: number;
  height: number;
  model3d?: string;
}

export interface RoomSpec {
  id: string;
  name: string;
  floorFinish: string;
  wallFinish: string;
  ceilingFinish: string;
}

export interface RoofSpec {
  id: string;
  name: string;
  material: string;
}

export interface MasterSet {
  walls: WallSpec[];
  openings: OpeningSpec[];
  rooms: RoomSpec[];
  roofs: RoofSpec[];
  furnitures: FurnitureSpec[];
}

export interface Room {
  id: string;
  name: string;
  outline: Vec2[];        // polygon vertices (clockwise)
  use?: RoomUse;
  floorSpecId?: string;
  ceilingSpecId?: string;
}

export interface Wall {
  id: string;
  start: Vec2;
  end: Vec2;
  specId: string;
  heightOverride?: number;
  isShared?: boolean;
  generatedFrom?: string; // roomId if auto-generated
}

export interface Opening {
  id: string;
  wallId: string;
  specId: string;
  position: number;      // distance from wall start (mm)
  sillHeight: number;
}

export interface Pillar {
  id: string;
  position: Vec2;
  size: { w: number; d: number };
  isAuto: boolean;
}

export interface Roof {
  shape: RoofShape;
  outline: Vec2[];
  pitch: number;
  eaveOverhang: number;
  specId?: string;
}

export interface Grid {
  origin: Vec2;
  module: number;
  xLines: number[];
  yLines: number[];
}

export interface SectionLine {
  id: string;
  name: string;
  p1: Vec2;
  p2: Vec2;
  lookDirection: SectionLookDirection;
}

export interface Annotation {
  id: string;
  type: AnnotationType;
  data: unknown;
  protected: boolean;
}

export interface Story {
  id: string;
  name: string;
  level: number;
  baseElevation: number;
  height: number;
  ceilingHeight: number;
  rooms: Room[];
  walls: Wall[];
  pillars: Pillar[];
  openings: Opening[];
  furnitures: FurnitureItem[];
  roof?: Roof;
  grid: Grid;
  sectionLines: SectionLine[];
  annotations: Annotation[];
}

export interface ClientInfo {
  name: string;
  address?: string;
  phone?: string;
  notes?: string;
}

export interface Site {
  siteArea: number;
  buildingCoverageLimit: number;
  floorAreaRatioLimit: number;
}

export interface BuildingModel {
  id: string;
  name: string;
  client?: ClientInfo;
  stories: Story[];
  masters: MasterSet;
  site?: Site;
  meta: {
    createdAt: string;
    updatedAt: string;
    method: ConstructionMethod;
  };
}
