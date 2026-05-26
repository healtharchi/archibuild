import type { ReactElement, CSSProperties } from "react";
import { useRef, useState, useCallback, useEffect, useMemo } from "react";
import { useBuildingStore } from "../../app/store/buildingStore";
import { addRoomCommand, deleteRoomCommand, updateRoomOutlineCommand, moveWallCommand } from "../../app/commands/roomCommands";
import { addOpeningCommand, deleteOpeningCommand, moveOpeningCommand } from "../../app/commands/openingCommands";
import { addSectionLineCommand, deleteSectionLineCommand } from "../../app/commands/sectionCommands";
import { addWallCommand, deleteWallCommand } from "../../app/commands/wallCommands";
import { addFurnitureCommand, deleteFurnitureCommand, moveFurnitureCommand, rotateFurnitureCommand } from "../../app/commands/furnitureCommands";
import type { Vec2, RoomUse, FurnitureSpec, FurnitureItem } from "../../domain/model/types";

const MM_PER_PX = 50;
const GRID_EXTENT = 40;

const ROOM_USE_COLORS: Record<RoomUse, { fill: string; stroke: string }> = {
  living:   { fill: "#1e3a5a", stroke: "#4488cc" },
  dining:   { fill: "#1a3a2a", stroke: "#44aa77" },
  kitchen:  { fill: "#2a2a10", stroke: "#aaaa44" },
  bedroom:  { fill: "#251535", stroke: "#8844cc" },
  bathroom: { fill: "#0e2a3a", stroke: "#33aacc" },
  toilet:   { fill: "#0e1e2a", stroke: "#2288aa" },
  entrance: { fill: "#2a1a10", stroke: "#cc7733" },
  corridor: { fill: "#1a1a20", stroke: "#6677aa" },
  storage:  { fill: "#151515", stroke: "#555566" },
  balcony:  { fill: "#0e1e0e", stroke: "#448844" },
  other:    { fill: "#252535", stroke: "#4455aa" },
};

// ── Furniture SVG symbols ─────────────────────────────────────────────────

function FurnitureSymbol({
  spec, svgX, svgY, s, rotation, selected, ghost,
}: {
  spec: FurnitureSpec; svgX: number; svgY: number; s: number;
  rotation: number; selected: boolean; ghost?: boolean;
}): ReactElement {
  const w = spec.width * s;
  const d = spec.depth * s;
  const op = ghost ? 0.45 : 1;
  const stroke = selected ? "#ffcc44" : "#8899bb";
  const fill = selected ? "#ffcc4411" : "#161a28";
  const tf = `translate(${svgX},${svgY}) rotate(${-rotation})`;

  const body = (
    <rect x={-w / 2} y={-d / 2} width={w} height={d}
      fill={fill} stroke={stroke} strokeWidth={1} rx={2} />
  );

  let inner: ReactElement | null = null;
  if (spec.shape === "toilet") {
    inner = <>
      <rect x={-w * 0.28} y={-d / 2} width={w * 0.56} height={d * 0.28}
        fill="none" stroke={stroke} strokeWidth={0.8} rx={2} />
      <ellipse cx={0} cy={d * 0.08} rx={w * 0.44} ry={d * 0.38}
        fill="none" stroke={stroke} strokeWidth={0.8} />
      <ellipse cx={0} cy={d * 0.1} rx={w * 0.32} ry={d * 0.27}
        fill="#0a0e18" stroke="none" />
    </>;
  } else if (spec.shape === "sink") {
    inner = <ellipse cx={0} cy={d * 0.05} rx={w * 0.38} ry={d * 0.38}
      fill="none" stroke={stroke} strokeWidth={0.8} />;
  } else if (spec.shape === "bathtub") {
    inner = <>
      <rect x={-w * 0.38} y={-d * 0.42} width={w * 0.76} height={d * 0.84}
        fill="none" stroke={stroke} strokeWidth={0.8} rx={4} />
      <ellipse cx={0} cy={d * 0.3} rx={w * 0.28} ry={w * 0.28}
        fill="none" stroke={stroke} strokeWidth={0.8} />
    </>;
  } else if (spec.shape === "kitchen") {
    const sr = Math.min(w * 0.065, d * 0.32);
    inner = <>
      <rect x={-w * 0.48} y={-d * 0.38} width={w * 0.36} height={d * 0.76}
        fill="none" stroke={stroke} strokeWidth={0.8} rx={2} />
      {[[-0.08, -0.2], [0.12, -0.2], [-0.08, 0.2], [0.12, 0.2]].map(([fx, fy], i) => (
        <circle key={i} cx={w * fx} cy={d * fy} r={sr}
          fill="none" stroke={stroke} strokeWidth={0.8} />
      ))}
    </>;
  } else if (spec.shape === "washing") {
    inner = <circle cx={0} cy={0} r={Math.min(w, d) * 0.36}
      fill="none" stroke={stroke} strokeWidth={0.8} />;
  } else if (spec.shape === "fridge") {
    inner = <>
      <line x1={-w / 2} y1={d * 0.05} x2={w / 2} y2={d * 0.05}
        stroke={stroke} strokeWidth={0.8} />
      <rect x={w * 0.3} y={-d * 0.1} width={w * 0.06} height={d * 0.2}
        fill={stroke} />
    </>;
  } else if (spec.shape === "bed_s") {
    inner = <rect x={-w * 0.38} y={-d / 2 + d * 0.04} width={w * 0.76} height={d * 0.18}
      fill="none" stroke={stroke} strokeWidth={0.8} rx={3} />;
  } else if (spec.shape === "bed_d") {
    inner = <>
      <rect x={-w * 0.42} y={-d / 2 + d * 0.04} width={w * 0.38} height={d * 0.16}
        fill="none" stroke={stroke} strokeWidth={0.8} rx={3} />
      <rect x={w * 0.04} y={-d / 2 + d * 0.04} width={w * 0.38} height={d * 0.16}
        fill="none" stroke={stroke} strokeWidth={0.8} rx={3} />
      <line x1={0} y1={-d * 0.42} x2={0} y2={d * 0.42}
        stroke={stroke} strokeWidth={0.5} strokeDasharray="3,2" />
    </>;
  } else if (spec.shape === "table") {
    inner = <>
      {[[-0.42, 0], [0.42, 0], [0, -0.42], [0, 0.42]].map(([fx, fy], i) => (
        <rect key={i}
          x={w * (fx as number) - (Math.abs(fy as number) > 0.1 ? w * 0.25 : w * 0.06)}
          y={d * (fy as number) - (Math.abs(fx as number) > 0.1 ? d * 0.12 : d * 0.22)}
          width={Math.abs(fy as number) > 0.1 ? w * 0.5 : w * 0.12}
          height={Math.abs(fx as number) > 0.1 ? d * 0.24 : d * 0.44}
          fill="none" stroke={stroke} strokeWidth={0.6} rx={2}
        />
      ))}
    </>;
  } else if (spec.shape === "sofa") {
    inner = <>
      <rect x={-w / 2 + 2} y={-d * 0.46} width={w - 4} height={d * 0.24}
        fill="none" stroke={stroke} strokeWidth={0.8} rx={2} />
      <rect x={-w / 2 + 2} y={-d * 0.18} width={w * 0.44} height={d * 0.56}
        fill="none" stroke={stroke} strokeWidth={0.8} rx={2} />
      <rect x={w * 0.06} y={-d * 0.18} width={w * 0.44} height={d * 0.56}
        fill="none" stroke={stroke} strokeWidth={0.8} rx={2} />
    </>;
  } else if (spec.shape === "stair") {
    const steps = 13;
    const stepH = d / steps;
    inner = <>
      {Array.from({ length: steps }, (_, i) => (
        <line key={i}
          x1={-w / 2} y1={-d / 2 + stepH * i}
          x2={w / 2} y2={-d / 2 + stepH * i}
          stroke={stroke} strokeWidth={0.6}
        />
      ))}
      <polygon
        points={`0,${-d / 2 + 8} -6,${-d / 2 + 20} 6,${-d / 2 + 20}`}
        fill={stroke}
      />
    </>;
  }

  const nameFs = Math.max(8, Math.min(w * 0.12, d * 0.12, 14));
  return (
    <g transform={tf} opacity={op} style={{ cursor: "pointer" }}>
      {body}
      {inner}
      <text x={0} y={d * 0.5 - 4} textAnchor="middle" dominantBaseline="auto"
        fill={selected ? "#ffdd88" : "#6677aa"} fontSize={nameFs}
        style={{ userSelect: "none" as const, pointerEvents: "none" as const }}>
        {spec.name.split(" ")[0]}
      </text>
    </g>
  );
}

// Hit-test a furniture item in model coords
function hitFurniture(pt: Vec2, furn: FurnitureItem, spec: FurnitureSpec): boolean {
  const dx = pt.x - furn.position.x;
  const dy = pt.y - furn.position.y;
  const rad = furn.rotation * Math.PI / 180;
  const lx = dx * Math.cos(rad) + dy * Math.sin(rad);
  const ly = -dx * Math.sin(rad) + dy * Math.cos(rad);
  return Math.abs(lx) <= spec.width / 2 + 60 && Math.abs(ly) <= spec.depth / 2 + 60;
}

// ── Miter joint computation ────────────────────────────────────────────────

type WC = { leftStart: Vec2; leftEnd: Vec2; rightStart: Vec2; rightEnd: Vec2 };

function computeMiterMap(
  walls: Array<{ id: string; start: Vec2; end: Vec2; specId: string }>,
  specMap: Map<string, { thickness: number }>,
): Map<string, WC> {
  const res = new Map<string, WC>();
  for (const w of walls) {
    const half = (specMap.get(w.specId)?.thickness ?? 120) / 2;
    const dx = w.end.x - w.start.x, dy = w.end.y - w.start.y;
    const len = Math.hypot(dx, dy);
    if (len < 1) continue;
    const nx = -dy / len, ny = dx / len;
    res.set(w.id, {
      leftStart:  { x: w.start.x + nx * half, y: w.start.y + ny * half },
      leftEnd:    { x: w.end.x   + nx * half, y: w.end.y   + ny * half },
      rightStart: { x: w.start.x - nx * half, y: w.start.y - ny * half },
      rightEnd:   { x: w.end.x   - nx * half, y: w.end.y   - ny * half },
    });
  }

  const epMap = new Map<string, Array<{ id: string; isEnd: boolean }>>();
  for (const w of walls) {
    for (const [pt, isEnd] of [[w.start, false], [w.end, true]] as [Vec2, boolean][]) {
      const k = `${Math.round(pt.x / 5)},${Math.round(pt.y / 5)}`;
      if (!epMap.has(k)) epMap.set(k, []);
      epMap.get(k)!.push({ id: w.id, isEnd });
    }
  }

  function lineIntersect(
    ax: number, ay: number, adx: number, ady: number,
    bx: number, by: number, bdx: number, bdy: number,
  ): Vec2 | null {
    const denom = adx * bdy - ady * bdx;
    if (Math.abs(denom) < 1e-10) return null;
    const t = ((bx - ax) * bdy - (by - ay) * bdx) / denom;
    return { x: ax + t * adx, y: ay + t * ady };
  }

  for (const joins of epMap.values()) {
    if (joins.length !== 2) continue;
    const [j1, j2] = joins;
    const w1 = walls.find((w) => w.id === j1.id);
    const w2 = walls.find((w) => w.id === j2.id);
    if (!w1 || !w2) continue;

    const half1 = (specMap.get(w1.specId)?.thickness ?? 120) / 2;
    const half2 = (specMap.get(w2.specId)?.thickness ?? 120) / 2;
    const len1 = Math.hypot(w1.end.x - w1.start.x, w1.end.y - w1.start.y);
    const len2 = Math.hypot(w2.end.x - w2.start.x, w2.end.y - w2.start.y);
    if (len1 < 1 || len2 < 1) continue;
    const u1x = (w1.end.x - w1.start.x) / len1, u1y = (w1.end.y - w1.start.y) / len1;
    const u2x = (w2.end.x - w2.start.x) / len2, u2y = (w2.end.y - w2.start.y) / len2;
    const n1x = -u1y, n1y = u1x;
    const n2x = -u2y, n2y = u2x;
    const P = j1.isEnd ? w1.end : w1.start;

    const outer = lineIntersect(
      P.x + n1x * half1, P.y + n1y * half1, u1x, u1y,
      P.x + n2x * half2, P.y + n2y * half2, u2x, u2y,
    );
    const inner = lineIntersect(
      P.x - n1x * half1, P.y - n1y * half1, u1x, u1y,
      P.x - n2x * half2, P.y - n2y * half2, u2x, u2y,
    );
    if (!outer || !inner) continue;

    const limit = Math.max(half1, half2) * 8;
    if (
      Math.hypot(outer.x - P.x, outer.y - P.y) > limit ||
      Math.hypot(inner.x - P.x, inner.y - P.y) > limit
    ) continue;

    const c1 = res.get(j1.id);
    if (c1) { if (j1.isEnd) { c1.leftEnd = outer; c1.rightEnd = inner; } else { c1.leftStart = outer; c1.rightStart = inner; } }
    const c2 = res.get(j2.id);
    if (c2) { if (j2.isEnd) { c2.leftEnd = outer; c2.rightEnd = inner; } else { c2.leftStart = outer; c2.rightStart = inner; } }
  }

  return res;
}

