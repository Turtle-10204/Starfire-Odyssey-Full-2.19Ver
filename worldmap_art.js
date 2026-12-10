// =====================================================================
// worldmap_art.js — 大地圖美術（總製作人 12/6 核准：世界 1 = 設計稿第二版、世界 2 = 第三版捲軸地圖）
// 由 ui_worldmap.js 的 drawWorldMap() 呼叫；這個檔案沒載入時，大地圖自動退回原本的畫法與座標。
//
// 驗收標準（GPT／總製作人 12/6）：視覺自然、整體協調、不隨意漂浮
//   - 每個地標都要有支撐：長在地面、山體上，或（1-3 浮島）有完整的岩層底部、垂根、瀑布和投在雲海上的影子
//   - 所有落地物件底部都有碎石／草叢／沙堆蓋住交界，並有同一方向的落地陰影
//   - 光源一致：世界 1 是右側地平線的夕陽，世界 2 是右上方的烈日
//
// 畫法：整張背景先畫在低解析度畫布（每個像素放大 PX 倍，約 430×240 的像素畫），再用最近鄰放大，
//       所以地標、道路、節點石台都是同一套像素風，描邊 1 個像素（放大後約 2～4px）。
//       不會動的部分算一次就快取起來；雲、瀑布、火苗、沙暴等動畫每幀只重畫一小層。
// 節點座標、路線都沿用 getWorldMapNodes()，不改。不使用 random()（全部用 wmHash 固定亂數）。
// =====================================================================

let wmCache = { key: "", stat: null, anim: null, px: 3 };

function wmHash(i) { let x = Math.sin(i * 91.7 + 13.3) * 43758.5453; return x - Math.floor(x); }
function wmPX() { return Math.max(2, Math.round(Math.min(width / 1280, height / 720) * 3)); }
const WM_OUT = "#2A1A24";      // 世界 1 描邊色
const WM_OUT2 = "#4A2A14";     // 世界 2 描邊色

function wmGrad(g, x0, y0, x1, y1, stops) {
  let gr = g.drawingContext.createLinearGradient(x0, y0, x1, y1);
  for (let [t, c] of stops) gr.addColorStop(t, c);
  return gr;
}
function wmFillGrad(g, gr, x, y, w, h) { g.drawingContext.fillStyle = gr; g.drawingContext.fillRect(x, y, w, h); }
// 起伏的地形輪廓（polyline 填到底部）
function wmLand(g, pts, col, outline) {
  g.fill(col);
  if (outline) { g.stroke(outline); g.strokeWeight(1); } else g.noStroke();
  g.beginShape(); for (let p of pts) g.vertex(p[0], p[1]); g.endShape(CLOSE);
  g.noStroke();
}
function wmRidgePts(x0, x1, yBase, amp, freq, phase, bottom) {
  let pts = [[x0, bottom]];
  for (let x = x0; x <= x1; x += 3) pts.push([x, yBase + Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 2.3 + phase) * amp * 0.3]);
  pts.push([x1, bottom]);
  return pts;
}
// 落地陰影（光從右邊來 → 影子往左下偏一點）
function wmShadow(g, x, y, w, h, a = 70) { g.noStroke(); g.fill(20, 10, 30, a); g.ellipse(x - w * 0.08, y, w, h); }
// 底部交界的草叢／碎石
function wmTufts(g, x0, x1, y, seed, col, n = 8) {
  g.noStroke(); g.fill(col);
  for (let i = 0; i < n; i++) {
    let x = x0 + (x1 - x0) * wmHash(seed + i);
    g.rect(Math.round(x), Math.round(y - 2), 1, 2); g.rect(Math.round(x) + 1, Math.round(y - 3), 1, 3); g.rect(Math.round(x) + 2, Math.round(y - 1), 1, 1);
  }
}
function wmRubble(g, x0, x1, y, seed, c1, c2, n = 6) {
  g.noStroke();
  for (let i = 0; i < n; i++) {
    let x = Math.round(x0 + (x1 - x0) * wmHash(seed + i)), s = 1 + Math.floor(wmHash(seed + i + 50) * 3);
    g.fill(c2); g.rect(x, y - s, s + 1, s);
    g.fill(c1); g.rect(x, y - s, s, Math.max(1, s - 1));
  }
}
function wmNodes(nodeById, P) {
  let o = {};
  for (let id in nodeById) o[id] = { ...nodeById[id], bx: nodeById[id].x / P, by: nodeById[id].y / P };
  return o;
}

