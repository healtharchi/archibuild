import type { BuildingModel } from "../../domain/model/types";

interface BBox { minX: number; minY: number; maxX: number; maxY: number }

function computeModelBBox(model: BuildingModel): BBox | null {
  const pts: Array<{ x: number; y: number }> = [];
  for (const story of model.stories) {
    for (const wall of story.walls) {
      pts.push(wall.start, wall.end);
    }
    for (const room of story.rooms) {
      pts.push(...room.outline);
    }
    for (const furn of story.furnitures ?? []) {
      pts.push(furn.position);
    }
  }
  if (pts.length === 0) return null;
  return {
    minX: Math.min(...pts.map((p) => p.x)),
    maxX: Math.max(...pts.map((p) => p.x)),
    minY: Math.min(...pts.map((p) => p.y)),
    maxY: Math.max(...pts.map((p) => p.y)),
  };
}

// Usable print area in mm (A3 landscape, margins considered, title block subtracted)
const PRINT_W_MM = 370;
const PRINT_H_MM = 230;

function chooseScale(bbox: BBox): number {
  const w = (bbox.maxX - bbox.minX) / 1000; // convert mm→m for readability; keep in mm
  const h = (bbox.maxY - bbox.minY) / 1000;
  const bwMm = bbox.maxX - bbox.minX;
  const bhMm = bbox.maxY - bbox.minY;
  const needed = Math.max(bwMm / PRINT_W_MM, bhMm / PRINT_H_MM);
  void w; void h;
  const standards = [25, 50, 75, 100, 150, 200, 250, 300, 400, 500];
  return standards.find((s) => s >= needed) ?? 500;
}

function northArrowSvg(): string {
  return `<svg width="48" height="48" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
    <circle cx="24" cy="24" r="22" fill="none" stroke="#ccd" stroke-width="1.5"/>
    <polygon points="24,4 20,28 24,24 28,28" fill="#eef"/>
    <polygon points="24,44 20,20 24,24 28,20" fill="#556"/>
    <text x="24" y="16" text-anchor="middle" font-size="9" font-weight="bold" fill="#eef" font-family="sans-serif">N</text>
  </svg>`;
}

function scaleBarSvg(scaleDenom: number): string {
  // Show a 5m scale bar at the given scale
  const barLengthMm = (5000 / scaleDenom); // mm on paper for 5m real
  const px = barLengthMm * 3.78; // approx 1mm = 3.78px at 96dpi
  return `<svg width="${px + 20}" height="28" viewBox="0 0 ${px + 20} 28" xmlns="http://www.w3.org/2000/svg" style="overflow:visible">
    <line x1="10" y1="14" x2="${px + 10}" y2="14" stroke="#ccd" stroke-width="2"/>
    <line x1="10" y1="8" x2="10" y2="20" stroke="#ccd" stroke-width="2"/>
    <line x1="${px + 10}" y1="8" x2="${px + 10}" y2="20" stroke="#ccd" stroke-width="2"/>
    <line x1="${px / 2 + 10}" y1="11" x2="${px / 2 + 10}" y2="17" stroke="#aab" stroke-width="1"/>
    <text x="10" y="26" text-anchor="middle" font-size="8" fill="#aab" font-family="sans-serif">0</text>
    <text x="${px / 2 + 10}" y="26" text-anchor="middle" font-size="8" fill="#aab" font-family="sans-serif">2.5m</text>
    <text x="${px + 10}" y="26" text-anchor="middle" font-size="8" fill="#aab" font-family="sans-serif">5m</text>
  </svg>`;
}

