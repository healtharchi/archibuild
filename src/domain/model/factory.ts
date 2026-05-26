import type { BuildingModel, Grid, MasterSet, Story } from "./types";

let _counter = 0;
export function newId(prefix = "id"): string {
  return `${prefix}_${Date.now()}_${++_counter}`;
}

export function defaultGrid(): Grid {
  return {
    origin: { x: 0, y: 0 },
    module: 910,
    xLines: [0, 910, 1820, 2730, 3640, 4550, 5460, 6370, 7280],
    yLines: [0, 910, 1820, 2730, 3640, 4550],
  };
}

export function defaultMasters(): MasterSet {
  return {
    walls: [
      {
        id: "ws_default",
        name: "標準外壁 120",
        thickness: 120,
        height: 2400,
        innerFinish: "石膏ボード",
        outerFinish: "サイディング",
        isBearing: false,
      },
      {
        id: "ws_bearing",
        name: "耐力壁 120",
        thickness: 120,
        height: 2400,
        innerFinish: "石膏ボード",
        outerFinish: "サイディング",
        isBearing: true,
        bearingType: "筋かい(シングル)",
      },
      {
        id: "ws_interior",
        name: "間仕切り壁 90",
        thickness: 90,
        height: 2400,
        innerFinish: "石膏ボード",
        outerFinish: "石膏ボード",
        isBearing: false,
      },
      {
        id: "ws_thick",
        name: "厚外壁 150",
        thickness: 150,
        height: 2400,
        innerFinish: "石膏ボード",
        outerFinish: "タイル",
        isBearing: false,
      },
    ],
    openings: [
      {
        id: "op_window_std",
        name: "標準窓 900×1200",
        kind: "window",
        width: 900,
        height: 1200,
      },
      {
        id: "op_window_large",
        name: "大窓 1820×1200",
        kind: "window",
        width: 1820,
        height: 1200,
      },
      {
        id: "op_door_std",
        name: "片開きドア 900×2000",
        kind: "door",
        width: 900,
        height: 2000,
      },
      {
        id: "op_door_slide",
        name: "引き戸 1820×2000",
        kind: "door",
        width: 1820,
        height: 2000,
      },
    ],
    rooms: [
      {
        id: "rs_ldk",
        name: "LDK",
        floorFinish: "フローリング",
        wallFinish: "クロス",
        ceilingFinish: "クロス",
      },
    ],
    roofs: [
      { id: "rf_tile", name: "陶器瓦", material: "陶器瓦" },
    ],
    furnitures: [
      { id: "furn_toilet",    name: "洋式便器",            category: "sanitary",  width: 600,  depth: 700,  shape: "toilet"  },
      { id: "furn_sink",      name: "洗面台 600",          category: "sanitary",  width: 600,  depth: 450,  shape: "sink"    },
      { id: "furn_bathtub",   name: "浴槽 1416",           category: "sanitary",  width: 1400, depth: 800,  shape: "bathtub" },
      { id: "furn_unitbath",  name: "ユニットバス 1616",   category: "sanitary",  width: 1600, depth: 1600, shape: "bathtub" },
      { id: "furn_kitchen",   name: "システムキッチン 2550", category: "kitchen",  width: 2550, depth: 600,  shape: "kitchen" },
      { id: "furn_kitchen_i", name: "I型キッチン 1800",    category: "kitchen",   width: 1800, depth: 600,  shape: "kitchen" },
      { id: "furn_washing",   name: "洗濯機",              category: "kitchen",   width: 640,  depth: 640,  shape: "washing" },
      { id: "furn_fridge",    name: "冷蔵庫",              category: "kitchen",   width: 600,  depth: 700,  shape: "fridge"  },
      { id: "furn_bed_s",     name: "シングルベッド",       category: "furniture", width: 1000, depth: 2000, shape: "bed_s"   },
      { id: "furn_bed_d",     name: "ダブルベッド",         category: "furniture", width: 1400, depth: 2000, shape: "bed_d"   },
      { id: "furn_table",     name: "ダイニングテーブル",   category: "furniture", width: 1500, depth: 900,  shape: "table"   },
      { id: "furn_sofa",      name: "ソファ 2P",           category: "furniture", width: 1500, depth: 750,  shape: "sofa"    },
      { id: "furn_stair",     name: "階段 910×2730",       category: "stair",     width: 910,  depth: 2730, shape: "stair"   },
    ],
  };
}

export function createStory(level: number, name: string): Story {
  const baseElevation = level === 0 ? 0 : level * 3000;
  return {
    id: newId("story"),
    name,
    level,
    baseElevation,
    height: 3000,
    ceilingHeight: 2400,
    rooms: [],
    walls: [],
    pillars: [],
    openings: [],
    furnitures: [],
    grid: defaultGrid(),
    sectionLines: [],
    annotations: [],
  };
}

export function createNewModel(name = "新規物件"): BuildingModel {
  const now = new Date().toISOString();
  return {
    id: newId("model"),
    name,
    stories: [createStory(0, "1F")],
    masters: defaultMasters(),
    meta: {
      createdAt: now,
      updatedAt: now,
      method: "wood_post_beam",
    },
  };
}
