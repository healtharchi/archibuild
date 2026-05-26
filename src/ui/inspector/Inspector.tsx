import type { CSSProperties } from "react";
import { useBuildingStore } from "../../app/store/buildingStore";
import { saveToFile, loadFromFile } from "../../app/io/persistence";
import { addStoryCommand, deleteStoryCommand, updateStoryCommand } from "../../app/commands/storyCommands";
import { deleteWallCommand, changeWallSpecCommand } from "../../app/commands/wallCommands";
import { deleteOpeningCommand, moveOpeningCommand, changeOpeningSpecCommand } from "../../app/commands/openingCommands";
import { deleteSectionLineCommand } from "../../app/commands/sectionCommands";
import { deleteRoomCommand, renameRoomCommand, setRoomUseCommand } from "../../app/commands/roomCommands";
import { deleteFurnitureCommand, rotateFurnitureCommand } from "../../app/commands/furnitureCommands";
import { downloadDxf } from "../../app/io/dxfExporter";
import { exportPdf } from "../../app/io/pdfExporter";
import type { BuildingModel, Story, RoomUse } from "../../domain/model/types";
import { createNewModel } from "../../domain/model/factory";
import type { Command } from "../../app/commands/types";

function SelectedObjectPanel({
  story, model, selectedObjectId, dispatch, selectObject,
}: {
  story: Story;
  model: BuildingModel;
  selectedObjectId: string | null;
  dispatch: (cmd: Command) => void;
  selectObject: (id: string | null) => void;
}) {
  if (!selectedObjectId) return null;

  const deleteAndClear = (cmd: Command) => { dispatch(cmd); selectObject(null); };

  // Wall
  const wall = story.walls.find((w) => w.id === selectedObjectId);
  if (wall) {
    const spec = model.masters.walls.find((s) => s.id === wall.specId);
    const len = Math.hypot(wall.end.x - wall.start.x, wall.end.y - wall.start.y);
    const wallOpenings = story.openings.filter((o) => o.wallId === wall.id);
    const totalOpW = wallOpenings.reduce((sum, o) => {
      const os = model.masters.openings.find((s) => s.id === o.specId);
      return sum + (os?.width ?? 900);
    }, 0);
    const opRatio = len > 0 ? Math.round(totalOpW / len * 100) : 0;
    const selectStyle: CSSProperties = {
      width: "100%", background: "#0e1420", color: "#ccd", border: "1px solid #445",
      borderRadius: 3, padding: "3px 6px", fontSize: 12, boxSizing: "border-box",
    };
    return (
      <div style={{ background: "#1a2030", border: "1px solid #3355aa", borderRadius: 6, padding: 10 }}>
        <div style={{ color: "#aaccff", fontWeight: "bold", fontSize: 12, marginBottom: 6 }}>壁 (選択中)</div>
        <div style={{ color: "#889", fontSize: 11 }}>長さ: <span style={{ color: "#ccd" }}>{(len / 1000).toFixed(2)}m</span></div>
        <div style={{ color: "#889", fontSize: 11 }}>厚さ: <span style={{ color: "#ccd" }}>{spec?.thickness ?? 120}mm</span></div>
        {wallOpenings.length > 0 && (
          <div style={{ color: "#889", fontSize: 11, marginBottom: 4 }}>
            開口部: <span style={{ color: "#ccd" }}>{wallOpenings.length}ヶ所</span>
            開口率: <span style={{ color: opRatio > 70 ? "#ffaa44" : "#ccd" }}>{opRatio}%</span>
          </div>
        )}
        {wallOpenings.length === 0 && <div style={{ height: 4 }} />}
        <div style={{ color: "#889", fontSize: 11, marginBottom: 4 }}>種別</div>
        <select
          value={wall.specId}
          style={selectStyle}
          onChange={(e) => dispatch(changeWallSpecCommand(story.id, wall.id, e.target.value))}
        >
          {model.masters.walls.map((ws) => (
            <option key={ws.id} value={ws.id}>{ws.name}</option>
          ))}
        </select>
        {wall.isShared && <div style={{ color: "#7788cc", fontSize: 10, marginTop: 4 }}>共有壁（自動生成）</div>}
        <button onClick={() => deleteAndClear(deleteWallCommand(story.id, wall.id))}
          style={{ marginTop: 8, width: "100%", padding: "4px 0", background: "#441122", color: "#faa", border: "1px solid #663344", borderRadius: 3, cursor: "pointer", fontSize: 11 }}>
          🗑 削除
        </button>
      </div>
    );
  }

  // Opening
  const opening = story.openings.find((o) => o.id === selectedObjectId);
  if (opening) {
    const spec = model.masters.openings.find((s) => s.id === opening.specId);
    const wall = story.walls.find((w) => w.id === opening.wallId);
    const wallLen = wall ? Math.hypot(wall.end.x - wall.start.x, wall.end.y - wall.start.y) : 0;
    const halfW = (spec?.width ?? 900) / 2;
    const minPos = Math.round(halfW);
    const maxPos = Math.round(wallLen - halfW);
    return (
      <div style={{ background: "#1a2030", border: "1px solid #3355aa", borderRadius: 6, padding: 10 }}>
        <div style={{ color: "#aaccff", fontWeight: "bold", fontSize: 12, marginBottom: 6 }}>{spec?.kind === "door" ? "ドア" : "窓"} (選択中)</div>
        <div style={{ color: "#889", fontSize: 11, marginBottom: 4 }}>種別</div>
        <select
          value={opening.specId}
          style={{ width: "100%", background: "#0e1420", color: "#ccd", border: "1px solid #445", borderRadius: 3, padding: "3px 6px", fontSize: 12, boxSizing: "border-box", marginBottom: 4 } as CSSProperties}
          onChange={(e) => dispatch(changeOpeningSpecCommand(story.id, opening.id, e.target.value))}
        >
          {model.masters.openings.map((o) => (
            <option key={o.id} value={o.id}>{o.name}</option>
          ))}
        </select>
        <div style={{ color: "#889", fontSize: 11 }}>幅: <span style={{ color: "#ccd" }}>{spec?.width ?? 900}mm</span>　高さ: <span style={{ color: "#ccd" }}>{spec?.height ?? 2000}mm</span></div>
        <div style={{ color: "#889", fontSize: 11, marginBottom: 4 }}>
          位置: <span style={{ color: "#ccd" }}>{Math.round(opening.position)}mm</span>
          <span style={{ color: "#556" }}>　/　{Math.round(wallLen)}mm</span>
        </div>
        {wallLen > 0 && (
          <input
            key={opening.id + "_pos"}
            type="range"
            min={minPos} max={maxPos} step={10}
            defaultValue={opening.position}
            style={{ width: "100%", accentColor: "#4466cc" }}
            onMouseUp={(e) => {
              const v = parseInt((e.target as HTMLInputElement).value, 10);
              if (v !== opening.position) dispatch(moveOpeningCommand(story.id, opening.id, v));
            }}
          />
        )}
        <button onClick={() => deleteAndClear(deleteOpeningCommand(story.id, opening.id))}
          style={{ marginTop: 8, width: "100%", padding: "4px 0", background: "#441122", color: "#faa", border: "1px solid #663344", borderRadius: 3, cursor: "pointer", fontSize: 11 }}>
          🗑 削除
        </button>
      </div>
    );
  }

  // Section line
  const sl = story.sectionLines.find((s) => s.id === selectedObjectId);
  if (sl) {
    const len = Math.hypot(sl.p2.x - sl.p1.x, sl.p2.y - sl.p1.y);
    return (
      <div style={{ background: "#1a2030", border: "1px solid #3355aa", borderRadius: 6, padding: 10 }}>
        <div style={{ color: "#aaccff", fontWeight: "bold", fontSize: 12, marginBottom: 6 }}>断面線 (選択中)</div>
        <div style={{ color: "#889", fontSize: 11 }}>名称: <span style={{ color: "#ccd" }}>{sl.name}</span></div>
        <div style={{ color: "#889", fontSize: 11 }}>長さ: <span style={{ color: "#ccd" }}>{(len / 1000).toFixed(2)}m</span></div>
        <div style={{ color: "#889", fontSize: 11 }}>方向: <span style={{ color: "#ccd" }}>{sl.lookDirection === "left" ? "左" : "右"}</span></div>
        <button onClick={() => deleteAndClear(deleteSectionLineCommand(story.id, sl.id))}
          style={{ marginTop: 8, width: "100%", padding: "4px 0", background: "#441122", color: "#faa", border: "1px solid #663344", borderRadius: 3, cursor: "pointer", fontSize: 11 }}>
          🗑 削除
        </button>
      </div>
    );
  }

  // Furniture
  const furn = story.furnitures?.find((f) => f.id === selectedObjectId);
  if (furn) {
    const spec = model.masters.furnitures?.find((fs) => fs.id === furn.specId);
    return (
      <div style={{ background: "#1a2030", border: "1px solid #3355aa", borderRadius: 6, padding: 10 }}>
        <div style={{ color: "#aaccff", fontWeight: "bold", fontSize: 12, marginBottom: 6 }}>家具 (選択中)</div>
        <div style={{ color: "#889", fontSize: 11 }}>名称: <span style={{ color: "#ccd" }}>{spec?.name ?? "不明"}</span></div>
        <div style={{ color: "#889", fontSize: 11 }}>サイズ: <span style={{ color: "#ccd" }}>{spec?.width ?? 0}×{spec?.depth ?? 0}mm</span></div>
        <div style={{ color: "#889", fontSize: 11 }}>回転: <span style={{ color: "#ccd" }}>{furn.rotation}°</span></div>
        <button
          onClick={() => dispatch(rotateFurnitureCommand(story.id, furn.id, (furn.rotation + 90) % 360))}
          style={{ marginTop: 8, width: "100%", padding: "4px 0", background: "#223344", color: "#88aacc", border: "1px solid #334466", borderRadius: 3, cursor: "pointer", fontSize: 11 }}>
          ↻ 90°回転
        </button>
        <button onClick={() => deleteAndClear(deleteFurnitureCommand(story.id, furn.id))}
          style={{ marginTop: 4, width: "100%", padding: "4px 0", background: "#441122", color: "#faa", border: "1px solid #663344", borderRadius: 3, cursor: "pointer", fontSize: 11 }}>
          🗑 削除
        </button>
      </div>
    );
  }

  // Room
  const room = story.rooms.find((r) => r.id === selectedObjectId);
  if (room) {
    let a = 0;
    for (let i = 0; i < room.outline.length; i++) {
      const j = (i + 1) % room.outline.length;
      a += room.outline[i].x * room.outline[j].y - room.outline[j].x * room.outline[i].y;
    }
    const areaSqm = Math.abs(a) / 2 / 1_000_000;
    const inputStyle: CSSProperties = {
      width: "100%", background: "#0e1420", color: "#ccd", border: "1px solid #445",
      borderRadius: 3, padding: "3px 6px", fontSize: 12, boxSizing: "border-box",
    };
    return (
      <div style={{ background: "#1a2030", border: "1px solid #3355aa", borderRadius: 6, padding: 10 }}>
        <div style={{ color: "#aaccff", fontWeight: "bold", fontSize: 12, marginBottom: 6 }}>部屋 (選択中)</div>
        <div style={{ color: "#889", fontSize: 11, marginBottom: 4 }}>名称</div>
        <input
          key={room.id}
          type="text"
          defaultValue={room.name}
          style={inputStyle}
          onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); e.stopPropagation(); }}
          onBlur={(e) => {
            const v = e.target.value.trim();
            if (v && v !== room.name) dispatch(renameRoomCommand(story.id, room.id, v, room.name));
          }}
        />
        <div style={{ color: "#889", fontSize: 11, marginTop: 8, marginBottom: 4 }}>用途</div>
        <select
          value={room.use ?? ""}
          style={{ width: "100%", background: "#0e1420", color: "#ccd", border: "1px solid #445", borderRadius: 3, padding: "3px 6px", fontSize: 12, boxSizing: "border-box" } as CSSProperties}
          onChange={(e) => {
            const newUse = (e.target.value || undefined) as RoomUse | undefined;
            dispatch(setRoomUseCommand(story.id, room.id, newUse, room.use));
          }}
        >
          <option value="">（未設定）</option>
          <option value="living">居間 / リビング</option>
          <option value="dining">食堂 / ダイニング</option>
          <option value="kitchen">台所 / キッチン</option>
          <option value="bedroom">寝室</option>
          <option value="bathroom">浴室</option>
          <option value="toilet">トイレ</option>
          <option value="entrance">玄関</option>
          <option value="corridor">廊下</option>
          <option value="storage">収納</option>
          <option value="balcony">バルコニー</option>
          <option value="other">その他</option>
        </select>
        <div style={{ color: "#889", fontSize: 11, marginTop: 6 }}>面積: <span style={{ color: "#ccd" }}>{areaSqm.toFixed(2)}㎡ / {(areaSqm/1.62).toFixed(1)}畳</span></div>
        <button onClick={() => deleteAndClear(deleteRoomCommand(story.id, room.id))}
          style={{ marginTop: 8, width: "100%", padding: "4px 0", background: "#441122", color: "#faa", border: "1px solid #663344", borderRadius: 3, cursor: "pointer", fontSize: 11 }}>
          🗑 削除
        </button>
      </div>
    );
  }

  return null;
}

