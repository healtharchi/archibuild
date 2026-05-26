import type { ReactElement, CSSProperties } from "react";
import { useRef, useState, useEffect, useCallback, useMemo } from "react";
import { useBuildingStore } from "../../app/store/buildingStore";
import {
  generateElevation,
  ELEVATION_LABELS,
} from "../../domain/generators/elevationGenerator";
import type { ElevationDirection } from "../../domain/generators/elevationGenerator";

const DIRS: ElevationDirection[] = ["south", "north", "east", "west"];
const MM_PER_PX = 10;

export function ElevationView(): ReactElement {
  const [dir, setDir] = useState<ElevationDirection>("south");
  const model = useBuildingStore((s) => s.model);
  const elev = useMemo(() => generateElevation(model, dir), [model, dir]);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [zoom, setZoom] = useState(0.5);
  const [pan, setPan] = useState({ x: 300, y: 400 });

  // Synchronous refs — always current
  const zoomRef = useRef(zoom);
  const panRef  = useRef(pan);
  const elevRef = useRef(elev);
  zoomRef.current = zoom;
  panRef.current  = pan;
  elevRef.current = elev;

  const isPanning = useRef(false);
  const panStart  = useRef({ x: 0, y: 0 });

  // ── Fit view ────────────────────────────────────────────────────────────

  const fitView = useCallback(() => {
    const el = canvasRef.current;
    if (!el) return;
    const walls = elevRef.current.rects.filter((r) => r.kind === "wall");
    if (walls.length === 0) return;
    const cw = el.clientWidth  || 800;
    const ch = el.clientHeight || 500;
    const { minX, maxX, maxY } = elevRef.current.bounds;
    const bw = maxX - minX;
    const bh = maxY;
    if (bw < 1 || bh < 1) return;
    const scH = (ch * 0.68) / (bh / MM_PER_PX);
    const scW = (cw * 0.80) / (bw / MM_PER_PX);
    const newZoom = Math.max(0.05, Math.min(5, Math.min(scH, scW)));
    if (!isFinite(newZoom)) return;
    const newS = newZoom / MM_PER_PX;
    setZoom(newZoom);
    setPan({ x: cw / 2 - (minX + bw / 2) * newS, y: ch * 0.82 });
  }, []);

  // Auto-fit on direction change (RAF so first draw completes before panning)
  useEffect(() => {
    const id = requestAnimationFrame(() => fitView());
    return () => cancelAnimationFrame(id);
  }, [dir, fitView]);

  // ── Wheel zoom ───────────────────────────────────────────────────────────

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const handler = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
      const prevZoom = zoomRef.current;
      const prevPan  = panRef.current;
      const nextZoom = Math.max(0.05, Math.min(10, prevZoom * factor));
      setZoom(nextZoom);
      setPan({
        x: cx - (cx - prevPan.x) * (nextZoom / prevZoom),
        y: cy - (cy - prevPan.y) * (nextZoom / prevZoom),
      });
    };
    el.addEventListener("wheel", handler, { passive: false });
    return () => el.removeEventListener("wheel", handler);
  }, []);

  // ── H key → reset ────────────────────────────────────────────────────────

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "h" || e.key === "H") fitView();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [fitView]);

  // ── Pan (mouse drag) ─────────────────────────────────────────────────────

  const handleMouseDown = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    isPanning.current = true;
    panStart.current = {
      x: e.clientX - panRef.current.x,
      y: e.clientY - panRef.current.y,
    };
  }, []);

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isPanning.current) return;
    const np = {
      x: e.clientX - panStart.current.x,
      y: e.clientY - panStart.current.y,
    };
    panRef.current = np;
    setPan(np);
  }, []);

  const handleMouseUp = useCallback(() => { isPanning.current = false; }, []);

  // ── Canvas resize ────────────────────────────────────────────────────────

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const dpr = window.devicePixelRatio || 1;
      el.width  = el.clientWidth  * dpr;
      el.height = el.clientHeight * dpr;
      // Re-draw happens through the draw effect below
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ── Canvas draw ───────────────────────────────────────────────────────────

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const cw = canvas.clientWidth;
    const ch = canvas.clientHeight;
    if (!cw || !ch) return;

    // Ensure canvas pixel size matches
    if (canvas.width !== cw * dpr || canvas.height !== ch * dpr) {
      canvas.width  = cw * dpr;
      canvas.height = ch * dpr;
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    const s = zoom / MM_PER_PX;
    const ex = (mm: number) =>  mm * s;
    const ey = (mm: number) => -mm * s;
    const px = (mm: number) => pan.x + ex(mm);  // world mm → canvas X
    const py = (mm: number) => pan.y + ey(mm);  // world mm → canvas Y

    const { minX, maxX, maxY } = elev.bounds;
    const gLeft  = px(minX);
    const gRight = px(maxX);

    // Background
    ctx.fillStyle = "#1a1a24";
    ctx.fillRect(0, 0, cw, ch);

    // Sky area (above building)
    ctx.fillStyle = "#1c2230";
    const skyY = py(maxY + 500);
    const skyH = (maxY + 500) * s;
    ctx.fillRect(gLeft, skyY, Math.max(1, gRight - gLeft), Math.max(1, skyH));

    // Wall rectangles
    ctx.fillStyle = "#ddd8c8";
    ctx.strokeStyle = "#b8b0a0";
    ctx.lineWidth = 0.8;
    for (const r of elev.rects.filter((r) => r.kind === "wall")) {
      const rx = px(r.x);
      const ry = py(r.y + r.h);
      const rw = Math.max(1, ex(r.w));
      const rh = Math.max(1, r.h * s);
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeRect(rx, ry, rw, rh);
    }

    // Opening rectangles
    for (const r of elev.rects.filter((r) => r.kind !== "wall")) {
      const isWindow = r.kind === "window";
      const rx = px(r.x);
      const ry = py(r.y + r.h);
      const rw = Math.max(1, ex(r.w));
      const rh = Math.max(1, r.h * s);

      ctx.fillStyle   = isWindow ? "#9ec0de" : "#8b6347";
      ctx.strokeStyle = isWindow ? "#4a7899" : "#5c3a1e";
      ctx.lineWidth = 1;
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeRect(rx, ry, rw, rh);

      if (isWindow) {
        ctx.strokeStyle = "#4a7899";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(rx + rw / 2, ry); ctx.lineTo(rx + rw / 2, ry + rh);
        ctx.moveTo(rx, ry + rh * 0.4); ctx.lineTo(rx + rw, ry + rh * 0.4);
        ctx.stroke();
      } else {
        ctx.strokeStyle = "#3a2010";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(rx + 4, ry + 4); ctx.lineTo(rx + 4, ry + rh - 4);
        ctx.stroke();
      }
    }

    // Floor level dashed lines + labels
    const fontSize = Math.max(8, 11 * zoom);
    ctx.font = `${fontSize}px sans-serif`;
    ctx.textAlign = "right";
    ctx.textBaseline = "alphabetic";
    for (let i = 0; i < elev.floorLevels.length; i++) {
      const level = elev.floorLevels[i];
      const ly = py(level);
      ctx.strokeStyle = "#4a5878";
      ctx.lineWidth = 1;
      ctx.setLineDash([8, 4]);
      ctx.beginPath();
      ctx.moveTo(gLeft - ex(200), ly);
      ctx.lineTo(gRight + ex(200), ly);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#6677aa";
      ctx.fillText(i === 0 ? "GL±0" : `${level / 1000}F`, gLeft - ex(150), ly - 4);
    }

    // Ceiling dashed lines for all stories
    for (const st of model.stories) {
      const ceilLevel = st.baseElevation + st.ceilingHeight;
      const ceilY = py(ceilLevel);
      ctx.strokeStyle = "#364454";
      ctx.lineWidth = 0.7;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(gLeft - ex(200), ceilY);
      ctx.lineTo(gRight + ex(200), ceilY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#556677";
      ctx.font = `${Math.max(7, 10 * zoom)}px sans-serif`;
      ctx.textAlign = "right";
      ctx.fillText(`天井(${st.name})`, gLeft - ex(150), ceilY - 4);
    }

    // Height dimension annotation
    const firstStory = model.stories[0];
    if (elev.rects.length > 0) {
      const storyH = firstStory ? firstStory.height : 3000;
      const tickX  = gRight + ex(300);
      ctx.strokeStyle = "#778899";
      ctx.lineWidth = 1;
      ctx.setLineDash([]);
      ctx.beginPath();
      // Vertical dim line
      ctx.moveTo(tickX, py(0)); ctx.lineTo(tickX, py(storyH));
      // Ticks
      ctx.moveTo(tickX - ex(150), py(0)); ctx.lineTo(tickX + ex(80), py(0));
      ctx.moveTo(tickX - ex(150), py(storyH)); ctx.lineTo(tickX + ex(80), py(storyH));
      ctx.stroke();
      ctx.fillStyle = "#8899aa";
      ctx.font = `${Math.max(8, 12 * zoom)}px sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(`${(storyH / 1000).toFixed(1)}m`, tickX + ex(100), py(storyH / 2));
    }

    // Ground line (thick)
    ctx.strokeStyle = "#6688aa";
    ctx.lineWidth = 2.5;
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(gLeft - ex(500), py(0));
    ctx.lineTo(gRight + ex(500), py(0));
    ctx.stroke();

    // Ground hatch
    ctx.fillStyle = "#283040";
    ctx.fillRect(gLeft - ex(500), py(0), Math.max(1, gRight - gLeft + ex(1000)), 60);

    // Direction label
    ctx.fillStyle = "#6677aa";
    ctx.font = `bold ${Math.max(10, 14 * zoom)}px sans-serif`;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(elev.label, gLeft, py(maxY));

    ctx.restore();
  }, [elev, zoom, pan, model]);

  // ── UI helpers ────────────────────────────────────────────────────────────

  const btnStyle = (active: boolean): CSSProperties => ({
    padding: "3px 12px",
    background: active ? "#4455aa" : "#2a2a3a",
    color: active ? "#eef" : "#aab",
    border: "none",
    borderRadius: 4,
    cursor: "pointer",
    fontSize: 12,
  });

  const wallCount  = elev.rects.filter((r) => r.kind === "wall").length;
  const scaleLabel = `1:${Math.round(MM_PER_PX / zoom)}`;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        background: "#1e1e2a",
      }}
    >
      {/* Direction toolbar */}
      <div
        style={{
          display: "flex",
          gap: 6,
          padding: "5px 10px",
          background: "#16161f",
          borderBottom: "1px solid #2a2a3a",
          alignItems: "center",
          flexShrink: 0,
        }}
      >
        {DIRS.map((d) => (
          <button key={d} style={btnStyle(dir === d)} onClick={() => setDir(d)}>
            {ELEVATION_LABELS[d].replace("立面図", "")}
          </button>
        ))}
        <span style={{ color: "#8899cc", fontSize: 13, fontWeight: "bold", marginLeft: 10 }}>
          {elev.label}
        </span>
        <span style={{ marginLeft: "auto", color: "#445", fontSize: 11 }}>
          H: ビューリセット　ドラッグ: パン　ホイール: ズーム
        </span>
      </div>

      {/* Canvas */}
      <canvas
        ref={canvasRef}
        style={{ flex: 1, cursor: "grab", display: "block" }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onContextMenu={(e) => e.preventDefault()}
      />

      {/* Status bar */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          padding: "2px 10px",
          background: "#12121a",
          color: "#556",
          fontSize: 11,
          borderTop: "1px solid #222",
          flexShrink: 0,
        }}
      >
        <span>面: {wallCount}　開口: {elev.rects.length - wallCount}</span>
        <span>
          縮尺 {scaleLabel}　{(zoom * 100).toFixed(0)}%
        </span>
      </div>
    </div>
  );
}