function roomLegendHtml(model: BuildingModel): string {
  const storyRows = model.stories.map((s) => {
    if (s.rooms.length === 0) return "";
    const roomItems = s.rooms
      .map((r) => {
        // compute approximate area from outline
        let area = 0;
        const pts = r.outline;
        for (let i = 0; i < pts.length; i++) {
          const j = (i + 1) % pts.length;
          area += pts[i].x * pts[j].y - pts[j].x * pts[i].y;
        }
        const sqm = Math.abs(area) / 2 / 1_000_000; // mm² → m²
        const tatami = sqm / 1.62;
        return `<tr>
          <td style="padding:1px 6px;color:#9ab">${r.name}</td>
          <td style="padding:1px 6px;text-align:right;color:#ccd">${sqm.toFixed(2)} ㎡</td>
          <td style="padding:1px 6px;text-align:right;color:#aab">${tatami.toFixed(1)} 帖</td>
        </tr>`;
      })
      .join("");
    return `<tr><td colspan="3" style="padding:2px 6px;color:#556;font-size:9px;border-top:1px solid #2a2a3a">${s.name}</td></tr>${roomItems}`;
  });
  return `<table style="border-collapse:collapse;font-size:10px;width:100%">
    <thead>
      <tr style="border-bottom:1px solid #334">
        <th style="padding:2px 6px;text-align:left;color:#778;font-weight:normal">室名</th>
        <th style="padding:2px 6px;text-align:right;color:#778;font-weight:normal">床面積</th>
        <th style="padding:2px 6px;text-align:right;color:#778;font-weight:normal">帖数</th>
      </tr>
    </thead>
    <tbody>${storyRows.join("")}</tbody>
  </table>`;
}