// =====================================================================
// 世界 1：起點村莊 → 洞穴岩山 →（吊橋）→ 黃昏浮島 →（吊橋）→ 星蝕黑曜石要塞
// =====================================================================
function wmW1Layout(N, W, H) {
  let n2 = N["1-2"], n3 = N["1-3"], n4 = N["1-4"];
  return {
    cliffL: (n2.bx + n3.bx) / 2 - 2,      // 左岸懸崖邊
    cliffR: (n3.bx + n4.bx) / 2 + 4,      // 右岸懸崖邊
    groundY: H * 0.56,                    // 左岸地表
    seaY: H * 0.70,                       // 雲海表面
    isl: { x: n3.bx, top: n3.by + 3, half: W * 0.07 }
  };
}
function wmDrawW1Static(g, N) {
  let W = g.width, H = g.height;
  let L = wmW1Layout(N, W, H);
  let n1 = N["1-1"], n2 = N["1-2"], n3 = N["1-3"], n4 = N["1-4"];
  // --- 天空：上方暮藍 → 地平線的蜜桃橘；右側地平線有半沉的夕陽 ---
  wmFillGrad(g, wmGrad(g, 0, 0, 0, H * 0.62, [[0, "#4E6FB8"], [0.45, "#8FA9D8"], [0.78, "#F2B48C"], [1, "#F7C99A"]]), 0, 0, W, H);
  let sunX = W * 0.93, sunY = H * 0.47;
  let rg = g.drawingContext.createRadialGradient(sunX, sunY, 0, sunX, sunY, W * 0.45);
  rg.addColorStop(0, "rgba(255,190,120,0.65)"); rg.addColorStop(1, "rgba(255,150,100,0)");
  g.drawingContext.fillStyle = rg; g.drawingContext.fillRect(0, 0, W, H);
  g.noStroke(); g.fill("#FFE3A3"); g.circle(sunX, sunY, 22); g.fill("#FFF4D2"); g.circle(sunX, sunY, 14);
  // --- 遠景：霧紫色山脈（把夕陽遮掉下半，成為「半沉」）---
  wmLand(g, wmRidgePts(0, W, H * 0.47, 5, 0.05, 1.3, H), color(150, 130, 175));
  wmLand(g, wmRidgePts(0, W, H * 0.5, 4, 0.08, 3.0, H), color(128, 112, 160));
  // --- 峽谷：雲海（夕陽染成粉橘），從左岸懸崖延伸到右岸 ---
  wmFillGrad(g, wmGrad(g, 0, L.seaY - 8, 0, H, [[0, "#F6C3A8"], [0.4, "#E99AA0"], [1, "#B87BA6"]]), L.cliffL - 6, L.seaY - 6, L.cliffR - L.cliffL + 12, H);
  for (let i = 0; i < 9; i++) {   // 雲海表面一團團的雲
    let cx = L.cliffL + (L.cliffR - L.cliffL) * (i + 0.5) / 9, cy = L.seaY - 2 + wmHash(i + 7) * 4, r = 9 + wmHash(i + 3) * 6;
    g.fill("#FBD9C2"); g.ellipse(cx, cy, r * 2.2, r);
    g.fill("#FFEADB"); g.ellipse(cx - r * 0.3, cy - r * 0.2, r * 1.2, r * 0.45);
  }
  for (let i = 0; i < 7; i++) {   // 雲海深處的第二、三層雲
    let cx = L.cliffL + (L.cliffR - L.cliffL) * wmHash(i + 2000), cy = L.seaY + 14 + i * 7, r = 8 + wmHash(i + 2010) * 6;
    g.fill(i % 2 ? "#EFB3A6" : "#E5A3A8"); g.ellipse(cx, cy, r * 2.4, r * 0.8);
    g.fill(255, 230, 215, 120); g.ellipse(cx - r * 0.4, cy - r * 0.2, r * 1.2, r * 0.3);
  }
  // 浮島投在雲海上的影子
  g.fill(140, 80, 120, 90); g.ellipse(L.isl.x - 6, L.seaY + 10, L.isl.half * 2.2, 8);

  // --- 左岸：草原台地（節點 1-1、1-2 所在），右緣是一道岩層懸崖 ---
  let leftTop = wmRidgePts(0, L.cliffL, L.groundY, 2, 0.06, 0.5, H);
  wmLand(g, leftTop, color("#5DAA3E"), WM_OUT);
  // 草面：往懸崖邊（夕陽那一側）漸漸變暖變亮，往下方前景漸漸變深，用柔和漸層，不留硬邊
  g.drawingContext.save(); g.drawingContext.globalCompositeOperation = "source-atop";
  wmFillGrad(g, wmGrad(g, 0, 0, L.cliffL, 0, [[0, "rgba(30,60,40,0.18)"], [0.6, "rgba(255,200,120,0)"], [1, "rgba(255,190,110,0.28)"]]), 0, L.groundY - 6, L.cliffL, H);
  wmFillGrad(g, wmGrad(g, 0, L.groundY, 0, H, [[0, "rgba(255,240,180,0.12)"], [1, "rgba(20,50,40,0.30)"]]), 0, L.groundY - 6, L.cliffL, H);
  g.drawingContext.restore();
  g.fill("#4E9636"); for (let i = 0; i < 40; i++) { let x = wmHash(i + 1500) * (L.cliffL - 8), y = L.groundY + 4 + wmHash(i + 1600) * (H - L.groundY); g.rect(Math.round(x), Math.round(y), 2, 1); }   // 草地質感
  // 懸崖岩層
  let cy0 = L.groundY + 2;
  for (let i = 0; i < 7; i++) { g.fill(i % 2 ? "#8C5E4A" : "#A0705A"); g.rect(L.cliffL - 7, cy0 + i * 6, 7, 6); }
  g.fill("#C78A64"); g.rect(L.cliffL - 2, cy0, 2, 42);   // 面向夕陽的亮邊
  g.stroke(WM_OUT); g.strokeWeight(1); g.line(L.cliffL, cy0 - 2, L.cliffL, H); g.noStroke();
  // 前景：河流從左邊流過草原，在懸崖邊變成瀑布落進雲海
  let riverPts = [];
  for (let t = 0; t <= 1; t += 0.05) riverPts.push([lerp(-2, L.cliffL - 1, t), H * 0.86 - Math.sin(t * PI) * H * 0.07 + t * H * -0.06]);
  g.noFill(); g.stroke("#3A7FC0"); g.strokeWeight(5); g.beginShape(); for (let p of riverPts) g.vertex(p[0], p[1]); g.endShape();
  g.stroke("#6FB6E8"); g.strokeWeight(3); g.beginShape(); for (let p of riverPts) g.vertex(p[0], p[1]); g.endShape();
  g.noStroke();
  let rEnd = riverPts[riverPts.length - 1];
  g.fill("#9CD3F2"); g.rect(L.cliffL - 3, rEnd[1], 4, H - rEnd[1]);      // 瀑布（水花動畫在動態層）
  // 起點村莊（1-1 左下）：兩間小屋＋籬笆＋一小片樹林
  function house(x, y, roof) {
    wmShadow(g, x + 6, y + 9, 16, 3);
    g.stroke(WM_OUT); g.strokeWeight(1);
    g.fill("#E9D6B0"); g.rect(x, y, 12, 8);
    g.fill(roof); g.triangle(x - 2, y, x + 6, y - 7, x + 14, y);
    g.noStroke(); g.fill("#6B4A2E"); g.rect(x + 5, y + 4, 3, 4); g.fill("#FFD98A"); g.rect(x + 1, y + 2, 2, 2); g.rect(x + 9, y + 2, 2, 2);
  }
  house(n1.bx - 46, H * 0.74, "#C4553C"); house(n1.bx - 28, H * 0.79, "#B9663A");
  g.fill("#8A6440"); for (let i = 0; i < 8; i++) g.rect(n1.bx - 50 + i * 5, H * 0.86, 1, 4); g.rect(n1.bx - 50, H * 0.87, 36, 1);
  function tree(x, y, s) {
    wmShadow(g, x, y + 1, 12 * s, 3);
    g.fill("#6B4A2E"); g.rect(x - 1, y - 6 * s, 2, 6 * s);
    g.stroke(WM_OUT); g.strokeWeight(1);
    g.fill("#3E8A3A"); g.ellipse(x, y - 9 * s, 12 * s, 11 * s);
    g.noStroke(); g.fill("#5BB04A"); g.ellipse(x + 1.5 * s, y - 10.5 * s, 6 * s, 5 * s);   // 迎光面
  }
  for (let [dx, dy, s] of [[-22, -2, 1.1], [-14, 4, 0.9], [-30, 6, 1.0], [-8, -6, 0.8]]) tree(n1.bx + dx, n1.by + dy, s);
  for (let i = 0; i < 18; i++) {   // 野花
    let fx = 6 + wmHash(i + 40) * (L.cliffL - 20), fy = H * 0.66 + wmHash(i + 60) * H * 0.28;
    g.fill(i % 3 === 0 ? "#FFE066" : i % 3 === 1 ? "#FF8FB1" : "#FFFFFF"); g.rect(Math.round(fx), Math.round(fy), 1, 1);
  }
  wmTufts(g, 4, L.cliffL - 8, H * 0.64, 300, "#3E8A3A", 14);
  wmTufts(g, 4, L.cliffL - 8, H * 0.92, 340, "#3E8A3A", 10);
  // 1-2 洞穴岩山：從台地長出來（底部有碎石和草叢蓋住交界）。洞口開在半山腰，節點站在洞口右前方的岩台上
  {
    let x = n2.bx, y = L.groundY + 1, ly = n2.by + 3, pk = n2.by - 22;
    wmShadow(g, x - 2, y + 1, 64, 5);
    g.stroke(WM_OUT); g.strokeWeight(1);
    g.fill("#7C7470");
    g.beginShape(); g.vertex(x - 34, y); g.vertex(x - 26, pk + 14); g.vertex(x - 14, pk + 2); g.vertex(x - 4, pk + 6); g.vertex(x + 8, pk); g.vertex(x + 20, pk + 12); g.vertex(x + 32, y); g.endShape(CLOSE);
    g.noStroke();
    g.fill("#A8968A"); g.beginShape(); g.vertex(x + 8, pk); g.vertex(x + 20, pk + 12); g.vertex(x + 32, y); g.vertex(x + 16, y); g.endShape(CLOSE);   // 夕陽照到的右面
    g.fill("#5E5654"); g.beginShape(); g.vertex(x - 34, y); g.vertex(x - 26, pk + 14); g.vertex(x - 20, y); g.endShape(CLOSE);                      // 背光的左面
    g.fill("#1C1418"); g.arc(x - 13, ly, 14, 18, PI, TWO_PI);                // 洞口（眼睛在動態層）
    g.stroke(WM_OUT); g.fill("#8E8278"); g.rect(x - 22, ly, 34, 3); g.noStroke();   // 洞口前的岩台（節點站在上面）
    g.fill("#B4A496"); g.rect(x - 2, ly, 14, 1);
    for (let i = 0; i < Math.max(0, Math.floor((y - ly - 3) / 3)); i++) { g.fill("#8E8278"); g.rect(x - 24 - i * 3, ly + 3 + i * 3, 6, 3); g.fill("#6E625A"); g.rect(x - 24 - i * 3, ly + 5 + i * 3, 6, 1); }   // 石階接回草地
    wmRubble(g, x - 38, x + 36, y + 2, 500, "#9A8C84", "#5E5654", 8);
    wmTufts(g, x - 36, x + 34, y + 3, 520, "#3E8A3A", 7);
  }
  // --- 1-3 黃昏浮島：節點就站在島上。草頂、層層岩層、垂下的樹根，瀑布從島邊落進雲海 ---
  {
    let I = L.isl, x = I.x, t = I.top, hw = I.half;
    g.stroke(WM_OUT); g.strokeWeight(1);
    g.fill("#7E5466");   // 岩層主體（倒錐形，底部收尖）
    g.beginShape(); g.vertex(x - hw, t); g.vertex(x + hw, t); g.vertex(x + hw * 0.8, t + 8); g.vertex(x + hw * 0.45, t + 18); g.vertex(x + hw * 0.1, t + 28); g.vertex(x - hw * 0.25, t + 22); g.vertex(x - hw * 0.65, t + 12); g.vertex(x - hw * 0.9, t + 6); g.endShape(CLOSE);
    g.noStroke();
    for (let i = 0; i < 4; i++) { g.fill(i % 2 ? "#6A4458" : "#946478"); g.rect(x - hw * (0.85 - i * 0.18), t + 3 + i * 5, hw * (1.7 - i * 0.4), 2); }   // 岩層紋
    g.fill("#C98A78"); g.beginShape(); g.vertex(x + hw * 0.2, t); g.vertex(x + hw, t); g.vertex(x + hw * 0.8, t + 8); g.vertex(x + hw * 0.35, t + 16); g.endShape(CLOSE);   // 迎著夕陽的岩面
    g.fill("#5B9A3E"); g.rect(x - hw - 1, t - 3, hw * 2 + 2, 4);   // 草頂
    g.fill("#E0B060"); g.rect(x, t - 3, hw + 1, 1);                // 草頂被夕陽照亮
    g.stroke(WM_OUT); g.noFill(); g.rect(x - hw - 1, t - 3, hw * 2 + 2, 4); g.noStroke();
    g.fill("#4C6A30"); for (let i = 0; i < 6; i++) { let rx = x - hw * 0.7 + i * hw * 0.28; g.rect(rx, t + 6 + (i % 3) * 3, 1, 5 + (i % 2) * 4); }   // 垂根
    tree(x - hw * 0.65, t - 2, 0.7);
  }
  // --- 右岸：被星蝕侵蝕的黑曜石台地（1-4），草地從邊緣開始變黑，地上有發光裂縫 ---
  {
    let x0 = L.cliffR, gy = n4.by + 6;
    let pts = [[x0, H], [x0, gy + 2]];
    for (let x = x0; x <= W; x += 3) pts.push([x, gy + Math.sin(x * 0.07) * 1.5]);
    pts.push([W, H]);
    wmLand(g, pts, color("#3B2D4A"), WM_OUT);
    g.drawingContext.save(); g.drawingContext.globalCompositeOperation = "source-atop";
    wmFillGrad(g, wmGrad(g, x0, 0, W, 0, [[0, "rgba(255,170,120,0.22)"], [0.5, "rgba(255,170,120,0.06)"], [1, "rgba(0,0,0,0.15)"]]), x0, gy - 4, W - x0, H);
    wmFillGrad(g, wmGrad(g, 0, gy, 0, H, [[0, "rgba(120,90,150,0.25)"], [1, "rgba(10,5,20,0.35)"]]), x0, gy - 4, W - x0, H);
    g.drawingContext.restore();
    for (let i = 0; i < 6; i++) { g.fill(i % 2 ? "#33274A" : "#45365C"); g.rect(x0 + 6, gy + 10 + i * 12, W - x0, 2); }   // 黑曜石岩層紋
    for (let i = 0; i < 7; i++) {   // 尖銳的黑曜石晶柱（從地面長出，底部埋在地裡）
      let sx = x0 + 18 + wmHash(i + 1700) * (W - x0 - 24), sy = gy + 14 + wmHash(i + 1710) * (H - gy - 30), h2 = 5 + wmHash(i + 1720) * 7;
      g.fill("#1E1428"); g.triangle(sx - 3, sy, sx + 3, sy, sx, sy - h2); g.fill("#6A5290"); g.triangle(sx, sy, sx + 3, sy, sx, sy - h2);
      g.fill("#2E2240"); g.ellipse(sx, sy, 9, 2);
    }
    for (let i = 0; i < 3; i++) {   // 枯樹
      let tx = x0 + 30 + i * 22 + wmHash(i + 1800) * 8, ty = gy + 3 + i * 9;
      g.fill("#2A1E30"); g.rect(tx, ty - 9, 1, 9); g.rect(tx - 2, ty - 7, 2, 1); g.rect(tx + 1, ty - 5, 2, 1); g.rect(tx - 3, ty - 8, 1, 1); g.rect(tx + 3, ty - 6, 1, 1);
    }
    g.fill("#5DAA3E"); g.rect(x0, gy - 1, 6, 2); g.fill("#4F6A3A"); g.rect(x0 + 6, gy - 1, 6, 2); g.fill("#4A3A50"); g.rect(x0 + 12, gy - 1, 10, 2);   // 草地漸漸被染黑
    for (let i = 0; i < 6; i++) { g.fill(i % 2 ? "#2E2240" : "#46365A"); g.rect(x0, gy + 4 + i * 6, 6, 6); }   // 左側懸崖岩層
    g.stroke(WM_OUT); g.strokeWeight(1); g.line(x0, gy, x0, H); g.noStroke();
    // 地上的紫色裂縫（亮度在動態層呼吸）
    // 黑曜石岩山：要塞蓋在上面，岩山從台地隆起
    let x = n4.bx, y = gy;
    wmShadow(g, x - 3, y + 2, 56, 5, 90);
    g.stroke(WM_OUT); g.strokeWeight(1); g.fill("#2A1E38");
    g.beginShape(); g.vertex(x - 30, y + 1); g.vertex(x - 24, y - 8); g.vertex(x - 16, y - 12); g.vertex(x + 18, y - 13); g.vertex(x + 25, y - 7); g.vertex(x + 31, y + 1); g.endShape(CLOSE);
    g.noStroke(); g.fill("#4A3A64"); g.beginShape(); g.vertex(x + 6, y - 13); g.vertex(x + 18, y - 13); g.vertex(x + 25, y - 7); g.vertex(x + 31, y + 1); g.vertex(x + 14, y + 1); g.endShape(CLOSE);
    wmRubble(g, x - 34, x + 34, y + 3, 700, "#4A3A64", "#1E1428", 8);
    // 星蝕光環的位置（光環本體在動態層）
  }
}
function wmDrawW1Anim(g, N, f) {
  let W = g.width, H = g.height;
  let L = wmW1Layout(N, W, H);
  let n2 = N["1-2"], n4 = N["1-4"];
  g.noStroke();
  // 雲：三種不同形狀，慢慢往右飄（世界 1 的雲只在天空，不會飄到地面上）
  const shapes = [[[0, 0, 22, 5], [5, -3, 11, 4], [9, -5, 6, 3]], [[0, 0, 30, 4], [4, -3, 14, 4], [16, -2, 10, 3]], [[0, 0, 16, 4], [3, -3, 9, 4]]];
  for (let i = 0; i < 5; i++) {
    let w = W + 60, x = ((wmHash(i) * w + f * (0.04 + 0.03 * wmHash(i + 5))) % w) - 30, y = H * (0.08 + 0.18 * wmHash(i + 9));
    let warm = x / W;
    for (let r of shapes[i % 3]) { g.fill(255, 255 - warm * 40, 255 - warm * 70, 210); g.rect(Math.round(x + r[0]), Math.round(y + r[1]), r[2], r[3]); }
  }
  // 星蝕光環（要塞上空，跟夕陽分開）
  let ex = n4.bx, ey = n4.by - H * 0.27;
  for (let i = 0; i < 3; i++) { g.noFill(); g.stroke(175, 120, 255, 150 - i * 45); g.strokeWeight(1); g.circle(ex, ey, 22 + i * 7 + Math.sin(f * 0.04 + i) * 1.5); }
  g.noStroke(); g.fill("#1E1030"); g.circle(ex, ey, 16); g.fill(200, 160, 255, 120); g.rect(ex - 9, ey - 1, 2, 2);
  // 1-2 洞裡的眼睛
  let blink = (f % 180) < 8;
  if (!blink) { g.fill(255, 200, 90, 200); g.rect(n2.bx - 15, n2.by - 2, 1, 1); g.rect(n2.bx - 12, n2.by - 2, 1, 1); }
  // 河面反光、瀑布水花
  for (let i = 0; i < 4; i++) { g.fill(220, 240, 255, 200); g.rect(L.cliffL - 3 + (i % 2) * 2, L.groundY + 20 + ((f * 0.8 + i * 12) % 40), 1, 3); }
  g.fill(255, 255, 255, 160); g.ellipse(L.cliffL - 1, L.seaY, 8 + Math.sin(f * 0.1) * 1.5, 3);
  // 浮島瀑布：從島右緣落進雲海
  let I = L.isl;
  g.fill("#9CD3F2"); g.rect(I.x + I.half * 0.55, I.top + 4, 2, L.seaY - I.top - 4);
  for (let i = 0; i < 3; i++) { g.fill(230, 245, 255); g.rect(I.x + I.half * 0.55, I.top + 6 + ((f * 0.7 + i * 10) % (L.seaY - I.top - 8)), 2, 2); }
  // 要塞台地的星蝕裂縫
  let a = 120 + 80 * Math.sin(f * 0.06);
  g.fill(190, 130, 255, a);
  for (let i = 0; i < 5; i++) { let x = L.cliffR + 16 + wmHash(i + 900) * (W - L.cliffR - 20), y = n4.by + 12 + wmHash(i + 920) * (H - n4.by - 20); g.rect(x, y, 3, 1); g.rect(x + 2, y + 1, 2, 1); }
}