// snapMM is defined inside the component to access gridModuleRef

function constrainOrthogonal(from: Vec2, to: Vec2): Vec2 {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  return Math.abs(dx) >= Math.abs(dy)
    ? { x: to.x, y: from.y }
    : { x: from.x, y: to.y };
}

function pointInPolygon(pt: Vec2, poly: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y;
    const xj = poly[j].x, yj = poly[j].y;
    if (
      yi > pt.y !== yj > pt.y &&
      pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi) + xi
    ) {
      inside = !inside;
    }
  }
  return inside;
}

function distPointToSeg(p: Vec2, a: Vec2, b: Vec2): { dist: number; t: number } {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return { dist: Math.hypot(p.x - a.x, p.y - a.y), t: 0 };
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return {
    dist: Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy)),
    t,
  };
}

type DrawMode = "select" | "room" | "wall" | "opening" | "section" | "furniture";

export function PlanEditor(): ReactElement {
  const svgRef = useRef<SVGSVGElement>(null);
  const [mode, setMode] = useState<DrawMode>("select");
  const [drawing, setDrawing] = useState(false);
  const [startPt, setStartPt] = useState<Vec2 | null>(null);
  const [cursorPt, setCursorPt] = useState<Vec2 | null>(null);
  const [pan, setPan] = useState({ x: 300, y: 300 });
  const [zoom, setZoom] = useState(1.0);
  const panRef = useRef({ x: 300, y: 300 });
  const zoomRef = useRef(1.0);
  const isPanning = useRef(false);
  const panStart = useRef({ x: 0, y: 0 });
  const [selectedOpeningSpecId, setSelectedOpeningSpecId] = useState("op_window_std");
  const [selectedWallSpecId, setSelectedWallSpecId] = useState("ws_default");
  const [sectionStart, setSectionStart] = useState<Vec2 | null>(null);
  const [wallChainPt, setWallChainPt] = useState<Vec2 | null>(null);
  const wallChainPtRef = useRef<Vec2 | null>(null);
  const [shiftDown, setShiftDown] = useState(false);
  const shiftDownRef = useRef(false);
  const [dragCorner, setDragCorner] = useState<{ roomId: string; cornerIdx: number } | null>(null);
  const dragCornerRef = useRef<{ roomId: string; cornerIdx: number } | null>(null);
  const [dragWallEp, setDragWallEp] = useState<{ wallId: string; isEnd: boolean } | null>(null);
  const dragWallEpRef = useRef<{ wallId: string; isEnd: boolean } | null>(null);
  const [dragOpening, setDragOpening] = useState<{ openingId: string; wallId: string } | null>(null);
  const dragOpeningRef = useRef<{ openingId: string; wallId: string } | null>(null);
  const [dragEdge, setDragEdge] = useState<{ roomId: string; edgeIdx: number } | null>(null);
  const dragEdgeRef = useRef<{ roomId: string; edgeIdx: number } | null>(null);
  const [isDraggingRoomBody, setIsDraggingRoomBody] = useState<string | null>(null);
  const dragRoomBodyRef = useRef<{ roomId: string; startCursor: Vec2; startOutline: Vec2[] } | null>(null);
  const [gridModule, setGridModule] = useState(910);
  const [showHelp, setShowHelp] = useState(false);
  const [selectedFurnitureSpecId, setSelectedFurnitureSpecId] = useState("furn_toilet");
  const dragFurnitureRef = useRef<{ id: string; startCursor: Vec2; startPos: Vec2 } | null>(null);
  const [showDims, setShowDims] = useState(true);
  const [wallLenInput, setWallLenInput] = useState<string | null>(null);
  const wallLenInputRef = useRef<string | null>(null);
  const [roomDimInput, setRoomDimInput] = useState<{ w: string; h: string; field: "w" | "h" } | null>(null);
  const roomDimInputRef = useRef<{ w: string; h: string; field: "w" | "h" } | null>(null);
  const startPtRef = useRef<Vec2 | null>(null);
  const cursorPtRef = useRef<Vec2 | null>(null);
  const gridModuleRef = useRef(910);

  const model = useBuildingStore((s) => s.model);
  const dispatch = useBuildingStore((s) => s.dispatch);
  const undo = useBuildingStore((s) => s.undo);
  const redo = useBuildingStore((s) => s.redo);
  const selectedObjectId = useBuildingStore((s) => s.selectedObjectId);
  const selectObject = useBuildingStore((s) => s.selectObject);
  const selectedStoryId = useBuildingStore((s) => s.selectedStoryId);
  const story = model.stories.find((s) => s.id === selectedStoryId) ?? model.stories[0];

  useEffect(() => { panRef.current = pan; }, [pan]);
  useEffect(() => { zoomRef.current = zoom; }, [zoom]);
  useEffect(() => { wallChainPtRef.current = wallChainPt; }, [wallChainPt]);
  useEffect(() => { dragCornerRef.current = dragCorner; }, [dragCorner]);
  useEffect(() => { dragWallEpRef.current = dragWallEp; }, [dragWallEp]);
  useEffect(() => { dragOpeningRef.current = dragOpening; }, [dragOpening]);
  useEffect(() => { dragEdgeRef.current = dragEdge; }, [dragEdge]);
  useEffect(() => { gridModuleRef.current = gridModule; }, [gridModule]);
  useEffect(() => { wallLenInputRef.current = wallLenInput; }, [wallLenInput]);
  useEffect(() => { roomDimInputRef.current = roomDimInput; }, [roomDimInput]);
  useEffect(() => { startPtRef.current = startPt; }, [startPt]);

  const snapMM = (mm: number) => Math.round(mm / gridModuleRef.current) * gridModuleRef.current;

  const s = zoom / MM_PER_PX;

  const svgToWorld = useCallback((clientX: number, clientY: number): Vec2 => {
    const rect = svgRef.current!.getBoundingClientRect();
    const sc = zoomRef.current / MM_PER_PX;
    return {
      x: (clientX - rect.left - panRef.current.x) / sc,
      y: -((clientY - rect.top - panRef.current.y) / sc),
    };
  }, []);

  const svgToWorldSnapped = useCallback(
    (clientX: number, clientY: number): Vec2 => {
      const p = svgToWorld(clientX, clientY);
      return { x: snapMM(p.x), y: snapMM(p.y) };
    },
    [svgToWorld],
  );

  // Snap opening position to wall midpoint if within 150mm
  function snapToMidpoint(pos: number, wallLen: number): number {
    const mid = wallLen / 2;
    return Math.abs(pos - mid) < 150 ? mid : pos;
  }

  // Snap to existing wall endpoints and midpoints if within 15px
  // Returns snapped point + snap type for visual feedback
  type SnapType = "endpoint" | "midpoint" | null;
  const endpointSnapFull = useCallback((pt: Vec2): { pt: Vec2; type: SnapType } => {
    const sc = zoomRef.current / MM_PER_PX;
    const snapRmm = 15 / sc;
    let best: Vec2 | null = null;
    let bestD = snapRmm;
    let bestType: SnapType = null;
    for (const w of story.walls) {
      for (const ep of [w.start, w.end]) {
        const d = Math.hypot(ep.x - pt.x, ep.y - pt.y);
        if (d < bestD) { bestD = d; best = ep; bestType = "endpoint"; }
      }
      const mid = { x: (w.start.x + w.end.x) / 2, y: (w.start.y + w.end.y) / 2 };
      const dm = Math.hypot(mid.x - pt.x, mid.y - pt.y);
      if (dm < bestD) { bestD = dm; best = mid; bestType = "midpoint"; }
    }
    for (const r of story.rooms) {
      for (const p of r.outline) {
        const d = Math.hypot(p.x - pt.x, p.y - pt.y);
        if (d < bestD) { bestD = d; best = p; bestType = "endpoint"; }
      }
    }
    return { pt: best ?? pt, type: best ? bestType : null };
  }, [story.walls, story.rooms]);

  const endpointSnap = useCallback((pt: Vec2): Vec2 => endpointSnapFull(pt).pt, [endpointSnapFull]);

  const fitToBuilding = useCallback(() => {
    const el = svgRef.current;
    if (!el) return;
    const cw = el.clientWidth || 800;
    const ch = el.clientHeight || 600;
    const allPts = [
      ...story.walls.flatMap((w) => [w.start, w.end]),
      ...story.rooms.flatMap((r) => r.outline),
    ];
    if (allPts.length === 0) {
      setPan({ x: cw / 2, y: ch / 2 });
      setZoom(1.0);
      return;
    }
    const xs = allPts.map((p) => p.x);
    const ys = allPts.map((p) => p.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    const bw = maxX - minX + 2000;
    const bh = maxY - minY + 2000;
    const scaleX = (cw * 0.85) / (bw / MM_PER_PX);
    const scaleY = (ch * 0.85) / (bh / MM_PER_PX);
    const newZoom = Math.max(0.15, Math.min(10, Math.min(scaleX, scaleY)));
    const newS = newZoom / MM_PER_PX;
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    setZoom(newZoom);
    setPan({ x: cw / 2 - cx * newS, y: ch / 2 + cy * newS });
  }, [story]);

  const wx = (mm: number) => mm * s;
  const wy = (mm: number) => -mm * s;

  // Mouse wheel zoom
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const handler = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
      setZoom((prev) => {
        const next = Math.max(0.15, Math.min(10, prev * factor));
        setPan((p) => ({
          x: cx - (cx - p.x) * (next / prev),
          y: cy - (cy - p.y) * (next / prev),
        }));
        return next;
      });
    };
    el.addEventListener("wheel", handler, { passive: false });
    return () => el.removeEventListener("wheel", handler);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      // Ignore if user is typing in an input/textarea
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.ctrlKey && (e.key === "z" || e.key === "Z")) { undo(); return; }
      if (e.ctrlKey && (e.key === "y" || e.key === "Y")) { redo(); return; }
      if (e.ctrlKey && (e.key === "d" || e.key === "D") && selectedObjectId) {
        e.preventDefault();
        const room = story.rooms.find((r) => r.id === selectedObjectId);
        if (room) {
          const off = gridModuleRef.current;
          const newOutline = room.outline.map((p) => ({ x: p.x + off, y: p.y }));
          dispatch(addRoomCommand(story.id, newOutline, `${room.name}(2)`));
        }
        return;
      }
      if (e.key === "Shift") { shiftDownRef.current = true; setShiftDown(true); return; }
      if (e.key === "Enter" && mode === "wall" && wallChainPtRef.current && wallLenInput === null) {
        setWallChainPt(null);
        return;
      }
      if (e.key === "Escape" || e.key === "v" || e.key === "V") {
        setWallChainPt(null);
        setWallLenInput(null);
        setRoomDimInput(null);
        setSectionStart(null);
        setDrawing(false);
        setStartPt(null);
        if (e.key !== "Escape") setMode("select");
        return;
      }
      if (e.key === "r" || e.key === "R") {
        // Rotate selected furniture, otherwise switch to room mode
        if (selectedObjectId && story.furnitures.some((f) => f.id === selectedObjectId)) {
          const furn = story.furnitures.find((f) => f.id === selectedObjectId)!;
          dispatch(rotateFurnitureCommand(story.id, furn.id, (furn.rotation + 90) % 360));
          return;
        }
        setMode("room"); return;
      }
      if (e.key === "w" || e.key === "W") { setWallChainPt(null); setMode("wall"); return; }
      if (e.key === "o" || e.key === "O") { setMode("opening"); return; }
      if (e.key === "s" || e.key === "S") { setSectionStart(null); setMode("section"); return; }
      if (e.key === "f" || e.key === "F") { setMode("furniture"); return; }
      if (e.key === "h" || e.key === "H") { fitToBuilding(); return; }
      if (e.key === "?") { setShowHelp((v) => !v); return; }
      // Numeric dimension input during room drawing
      if (mode === "room") {
        if (/^\d$/.test(e.key)) {
          setRoomDimInput((prev) => {
            if (!prev) return { w: e.key, h: "", field: "w" };
            if (prev.field === "w") return { ...prev, w: prev.w + e.key };
            return { ...prev, h: prev.h + e.key };
          });
          return;
        }
        if (e.key === "Backspace" && roomDimInputRef.current !== null) {
          setRoomDimInput((prev) => {
            if (!prev) return null;
            if (prev.field === "w") return prev.w.length <= 1 ? null : { ...prev, w: prev.w.slice(0, -1) };
            return prev.h.length === 0 ? { ...prev, field: "w" } : { ...prev, h: prev.h.slice(0, -1) };
          });
          return;
        }
        if (e.key === "Tab" && roomDimInputRef.current) {
          e.preventDefault();
          if (roomDimInputRef.current.field === "w") setRoomDimInput({ ...roomDimInputRef.current, field: "h" });
          return;
        }
        if ((e.key === "Enter" || e.key === "Return") && roomDimInputRef.current) {
          const dim = roomDimInputRef.current;
          const rw = parseFloat(dim.w);
          const rh = parseFloat(dim.h);
          const origin = startPtRef.current ?? cursorPtRef.current;
          if (!isNaN(rw) && rw > 0 && !isNaN(rh) && rh > 0 && origin) {
            dispatch(addRoomCommand(story.id, [
              { x: origin.x, y: origin.y },
              { x: origin.x + rw, y: origin.y },
              { x: origin.x + rw, y: origin.y + rh },
              { x: origin.x, y: origin.y + rh },
            ], `部屋${story.rooms.length + 1}`));
          }
          setRoomDimInput(null);
          setDrawing(false);
          setStartPt(null);
          return;
        }
        if (e.key === "Escape" && roomDimInputRef.current) {
          setRoomDimInput(null);
          return;
        }
      }
      // Numeric length input during wall drawing
      if (mode === "wall" && wallChainPtRef.current) {
        if (/^\d$/.test(e.key)) {
          setWallLenInput((prev) => (prev ?? "") + e.key);
          return;
        }
        if (e.key === "Backspace") {
          setWallLenInput((prev) => prev === null ? null : prev.slice(0, -1) || null);
          return;
        }
        if ((e.key === "Enter" || e.key === "Return") && wallLenInputRef.current !== null) {
          const len = parseFloat(wallLenInputRef.current);
          if (!isNaN(len) && len > 0 && cursorPtRef.current) {
            const prev = wallChainPtRef.current;
            const dx = cursorPtRef.current.x - prev.x, dy = cursorPtRef.current.y - prev.y;
            const dir = Math.hypot(dx, dy);
            let endPt: Vec2;
            if (dir > 1) {
              endPt = { x: prev.x + (dx / dir) * len, y: prev.y + (dy / dir) * len };
            } else {
              endPt = { x: prev.x + len, y: prev.y };
            }
            if (shiftDownRef.current) endPt = constrainOrthogonal(prev, endPt);
            dispatch(addWallCommand(story.id, prev, endPt, selectedWallSpecId));
            setWallChainPt(endPt);
            setWallLenInput(null);
          }
          return;
        }
        if (e.key === "Escape" && wallLenInputRef.current !== null) {
          setWallLenInput(null);
          return;
        }
      }
      if (e.key === "Delete" && selectedObjectId) {
        if (story.rooms.some((r) => r.id === selectedObjectId)) {
          dispatch(deleteRoomCommand(story.id, selectedObjectId));
        } else if (story.walls.some((w) => w.id === selectedObjectId)) {
          dispatch(deleteWallCommand(story.id, selectedObjectId));
        } else if (story.openings.some((op) => op.id === selectedObjectId)) {
          dispatch(deleteOpeningCommand(story.id, selectedObjectId));
        } else if (story.sectionLines.some((sl) => sl.id === selectedObjectId)) {
          dispatch(deleteSectionLineCommand(story.id, selectedObjectId));
        } else if (story.furnitures.some((f) => f.id === selectedObjectId)) {
          dispatch(deleteFurnitureCommand(story.id, selectedObjectId));
        }
        selectObject(null);
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.key === "Shift") { shiftDownRef.current = false; setShiftDown(false); }
    };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    return () => { window.removeEventListener("keydown", onDown); window.removeEventListener("keyup", onUp); };
  }, [selectedObjectId, story, mode, dispatch, undo, redo, selectObject, fitToBuilding, setMode]);

  const handleMouseDown = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
      // Middle button: pan
      if (e.button === 1) {
        e.preventDefault();
        isPanning.current = true;
        panStart.current = {
          x: e.clientX - panRef.current.x,
          y: e.clientY - panRef.current.y,
        };
        return;
      }
      // Right button: cancel wall chain
      if (e.button === 2) {
        setWallChainPt(null);
        return;
      }
      if (e.button !== 0) return;

      if (mode === "select") {
        const pt = svgToWorld(e.clientX, e.clientY);
        const cornerR = 14 / (zoomRef.current / MM_PER_PX);
        // Room corner handles
        for (const r of story.rooms) {
          for (let i = 0; i < r.outline.length; i++) {
            const cp = r.outline[i];
            if (Math.hypot(cp.x - pt.x, cp.y - pt.y) < cornerR) {
              selectObject(r.id);
              setDragCorner({ roomId: r.id, cornerIdx: i });
              return;
            }
          }
        }
        // Room edge midpoint handles (resize one side)
        for (const r of story.rooms) {
          for (let i = 0; i < r.outline.length; i++) {
            const j = (i + 1) % r.outline.length;
            const mid = { x: (r.outline[i].x + r.outline[j].x) / 2, y: (r.outline[i].y + r.outline[j].y) / 2 };
            if (Math.hypot(mid.x - pt.x, mid.y - pt.y) < cornerR) {
              selectObject(r.id);
              setDragEdge({ roomId: r.id, edgeIdx: i });
              return;
            }
          }
        }
        // Room body drag (move entire selected room)
        if (selectedObjectId) {
          const selRoom = story.rooms.find((r) => r.id === selectedObjectId && pointInPolygon(pt, r.outline));
          if (selRoom) {
            const onCorner = selRoom.outline.some((p) => Math.hypot(p.x - pt.x, p.y - pt.y) < cornerR);
            if (!onCorner) {
              dragRoomBodyRef.current = { roomId: selRoom.id, startCursor: pt, startOutline: selRoom.outline.slice() };
              setIsDraggingRoomBody(selRoom.id);
              return;
            }
          }
        }
        // Furniture hit test
        for (const furn of [...story.furnitures].reverse()) {
          const spec = model.masters.furnitures?.find((f) => f.id === furn.specId);
          if (spec && hitFurniture(pt, furn, spec)) {
            selectObject(furn.id);
            dragFurnitureRef.current = { id: furn.id, startCursor: pt, startPos: furn.position };
            return;
          }
        }
        // Wall endpoint handles (manually placed walls only)
        for (const w of story.walls) {
          if (w.isShared) continue;
          for (const [ep, isEnd] of [[w.start, false], [w.end, true]] as [Vec2, boolean][]) {
            if (Math.hypot(ep.x - pt.x, ep.y - pt.y) < cornerR) {
              selectObject(w.id);
              setDragWallEp({ wallId: w.id, isEnd });
              return;
            }
          }
        }
        // Opening drag
        for (const op of story.openings) {
          const wall = story.walls.find((w) => w.id === op.wallId);
          const opSpec = model.masters.openings.find((o) => o.id === op.specId);
          if (!wall || !opSpec) continue;
          const dx = wall.end.x - wall.start.x, dy = wall.end.y - wall.start.y;
          const len = Math.hypot(dx, dy);
          const cx = wall.start.x + (dx / len) * op.position;
          const cy = wall.start.y + (dy / len) * op.position;
          if (Math.hypot(pt.x - cx, pt.y - cy) < opSpec.width / 2 + 80) {
            selectObject(op.id);
            setDragOpening({ openingId: op.id, wallId: op.wallId });
            return;
          }
        }
      }

      if (mode === "room") {
        setStartPt(endpointSnap(svgToWorldSnapped(e.clientX, e.clientY)));
        setDrawing(true);
      }
      if (mode === "wall") {
        const raw = svgToWorld(e.clientX, e.clientY);
        const epPt = endpointSnap(raw);
        let pt = epPt !== raw ? epPt : { x: snapMM(raw.x), y: snapMM(raw.y) };
        const prev = wallChainPtRef.current;
        if (prev && shiftDownRef.current) pt = constrainOrthogonal(prev, pt);
        if (!prev) {
          setWallChainPt(pt);
        } else {
          const len = Math.hypot(pt.x - prev.x, pt.y - prev.y);
          if (len > 50) {
            dispatch(addWallCommand(story.id, prev, pt, selectedWallSpecId));
            setWallChainPt(pt);
          }
        }
      }
      if (mode === "section" && !sectionStart) {
        setSectionStart(svgToWorld(e.clientX, e.clientY));
      }
    },
    [mode, svgToWorldSnapped, svgToWorld, endpointSnap, sectionStart, wallChainPt, dispatch, story, model.masters.openings, selectedWallSpecId, selectObject, setDragCorner],
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
      shiftDownRef.current = e.shiftKey;
      if (isPanning.current) {
        const np = {
          x: e.clientX - panStart.current.x,
          y: e.clientY - panStart.current.y,
        };
        panRef.current = np;
        setPan(np);
      }
      const pt =
        mode === "room" || mode === "wall" || dragCornerRef.current !== null || dragWallEpRef.current !== null || dragEdgeRef.current !== null
          ? svgToWorldSnapped(e.clientX, e.clientY)
          : svgToWorld(e.clientX, e.clientY);  // opening drag and room body drag use exact world coords
      cursorPtRef.current = pt;
      setCursorPt(pt);
    },
    [mode, svgToWorldSnapped, svgToWorld],
  );

  const handleMouseUp = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
      if (e.button === 1) {
        isPanning.current = false;
        return;
      }
      if (e.button !== 0) return;

      if (mode === "room" && drawing && startPt) {
        if (roomDimInputRef.current !== null) {
          setDrawing(false);
          return;
        }
        const endPt = endpointSnap(svgToWorldSnapped(e.clientX, e.clientY));
        const rw = Math.abs(endPt.x - startPt.x);
        const rh = Math.abs(endPt.y - startPt.y);
        if (rw >= gridModule && rh >= gridModule) {
          const x0 = Math.min(startPt.x, endPt.x);
          const y0 = Math.min(startPt.y, endPt.y);
          dispatch(
            addRoomCommand(
              story.id,
              [
                { x: x0, y: y0 },
                { x: x0 + rw, y: y0 },
                { x: x0 + rw, y: y0 + rh },
                { x: x0, y: y0 + rh },
              ],
              `部屋${story.rooms.length + 1}`,
            ),
          );
        }
        setDrawing(false);
        setStartPt(null);
        return;
      }

      if (mode === "opening") {
        const pt = svgToWorld(e.clientX, e.clientY);
        const SNAP_R = 500;
        let best: { wallId: string; t: number; len: number } | null = null;
        let bestDist = SNAP_R;
        for (const wall of story.walls) {
          const { dist, t } = distPointToSeg(pt, wall.start, wall.end);
          if (dist < bestDist) {
            bestDist = dist;
            const len = Math.hypot(wall.end.x - wall.start.x, wall.end.y - wall.start.y);
            best = { wallId: wall.id, t, len };
          }
        }
        if (best) {
          const opSpec = model.masters.openings.find((o) => o.id === selectedOpeningSpecId);
          const halfW = (opSpec?.width ?? 900) / 2;
          const rawPos = best.t * best.len;
          const pos = snapToMidpoint(rawPos, best.len);
          if (pos >= halfW && pos <= best.len - halfW) {
            const sillH = opSpec?.kind === "door" ? 0 : 700;
            dispatch(addOpeningCommand(story.id, best.wallId, selectedOpeningSpecId, pos, sillH));
          }
        }
        return;
      }

      if (mode === "section") {
        const pt = svgToWorld(e.clientX, e.clientY);
        if (!sectionStart) {
          setSectionStart(pt);
        } else {
          const len = Math.hypot(pt.x - sectionStart.x, pt.y - sectionStart.y);
          if (len > 100) {
            const name = `A${story.sectionLines.length + 1}-A${story.sectionLines.length + 1}'`;
            dispatch(addSectionLineCommand(story.id, sectionStart, pt, "left", name));
          }
          setSectionStart(null);
        }
        return;
      }

      if (mode === "select" && dragCorner) {
        if (cursorPt) {
          const room = story.rooms.find((r) => r.id === dragCorner.roomId);
          if (room) {
            const newOutline = room.outline.map((p, i) => i === dragCorner.cornerIdx ? cursorPt : p);
            dispatch(updateRoomOutlineCommand(story.id, dragCorner.roomId, newOutline));
          }
        }
        setDragCorner(null);
        return;
      }

      if (mode === "select" && dragEdgeRef.current) {
        const de = dragEdgeRef.current;
        if (cursorPt) {
          const room = story.rooms.find((r) => r.id === de.roomId);
          if (room) {
            const ei = de.edgeIdx;
            const ej = (ei + 1) % room.outline.length;
            const p1 = room.outline[ei], p2 = room.outline[ej];
            const isHoriz = Math.abs(p2.x - p1.x) > Math.abs(p2.y - p1.y);
            const newOutline = room.outline.map((p, idx) => {
              if (idx !== ei && idx !== ej) return p;
              return isHoriz ? { x: p.x, y: cursorPt.y } : { x: cursorPt.x, y: p.y };
            });
            if (newOutline.some((p, i) => p.x !== room.outline[i].x || p.y !== room.outline[i].y)) {
              dispatch(updateRoomOutlineCommand(story.id, de.roomId, newOutline));
            }
          }
        }
        setDragEdge(null);
        return;
      }

      if (mode === "select" && dragRoomBodyRef.current) {
        const data = dragRoomBodyRef.current;
        if (cursorPt) {
          const dx = cursorPt.x - data.startCursor.x;
          const dy = cursorPt.y - data.startCursor.y;
          if (Math.hypot(dx, dy) > 10) {
            const newOutline = data.startOutline.map((p) => ({
              x: snapMM(p.x + dx),
              y: snapMM(p.y + dy),
            }));
            dispatch(updateRoomOutlineCommand(story.id, data.roomId, newOutline));
          }
        }
        dragRoomBodyRef.current = null;
        setIsDraggingRoomBody(null);
        return;
      }

      if (mode === "select" && dragOpening) {
        if (cursorPt) {
          const op = story.openings.find((o) => o.id === dragOpening.openingId);
          const wall = story.walls.find((w) => w.id === dragOpening.wallId);
          const opSpec = op ? model.masters.openings.find((o) => o.id === op.specId) : null;
          if (op && wall && opSpec) {
            const dx = wall.end.x - wall.start.x, dy = wall.end.y - wall.start.y;
            const len = Math.hypot(dx, dy);
            const t = ((cursorPt.x - wall.start.x) * dx + (cursorPt.y - wall.start.y) * dy) / (len * len);
            const halfW = opSpec.width / 2;
            const newPos = Math.max(halfW, Math.min(len - halfW, t * len));
            if (Math.abs(newPos - op.position) > 10) {
              dispatch(moveOpeningCommand(story.id, op.id, newPos));
            }
          }
        }
        setDragOpening(null);
        return;
      }

      if (mode === "select" && dragFurnitureRef.current) {
        const data = dragFurnitureRef.current;
        if (cursorPt) {
          const dx = cursorPt.x - data.startCursor.x;
          const dy = cursorPt.y - data.startCursor.y;
          if (Math.hypot(dx, dy) > 20) {
            const newPos = { x: snapMM(data.startPos.x + dx), y: snapMM(data.startPos.y + dy) };
            dispatch(moveFurnitureCommand(story.id, data.id, newPos));
          }
        }
        dragFurnitureRef.current = null;
        return;
      }

      if (mode === "furniture" && cursorPt) {
        dispatch(addFurnitureCommand(story.id, selectedFurnitureSpecId, { x: snapMM(cursorPt.x), y: snapMM(cursorPt.y) }, 0));
        return;
      }

      if (mode === "select" && dragWallEp) {
        if (cursorPt) {
          const wall = story.walls.find((w) => w.id === dragWallEp.wallId);
          if (wall) {
            const newStart = dragWallEp.isEnd ? wall.start : cursorPt;
            const newEnd = dragWallEp.isEnd ? cursorPt : wall.end;
            if (Math.hypot(newEnd.x - newStart.x, newEnd.y - newStart.y) > 50) {
              dispatch(moveWallCommand(story.id, dragWallEp.wallId, newStart, newEnd, wall.start, wall.end));
            }
          }
        }
        setDragWallEp(null);
        return;
      }

      if (mode === "select") {
        const pt = svgToWorld(e.clientX, e.clientY);
        let found: string | null = null;

        // 1. Openings (smallest hitbox — check first)
        if (!found) {
          for (const op of story.openings) {
            const wall = story.walls.find((w) => w.id === op.wallId);
            const opSpec = model.masters.openings.find((o) => o.id === op.specId);
            if (!wall || !opSpec) continue;
            const dx = wall.end.x - wall.start.x, dy = wall.end.y - wall.start.y;
            const len = Math.hypot(dx, dy);
            const ux = dx / len, uy = dy / len;
            const cx = wall.start.x + ux * op.position;
            const cy = wall.start.y + uy * op.position;
            if (Math.hypot(pt.x - cx, pt.y - cy) < opSpec.width / 2 + 100) {
              found = op.id;
              break;
            }
          }
        }

        // 2. Walls
        if (!found) {
          for (const wall of story.walls) {
            const spec = specMap.get(wall.specId);
            const pickR = (spec?.thickness ?? 120) / 2 + 80;
            if (distPointToSeg(pt, wall.start, wall.end).dist < pickR) {
              found = wall.id;
              break;
            }
          }
        }

        // 3. Section lines
        if (!found) {
          for (const sl of story.sectionLines) {
            if (distPointToSeg(pt, sl.p1, sl.p2).dist < 300) {
              found = sl.id;
              break;
            }
          }
        }

        // 4. Rooms (polygon containment)
        if (!found) {
          const foundRoom = story.rooms.find((r) => pointInPolygon(pt, r.outline));
          if (foundRoom) found = foundRoom.id;
        }

        selectObject(found);
      }
    },
    [
      mode, drawing, startPt, sectionStart, svgToWorldSnapped, svgToWorld,
      dispatch, story, model.masters.openings, selectedOpeningSpecId, selectedFurnitureSpecId, selectObject,
      dragCorner, dragWallEp, dragOpening, cursorPt, setDragCorner,
    ],
  );

  // ── Rendering ──────────────────────────────────────────────────────────

  const specMap = new Map(model.masters.walls.map((spec) => [spec.id, spec]));

  // Grid
  const gridElems: ReactElement[] = [];
  for (let i = -GRID_EXTENT; i <= GRID_EXTENT; i++) {
    const mm = i * gridModule;
    const major = i % 5 === 0;
    const sw = major ? 1 : 0.5;
    const stroke = major ? "#3d3d52" : "#2a2a3a";
    const lim = GRID_EXTENT * gridModule;
    gridElems.push(
      <line key={`gx${i}`} x1={wx(mm)} y1={wy(-lim)} x2={wx(mm)} y2={wy(lim)} stroke={stroke} strokeWidth={sw} />,
      <line key={`gy${i}`} x1={wx(-lim)} y1={wy(mm)} x2={wx(lim)} y2={wy(mm)} stroke={stroke} strokeWidth={sw} />,
    );
  }

  // Room polygons
  const roomElems = story.rooms.map((r) => {
    const pts = r.outline.map((p) => `${wx(p.x)},${wy(p.y)}`).join(" ");
    const cx = r.outline.reduce((acc, p) => acc + p.x, 0) / r.outline.length;
    const cy = r.outline.reduce((acc, p) => acc + p.y, 0) / r.outline.length;
    const selected = r.id === selectedObjectId;
    const fs = Math.max(9, Math.min(20, 12 * zoom));
    let ra = 0;
    for (let i = 0; i < r.outline.length; i++) {
      const j = (i + 1) % r.outline.length;
      ra += r.outline[i].x * r.outline[j].y - r.outline[j].x * r.outline[i].y;
    }
    const areaSqm = Math.abs(ra) / 2 / 1_000_000;
    // Drag preview outline — corner, edge, or body drag
    let previewOutline: Vec2[] | null = null;
    if (dragCorner?.roomId === r.id && cursorPt) {
      previewOutline = r.outline.map((p, i) => i === dragCorner!.cornerIdx ? cursorPt : p);
    } else if (dragEdge?.roomId === r.id && cursorPt) {
      const ei = dragEdge!.edgeIdx;
      const ej = (ei + 1) % r.outline.length;
      const isHoriz = Math.abs(r.outline[ej].x - r.outline[ei].x) > Math.abs(r.outline[ej].y - r.outline[ei].y);
      previewOutline = r.outline.map((p, idx) => {
        if (idx !== ei && idx !== ej) return p;
        return isHoriz ? { x: p.x, y: cursorPt.y } : { x: cursorPt.x, y: p.y };
      });
    } else if (isDraggingRoomBody === r.id && dragRoomBodyRef.current && cursorPt) {
      const dx = cursorPt.x - dragRoomBodyRef.current.startCursor.x;
      const dy = cursorPt.y - dragRoomBodyRef.current.startCursor.y;
      previewOutline = dragRoomBodyRef.current.startOutline.map((p) => ({
        x: snapMM(p.x + dx), y: snapMM(p.y + dy),
      }));
    }
    const previewPts = previewOutline?.map((p) => `${wx(p.x)},${wy(p.y)}`).join(" ");

    const handleSize = Math.max(4, 6 / zoom);
    return (
      <g key={r.id}>
        {previewOutline && (
          <polygon points={previewPts} fill="#4455cc" fillOpacity={0.3}
            stroke="#6677ff" strokeWidth={1.5} strokeDasharray="5,3" />
        )}
        <polygon
          points={pts}
          fill={selected ? "#2a3a88" : (r.use ? ROOM_USE_COLORS[r.use].fill : "#252535")}
          fillOpacity={previewOutline ? 0.2 : 0.65}
          stroke={selected ? "#99bbff" : (r.use ? ROOM_USE_COLORS[r.use].stroke : "#4455aa")}
          strokeWidth={selected ? 2 : 1}
        />
        <text
          x={wx(cx)} y={wy(cy) - fs * 0.6}
          fill={selected ? "#cce0ff" : "#8899cc"}
          fontSize={fs} textAnchor="middle" dominantBaseline="middle"
          style={{ userSelect: "none", pointerEvents: "none" }}
        >
          {r.name}
        </text>
        <text
          x={wx(cx)} y={wy(cy) + fs * 0.6}
          fill={selected ? "#99bbcc" : "#667799"}
          fontSize={fs * 0.82} textAnchor="middle" dominantBaseline="middle"
          style={{ userSelect: "none", pointerEvents: "none" }}
        >
          {areaSqm.toFixed(1)}㎡ / {(areaSqm / 1.62).toFixed(1)}畳
        </text>
        {selected && r.outline.map((p, i) => (
          <rect
            key={i}
            x={wx(p.x) - handleSize / 2} y={wy(p.y) - handleSize / 2}
            width={handleSize} height={handleSize}
            fill={dragCorner?.roomId === r.id && dragCorner.cornerIdx === i ? "#ffcc44" : "#ffffff"}
            stroke="#aabbdd" strokeWidth={1}
            style={{ cursor: "nwse-resize" }}
          />
        ))}
        {selected && r.outline.map((p, i) => {
          const j = (i + 1) % r.outline.length;
          const mid = { x: (p.x + r.outline[j].x) / 2, y: (p.y + r.outline[j].y) / 2 };
          const hs = Math.max(4, 5.5 / zoom);
          const active = dragEdge?.roomId === r.id && dragEdge.edgeIdx === i;
          return (
            <polygon key={`emid-${i}`}
              points={`${wx(mid.x)},${wy(mid.y)-hs} ${wx(mid.x)+hs},${wy(mid.y)} ${wx(mid.x)},${wy(mid.y)+hs} ${wx(mid.x)-hs},${wy(mid.y)}`}
              fill={active ? "#ffcc44" : "#88aaff"} stroke="#aabbdd" strokeWidth={1}
              style={{ cursor: "crosshair" }}
            />
          );
        })}
        {selected && r.outline.map((p, i) => {
          const j = (i + 1) % r.outline.length;
          const q = r.outline[j];
          const edgeLen = Math.hypot(q.x - p.x, q.y - p.y);
          if (edgeLen < 100) return null;
          const ux = (q.x - p.x) / edgeLen, uy = (q.y - p.y) / edgeLen;
          const nx = -uy, ny = ux;
          const offset = 180 + (specMap.get(story.walls[0]?.specId ?? "")?.thickness ?? 120);
          const mx = (p.x + q.x) / 2 + nx * offset;
          const my = (p.y + q.y) / 2 + ny * offset;
          const ax = p.x + nx * offset, ay = p.y + ny * offset;
          const bx = q.x + nx * offset, by = q.y + ny * offset;
          const dfs = Math.max(8, 10 * zoom);
          const label = edgeLen >= 1000 ? `${(edgeLen / 1000).toFixed(2)}m` : `${Math.round(edgeLen)}`;
          return (
            <g key={`dim-${i}`} style={{ pointerEvents: "none" }}>
              <line x1={wx(ax)} y1={wy(ay)} x2={wx(bx)} y2={wy(by)} stroke="#66aadd" strokeWidth={0.8} />
              <line x1={wx(p.x)} y1={wy(p.y)} x2={wx(ax)} y2={wy(ay)} stroke="#66aadd" strokeWidth={0.5} strokeOpacity={0.5} />
              <line x1={wx(q.x)} y1={wy(q.y)} x2={wx(bx)} y2={wy(by)} stroke="#66aadd" strokeWidth={0.5} strokeOpacity={0.5} />
              <text x={wx(mx)} y={wy(my)} fill="#99ccff" fontSize={dfs}
                textAnchor="middle" dominantBaseline="middle"
                style={{ userSelect: "none" as const }}>
                {label}
              </text>
            </g>
          );
        })}
      </g>
    );
  });

  // Wall polygons with miter joints
  const miterMap = computeMiterMap(story.walls, specMap);
  const wallElems = story.walls.map((w) => {
    const c = miterMap.get(w.id);
    if (!c) return null;
    const corners = [c.leftStart, c.leftEnd, c.rightEnd, c.rightStart];
    const pts = corners.map((p) => `${wx(p.x)},${wy(p.y)}`).join(" ");
    const selected = w.id === selectedObjectId;
    const epR = Math.max(4, 5 / zoom);
    const wlen = Math.hypot(w.end.x - w.start.x, w.end.y - w.start.y);
    const dxW = w.end.x - w.start.x, dyW = w.end.y - w.start.y;
    let textAngle = Math.atan2(-dyW, dxW) * 180 / Math.PI;
    if (textAngle > 90 || textAngle < -90) textAngle += 180;
    const wmidX = wx((w.start.x + w.end.x) / 2);
    const wmidY = wy((w.start.y + w.end.y) / 2);
    const wlabel = wlen >= 1000 ? `${(wlen / 1000).toFixed(2)}m` : `${Math.round(wlen)}`;
    const showLabel = zoom > 0.4 && wlen > 300;
    const wdfs = Math.max(7, 9 * zoom);
    return (
      <g key={w.id}>
        <polygon
          points={pts}
          fill={selected ? "#5566bb" : (w.isShared ? "#3d4466" : "#2d3550")}
          stroke={selected ? "#ffcc44" : (w.isShared ? "#5566aa" : "#7788bb")}
          strokeWidth={selected ? 2 : 1}
        />
        {showLabel && (
          <text
            transform={`translate(${wmidX},${wmidY}) rotate(${textAngle}) translate(0,-7)`}
            fill={selected ? "#bbccff" : "#5a6a88"}
            fontSize={wdfs} textAnchor="middle" dominantBaseline="alphabetic"
            style={{ userSelect: "none" as const, pointerEvents: "none" as const }}
          >
            {wlabel}
          </text>
        )}
        {selected && !w.isShared && [
          { ep: w.start, isEnd: false },
          { ep: w.end, isEnd: true },
        ].map(({ ep, isEnd }) => (
          <circle
            key={isEnd ? "end" : "start"}
            cx={wx(ep.x)} cy={wy(ep.y)} r={epR}
            fill={dragWallEp?.wallId === w.id && dragWallEp.isEnd === isEnd ? "#ffcc44" : "#ffffff"}
            stroke="#aabbdd" strokeWidth={1}
            style={{ cursor: "move" }}
          />
        ))}
      </g>
    );
  });

  // Wall endpoint dots (show when in wall mode)
  const wallEndpointElems: ReactElement[] = [];
  if (mode === "wall") {
    const seen = new Set<string>();
    for (const w of story.walls) {
      for (const ep of [w.start, w.end]) {
        const k = `${Math.round(ep.x)},${Math.round(ep.y)}`;
        if (!seen.has(k)) {
          seen.add(k);
          wallEndpointElems.push(
            <circle key={k} cx={wx(ep.x)} cy={wy(ep.y)} r={3} fill="#ffcc44" fillOpacity={0.8} />,
          );
        }
      }
    }
  }

  // Opening symbols
  const openingElems = story.openings.map((op) => {
    const wall = story.walls.find((w) => w.id === op.wallId);
    const opSpec = model.masters.openings.find((o) => o.id === op.specId);
    if (!wall || !opSpec) return null;

    const dx = wall.end.x - wall.start.x;
    const dy = wall.end.y - wall.start.y;
    const len = Math.hypot(dx, dy);
    if (len < 1) return null;
    const ux = dx / len, uy = dy / len;
    const nx = -dy / len, ny = dx / len;
    const spec = specMap.get(wall.specId) ?? model.masters.walls[0];
    const half = (spec?.thickness ?? 120) / 2;
    const hw = opSpec.width / 2;
    const cx = wall.start.x + ux * op.position;
    const cy = wall.start.y + uy * op.position;
    const selected = op.id === selectedObjectId;

    const gapCorners = [
      { x: cx + ux * (-hw) + nx * half, y: cy + uy * (-hw) + ny * half },
      { x: cx + ux *   hw  + nx * half, y: cy + uy *   hw  + ny * half },
      { x: cx + ux *   hw  - nx * half, y: cy + uy *   hw  - ny * half },
      { x: cx + ux * (-hw) - nx * half, y: cy + uy * (-hw) - ny * half },
    ];
    const gapPts = gapCorners.map((c) => `${wx(c.x)},${wy(c.y)}`).join(" ");
    const isWindow = opSpec.kind === "window";
    const ep = (t: number, side: number) => ({
      x: cx + ux * (hw * t) + nx * (half * side),
      y: cy + uy * (hw * t) + ny * (half * side),
    });

    const opLabel = opSpec.width >= 1000 ? `${(opSpec.width / 1000).toFixed(2)}m` : `${opSpec.width}`;
    const labelPt = { x: cx + nx * (half + 200), y: cy + ny * (half + 200) };
    const lfs = Math.max(7, 8.5 * zoom);

    if (isWindow) {
      const a0 = ep(-1, -1), a1 = ep(1, -1);
      const b0 = ep(-1,  0), b1 = ep(1,  0);
      const c0 = ep(-1,  1), c1 = ep(1,  1);
      return (
        <g key={op.id}>
          <polygon points={gapPts} fill="#1e1e2a" stroke="none" />
          {selected && <polygon points={gapPts} fill="#ffcc4422" stroke="#ffcc44" strokeWidth={1.5} />}
          <line x1={wx(a0.x)} y1={wy(a0.y)} x2={wx(a1.x)} y2={wy(a1.y)} stroke="#5566aa" strokeWidth={1} />
          <line x1={wx(b0.x)} y1={wy(b0.y)} x2={wx(b1.x)} y2={wy(b1.y)} stroke="#9ec0de" strokeWidth={1.5} />
          <line x1={wx(c0.x)} y1={wy(c0.y)} x2={wx(c1.x)} y2={wy(c1.y)} stroke="#5566aa" strokeWidth={1} />
          <text x={wx(labelPt.x)} y={wy(labelPt.y)} fill={selected ? "#ffcc88" : "#6688aa"}
            fontSize={lfs} textAnchor="middle" dominantBaseline="middle"
            style={{ userSelect: "none" as const, pointerEvents: "none" as const }}>{opLabel}</text>
        </g>
      );
    } else {
      const hinge = ep(-1, -1);
      const panel = ep(-1,  1);
      const tip   = ep( 1, -1);
      const r = opSpec.width * s;
      return (
        <g key={op.id}>
          <polygon points={gapPts} fill="#1e1e2a" stroke="none" />
          {selected && <polygon points={gapPts} fill="#ffcc4422" stroke="#ffcc44" strokeWidth={1.5} />}
          <line x1={wx(hinge.x)} y1={wy(hinge.y)} x2={wx(tip.x)} y2={wy(tip.y)} stroke="#dd8833" strokeWidth={1.5} />
          <path
            d={`M ${wx(tip.x)},${wy(tip.y)} A ${r},${r} 0 0,1 ${wx(panel.x)},${wy(panel.y)}`}
            fill="none" stroke="#dd8833" strokeWidth={0.8} strokeDasharray="3,2"
          />
          <text x={wx(labelPt.x)} y={wy(labelPt.y)} fill={selected ? "#ffcc88" : "#cc8844"}
            fontSize={lfs} textAnchor="middle" dominantBaseline="middle"
            style={{ userSelect: "none" as const, pointerEvents: "none" as const }}>{opLabel}</text>
        </g>
      );
    }
  });

  // Preview rectangle while drawing a room
  let previewElem: ReactElement | null = null;
  if (roomDimInput && startPt) {
    const pw = parseFloat(roomDimInput.w) || 0;
    const ph = parseFloat(roomDimInput.h) || 0;
    if (pw > 0 && ph > 0) {
      previewElem = (
        <g>
          <rect
            x={wx(startPt.x)} y={wy(startPt.y + ph)}
            width={pw * s} height={ph * s}
            fill="#44aa66" fillOpacity={0.15}
            stroke="#44aa66" strokeWidth={1.5} strokeDasharray="5,3"
          />
          <text
            x={wx(startPt.x + pw / 2)} y={wy(startPt.y + ph) - 6}
            fill="#55cc88" fontSize={Math.max(9, 11 * zoom)}
            textAnchor="middle" dominantBaseline="alphabetic"
            style={{ userSelect: "none" as const, pointerEvents: "none" as const }}
          >
            {pw >= 1000 ? `${(pw/1000).toFixed(2)}m` : `${Math.round(pw)}mm`} × {ph >= 1000 ? `${(ph/1000).toFixed(2)}m` : `${Math.round(ph)}mm`}
          </text>
        </g>
      );
    }
  } else if (drawing && startPt && cursorPt) {
    const x = Math.min(wx(startPt.x), wx(cursorPt.x));
    const y = Math.min(wy(startPt.y), wy(cursorPt.y));
    const w = Math.abs(wx(cursorPt.x) - wx(startPt.x));
    const h = Math.abs(wy(cursorPt.y) - wy(startPt.y));
    previewElem = (
      <rect x={x} y={y} width={w} height={h}
        fill="#5566ff" fillOpacity={0.12}
        stroke="#5566ff" strokeWidth={1} strokeDasharray="5,3"
      />
    );
  }

  // Opening drag preview
  let openingDragPreview: ReactElement | null = null;
  if (dragOpening && cursorPt) {
    const op = story.openings.find((o) => o.id === dragOpening.openingId);
    const wall = story.walls.find((w) => w.id === dragOpening.wallId);
    const opSpec = op ? model.masters.openings.find((o) => o.id === op.specId) : null;
    if (op && wall && opSpec) {
      const dx = wall.end.x - wall.start.x, dy = wall.end.y - wall.start.y;
      const len = Math.hypot(dx, dy);
      const ux = dx / len, uy = dy / len;
      const nx = -uy, ny = ux;
      const wallSpec = specMap.get(wall.specId);
      const half = (wallSpec?.thickness ?? 120) / 2;
      const halfW = opSpec.width / 2;
      const t = ((cursorPt.x - wall.start.x) * dx + (cursorPt.y - wall.start.y) * dy) / (len * len);
      const pos = Math.max(halfW, Math.min(len - halfW, t * len));
      const cx2 = wall.start.x + ux * pos, cy2 = wall.start.y + uy * pos;
      const corners = [
        { x: cx2 + ux * (-halfW) + nx * half, y: cy2 + uy * (-halfW) + ny * half },
        { x: cx2 + ux *   halfW  + nx * half, y: cy2 + uy *   halfW  + ny * half },
        { x: cx2 + ux *   halfW  - nx * half, y: cy2 + uy *   halfW  - ny * half },
        { x: cx2 + ux * (-halfW) - nx * half, y: cy2 + uy * (-halfW) - ny * half },
      ];
      const pts2 = corners.map((c) => `${wx(c.x)},${wy(c.y)}`).join(" ");
      const color = opSpec.kind === "window" ? "#55aaff" : "#dd8833";
      openingDragPreview = (
        <polygon points={pts2} fill={color} fillOpacity={0.35}
          stroke={color} strokeWidth={2} strokeDasharray="5,3" strokeOpacity={0.9} />
      );
    }
  }

  // Wall endpoint drag preview
  let wallEpPreview: ReactElement | null = null;
  if (dragWallEp && cursorPt) {
    const wall = story.walls.find((w) => w.id === dragWallEp.wallId);
    if (wall) {
      const newStart = dragWallEp.isEnd ? wall.start : cursorPt;
      const newEnd = dragWallEp.isEnd ? cursorPt : wall.end;
      wallEpPreview = (
        <line
          x1={wx(newStart.x)} y1={wy(newStart.y)}
          x2={wx(newEnd.x)} y2={wy(newEnd.y)}
          stroke="#ffcc44" strokeWidth={3} strokeDasharray="6,3" strokeOpacity={0.7}
        />
      );
    }
  }

  // ── Furniture elements ────────────────────────────────────────────────────
  const furnitureElems = story.furnitures.map((furn) => {
    const spec = model.masters.furnitures?.find((f) => f.id === furn.specId);
    if (!spec) return null;
    const selected = selectedObjectId === furn.id;
    let previewPos = furn.position;
    if (dragFurnitureRef.current?.id === furn.id && cursorPt) {
      const d2 = dragFurnitureRef.current;
      previewPos = {
        x: d2.startPos.x + (cursorPt.x - d2.startCursor.x),
        y: d2.startPos.y + (cursorPt.y - d2.startCursor.y),
      };
    }
    return <FurnitureSymbol key={furn.id}
      spec={spec} svgX={wx(previewPos.x)} svgY={wy(previewPos.y)}
      s={s} rotation={furn.rotation} selected={selected} />;
  });

  // Ghost preview in furniture mode
  let furnitureCursorPreview: ReactElement | null = null;
  if (mode === "furniture" && cursorPt) {
    const spec = model.masters.furnitures?.find((f) => f.id === selectedFurnitureSpecId);
    if (spec) {
      const snapped = { x: snapMM(cursorPt.x), y: snapMM(cursorPt.y) };
      furnitureCursorPreview = <FurnitureSymbol
        spec={spec} svgX={wx(snapped.x)} svgY={wy(snapped.y)}
        s={s} rotation={0} selected={false} ghost />;
    }
  }

  // ── Auto-dimension overlay (B) ──────────────────────────────────────────
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const dimData = useMemo(() => {
    if (story.walls.length === 0) return null;
    const xs = [...new Set(story.walls.flatMap((w) => [Math.round(w.start.x), Math.round(w.end.x)]))].sort((a, b) => a - b);
    const ys = [...new Set(story.walls.flatMap((w) => [Math.round(w.start.y), Math.round(w.end.y)]))].sort((a, b) => a - b);
    if (xs.length < 2 || ys.length < 2) return null;
    return { xs, ys };
  }, [story.walls]);

  let dimElems2: ReactElement | null = null;
  if (showDims && dimData) {
    const { xs, ys } = dimData;
    const dimColor = "#4466aa";
    const dimFs = Math.max(8, 10 * zoom);
    const gap = 1400;          // mm gap between building and first dim line
    const tickHalf = 200;      // mm tick half-extent (extension line overshoot)
    const dimYmm = ys[0] - gap;
    const dimXmm = xs[xs.length - 1] + gap;

    const horizSpans: ReactElement[] = [];
    for (let i = 0; i < xs.length - 1; i++) {
      const x1 = xs[i], x2 = xs[i + 1];
      const span = x2 - x1;
      const mx = (x1 + x2) / 2;
      const label = span >= 1000 ? `${(span / 1000).toFixed(2)}m` : `${span}`;
      horizSpans.push(
        <g key={`hspan_${i}`}>
          <line x1={wx(x1)} y1={wy(dimYmm)} x2={wx(x2)} y2={wy(dimYmm)} stroke={dimColor} strokeWidth={0.7} />
          <line x1={wx(x1) - 4} y1={wy(dimYmm) + 4} x2={wx(x1) + 4} y2={wy(dimYmm) - 4} stroke={dimColor} strokeWidth={1} />
          <line x1={wx(x2) - 4} y1={wy(dimYmm) + 4} x2={wx(x2) + 4} y2={wy(dimYmm) - 4} stroke={dimColor} strokeWidth={1} />
          <line x1={wx(x1)} y1={wy(ys[0])} x2={wx(x1)} y2={wy(dimYmm - tickHalf)}
            stroke={dimColor} strokeWidth={0.5} strokeDasharray="3,2" />
          <text x={wx(mx)} y={wy(dimYmm) - 5} fill={dimColor} fontSize={dimFs}
            textAnchor="middle" dominantBaseline="auto"
            style={{ userSelect: "none" as const, pointerEvents: "none" as const }}>{label}</text>
        </g>
      );
    }
    // Total horizontal
    const totalW = xs[xs.length - 1] - xs[0];
    const totalWLabel = totalW >= 1000 ? `${(totalW / 1000).toFixed(2)}m` : `${totalW}`;
    const dimYmm2 = dimYmm - 800;
    horizSpans.push(
      <g key="htotal">
        <line x1={wx(xs[0])} y1={wy(dimYmm2)} x2={wx(xs[xs.length - 1])} y2={wy(dimYmm2)} stroke={dimColor} strokeWidth={0.9} />
        <line x1={wx(xs[0]) - 5} y1={wy(dimYmm2) + 5} x2={wx(xs[0]) + 5} y2={wy(dimYmm2) - 5} stroke={dimColor} strokeWidth={1.2} />
        <line x1={wx(xs[xs.length - 1]) - 5} y1={wy(dimYmm2) + 5} x2={wx(xs[xs.length - 1]) + 5} y2={wy(dimYmm2) - 5} stroke={dimColor} strokeWidth={1.2} />
        <text x={wx((xs[0] + xs[xs.length - 1]) / 2)} y={wy(dimYmm2) - 6}
          fill={dimColor} fontSize={dimFs * 1.1} textAnchor="middle" fontWeight="bold"
          style={{ userSelect: "none" as const, pointerEvents: "none" as const }}>{totalWLabel}</text>
      </g>
    );

    const vertSpans: ReactElement[] = [];
    for (let i = 0; i < ys.length - 1; i++) {
      const y1 = ys[i], y2 = ys[i + 1];
      const span = y2 - y1;
      const my = (y1 + y2) / 2;
      const label = span >= 1000 ? `${(span / 1000).toFixed(2)}m` : `${span}`;
      vertSpans.push(
        <g key={`vspan_${i}`}>
          <line x1={wx(dimXmm)} y1={wy(y1)} x2={wx(dimXmm)} y2={wy(y2)} stroke={dimColor} strokeWidth={0.7} />
          <line x1={wx(dimXmm) - 4} y1={wy(y1) + 4} x2={wx(dimXmm) + 4} y2={wy(y1) - 4} stroke={dimColor} strokeWidth={1} />
          <line x1={wx(dimXmm) - 4} y1={wy(y2) + 4} x2={wx(dimXmm) + 4} y2={wy(y2) - 4} stroke={dimColor} strokeWidth={1} />
          <line x1={wx(xs[xs.length - 1])} y1={wy(y1)} x2={wx(dimXmm + tickHalf)} y2={wy(y1)}
            stroke={dimColor} strokeWidth={0.5} strokeDasharray="3,2" />
          <text x={wx(dimXmm) + 6} y={wy(my)} fill={dimColor} fontSize={dimFs}
            textAnchor="start" dominantBaseline="middle"
            style={{ userSelect: "none" as const, pointerEvents: "none" as const }}>{label}</text>
        </g>
      );
    }
    // Total vertical
    const totalH = ys[ys.length - 1] - ys[0];
    const totalHLabel = totalH >= 1000 ? `${(totalH / 1000).toFixed(2)}m` : `${totalH}`;
    const dimXmm2 = dimXmm + 800;
    vertSpans.push(
      <g key="vtotal">
        <line x1={wx(dimXmm2)} y1={wy(ys[0])} x2={wx(dimXmm2)} y2={wy(ys[ys.length - 1])} stroke={dimColor} strokeWidth={0.9} />
        <line x1={wx(dimXmm2) - 5} y1={wy(ys[0]) + 5} x2={wx(dimXmm2) + 5} y2={wy(ys[0]) - 5} stroke={dimColor} strokeWidth={1.2} />
        <line x1={wx(dimXmm2) - 5} y1={wy(ys[ys.length - 1]) + 5} x2={wx(dimXmm2) + 5} y2={wy(ys[ys.length - 1]) - 5} stroke={dimColor} strokeWidth={1.2} />
        <text x={wx(dimXmm2) + 7} y={wy((ys[0] + ys[ys.length - 1]) / 2)}
          fill={dimColor} fontSize={dimFs * 1.1} textAnchor="start" dominantBaseline="middle" fontWeight="bold"
          style={{ userSelect: "none" as const, pointerEvents: "none" as const }}>{totalHLabel}</text>
      </g>
    );

    dimElems2 = <g>{horizSpans}{vertSpans}</g>;
  }

  // Wall chain preview
  let wallPreview: ReactElement | null = null;
  let snapIndicator: ReactElement | null = null;
  if (mode === "wall" && cursorPt) {
    const snapResult = endpointSnapFull(cursorPt);
    const rawSnap = snapResult.pt;
    const snapType = snapResult.type;
    const effectivePt = wallChainPt && shiftDown ? constrainOrthogonal(wallChainPt, rawSnap) : rawSnap;
    const isSnapped = rawSnap !== cursorPt;
    if (wallChainPt) {
      const dx = effectivePt.x - wallChainPt.x;
      const dy = effectivePt.y - wallChainPt.y;
      const len = Math.hypot(dx, dy);
      const midX = wx((wallChainPt.x + effectivePt.x) / 2);
      const midY = wy((wallChainPt.y + effectivePt.y) / 2);
      const dfs = Math.max(10, 13 * zoom);
      const rawDeg = Math.abs(Math.atan2(dy, dx) * 180 / Math.PI);
      const angleDeg = rawDeg > 90 ? 180 - rawDeg : rawDeg;
      wallPreview = (
        <>
          <line
            x1={wx(wallChainPt.x)} y1={wy(wallChainPt.y)}
            x2={wx(effectivePt.x)} y2={wy(effectivePt.y)}
            stroke="#aabbdd" strokeWidth={2} strokeDasharray="6,3" strokeOpacity={0.85}
          />
          <circle cx={wx(wallChainPt.x)} cy={wy(wallChainPt.y)} r={4} fill="#aabbdd" />
          <text x={midX + 6} y={midY - 5} fill="#ccddff" fontSize={dfs}
            style={{ userSelect: "none" as const, pointerEvents: "none" as const }}>
            {(len / 1000).toFixed(2)}m
          </text>
          <text x={midX + 6} y={midY + dfs} fill="#88aacc" fontSize={dfs * 0.85}
            style={{ userSelect: "none" as const, pointerEvents: "none" as const }}>
            {angleDeg.toFixed(1)}°
          </text>
        </>
      );
    }
    if (isSnapped || (wallChainPt && shiftDown)) {
      const snapColor = shiftDown ? "#88ffaa" : snapType === "midpoint" ? "#44ff88" : "#ffcc44";
      const snapShape = snapType === "midpoint"
        ? <polygon points={`${wx(effectivePt.x)},${wy(effectivePt.y)-7} ${wx(effectivePt.x)+7},${wy(effectivePt.y)+4} ${wx(effectivePt.x)-7},${wy(effectivePt.y)+4}`}
            fill="none" stroke={snapColor} strokeWidth={1.8} strokeOpacity={0.9} />
        : <circle cx={wx(effectivePt.x)} cy={wy(effectivePt.y)} r={6}
            fill="none" stroke={snapColor} strokeWidth={2} strokeOpacity={0.9} />;
      snapIndicator = snapShape;
    }
  }

  // Cursor indicator in opening mode — snaps to nearest wall and shows preview
  let openingCursor: ReactElement | null = null;
  if (mode === "opening" && cursorPt) {
    const opSpec = model.masters.openings.find((o) => o.id === selectedOpeningSpecId);
    const halfW = (opSpec?.width ?? 900) / 2;
    const color = opSpec?.kind === "window" ? "#55aaff" : "#dd8833";

    let snapped = false;
    for (const wall of story.walls) {
      const { dist, t } = distPointToSeg(cursorPt, wall.start, wall.end);
      if (dist < 500) {
        const len = Math.hypot(wall.end.x - wall.start.x, wall.end.y - wall.start.y);
        const rawPos = Math.max(halfW, Math.min(len - halfW, t * len));
        const pos = snapToMidpoint(rawPos, len);
        const dx = wall.end.x - wall.start.x, dy = wall.end.y - wall.start.y;
        const ux = dx / len, uy = dy / len;
        const wallSpec = specMap.get(wall.specId);
        const half = (wallSpec?.thickness ?? 120) / 2;
        const nx = -uy, ny = ux;
        const cx2 = wall.start.x + ux * pos, cy2 = wall.start.y + uy * pos;
        const corners = [
          { x: cx2 + ux * (-halfW) + nx * half, y: cy2 + uy * (-halfW) + ny * half },
          { x: cx2 + ux *   halfW  + nx * half, y: cy2 + uy *   halfW  + ny * half },
          { x: cx2 + ux *   halfW  - nx * half, y: cy2 + uy *   halfW  - ny * half },
          { x: cx2 + ux * (-halfW) - nx * half, y: cy2 + uy * (-halfW) - ny * half },
        ];
        const pts2 = corners.map((c) => `${wx(c.x)},${wy(c.y)}`).join(" ");
        openingCursor = (
          <polygon points={pts2}
            fill={color} fillOpacity={0.25} stroke={color} strokeWidth={1.5} strokeOpacity={0.85} />
        );
        snapped = true;
        break;
      }
    }
    if (!snapped) {
      openingCursor = (
        <line
          x1={wx(cursorPt.x) - halfW * s} y1={wy(cursorPt.y)}
          x2={wx(cursorPt.x) + halfW * s} y2={wy(cursorPt.y)}
          stroke={color} strokeWidth={3} strokeOpacity={0.35} strokeLinecap="butt"
        />
      );
    }
  }

  // Section lines
  const sectionLineElems = story.sectionLines.map((sl) => {
    const x1 = wx(sl.p1.x), y1 = wy(sl.p1.y);
    const x2 = wx(sl.p2.x), y2 = wy(sl.p2.y);
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    const ux = dx / len, uy = dy / len;
    const nx = -uy, ny = ux;
    const lnx = sl.lookDirection === "left" ? nx : -nx;
    const lny = sl.lookDirection === "left" ? ny : -ny;
    const asz = 10;
    const ax1 = mx + lnx * asz;
    const ay1 = my + lny * asz;
    const ax2 = ax1 - lnx * asz * 0.5 + ux * asz * 0.4;
    const ay2 = ay1 - lny * asz * 0.5 + uy * asz * 0.4;
    const ax3 = ax1 - lnx * asz * 0.5 - ux * asz * 0.4;
    const ay3 = ay1 - lny * asz * 0.5 - uy * asz * 0.4;
    const labelFontSize = Math.max(8, 11 * zoom);
    const selected = sl.id === selectedObjectId;
    const color = selected ? "#ff88ff" : "#cc44cc";
    return (
      <g key={sl.id}>
        <line x1={x1} y1={y1} x2={x2} y2={y2}
          stroke={color} strokeWidth={selected ? 3 : 2} strokeDasharray="8,4" />
        <polygon points={`${ax1},${ay1} ${ax2},${ay2} ${ax3},${ay3}`} fill={color} />
        <text x={x1 + 6} y={y1 - 6} fill={color}
          fontSize={labelFontSize} style={{ userSelect: "none" as const }}>
          {sl.name.split("-")[0]}
        </text>
        <text x={x2 + 6} y={y2 - 6} fill={color}
          fontSize={labelFontSize} style={{ userSelect: "none" as const }}>
          {sl.name.split("-")[1] ?? ""}
        </text>
      </g>
    );
  });

  // Section line preview
  let sectionPreview: ReactElement | null = null;
  if (mode === "section" && sectionStart && cursorPt) {
    sectionPreview = (
      <line
        x1={wx(sectionStart.x)} y1={wy(sectionStart.y)}
        x2={wx(cursorPt.x)} y2={wy(cursorPt.y)}
        stroke="#cc44cc" strokeWidth={1.5} strokeDasharray="6,3" strokeOpacity={0.7}
      />
    );
  }
  if (mode === "section" && sectionStart) {
    sectionPreview = (
      <>
        {sectionPreview}
        <circle cx={wx(sectionStart.x)} cy={wy(sectionStart.y)} r={4}
          fill="#cc44cc" fillOpacity={0.8} />
      </>
    );
  }

  // Dimension annotations
  const dimElems: ReactElement[] = [];
  if (story.walls.length > 0) {
    const wallHalf = (model.masters.walls[0]?.thickness ?? 120) / 2;
    const wallPts = story.walls.flatMap((w) => [w.start, w.end]);
    const bMinX = Math.min(...wallPts.map((p) => p.x)) - wallHalf;
    const bMaxX = Math.max(...wallPts.map((p) => p.x)) + wallHalf;
    const bMinY = Math.min(...wallPts.map((p) => p.y)) - wallHalf;
    const bMaxY = Math.max(...wallPts.map((p) => p.y)) + wallHalf;
    const totalW = bMaxX - bMinX;
    const totalH = bMaxY - bMinY;
    const DIM_OFF = 500, TICK = 80, dc = "#7788aa", dlw = 0.8;
    const dfs = Math.max(8, 11 * zoom);
    const dimHY = bMaxY + DIM_OFF, dimVX = bMaxX + DIM_OFF;

    dimElems.push(
      <g key="dim-w">
        <line x1={wx(bMinX)} y1={wy(dimHY - TICK)} x2={wx(bMinX)} y2={wy(dimHY + TICK)} stroke={dc} strokeWidth={dlw} />
        <line x1={wx(bMaxX)} y1={wy(dimHY - TICK)} x2={wx(bMaxX)} y2={wy(dimHY + TICK)} stroke={dc} strokeWidth={dlw} />
        <line x1={wx(bMinX)} y1={wy(dimHY)} x2={wx(bMaxX)} y2={wy(dimHY)} stroke={dc} strokeWidth={dlw} />
        <line x1={wx(bMinX)} y1={wy(bMaxY + 50)} x2={wx(bMinX)} y2={wy(dimHY - TICK)} stroke={dc} strokeWidth={0.5} strokeOpacity={0.4} />
        <line x1={wx(bMaxX)} y1={wy(bMaxY + 50)} x2={wx(bMaxX)} y2={wy(dimHY - TICK)} stroke={dc} strokeWidth={0.5} strokeOpacity={0.4} />
        <text x={wx((bMinX + bMaxX) / 2)} y={wy(dimHY)} dy={-4}
          fill={dc} fontSize={dfs} textAnchor="middle" dominantBaseline="alphabetic"
          style={{ userSelect: "none" as const, pointerEvents: "none" as const }}>
          {(totalW / 1000).toFixed(2)}m
        </text>
      </g>,
    );

    dimElems.push(
      <g key="dim-h">
        <line x1={wx(dimVX - TICK)} y1={wy(bMinY)} x2={wx(dimVX + TICK)} y2={wy(bMinY)} stroke={dc} strokeWidth={dlw} />
        <line x1={wx(dimVX - TICK)} y1={wy(bMaxY)} x2={wx(dimVX + TICK)} y2={wy(bMaxY)} stroke={dc} strokeWidth={dlw} />
        <line x1={wx(dimVX)} y1={wy(bMinY)} x2={wx(dimVX)} y2={wy(bMaxY)} stroke={dc} strokeWidth={dlw} />
        <line x1={wx(bMaxX + 50)} y1={wy(bMinY)} x2={wx(dimVX - TICK)} y2={wy(bMinY)} stroke={dc} strokeWidth={0.5} strokeOpacity={0.4} />
        <line x1={wx(bMaxX + 50)} y1={wy(bMaxY)} x2={wx(dimVX - TICK)} y2={wy(bMaxY)} stroke={dc} strokeWidth={0.5} strokeOpacity={0.4} />
        <text transform={`translate(${wx(dimVX) + 4},${wy((bMinY + bMaxY) / 2)}) rotate(-90)`}
          fill={dc} fontSize={dfs} textAnchor="middle" dy={-3}
          style={{ userSelect: "none" as const, pointerEvents: "none" as const }}>
          {(totalH / 1000).toFixed(2)}m
        </text>
      </g>,
    );

    if (story.rooms.length > 1) {
      const innerY = bMaxY + DIM_OFF * 0.5;
      for (const room of story.rooms) {
        const xs = room.outline.map((p) => p.x);
        const rMinX = Math.min(...xs) - wallHalf;
        const rMaxX = Math.max(...xs) + wallHalf;
        const rW = rMaxX - rMinX;
        if (Math.abs(rW - totalW) < 10) continue;
        dimElems.push(
          <g key={`dim-r-${room.id}`}>
            <line x1={wx(rMinX)} y1={wy(innerY - TICK * 0.6)} x2={wx(rMinX)} y2={wy(innerY + TICK * 0.6)} stroke={dc} strokeWidth={dlw} strokeOpacity={0.7} />
            <line x1={wx(rMaxX)} y1={wy(innerY - TICK * 0.6)} x2={wx(rMaxX)} y2={wy(innerY + TICK * 0.6)} stroke={dc} strokeWidth={dlw} strokeOpacity={0.7} />
            <line x1={wx(rMinX)} y1={wy(innerY)} x2={wx(rMaxX)} y2={wy(innerY)} stroke={dc} strokeWidth={dlw} strokeOpacity={0.7} />
            <text x={wx((rMinX + rMaxX) / 2)} y={wy(innerY)} dy={-4}
              fill={dc} fontSize={Math.max(7, 9 * zoom)} textAnchor="middle" dominantBaseline="alphabetic"
              style={{ userSelect: "none" as const, pointerEvents: "none" as const }}>
              {(rW / 1000).toFixed(2)}m
            </text>
          </g>,
        );
      }
    }
  }

  // Selected object info for status bar
  const selInfo = (() => {
    if (!selectedObjectId) return "";
    const room = story.rooms.find((r) => r.id === selectedObjectId);
    if (room) return `部屋「${room.name}」選択中 — Deleteで削除`;
    const wall = story.walls.find((w) => w.id === selectedObjectId);
    if (wall) {
      const len = Math.hypot(wall.end.x - wall.start.x, wall.end.y - wall.start.y);
      return `壁 ${(len / 1000).toFixed(2)}m 選択中 — Deleteで削除`;
    }
    const op = story.openings.find((o) => o.id === selectedObjectId);
    if (op) {
      const opSpec = model.masters.openings.find((s) => s.id === op.specId);
      return `${opSpec?.name ?? "開口部"} 選択中 — Deleteで削除`;
    }
    const sl = story.sectionLines.find((s) => s.id === selectedObjectId);
    if (sl) return `断面線「${sl.name}」選択中 — Deleteで削除`;
    const furn = story.furnitures.find((f) => f.id === selectedObjectId);
    if (furn) {
      const spec = model.masters.furnitures?.find((fs) => fs.id === furn.specId);
      return `${spec?.name ?? "家具"} 選択中 — R=90°回転 / Deleteで削除`;
    }
    return "";
  })();

  const modeHint =
    mode === "wall"
      ? wallChainPt ? "次の点をクリック（Shift: 直交　Enter/右クリック/Esc: 終了）" : "始点をクリック"
      : mode === "room"
        ? roomDimInput
          ? `寸法入力: W=${roomDimInput.w || "0"}mm × H=${roomDimInput.h || "0"}mm — Tab: H入力　Enter: 確定`
          : `クリック→数字キーで寸法入力 / ドラッグで部屋追加（${gridModule}mmグリッド）`
        : mode === "opening"
          ? "壁をクリックして開口部を追加"
          : mode === "furniture"
            ? "クリックで家具配置　選択後: R=90°回転 / Delete=削除"
            : mode === "section"
              ? sectionStart ? "終点をクリック" : "始点をクリック"
              : selInfo || "クリックで選択";

  const cursorText = cursorPt
    ? `X: ${(cursorPt.x / 1000).toFixed(3)}m  Y: ${(cursorPt.y / 1000).toFixed(3)}m`
    : "";

  const btnStyle = (active: boolean): CSSProperties => ({
    padding: "4px 12px",
    background: active ? "#4455aa" : "#2a2a3a",
    color: active ? "#eef" : "#aab",
    border: "none",
    borderRadius: 4,
    cursor: "pointer",
    fontSize: 12,
  });

  const selectStyle: CSSProperties = {
    marginLeft: 6,
    background: "#2a2a3a",
    color: "#ccd",
    border: "1px solid #444",
    borderRadius: 4,
    padding: "3px 6px",
    fontSize: 12,
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", background: "#1e1e2a" }}>
      {/* Toolbar */}
      <div style={{
        display: "flex", gap: 6, padding: "5px 10px",
        background: "#16161f", borderBottom: "1px solid #2a2a3a",
        alignItems: "center", flexShrink: 0, flexWrap: "wrap",
      }}>
        <button style={btnStyle(mode === "select")} onClick={() => setMode("select")}>選択</button>
        <button style={btnStyle(mode === "room")} onClick={() => setMode("room")}>部屋</button>
        <button style={btnStyle(mode === "wall")} onClick={() => { setMode("wall"); setWallChainPt(null); }}>壁</button>
        <button style={btnStyle(mode === "opening")} onClick={() => setMode("opening")}>開口部</button>
        <button style={btnStyle(mode === "furniture")} onClick={() => setMode("furniture")}>家具</button>
        <button style={btnStyle(mode === "section")} onClick={() => { setMode("section"); setSectionStart(null); }}>断面</button>
        <button
          style={{ ...btnStyle(showDims), padding: "4px 8px", fontSize: 11 }}
          onClick={() => setShowDims((v) => !v)}>寸法</button>

        {mode === "wall" && (
          <select value={selectedWallSpecId} onChange={(e) => setSelectedWallSpecId(e.target.value)} style={selectStyle}>
            {model.masters.walls.map((w) => (
              <option key={w.id} value={w.id}>{w.name}</option>
            ))}
          </select>
        )}

        {mode === "opening" && (
          <select value={selectedOpeningSpecId} onChange={(e) => setSelectedOpeningSpecId(e.target.value)} style={selectStyle}>
            {model.masters.openings.map((o) => (
              <option key={o.id} value={o.id}>{o.name}</option>
            ))}
          </select>
        )}

        {mode === "furniture" && (
          <select value={selectedFurnitureSpecId} onChange={(e) => setSelectedFurnitureSpecId(e.target.value)} style={selectStyle}>
            {(model.masters.furnitures ?? []).map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </select>
        )}

        <span style={{ color: "#556", fontSize: 11, marginLeft: 8 }}>{modeHint}</span>
        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 4 }}>
          <button onClick={() => setShowHelp(true)}
            style={{ padding: "3px 8px", background: "#1a1a28", color: "#668", border: "1px solid #334", borderRadius: 3, cursor: "pointer", fontSize: 11 }}>?</button>
          <span style={{ color: "#445", fontSize: 10 }}>グリッド:</span>
          <select value={gridModule} onChange={(e) => setGridModule(Number(e.target.value))}
            style={{ background: "#1a1a28", color: "#778", border: "1px solid #334", borderRadius: 3, padding: "2px 4px", fontSize: 10 }}>
            <option value={910}>910mm（尺）</option>
            <option value={455}>455mm（半間）</option>
            <option value={300}>300mm（m法）</option>
            <option value={100}>100mm（自由）</option>
          </select>
          <span style={{ color: "#445", fontSize: 10, marginLeft: 6 }}>V: 選択　R: 部屋　W: 壁　O: 開口　F: 家具　S: 断面　H: 全体</span>
        </div>
      </div>

      {/* SVG canvas */}
      <div style={{ flex: 1, position: "relative", overflow: "hidden" }}>
      <svg
        ref={svgRef}
        style={{
          width: "100%", height: "100%",
          cursor: dragCorner || dragWallEp || dragOpening || dragEdge || isDraggingRoomBody || dragFurnitureRef.current ? "grabbing" : mode === "room" || mode === "wall" || mode === "section" ? "crosshair" : mode === "opening" || mode === "furniture" ? "cell" : "default",
          display: "block",
        }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={() => {
          setCursorPt(null);
          if (isPanning.current) isPanning.current = false;
          if (dragCorner) setDragCorner(null);
          if (dragWallEp) setDragWallEp(null);
          if (dragOpening) setDragOpening(null);
          if (dragEdge) setDragEdge(null);
          if (isDraggingRoomBody) { dragRoomBodyRef.current = null; setIsDraggingRoomBody(null); }
          if (dragFurnitureRef.current) { dragFurnitureRef.current = null; }
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <g transform={`translate(${pan.x},${pan.y})`}>
          {gridElems}
          {roomElems}
          {wallElems}
          {wallEndpointElems}
          {openingElems}
          {furnitureElems}
          {dimElems}
          {dimElems2}
          {sectionLineElems}
          {previewElem}
          {openingDragPreview}
          {wallEpPreview}
          {wallPreview}
          {snapIndicator}
          {openingCursor}
          {sectionPreview}
          {furnitureCursorPreview}
          <circle cx={0} cy={0} r={3} fill="#444" />
          <line x1={-8} y1={0} x2={8} y2={0} stroke="#444" strokeWidth={1} />
          <line x1={0} y1={-8} x2={0} y2={8} stroke="#444" strokeWidth={1} />
        </g>
      </svg>
      {/* Keyboard shortcut help overlay */}
      {showHelp && (
        <div onClick={() => setShowHelp(false)} style={{
          position: "absolute", inset: 0, background: "rgba(10,10,20,0.85)",
          display: "flex", alignItems: "center", justifyContent: "center", zIndex: 10,
        }}>
          <div style={{ background: "#1a1a2e", border: "1px solid #3355aa", borderRadius: 10, padding: 24, minWidth: 320, color: "#ccd" }}
            onClick={(e) => e.stopPropagation()}>
            <div style={{ fontWeight: "bold", marginBottom: 12, color: "#aaccff" }}>キーボードショートカット</div>
            {[
              ["V", "選択モード"],["R", "部屋描画 / 家具90°回転"],["W", "壁描画"],["O", "開口部配置"],["F", "家具配置"],["S", "断面線"],
              ["H", "全体表示"],["Shift", "壁描画: 直交固定"],["Enter / 右クリック", "壁チェーン終了"],
              ["数字 + Enter (Wモード)", "壁長さ指定入力"],
              ["数字 → Tab → 数字 → Enter (Rモード)", "部屋寸法指定 (W×H)"],
              ["Delete", "選択要素を削除"],["Ctrl+Z", "元に戻す"],["Ctrl+Y", "やり直し"],
              ["Ctrl+D", "部屋を複製"],["?", "このヘルプを閉じる"],
            ].map(([key, desc]) => (
              <div key={key} style={{ display: "flex", gap: 12, marginBottom: 6, fontSize: 12 }}>
                <span style={{ background: "#2a2a4a", border: "1px solid #445", borderRadius: 4,
                  padding: "2px 8px", fontFamily: "monospace", minWidth: 130, textAlign: "center",
                  color: "#aaccff", flexShrink: 0 }}>{key}</span>
                <span style={{ color: "#99aacc", lineHeight: 1.6 }}>{desc}</span>
              </div>
            ))}
            <div style={{ textAlign: "right", marginTop: 12, color: "#556", fontSize: 11 }}>クリックして閉じる</div>
          </div>
        </div>
      )}

      {/* Wall length input overlay */}
      {wallLenInput !== null && (
        <div style={{ position: "absolute", bottom: 14, left: "50%", transform: "translateX(-50%)",
          background: "#0e1420", border: "2px solid #4466cc", borderRadius: 6,
          padding: "6px 14px", color: "#aaccff", fontSize: 16, fontFamily: "monospace",
          pointerEvents: "none", boxShadow: "0 2px 12px rgba(0,0,100,0.6)" }}>
          {wallLenInput || "0"}mm
          <span style={{ color: "#445", fontSize: 11, marginLeft: 8 }}>Enter: 確定　Esc: キャンセル</span>
        </div>
      )}

      {/* Room dimension input overlay */}
      {roomDimInput !== null && (
        <div style={{ position: "absolute", bottom: 14, left: "50%", transform: "translateX(-50%)",
          background: "#0e1a14", border: "2px solid #44aa66", borderRadius: 6,
          padding: "6px 18px", fontSize: 16, fontFamily: "monospace",
          pointerEvents: "none", boxShadow: "0 2px 12px rgba(0,80,40,0.7)",
          display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ color: "#5577aa" }}>W:</span>
          <span style={{ color: roomDimInput.field === "w" ? "#88ffcc" : "#6699aa" }}>
            {roomDimInput.w || "0"}
          </span>
          <span style={{ color: "#334" }}>mm</span>
          <span style={{ color: "#445", margin: "0 4px" }}>×</span>
          <span style={{ color: "#5577aa" }}>H:</span>
          <span style={{ color: roomDimInput.field === "h" ? "#88ffcc" : "#6699aa" }}>
            {roomDimInput.h || (roomDimInput.field === "h" ? "0" : "_")}
          </span>
          <span style={{ color: "#334" }}>mm</span>
          <span style={{ color: "#445", fontSize: 11, marginLeft: 10 }}>Tab: H入力　Enter: 確定　Esc: キャンセル</span>
        </div>
      )}

      {/* Empty state hint */}
      {story.rooms.length === 0 && story.walls.length === 0 && mode === "select" && (
        <div style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%,-50%)",
          pointerEvents: "none", textAlign: "center", color: "#3a3a52", userSelect: "none" }}>
          <div style={{ fontSize: 48, marginBottom: 8, opacity: 0.4 }}>⬜</div>
          <div style={{ fontSize: 14, marginBottom: 4 }}>R キーを押して部屋を追加</div>
          <div style={{ fontSize: 11, opacity: 0.7 }}>ドラッグで部屋を描画 — W で壁、O で開口部</div>
        </div>
      )}

      {/* North arrow overlay */}
      <div style={{ position: "absolute", top: 12, right: 14, pointerEvents: "none" }}>
        <svg width={36} height={44} viewBox="0 0 36 44">
          <polygon points="18,2 24,28 18,24 12,28" fill="#8899bb" />
          <polygon points="18,2 12,28 18,24 24,28" fill="#3a4466" />
          <text x={18} y={42} fill="#6677aa" fontSize={11} textAnchor="middle" fontFamily="sans-serif">N</text>
        </svg>
      </div>

      {/* Scale bar overlay */}
      {(() => {
        const niceSteps = [100, 200, 500, 1000, 2000, 5000, 10000, 20000];
        const targetBarMm = 100 * MM_PER_PX / zoom;
        const barMm = niceSteps.reduce((prev, curr) =>
          Math.abs(curr - targetBarMm) < Math.abs(prev - targetBarMm) ? curr : prev
        );
        const barPx = barMm * s;
        const barLabel = barMm >= 1000 ? `${barMm / 1000}m` : `${barMm}mm`;
        return (
          <div style={{ position: "absolute", bottom: 10, left: 14, pointerEvents: "none" }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
              <span style={{ color: "#7788aa", fontSize: 10 }}>{barLabel}</span>
              <div style={{
                width: barPx, height: 4,
                background: "linear-gradient(to right, #7788aa 50%, transparent 50%)",
                backgroundSize: "50% 100%",
                borderTop: "1px solid #7788aa",
                borderBottom: "1px solid #7788aa",
                borderLeft: "2px solid #7788aa",
                borderRight: "2px solid #7788aa",
              }} />
            </div>
          </div>
        );
      })()}
      </div>

      {/* Status bar */}
      <div style={{
        display: "flex", justifyContent: "space-between",
        padding: "2px 10px", background: "#12121a",
        color: "#556", fontSize: 11,
        borderTop: "1px solid #222", flexShrink: 0,
      }}>
        <span>{cursorText}</span>
        <span>{(zoom * 100).toFixed(0)}%　中ボタンドラッグ: パン　ホイール: ズーム</span>
      </div>
    </div>
  );
}