export function exportPdf(model: BuildingModel): void {
  const liveSvg = document.querySelector<SVGSVGElement>("svg");
  if (!liveSvg) {
    alert("平面図を開いた状態でエクスポートしてください");
    return;
  }

  const bbox = computeModelBBox(model);
  const scaleDenom = bbox ? chooseScale(bbox) : 100;

  const svgClone = liveSvg.cloneNode(true) as SVGSVGElement;
  svgClone.setAttribute("width", "100%");
  svgClone.setAttribute("height", "100%");
  svgClone.style.display = "block";

  // Remove any UI-only elements (those with data-ui attribute)
  svgClone.querySelectorAll("[data-ui]").forEach((el) => el.remove());

  const svgString = new XMLSerializer().serializeToString(svgClone);
  const dateStr = new Date().toLocaleDateString("ja-JP", { year: "numeric", month: "2-digit", day: "2-digit" });

  const html = `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <title>${model.name} — 平面図</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    @page { size: A3 landscape; margin: 8mm; }
    body {
      background: #222;
      font-family: "メイリオ", "Meiryo", "游ゴシック", sans-serif;
      color: #ccd;
    }
    .page {
      width: 410mm;
      height: 277mm;
      background: #111318;
      border: 2px solid #3a4a6a;
      position: relative;
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }
    /* Outer frame line */
    .page::before {
      content: "";
      position: absolute;
      inset: 5mm;
      border: 1px solid #2a3a5a;
      pointer-events: none;
      z-index: 10;
    }
    .top-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 3mm 8mm 2mm;
      border-bottom: 1px solid #2a3a5a;
      flex-shrink: 0;
    }
    .project-title { font-size: 14pt; font-weight: bold; color: #dde; letter-spacing: 0.05em; }
    .drawing-type  { font-size: 10pt; color: #8899cc; }
    .top-meta      { font-size: 8pt; color: #556; text-align: right; line-height: 1.6; }
    .body {
      flex: 1;
      display: flex;
      overflow: hidden;
    }
    .plan-area {
      flex: 1;
      padding: 4mm 3mm 3mm 7mm;
      position: relative;
      overflow: hidden;
    }
    .plan-area svg {
      width: 100%;
      height: 100%;
    }
    /* North arrow overlay */
    .north-arrow {
      position: absolute;
      top: 6mm;
      right: 6mm;
      opacity: 0.85;
    }
    /* Scale bar overlay */
    .scale-bar {
      position: absolute;
      bottom: 5mm;
      left: 10mm;
      opacity: 0.8;
    }
    /* Right sidebar */
    .sidebar {
      width: 56mm;
      border-left: 1px solid #2a3a5a;
      display: flex;
      flex-direction: column;
      flex-shrink: 0;
    }
    .sidebar-section {
      padding: 3mm 3mm 2mm;
      border-bottom: 1px solid #1e2a3a;
    }
    .sidebar-label {
      font-size: 8px;
      color: #445;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      margin-bottom: 3px;
    }
    /* Title block at bottom of sidebar */
    .title-block {
      margin-top: auto;
      border-top: 1px solid #2a3a5a;
      padding: 0;
    }
    .title-block table {
      width: 100%;
      border-collapse: collapse;
      font-size: 8px;
    }
    .title-block td, .title-block th {
      border: 1px solid #1e2a3a;
      padding: 2px 4px;
      color: #778;
    }
    .title-block .value { color: #aab; }
    /* Bottom strip */
    .bottom-strip {
      height: 7mm;
      border-top: 1px solid #2a3a5a;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 8mm;
      flex-shrink: 0;
    }
    .bottom-strip span { font-size: 7pt; color: #334; }
    @media screen {
      body { padding: 10mm; min-height: 100vh; display: flex; justify-content: center; align-items: flex-start; }
      .page { margin: 0 auto; box-shadow: 0 4px 24px rgba(0,0,0,0.6); }
      .no-print { margin-top: 10mm; text-align: center; }
    }
    @media print {
      body { background: white; padding: 0; }
      .no-print { display: none !important; }
      .page { border: none; }
      /* Print on white */
      .page, .top-bar, .body, .sidebar, .bottom-strip { background: white; color: black; }
      .project-title, .drawing-type { color: black; }
      .top-meta, .sidebar-label, .title-block td, .title-block th { color: #555; }
      .plan-area svg { filter: invert(1) hue-rotate(180deg); }
    }
  </style>
</head>
<body>
  <div class="page">
    <!-- Top bar -->
    <div class="top-bar">
      <div>
        <div class="project-title">${model.name}</div>
        <div class="drawing-type">平面図</div>
      </div>
      <div class="top-meta">
        縮尺 S=1/${scaleDenom}<br>
        作成日 ${dateStr}
      </div>
    </div>

    <!-- Body -->
    <div class="body">
      <!-- Plan drawing area -->
      <div class="plan-area">
        ${svgString}
        <div class="north-arrow">${northArrowSvg()}</div>
        <div class="scale-bar">${scaleBarSvg(scaleDenom)}</div>
      </div>

      <!-- Right sidebar -->
      <div class="sidebar">
        <div class="sidebar-section">
          <div class="sidebar-label">室名一覧</div>
          ${roomLegendHtml(model)}
        </div>

        <div class="sidebar-section">
          <div class="sidebar-label">凡例</div>
          <div style="font-size:9px;line-height:1.8;color:#667">
            <span style="color:#4488cc">━</span> 外壁・耐力壁<br>
            <span style="color:#8899bb">━</span> 間仕切り壁<br>
            <span style="color:#44aacc">━</span> 開口部（窓）<br>
            <span style="color:#cc7733">━</span> 開口部（ドア）<br>
            <span style="color:#8899bb">□</span> 家具・設備
          </div>
        </div>

        <div class="title-block">
          <table>
            <tr>
              <th colspan="2" style="text-align:center;color:#556;background:#0a0e18">図面情報</th>
            </tr>
            <tr><td>物件名</td><td class="value">${model.name}</td></tr>
            <tr><td>図面種別</td><td class="value">平面図</td></tr>
            <tr><td>縮尺</td><td class="value">1/${scaleDenom}</td></tr>
            <tr><td>作成日</td><td class="value">${dateStr}</td></tr>
            <tr><td>構造</td><td class="value">${model.meta.method === "wood_post_beam" ? "木造軸組" : model.meta.method === "wood_2x4" ? "木造2×4" : model.meta.method === "steel" ? "鉄骨造" : "RC造"}</td></tr>
            <tr><td>階数</td><td class="value">${model.stories.length}階建</td></tr>
            <tr><td>作成者</td><td class="value"></td></tr>
            <tr><td>確認者</td><td class="value"></td></tr>
            <tr>
              <td colspan="2" style="text-align:center;font-size:9px;color:#334;padding:4px;background:#0a0e18">
                ArchiBuild
              </td>
            </tr>
          </table>
        </div>
      </div>
    </div>

    <!-- Bottom strip -->
    <div class="bottom-strip">
      <span>ArchiBuild — 建築設計支援ツール</span>
      <span>© ${new Date().getFullYear()}</span>
    </div>
  </div>

  <div class="no-print" style="text-align:center;padding:12px">
    <button onclick="window.print()"
      style="padding:10px 32px;font-size:14px;cursor:pointer;background:#2255aa;color:white;border:none;border-radius:6px;font-family:sans-serif">
      🖨️ 印刷 / PDF として保存
    </button>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  window.open(url, "_blank");
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