// =====================================================================
// 世界 2（總製作人 12/6：關卡多、擠在一個畫面太亂 → 改成比螢幕寬的捲軸地圖）
//   地圖寬度約 2.4 個畫面；主角走過去時鏡頭跟著橫向捲動，像關卡一樣。
//   由左到右：綠洲岔路（＋旅商帳篷）→ 2-1 綠洲 → 分岔：下路 2-2 流沙海 → 2-3 太陽神殿；上路（隱藏）2-4 古礦坑 → 2-5 巢穴
//   天空與太陽固定在畫面上；遠方平頂山以 0.35 倍速捲動（視差），近景沙丘、地標以 1 倍速捲動。
// =====================================================================
const WM_W2_WIDTH = 2.4;   // 世界 2 地圖寬度 = 畫面寬 × 2.4
// 節點位置（x：地圖寬度的比例；y：畫面高度的比例）
const WM_W2_POS = {
  "2-0":    [0.065, 0.60], "2-SHOP": [0.135, 0.47], "2-1": [0.25, 0.66],
  "2-2":    [0.43, 0.77],  "2-3":    [0.64, 0.69], "2-4": [0.47, 0.49],
  "2-5":    [0.87, 0.60],  "2-9":    [0.15, 0.88]
};
let wmCamX = 0;   // 世界 2 的鏡頭位置（畫面左緣在地圖上的 x）
function wmWorldWidth(world) { return world === 2 ? Math.round(width * WM_W2_WIDTH) : width; }
function wmW2NodePos(id) {
  let p = WM_W2_POS[id]; if (!p) return null;
  return { x: p[0] * wmWorldWidth(2), y: p[1] * height };
}
// 鏡頭跟著主角：主角保持在畫面約 45% 的位置，地圖兩端不超出；snap = 直接跳到位（剛進入世界 2 時）
function wmUpdateCamera(world, avatarX, snap) {
  if (world !== 2) { wmCamX = 0; return; }
  let target = constrain(avatarX - width * 0.45, 0, wmWorldWidth(2) - width);
  wmCamX = snap ? target : lerp(wmCamX, target, 0.12);
  if (Math.abs(wmCamX - target) < 0.5) wmCamX = target;
}
function wmDrawW2Sky(g) {   // 畫面大小，固定不捲動
  let W = g.width, H = g.height;
  wmFillGrad(g, wmGrad(g, 0, 0, 0, H * 0.44, [[0, "#E9783F"], [0.5, "#F5A85E"], [1, "#FBE0A6"]]), 0, 0, W, H);
  let sx = W * 0.82, sy = H * 0.13;
  let rg = g.drawingContext.createRadialGradient(sx, sy, 0, sx, sy, W * 0.3);
  rg.addColorStop(0, "rgba(255,240,190,0.7)"); rg.addColorStop(1, "rgba(255,220,150,0)");
  g.drawingContext.fillStyle = rg; g.drawingContext.fillRect(0, 0, W, H);
  g.noStroke(); g.fill("#FFF0B8"); g.circle(sx, sy, 24); g.fill("#FFFBE6"); g.circle(sx, sy, 16);
}
function wmDrawW2Far(g) {   // 遠方平頂山（視差層）
  let W = g.width, H = g.height;
  let n = Math.ceil(W / 70);
  for (let i = 0; i < n; i++) {
    if (wmHash(i + 3000) < 0.35) continue;
    let w = 30 + wmHash(i + 3010) * 40, x = i * 70 + wmHash(i + 3020) * 20, top = H * (0.4 - 0.03 - wmHash(i + 3030) * 0.06), base = H * 0.42;
    g.fill("#C8774E"); g.beginShape(); g.vertex(x, base); g.vertex(x + w * 0.12, top); g.vertex(x + w * 0.88, top); g.vertex(x + w, base); g.endShape(CLOSE);
    g.fill("#E09466"); g.beginShape(); g.vertex(x + w * 0.55, top); g.vertex(x + w * 0.88, top); g.vertex(x + w, base); g.vertex(x + w * 0.62, base); g.endShape(CLOSE);
    g.fill("#A85F3E"); g.rect(x + w * 0.12, top + 3, w * 0.76, 1);
  }
}
function wmDrawW2Static(g, N) {   // 近景：整張地圖寬
  let W = g.width, H = g.height;
  let n0 = N["2-0"], n1 = N["2-1"], n2 = N["2-2"], n3 = N["2-3"], n4 = N["2-4"], n5 = N["2-5"];
  function dune(yb, amp, fq, ph, c1, c2) {
    let pts = wmRidgePts(0, W, yb, amp, fq, ph, H);
    wmLand(g, pts, color(c1));
    g.fill(c2);
    for (let x = 0; x < W; x += 3) {
      let y = yb + Math.sin(x * fq + ph) * amp + Math.sin(x * fq * 2.3 + ph) * amp * 0.3;
      if (Math.cos(x * fq + ph) < -0.2) g.rect(x, y, 3, 3);   // 面向右上方陽光的坡面
    }
  }
  dune(H * 0.42, 3, 0.03, 0.4, "#E7B26C", "#F2C584");
  dune(H * 0.56, 5, 0.02, 2.0, "#EFC07C", "#F8D396");
  dune(H * 0.78, 4, 0.035, 4.2, "#F5CF8E", "#FCE0A8");
  g.fill("#D9A260"); for (let i = 0; i < Math.floor(W / 30); i++) { let x = wmHash(i + 20) * W, y = H * (0.68 + 0.3 * wmHash(i + 30)); g.rect(Math.round(x), Math.round(y), 6, 1); g.rect(Math.round(x) + 6, Math.round(y) - 1, 4, 1); }   // 沙紋
  function palm(x, y, s, lean) {
    wmShadow(g, x - 4, y + 1, 16 * s, 3);
    g.fill("#7A5230"); for (let i = 0; i < 9 * s; i++) g.rect(Math.round(x + lean * i * 0.5), Math.round(y - i * 2), 2, 2);
    let tx = x + lean * 9 * s * 0.5, ty = y - 18 * s;
    g.stroke(WM_OUT2); g.strokeWeight(1); g.fill("#3E9A4A");
    for (let a = 0; a < 5; a++) { let ang = -PI / 2 + (a - 2) * 0.7; g.ellipse(tx + Math.cos(ang) * 6 * s, ty + Math.sin(ang) * 4 * s + 2, 9 * s, 3 * s); }
    g.noStroke(); g.fill("#66C060"); g.ellipse(tx + 3 * s, ty - 1, 5 * s, 2);
    g.fill("#7A4A20"); g.rect(tx - 1, ty + 1, 2, 2); g.rect(tx + 1, ty + 2, 2, 2);
  }
  function cactus(x, y, s) {
    wmShadow(g, x - 1, y + 1, 10 * s, 3);
    g.stroke(WM_OUT2); g.strokeWeight(1); g.fill("#4E9A4A");
    g.rect(x - 1.5 * s, y - 12 * s, 3 * s, 12 * s, 1); g.rect(x - 5 * s, y - 9 * s, 2 * s, 5 * s, 1); g.rect(x + 3 * s, y - 10 * s, 2 * s, 4 * s, 1);
    g.noStroke(); g.fill("#72BE62"); g.rect(x, y - 12 * s, 1, 11 * s);
  }
  function rock(x, y, s) {
    wmShadow(g, x - 1, y + 1, 12 * s, 3);
    g.stroke(WM_OUT2); g.strokeWeight(1); g.fill("#B07A52"); g.ellipse(x, y - 2 * s, 10 * s, 6 * s);
    g.noStroke(); g.fill("#D29A6E"); g.ellipse(x + 1.5 * s, y - 3 * s, 4 * s, 2 * s);
  }
  // 2-0 綠洲岔路：大一點的水池＋椰子樹林＋蘆葦，岸邊有石頭
  {
    let x = n0.bx + 2, y = n0.by + 14;
    g.stroke(WM_OUT2); g.strokeWeight(1); g.fill("#2AA6A8"); g.ellipse(x, y, 58, 14); g.noStroke();
    g.fill("#6FDAD2"); g.ellipse(x - 6, y - 2, 30, 4);
    wmRubble(g, x - 30, x + 30, y + 7, 1000, "#C9A27A", "#8C6A4A", 9);
    g.fill("#4F8A3A"); for (let i = 0; i < 8; i++) g.rect(x - 26 + i * 7, y - 7 - (i % 2), 1, 4);
    palm(n0.bx - 22, n0.by + 6, 1.1, -1); palm(n0.bx + 26, n0.by + 9, 0.9, 1); palm(n0.bx - 6, n0.by + 1, 0.7, 1);
  }
  // 往 2-1 的路旁：零星仙人掌、石頭（間距放大，不擠）
  for (let [fx, fy, k] of [[0.18, 0.78, "c"], [0.31, 0.53, "r"], [0.35, 0.84, "c"], [0.56, 0.6, "r"], [0.57, 0.9, "c"], [0.75, 0.8, "r"], [0.76, 0.5, "c"], [0.95, 0.75, "r"]]) {
    let x = fx * W, y = fy * H;
    if (k === "c") cactus(x, y, 1); else rock(x, y, 1.2);
  }
  // 半埋在沙裡的商隊殘骸（2-1 和 2-2 之間的前景，說明「沙漠很危險」）
  {
    let x = W * 0.335, y = H * 0.9;
    wmShadow(g, x, y + 1, 30, 3);
    g.fill("#8A5A34"); g.rect(x - 12, y - 4, 22, 4); g.fill("#6A4426"); g.circle(x - 8, y, 7); g.circle(x + 7, y, 7);
    g.fill("#E7B26C"); g.ellipse(x - 2, y + 1, 30, 4);
    g.fill("#F0E2C8"); g.rect(x + 14, y - 3, 5, 3); g.rect(x + 13, y - 2, 1, 1);   // 牛頭骨
  }
  // 2-1 綠洲村：兩棵椰子樹＋小水井
  palm(n1.bx + 20, n1.by + 4, 0.9, 1); palm(n1.bx - 20, n1.by + 3, 0.8, -1);
  {
    let x = n1.bx + 34, y = n1.by + 4;
    wmShadow(g, x, y + 1, 12, 3);
    g.stroke(WM_OUT2); g.strokeWeight(1); g.fill("#C9A27A"); g.rect(x - 4, y - 5, 8, 5);
    g.fill("#7A5230"); g.rect(x - 5, y - 11, 1, 6); g.rect(x + 4, y - 11, 1, 6); g.rect(x - 5, y - 12, 10, 1); g.noStroke();
  }
  // 2-2 流沙海：一大片流沙（漩渦在動態層），旁邊半埋的石柱
  {
    let x = n2.bx, y = n2.by + 14;
    g.fill("#D9A260"); g.ellipse(x, y, 64, 15); g.fill("#C88F50"); g.ellipse(x, y, 42, 10); g.fill("#A9733C"); g.ellipse(x, y, 16, 5);
    for (let [dx, h2] of [[26, 8], [-28, 5]]) {
      g.stroke(WM_OUT2); g.strokeWeight(1); g.fill("#C9A27A"); g.rect(x + dx, y - h2 - 1, 4, h2); g.noStroke(); g.fill("#E8C69A"); g.rect(x + dx + 2, y - h2 - 1, 2, h2);
      g.fill("#E7B26C"); g.ellipse(x + dx + 2, y - 1, 9, 3);
    }
  }
  // 2-3 太陽神殿：階梯金字塔（祭壇上的太陽圓盤有柱子撐著）＋兩旁的方尖碑
  {
    let x = n3.bx + 4, y = n3.by + 2;
    wmShadow(g, x - 3, y + 1, 64, 5);
    g.stroke(WM_OUT2); g.strokeWeight(1);
    for (let i = 0; i < 5; i++) { g.fill(i % 2 ? "#D08C4A" : "#E3A35C"); g.rect(x - 28 + i * 5, y - 6 - i * 6, 56 - i * 10, 6); }
    g.noStroke();
    for (let i = 0; i < 5; i++) { g.fill("#F2BE7A"); g.rect(x + 12 - i * 2, y - 6 - i * 6, 16 - i * 3, 2); }
    g.fill("#7A3E1E"); g.rect(x - 4, y - 7, 8, 7);
    let top = y - 30;
    g.stroke(WM_OUT2); g.fill("#B87438"); g.rect(x - 4, top - 2, 8, 2);
    g.fill("#C9A27A"); g.rect(x - 1, top - 7, 2, 5);
    g.fill("#FFC94A"); g.circle(x, top - 11, 10); g.noStroke(); g.fill("#FFF3C4"); g.circle(x + 1, top - 12, 5);
    for (let dx of [-40, 40]) {   // 方尖碑
      wmShadow(g, x + dx - 1, y + 1, 10, 3);
      g.stroke(WM_OUT2); g.fill("#D8A86A"); g.rect(x + dx - 2, y - 16, 4, 16); g.triangle(x + dx - 2, y - 16, x + dx, y - 19, x + dx + 2, y - 16); g.noStroke();
      g.fill("#F2C88A"); g.rect(x + dx, y - 16, 2, 16);
    }
    wmRubble(g, x - 34, x + 34, y + 2, 1100, "#E8C69A", "#B88A5A", 7);
  }
  // 2-4 幽暗古礦坑（上路、隱藏路線）：岩壁從沙地長出來＋鐵軌＋礦車；未解鎖時整體變淡
  {
    let x = n4.bx - 2, y = n4.by + 2;
    g.push(); g.drawingContext.globalAlpha = n4.unlocked ? 1 : 0.5;
    wmShadow(g, x - 2, y + 1, 62, 5);
    g.stroke(WM_OUT2); g.strokeWeight(1); g.fill("#A4704E");
    g.beginShape(); g.vertex(x - 32, y); g.vertex(x - 24, y - 18); g.vertex(x - 8, y - 28); g.vertex(x + 14, y - 25); g.vertex(x + 32, y); g.endShape(CLOSE);
    g.noStroke(); g.fill("#C88E64"); g.beginShape(); g.vertex(x + 2, y - 27); g.vertex(x + 14, y - 25); g.vertex(x + 32, y); g.vertex(x + 12, y); g.endShape(CLOSE);
    g.fill("#1E1414"); g.rect(x - 7, y - 14, 14, 14);
    g.fill("#7A4E2A"); g.rect(x - 9, y - 16, 18, 2); g.rect(x - 9, y - 16, 2, 16); g.rect(x + 7, y - 16, 2, 16);
    g.fill("#6E6E78"); g.rect(x + 9, y - 1, 22, 1); g.rect(x + 9, y + 2, 22, 1); g.fill("#7A4E2A"); for (let i = 0; i < 6; i++) g.rect(x + 10 + i * 4, y - 1, 1, 4);
    g.stroke(WM_OUT2); g.fill("#7A6A60"); g.rect(x + 20, y - 6, 8, 5); g.noStroke(); g.fill("#3A3036"); g.circle(x + 22, y, 3); g.circle(x + 26, y, 3);   // 礦車
    g.fill("#E7B26C"); g.ellipse(x - 26, y + 1, 14, 3);
    g.pop();
  }
  // 2-5 沙暴巨蟲巢穴：大沙坑（坑緣有骨頭）＋從坑裡拱出來的巨蟲體節；龍捲沙暴在動態層
  {
    let x = n5.bx, y = n5.by + 4;
    g.push(); g.translate(x, y); g.scale(1.35); g.translate(-x, -y);
    g.fill("#C88F50"); g.ellipse(x, y + 2, 84, 18); g.fill("#8E5E34"); g.ellipse(x, y + 3, 58, 10);
    g.stroke(WM_OUT2); g.strokeWeight(1);
    for (let [dx, r] of [[-26, 10], [-9, 14], [10, 12], [26, 8]]) { g.fill("#9A5048"); g.arc(x + dx, y + 2, r * 2, r * 2.2, PI, TWO_PI); }
    g.noStroke(); for (let [dx, r] of [[-26, 10], [-9, 14], [10, 12]]) { g.fill("#C06A5E"); g.rect(x + dx, y + 2 - r, r * 0.7, 2); }
    g.fill("#F0E2C8"); for (let i = 0; i < 6; i++) { let bx = x - 40 + i * 16; g.rect(bx, y - 2, 1, 5); g.rect(bx + 1, y - 3, 1, 2); }
    g.fill("#E7B26C"); g.ellipse(x - 40, y + 7, 18, 4); g.ellipse(x + 40, y + 7, 18, 4);
    g.pop();
  }
}
function wmDrawW2Anim(g, N, f) {   // 畫在「目前看得到的那一段」上（呼叫端已經平移好鏡頭）
  let W = g.width, H = g.height;
  let n2 = N["2-2"], n5 = N["2-5"], n0 = N["2-0"];
  g.noStroke();
  if ((f % 60) < 30) { g.fill(255, 255, 255, 200); g.rect(n0.bx - 12, n0.by + 12, 3, 1); g.rect(n0.bx + 6, n0.by + 15, 2, 1); }
  for (let i = 0; i < 8; i++) {
    let a = f * 0.03 + i * (TWO_PI / 8), r = 9 + (i % 3) * 6;
    g.fill("#B07A42"); g.rect(Math.round(n2.bx + Math.cos(a) * r * 1.9), Math.round(n2.by + 14 + Math.sin(a) * r * 0.45), 2, 1);
  }
  let x = n5.bx, base = n5.by + 2;
  for (let j = 0; j < 13; j++) {
    let y = base - j * 6, w = 8 + j * 4.2, sw = Math.sin(f * 0.08 + j * 0.7) * 2;
    g.fill(186, 128, 74, 210 - j * 12); g.ellipse(x + sw, y, w, 4);
    let a = f * 0.12 + j; g.fill(240, 200, 140, 170 - j * 10); g.rect(Math.round(x + sw + Math.cos(a) * w * 0.45), Math.round(y + Math.sin(a) * 1.5), 2, 1);
  }
  for (let i = 0; i < 10; i++) { let a = f * 0.05 + i, r = 26 + (i % 3) * 7; g.fill(220, 170, 110, 160); g.rect(Math.round(x + Math.cos(a) * r), Math.round(base - 24 + Math.sin(a) * 6 - i), 1, 1); }
}

