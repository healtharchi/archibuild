import { useState } from "react";
import type { CSSProperties } from "react";
import { PlanEditor } from "./ui/plan/PlanEditor";
import { Viewport3D } from "./ui/viewport3d/Viewport3D";
import { Inspector } from "./ui/inspector/Inspector";
import { ElevationView } from "./ui/elevation/ElevationView";
import { SectionView } from "./ui/section/SectionView";

type ActivePanel = "plan" | "3d" | "elevation" | "section" | "split";

export default function App() {
  const [activePanel, setActivePanel] = useState<ActivePanel>("split");

  const tabStyle = (active: boolean): CSSProperties => ({
    padding: "6px 16px",
    background: active ? "#3344aa" : "transparent",
    color: active ? "#eef" : "#778",
    border: "none",
    cursor: "pointer",
    fontSize: 13,
    borderRadius: "4px 4px 0 0",
  });

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh", background: "#1a1a25", color: "#ddd", fontFamily: "sans-serif" }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", background: "#0f0f18", padding: "4px 12px", borderBottom: "1px solid #333", gap: 4 }}>
        <span style={{ color: "#6688cc", fontWeight: "bold", marginRight: 16, fontSize: 15 }}>ArchiBuild</span>
        <button style={tabStyle(activePanel === "plan")} onClick={() => setActivePanel("plan")}>平面図</button>
        <button style={tabStyle(activePanel === "3d")} onClick={() => setActivePanel("3d")}>3D</button>
        <button style={tabStyle(activePanel === "elevation")} onClick={() => setActivePanel("elevation")}>立面図</button>
        <button style={tabStyle(activePanel === "section")} onClick={() => setActivePanel("section")}>断面図</button>
        <button style={tabStyle(activePanel === "split")} onClick={() => setActivePanel("split")}>分割表示</button>
      </div>

      {/* Main area */}
      <div style={{ display: "flex", flex: 1, overflow: "hidden" }}>
        {/* Left sidebar */}
        <div style={{ width: 220, background: "#16161f", borderRight: "1px solid #333", overflowY: "auto" }}>
          <Inspector />
        </div>

        {/* Content area */}
        <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>
          {activePanel === "elevation" && (
            <div style={{ flex: 1, overflow: "hidden" }}>
              <ElevationView />
            </div>
          )}
          {activePanel === "section" && (
            <div style={{ flex: 1, overflow: "hidden" }}>
              <SectionView />
            </div>
          )}
          {(activePanel === "plan" || activePanel === "split") && (
            <div style={{ flex: 1, overflow: "hidden" }}>
              <PlanEditor />
            </div>
          )}
          {activePanel === "split" && (
            <div style={{ width: 2, background: "#333" }} />
          )}
          {(activePanel === "3d" || activePanel === "split") && (
            <div style={{ flex: 1, overflow: "hidden" }}>
              <Viewport3D />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