export function Inspector() {
  const model = useBuildingStore((s) => s.model);
  const dispatch = useBuildingStore((s) => s.dispatch);
  const setModel = useBuildingStore((s) => s.setModel);
  const undo = useBuildingStore((s) => s.undo);
  const redo = useBuildingStore((s) => s.redo);
  const past = useBuildingStore((s) => s.past);
  const future = useBuildingStore((s) => s.future);
  const selectedStoryId = useBuildingStore((s) => s.selectedStoryId);
  const selectStory = useBuildingStore((s) => s.selectStory);
  const selectedObjectId = useBuildingStore((s) => s.selectedObjectId);
  const selectObject = useBuildingStore((s) => s.selectObject);

  const story = model.stories.find((s) => s.id === selectedStoryId) ?? model.stories[0];

  const totalArea = story.rooms.reduce((sum, r) => {
    let a = 0;
    const pts = r.outline;
    for (let i = 0; i < pts.length; i++) {
      const j = (i + 1) % pts.length;
      a += pts[i].x * pts[j].y - pts[j].x * pts[i].y;
    }
    return sum + Math.abs(a) / 2;
  }, 0);

  const handleAddStory = () => {
    dispatch(addStoryCommand());
  };

  const handleDeleteStory = () => {
    if (model.stories.length <= 1) return;
    const idx = model.stories.findIndex((s) => s.id === story.id);
    dispatch(deleteStoryCommand(story.id));
    // Select adjacent story after deletion
    const remaining = model.stories.filter((s) => s.id !== story.id);
    const nextStory = remaining[Math.min(idx, remaining.length - 1)];
    selectStory(nextStory?.id ?? null);
  };

  return (
    <div style={{ padding: 12, color: "#ccc", fontSize: 13, display: "flex", flexDirection: "column", gap: 12 }}>
      <input
        key={model.id}
        type="text"
        defaultValue={model.name}
        style={{ fontWeight: "bold", fontSize: 14, color: "#aac", background: "transparent", border: "none", borderBottom: "1px solid #3355aa", padding: "2px 0", width: "100%", outline: "none" }}
        onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); e.stopPropagation(); }}
        onBlur={(e) => {
          const v = e.target.value.trim();
          if (v && v !== model.name) setModel({ ...model, name: v });
        }}
      />

      {/* Undo/Redo */}
      <div style={{ display: "flex", gap: 6 }}>
        <button
          onClick={undo}
          disabled={past.length === 0}
          style={{ flex: 1, padding: "4px 0", background: past.length > 0 ? "#2a2a3a" : "#1a1a22", color: past.length > 0 ? "#aac" : "#444", border: "1px solid #333", borderRadius: 4, cursor: past.length > 0 ? "pointer" : "default" }}
        >↩ 元に戻す</button>
        <button
          onClick={redo}
          disabled={future.length === 0}
          style={{ flex: 1, padding: "4px 0", background: future.length > 0 ? "#2a2a3a" : "#1a1a22", color: future.length > 0 ? "#aac" : "#444", border: "1px solid #333", borderRadius: 4, cursor: future.length > 0 ? "pointer" : "default" }}
        >↪ やり直し</button>
      </div>

      {/* Story list */}
      <div style={{ background: "#1a1a2a", borderRadius: 6, padding: 10 }}>
        <div style={{ display: "flex", alignItems: "center", marginBottom: 8 }}>
          <span style={{ color: "#889", fontSize: 11, flex: 1 }}>階</span>
          <button
            onClick={handleAddStory}
            style={{ padding: "2px 8px", background: "#2255aa", color: "#ddf", border: "none", borderRadius: 3, cursor: "pointer", fontSize: 11 }}
          >＋ 追加</button>
          <button
            onClick={handleDeleteStory}
            disabled={model.stories.length <= 1}
            style={{ marginLeft: 4, padding: "2px 8px", background: model.stories.length > 1 ? "#442233" : "#1a1a22", color: model.stories.length > 1 ? "#faa" : "#444", border: "none", borderRadius: 3, cursor: model.stories.length > 1 ? "pointer" : "default", fontSize: 11 }}
          >－ 削除</button>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
          {[...model.stories].sort((a, b) => b.level - a.level).map((s) => {
            const isSelected = s.id === story.id;
            return (
              <div
                key={s.id}
                onClick={() => selectStory(s.id)}
                style={{
                  padding: "5px 8px",
                  background: isSelected ? "#2a3566" : "#12121c",
                  border: `1px solid ${isSelected ? "#4455aa" : "#2a2a3a"}`,
                  borderRadius: 4,
                  cursor: "pointer",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <input
                  key={s.id + "_name"}
                  type="text"
                  defaultValue={s.name}
                  style={{ fontWeight: isSelected ? "bold" : "normal", color: isSelected ? "#aaccff" : "#aab", background: "transparent", border: "none", fontSize: 12, width: 60, outline: "none", cursor: "pointer" }}
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); e.stopPropagation(); }}
                  onBlur={(e) => {
                    const v = e.target.value.trim();
                    if (v && v !== s.name) dispatch(updateStoryCommand(s.id, { name: v }));
                  }}
                />
                <span style={{ color: "#556", fontSize: 10 }}>+{s.baseElevation / 1000}m</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Story info */}
      <div style={{ background: "#1a1a2a", borderRadius: 6, padding: 10 }}>
        <div style={{ color: "#889", fontSize: 11, marginBottom: 6 }}>選択中: {story.name}</div>
        {[
          { label: "天井高 (mm)", key: "ceilingHeight" as const, value: story.ceilingHeight },
          { label: "階高 (mm)", key: "height" as const, value: story.height },
        ].map(({ label, key, value }) => (
          <div key={key} style={{ display: "flex", alignItems: "center", gap: 4, marginBottom: 4 }}>
            <span style={{ color: "#889", fontSize: 10, flex: 1 }}>{label}</span>
            <input
              key={story.id + key}
              type="number"
              defaultValue={value}
              style={{ width: 70, background: "#0e1420", color: "#ccd", border: "1px solid #334", borderRadius: 3, padding: "2px 4px", fontSize: 11, textAlign: "right" }}
              onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); e.stopPropagation(); }}
              onBlur={(e) => {
                const v = parseInt(e.target.value, 10);
                if (!isNaN(v) && v > 0 && v !== value) dispatch(updateStoryCommand(story.id, { [key]: v }));
              }}
            />
          </div>
        ))}
      </div>

      {/* Rooms */}
      <div>
        <div style={{ color: "#889", fontSize: 11, marginBottom: 4 }}>部屋 ({story.rooms.length})</div>
        {story.rooms.map((r) => {
          let a = 0;
          const pts = r.outline;
          for (let i = 0; i < pts.length; i++) {
            const j = (i + 1) % pts.length;
            a += pts[i].x * pts[j].y - pts[j].x * pts[i].y;
          }
          const areaSqm = Math.abs(a) / 2 / 1_000_000;
          const useColor: Record<string, string> = {
            living: "#4488cc", dining: "#44aa77", kitchen: "#aaaa44",
            bedroom: "#8844cc", bathroom: "#33aacc", toilet: "#2288aa",
            entrance: "#cc7733", corridor: "#6677aa", storage: "#555566",
            balcony: "#448844", other: "#4455aa",
          };
          const dotColor = r.use ? useColor[r.use] : "#334";
          const isSelected = r.id === selectedObjectId;
          return (
            <div
              key={r.id}
              onClick={() => selectObject(isSelected ? null : r.id)}
              style={{ display: "flex", alignItems: "center", gap: 6, padding: "3px 6px",
                background: isSelected ? "#1e2a4a" : "#1e1e2e",
                border: `1px solid ${isSelected ? "#4466aa" : "transparent"}`,
                borderRadius: 3, marginBottom: 2, cursor: "pointer" }}
            >
              <div style={{ width: 8, height: 8, borderRadius: 2, background: dotColor, flexShrink: 0 }} />
              <span style={{ flex: 1, fontSize: 12 }}>{r.name}</span>
              <span style={{ color: "#889", fontSize: 11 }}>{areaSqm.toFixed(2)}㎡/{(areaSqm/1.62).toFixed(1)}畳</span>
            </div>
          );
        })}
        {story.rooms.length > 0 && (
          <div style={{ textAlign: "right", color: "#aac", fontSize: 12, marginTop: 4 }}>
            合計: {(totalArea / 1_000_000).toFixed(2)}㎡
          </div>
        )}
      </div>

      {/* Walls */}
      <div style={{ color: "#889", fontSize: 11 }}>壁: {story.walls.length}枚（共有: {story.walls.filter(w => w.isShared).length}枚）</div>

      {/* Selected object panel */}
      <SelectedObjectPanel
        story={story}
        model={model}
        selectedObjectId={selectedObjectId}
        dispatch={dispatch}
        selectObject={selectObject}
      />

      {/* Save/Load */}
      <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: "auto" }}>
        <button
          onClick={() => { if (confirm("新規物件を作成しますか？現在の作業内容は失われます。")) setModel(createNewModel()); }}
          style={{ padding: "6px 0", background: "#1a2a1a", color: "#88cc88", border: "1px solid #2a4a2a", borderRadius: 4, cursor: "pointer", fontSize: 12 }}
        >＋ 新規物件</button>
        <button
          onClick={() => saveToFile(model)}
          style={{ padding: "6px 0", background: "#2255aa", color: "#ddf", border: "none", borderRadius: 4, cursor: "pointer" }}
        >💾 保存</button>
        <button
          onClick={() => loadFromFile().then(setModel).catch(console.error)}
          style={{ padding: "6px 0", background: "#2a2a3a", color: "#aac", border: "1px solid #333", borderRadius: 4, cursor: "pointer" }}
        >📂 開く</button>

        {/* Export */}
        <div style={{ borderTop: "1px solid #2a2a3a", paddingTop: 6, display: "flex", flexDirection: "column", gap: 4 }}>
          <div style={{ color: "#556", fontSize: 10, marginBottom: 2 }}>エクスポート</div>
          <button
            onClick={() => exportPdf(model)}
            style={{ padding: "5px 0", background: "#1a2a3a", color: "#7aadcc", border: "1px solid #2a4a5a", borderRadius: 4, cursor: "pointer", fontSize: 12 }}
          >🖨️ PDF 印刷</button>
          <button
            onClick={() => downloadDxf(model)}
            style={{ padding: "5px 0", background: "#1a2a1a", color: "#7acc8a", border: "1px solid #2a4a2a", borderRadius: 4, cursor: "pointer", fontSize: 12 }}
          >📐 DXF ダウンロード</button>
        </div>
      </div>
    </div>
  );
}