// =====================================================================
// 道路、節點石台、建築（也都畫在像素畫布上）
// =====================================================================
function wmRoad(g, a, b, unlocked, style, prog = 1, w2 = false) {
  let bx = lerp(a.bx, b.bx, prog), by = lerp(a.by, b.by, prog);
  let len = dist(a.bx, a.by, bx, by), n = Math.max(1, Math.floor(len / 4));
  let dx = (bx - a.bx) / len, dy = (by - a.by) / len, nx = -dy, ny = dx;
  if (style === "bridge") {
    // 吊橋：木板＋兩側繩索＋橋頭木樁；未解鎖時是斷斷續續、顏色變灰的木板
    for (let i = 0; i <= n; i++) {
      let t = i / n, x = lerp(a.bx, bx, t), y = lerp(a.by, by, t) + Math.sin(t * PI) * 4;
      if (!unlocked && i % 2) continue;
      g.fill(unlocked ? "#6B4426" : "#5A5A60"); g.rect(Math.round(x - nx * 3) - 1, Math.round(y - ny * 3), 3, 6);
      g.fill(unlocked ? "#B07A48" : "#8A8A90"); g.rect(Math.round(x - nx * 3) - 1, Math.round(y - ny * 3), 2, 5);
    }
    g.noFill(); g.stroke(unlocked ? "#5A3A22" : "#6A6A70"); g.strokeWeight(1);
    for (let side of [-1, 1]) {
      g.beginShape();
      for (let t = 0; t <= 1.001; t += 0.1) { let x = lerp(a.bx, bx, t), y = lerp(a.by, by, t) + Math.sin(t * PI) * 4; g.vertex(x + nx * 4 * side, y + ny * 4 * side - 3); }
      g.endShape();
    }
    g.noStroke(); g.fill(unlocked ? "#6B4426" : "#5A5A60");
    for (let p of [a, { bx, by }]) { g.rect(Math.round(p.bx + nx * 4) - 1, Math.round(p.by - 6), 2, 6); g.rect(Math.round(p.bx - nx * 4) - 1, Math.round(p.by - 6), 2, 6); }
    return;
  }
  // 石板路：深色外框＋路面＋一塊塊石板
  g.stroke(unlocked ? (w2 ? "#9A6A3A" : "#6E4A2C") : "#5A5F66"); g.strokeWeight(6); g.line(a.bx, a.by, bx, by);
  g.stroke(unlocked ? (w2 ? "#F2D5A0" : "#D9B987") : "#9AA0A6"); g.strokeWeight(4); g.line(a.bx, a.by, bx, by);
  g.noStroke();
  for (let i = 1; i < n; i++) {
    if (!unlocked && i % 2) continue;
    let t = i / n, x = lerp(a.bx, bx, t), y = lerp(a.by, by, t);
    g.fill(unlocked ? (w2 ? "#D9B07A" : "#B88E5E") : "#7D838A"); g.rect(Math.round(x) - 1, Math.round(y) - 1, 2, 2);
  }
}
function wmNode(g, n, sel, f, w2) {
  let x = Math.round(n.bx), y = Math.round(n.by), locked = !n.unlocked;
  let O = w2 ? WM_OUT2 : WM_OUT;
  g.noStroke(); g.fill(20, 10, 30, 70); g.ellipse(x - 1, y + 3, 18, 5);
  g.stroke(O); g.strokeWeight(1);
  g.fill(locked ? "#4B4F55" : "#6A4630"); g.ellipse(x, y + 1, 16, 7);
  g.fill(locked ? "#7D838A" : (n.type === "junction" ? "#E9B949" : n.type === "shop" ? "#3FA7D6" : "#C08A5C")); g.ellipse(x, y - 1, 16, 6);
  g.noStroke(); g.fill(255, 255, 255, 70); g.rect(x - 4, y - 3, 4, 1);
  if (locked) {
    g.fill("#33363B"); g.rect(x - 2, y - 7, 5, 4); g.noFill(); g.stroke("#33363B"); g.rect(x - 1, y - 10, 3, 3); g.noStroke();
  } else if (n.cleared && n.type !== "junction" && n.type !== "shop") {
    let fl = (f % 20) < 10 ? 1 : 0;
    g.fill("#FF7A2A"); g.rect(x - 2, y - 6 - fl, 5, 4 + fl); g.rect(x - 1, y - 8 - fl, 3, 2);
    g.fill("#FFD25A"); g.rect(x - 1, y - 5, 3, 3); g.rect(x, y - 7 - fl, 1, 2);
  } else if (n.type === "stage" || n.type === "castle" || n.type === "test") {
    let gl = 0.5 + 0.5 * Math.sin(f * 0.08);
    g.fill(255, 80, 80, 110 * gl); g.ellipse(x, y - 4, 11, 9);
    g.fill("#E63946"); g.quad(x, y - 9, x + 3, y - 5, x, y - 1, x - 3, y - 5);
    g.fill("#FFC0C0"); g.rect(x - 1, y - 7, 1, 2);
  }
  if (sel) { g.noFill(); g.stroke(255, 240, 180, 220); g.strokeWeight(1); g.ellipse(x, y, 22 + ((f % 40) < 20 ? 1 : 0), 10); g.noStroke(); }
}
// 騎士飛船（airship_level.js）：還沒出現時不畫；降落中從天上降下；停在吊橋上擋路（甲板在橋面上方 10 格像素）；
// 打倒後殘骸掛在吊橋下面冒煙
function wmAirship(g, n, sel, f) {
  if (!n.unlocked) return;
  let x = Math.round(n.bx), y = Math.round(n.by);
  if (n.cleared) {   // 殘骸：用兩條斷掉的吊索掛在吊橋下面（橋面在 y 附近，殘骸在 y+16～y+32，避開節點名稱）
    let O = "#1A0F22", sw = Math.round(Math.sin(f * 0.04) * 1.5);   // 輕輕晃
    let hx = x + sw, hy = y + 22;
    g.stroke("#3A2414"); g.strokeWeight(1);
    g.line(x - 8, y + 1, hx - 9, hy - 5); g.line(x + 7, y + 1, hx + 8, hy - 6);   // 吊索
    // 破掉、垂下來的氣囊布（黑曜石紫）
    g.stroke(O); g.fill("#2E2140"); g.quad(hx - 12, hy - 5, hx + 12, hy - 7, hx + 9, hy + 10, hx - 4, hy + 6);
    g.noStroke(); g.fill("#4B3B5C"); g.quad(hx - 9, hy - 4, hx + 9, hy - 6, hx + 7, hy - 2, hx - 7, hy);
    g.fill("#7C5CBF"); g.rect(hx - 6, hy - 4, 1, 8); g.rect(hx + 2, hy - 5, 1, 11);
    // 傾斜的船身
    g.stroke(O); g.fill("#5C3A22"); g.quad(hx - 15, hy - 1, hx + 14, hy + 3, hx + 10, hy + 10, hx - 12, hy + 6);
    g.noStroke(); g.fill("#B9824F"); g.quad(hx - 14, hy - 1, hx + 13, hy + 3, hx + 13, hy + 4, hx - 14, hy);
    g.fill("#C9A227"); for (let k = -9; k <= 7; k += 5) g.rect(hx + k, hy + 4 + Math.round(k * 0.12), 1, 1);
    g.fill("#E63946"); g.triangle(hx - 15, hy - 1, hx - 15, hy - 6, hx - 20, hy - 3);   // 破旗
    // 火星（一閃一閃）
    if ((f + 7) % 20 < 12) { g.fill(255, 140, 40); g.rect(hx + 5, hy + 1, 2, 2); }
    if (f % 26 < 14) { g.fill(255, 210, 90); g.rect(hx - 7, hy + 3, 1, 1); }
    // 煙：從殘骸往上飄，穿過吊橋
    for (let k = 0; k < 4; k++) {
      let p = ((f * 0.6 + k * 15) % 60) / 60;
      g.fill(90, 90, 100, 170 * (1 - p)); g.circle(hx - 5 + k * 3 + Math.sin(f * 0.05 + k) * 2, hy - 2 - p * 30, 3 + p * 7);
    }
    if (sel) { g.noFill(); g.stroke(255, 240, 180, 220); g.strokeWeight(1); g.ellipse(x, y, 22 + ((f % 40) < 20 ? 1 : 0), 10); g.noStroke(); }
    return;
  }
  let p = (typeof getMapAirshipDescentProgress === "function") ? getMapAirshipDescentProgress() : 1;
  let ease = 1 - Math.pow(1 - p, 3);
  let bob = Math.round(Math.sin(f * 0.06) * 1.2);
  let yy = Math.round(lerp(y - 120, y, ease)) + bob;       // 降落中從畫面上方下來
  // 影子：越接近橋面越大越深
  g.noStroke(); g.fill(20, 10, 30, 30 + 60 * ease); g.ellipse(x, y + 3, 14 + 18 * ease, 4);
  let O = "#1A0F22";
  // 氣囊（黑曜石紫）
  g.stroke(O); g.strokeWeight(1);
  g.fill("#2E2140"); g.ellipse(x, yy - 24, 34, 14);
  g.noStroke(); g.fill("#4B3B5C"); g.ellipse(x - 2, yy - 26, 26, 6);
  g.fill("#7C5CBF"); for (let k = -12; k <= 12; k += 6) g.rect(x + k, yy - 30, 1, 12);   // 縫線
  g.fill(170, 120, 255, 120 + 80 * Math.sin(f * 0.1)); g.rect(x - 1, yy - 25, 3, 3);   // 符文光
  // 吊索
  g.stroke("#3A2414"); g.line(x - 10, yy - 18, x - 9, yy - 10); g.line(x + 10, yy - 18, x + 9, yy - 10); g.noStroke();
  // 船身（甲板在 yy - 10）
  g.stroke(O); g.fill("#5C3A22"); g.quad(x - 16, yy - 10, x + 16, yy - 10, x + 12, yy - 3, x - 12, yy - 3);
  g.noStroke(); g.fill("#B9824F"); g.rect(x - 15, yy - 11, 30, 2);
  g.fill("#C9A227"); for (let k = -10; k <= 10; k += 5) g.rect(x + k, yy - 7, 1, 1);
  g.fill("#7A4B2A"); g.rect(x - 12, yy - 5, 24, 1);
  // 船頭螺旋槳
  let blade = (f % 6) < 3 ? 1 : 0;
  g.fill("#3A2414"); g.rect(x + 16, yy - 8, 3, 2);
  g.fill("#D9D9E0"); if (blade) g.rect(x + 19, yy - 11, 1, 8); else g.rect(x + 17, yy - 8, 5, 1);
  // 船尾旗
  g.fill("#E63946"); g.triangle(x - 16, yy - 18, x - 16, yy - 13, x - 22 + Math.round(Math.sin(f * 0.15)), yy - 15);
  g.fill("#3A2414"); g.rect(x - 16, yy - 18, 1, 8);
  if (sel && p >= 1) { g.noFill(); g.stroke(255, 240, 180, 220); g.strokeWeight(1); g.ellipse(x, y, 24 + ((f % 40) < 20 ? 1 : 0), 10); g.noStroke(); }
}

// 1-4 黑曜石要塞（蓋在岩山上；白旗位置與原本相同，由遊戲在全解析度另外畫）
function wmFortress(g, n, f) {
  let x = Math.round(n.bx), y = Math.round(n.by) - 11;
  let on = n.unlocked;
  g.stroke(WM_OUT); g.strokeWeight(1);
  g.fill(on ? "#3B2A55" : "#4B4F55"); g.rect(x - 11, y - 9, 22, 16); g.rect(x - 15, y - 13, 6, 20); g.rect(x + 9, y - 13, 6, 20);
  g.fill(on ? "#2A1C40" : "#3A3E44"); g.rect(x - 7, y - 15, 14, 7);
  g.fill(on ? "#7B4BC4" : "#6C757D"); g.triangle(x - 9, y - 15, x, y - 22, x + 9, y - 15); g.triangle(x - 16, y - 13, x - 12, y - 18, x - 8, y - 13); g.triangle(x + 8, y - 13, x + 12, y - 18, x + 16, y - 13);
  g.noStroke(); g.fill(on ? "#5A4480" : "#5A5F66"); g.rect(x + 3, y - 9, 8, 16);   // 受光面
  let a = on ? 160 + 80 * Math.sin(f * 0.07) : 90;
  g.fill(190, 140, 255, a); g.rect(x - 13, y - 8, 2, 3); g.rect(x + 11, y - 8, 2, 3); g.rect(x - 1, y - 13, 2, 3);
  g.fill("#0F0514"); g.rect(x - 3, y + 2, 6, 5);
}
// 旅商帳篷（取代原本的蘑菇造型）：條紋布帳篷＋旗子＋木箱
function wmShopTent(g, n, f) {
  let x = Math.round(n.bx), y = Math.round(n.by) - 6, open = n.isOpen;
  wmShadow(g, x - 1, y + 7, 26, 4);
  g.stroke(WM_OUT2); g.strokeWeight(1);
  g.fill(open ? "#F4E6C8" : "#8A8A90"); g.triangle(x - 12, y + 5, x, y - 12, x + 12, y + 5);
  g.noStroke(); g.fill(open ? "#D2453C" : "#5A5A60");
  for (let i = -2; i <= 2; i += 2) g.triangle(x + i * 2.5 - 1.5, y + 5, x, y - 11, x + i * 2.5 + 1.5, y + 5);
  g.fill("#2A1A14"); g.triangle(x - 3, y + 5, x, y - 2, x + 3, y + 5);
  g.fill("#7A5230"); g.rect(x, y - 18, 1, 7);
  g.fill(open ? "#3FA7D6" : "#6C757D"); g.rect(x + 1, y - 18 + ((f % 30) < 15 ? 0 : 1), 5, 3);
  g.stroke(WM_OUT2); g.fill("#A8743E"); g.rect(x + 12, y + 1, 5, 4); g.rect(x + 14, y - 2, 4, 3); g.noStroke();
  if (!open) { g.fill("#2B2D42"); g.rect(x - 7, y - 1, 14, 5); g.fill("#FFD166"); g.rect(x - 5, y + 1, 10, 1); }
}

// =====================================================================
// 主入口：在遊戲的 drawWorldMap() 一開始呼叫；背景、道路、地標、節點石台都畫好。
// 世界 2 的 nodeById 用地圖座標（可能超出畫面），這裡依 wmCamX 只把看得到的那一段放大貼上。
// =====================================================================
function wmMakeG(w, h) { let g = createGraphics(w, h); g.pixelDensity(1); return g; }
function drawWorldMapArt(world, nodeById, roads, f = frameCount) {
  let P = wmPX();
  let bw = Math.ceil(width / P), bh = Math.ceil(height / P);
  let VW = wmWorldWidth(world), vbw = Math.ceil(VW / P);
  let camB = (world === 2) ? Math.round(wmCamX / P) : 0;
  let N = wmNodes(nodeById, P);
  let key = [world, bw, bh, vbw, P, Object.values(nodeById).map(n => (n.unlocked ? 1 : 0) + (n.cleared ? 2 : 0)).join("")].join("|");
  if (wmCache.key !== key) {
    for (let k of ["stat", "anim", "sky", "far"]) if (wmCache[k]) { wmCache[k].remove(); wmCache[k] = null; }
    wmCache.stat = wmMakeG(vbw, bh);
    wmCache.anim = wmMakeG(bw, bh);
    if (world === 1) wmDrawW1Static(wmCache.stat, N);
    else {
      wmCache.sky = wmMakeG(bw, bh); wmDrawW2Sky(wmCache.sky);
      wmCache.far = wmMakeG(Math.ceil(bw + (vbw - bw) * 0.35) + 2, bh); wmDrawW2Far(wmCache.far);
      wmDrawW2Static(wmCache.stat, N);
    }
    wmCache.key = key; wmCache.px = P;
  }
  let g = wmCache.anim;
  g.clear();
  g.push(); g.translate(-camB, 0);
  if (world === 1) wmDrawW1Anim(g, N, f); else wmDrawW2Anim(g, N, f);
  for (let r of roads) {
    let A = r.a ? N[r.a] : r.ap, B = r.b ? N[r.b] : r.bp;
    wmRoad(g, A, B, r.unlocked, r.style, r.prog === undefined ? 1 : r.prog, world === 2);
  }
  for (let id in N) {
    let n = N[id];
    if (n.type === "castle" && world === 1) wmFortress(g, n, f);
    if (n.type === "shop") wmShopTent(g, n, f);
  }
  for (let id in N) { if (N[id].type === "airship") wmAirship(g, N[id], id === selectedMapNode, f); else wmNode(g, N[id], id === selectedMapNode, f, world === 2); }
  g.pop();
  let ctx = drawingContext, prev = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  if (world === 2) {
    ctx.drawImage(wmCache.sky.elt, 0, 0, bw, bh, 0, 0, bw * P, bh * P);
    let farX = Math.round(camB * 0.35);
    ctx.drawImage(wmCache.far.elt, farX, 0, bw, bh, 0, 0, bw * P, bh * P);
    // 熱浪（固定在畫面上）
    ctx.imageSmoothingEnabled = prev;
    noStroke(); for (let i = 0; i < 4; i++) { let off = Math.sin(f * 0.05 + i) * 4 * P; fill(255, 245, 220, 45); rect(width * 0.1 + off, height * 0.41 + i * 2 * P, width * 0.8, P); }
    ctx.imageSmoothingEnabled = false;
  }
  ctx.drawImage(wmCache.stat.elt, camB, 0, bw, bh, 0, 0, bw * P, bh * P);
  ctx.drawImage(g.elt, 0, 0, bw, bh, 0, 0, bw * P, bh * P);
  ctx.imageSmoothingEnabled = prev;
  return true;
}
