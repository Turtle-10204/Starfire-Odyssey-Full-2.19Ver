// =====================================================================
// scene_art.js — 原創場景外觀（場景原創化，總製作人 12/6 核准設計稿第一版）
//   星火匣（取代 ? 磚 ? M * t）、熄滅的星火匣（取代空磚 E）、星岩磚（取代磚塊 B，含洞窟藍色版）、
//   星脈導管（取代水管 P p u V 與世界 1 橫管 H）、星火幣（取代金幣 O 與頂出來的彈跳金幣）、
//   星核開關（取代 1-4 斧頭 A）
// 沿用 enemy_art.js 的像素格工具（eartGrid / eartRows / eartCached），每格 2px，一格地圖 40px = 20×20 像素格。
// 只改外觀：格子大小、碰撞、機制完全不變。不使用 random()，動畫全部由 frameCount 決定。
// 呼叫端都會先檢查 sceneArtReady()；這個檔案或 enemy_art.js 沒載入時，自動退回原本的畫法。
// =====================================================================

function sceneArtReady() {
  return typeof eartCached === "function" && typeof eartGrid === "function";
}
// 以左上角為準畫圖：遊戲在 sketch.js 把 imageMode 全域設成 CENTER；
// 這裡切成 CORNER 畫完再切回原本的模式（地圖一幀要畫幾百格，不用 push/pop）
function sartImage(img, x, y, w, h) {
  let r = (typeof _renderer !== "undefined") ? _renderer : null;
  let prev = r ? r._imageMode : undefined;
  if (prev === undefined) {
    push(); imageMode(CORNER);
    if (w === undefined) image(img, x, y); else image(img, x, y, w, h);
    pop();
    return;
  }
  imageMode(CORNER);
  if (w === undefined) image(img, x, y); else image(img, x, y, w, h);
  imageMode(prev);
}
// ---------- 1. 星火匣（20×20） ----------
// 金銅色外框＋四角鉚釘，深靛色面板中間是一顆四角星火；星火亮度 3 段循環（取代閃爍的「?」）
const SBOX_PALS = [
  { K: "#2a1606", F: "#c98a3c", f: "#f2c46b", d: "#8a5520", R: "#fff0c2", P: "#22163d", p: "#33235a",
    O: "#e8892f", Y: "#ffc94a", y: "#fff1b8", g: "#3d2a5e" },
  { K: "#2a1606", F: "#c98a3c", f: "#f2c46b", d: "#8a5520", R: "#fff0c2", P: "#22163d", p: "#33235a",
    O: "#f29b3a", Y: "#ffd76a", y: "#ffffff", g: "#5a3d6e" },
  { K: "#2a1606", F: "#c98a3c", f: "#f2c46b", d: "#8a5520", R: "#fff0c2", P: "#22163d", p: "#33235a",
    O: "#e8892f", Y: "#ffcf5a", y: "#fff7d6", g: "#4a3366" },
];
const SBOX_EMPTY_PAL = { K: "#1a120c", F: "#6b5644", f: "#8c7560", d: "#43352a", R: "#a8957a", P: "#2a211c", p: "#2a211c",
  O: "#4d3d31", Y: "#1a1411", y: "#1a1411", g: "#2a211c" };
const SBOX_STAR = [
  ".....OO.....",
  ".....YY.....",
  "....OyYO....",
  "....YyYY....",
  ".OOYYyyYYOO.",
  "OYyyyyyYYYYO",
  "OYYYYyYYYYYO",
  ".OOYYYYYYOO.",
  "....YYYY....",
  "....OYYO....",
  ".....YY.....",
  ".....OO.....",
];
function buildStarBox(glow) {
  let g = eartGrid(20, 20);
  eartRect(g, 0, 0, 20, 20, 'K');
  eartRect(g, 1, 1, 18, 18, 'F');
  eartRect(g, 1, 1, 18, 1, 'f'); eartRect(g, 1, 1, 1, 18, 'f');
  eartRect(g, 1, 18, 18, 1, 'd'); eartRect(g, 18, 1, 1, 18, 'd');
  eartRect(g, 3, 3, 14, 14, 'K');
  eartRect(g, 4, 4, 12, 12, 'P');
  eartRect(g, 4, 4, 12, 1, 'p'); eartRect(g, 4, 4, 1, 12, 'p');
  [[2, 2], [17, 2], [2, 17], [17, 17]].forEach(([x, y]) => eartSet(g, x, y, 'R'));
  if (glow) {   // 星火光暈：四個斜角的小光點
    [[5, 5], [14, 5], [5, 14], [14, 14]].forEach(([x, y]) => eartSet(g, x, y, 'g'));
    [[6, 6], [13, 6], [6, 13], [13, 13]].forEach(([x, y]) => eartSet(g, x, y, 'g'));
  }
  eartRows(g, 4, 4, SBOX_STAR);
  return g;
}
function buildStarBoxEmpty() {
  let g = buildStarBox(false);
  // 熄滅：星形變成凹洞，邊緣留一道裂痕
  eartSet(g, 12, 6, 'O'); eartSet(g, 13, 7, 'O'); eartSet(g, 13, 8, 'O');
  return g;
}
// x, y 是格子左上角
function drawStarBox(x, y, frame) {
  let f = ((Math.floor(frame / 12) % 3) + 3) % 3;
  let c = eartCached("sbox" + f, () => buildStarBox(f === 1), SBOX_PALS[f]);
  sartImage(c.img, x, y);
}
function drawStarBoxEmpty(x, y) {
  let c = eartCached("sboxE", buildStarBoxEmpty, SBOX_EMPTY_PAL);
  sartImage(c.img, x, y);
}

// ---------- 2. 星岩磚（20×20） ----------
// 三排大小不一的切石，左上亮邊、右下暗邊，偶爾夾著一點星礦結晶（取代兩排錯位紅磚）
const BRICK_PAL_DAY  = { M: "#4a1f17", S: "#b5543a", s: "#e08a64", D: "#8a3a26", c: "#ffe0a8" };
const BRICK_PAL_CAVE = { M: "#0b192c", S: "#2f4fa8", s: "#5b7fdc", D: "#1e3270", c: "#a8e6ff" };
function buildStoneBrick() {
  let g = eartGrid(20, 20);
  eartRect(g, 0, 0, 20, 20, 'M');
  // [x0, x1, y0, y1]（含端點）；跨格的石塊在格子邊界自然接上
  const stones = [
    [0, 10, 0, 5], [12, 18, 0, 5],
    [0, 3, 7, 12], [5, 14, 7, 12], [16, 19, 7, 12],
    [0, 7, 14, 18], [9, 18, 14, 18],
  ];
  for (let [x0, x1, y0, y1] of stones) {
    eartRect(g, x0, y0, x1 - x0 + 1, y1 - y0 + 1, 'S');
    eartRect(g, x0, y0, x1 - x0 + 1, 1, 's');
    if (x0 > 0) eartRect(g, x0, y0, 1, y1 - y0 + 1, 's');
    eartRect(g, x0, y1, x1 - x0 + 1, 1, 'D');
    if (x1 < 19) eartRect(g, x1, y0 + 1, 1, y1 - y0, 'D');
  }
  eartSet(g, 7, 3, 'c'); eartSet(g, 15, 16, 'c'); eartSet(g, 16, 16, 'c');
  return g;
}
function drawStoneBrick(x, y, cave) {
  let c = eartCached(cave ? "brickC" : "brickD", buildStoneBrick, cave ? BRICK_PAL_CAVE : BRICK_PAL_DAY);
  sartImage(c.img, x, y);
}

// ---------- 3. 星脈導管（20×20，管口＋管身） ----------
// 鋼藍色金屬管，中間有一道會呼吸發光的星脈（青色），管口是銅色厚環＋鉚釘（取代綠色水管）
const PIPE_PALS = [
  { K: "#0f1d2b", B: "#3c6e91", b: "#7fb3d5", w: "#c6e6f7", d: "#24445c", C: "#b8622b", c: "#efa15c", r: "#ffe2b8", V: "#3fb8c9", v: "#a8f4ff" },
  { K: "#0f1d2b", B: "#3c6e91", b: "#7fb3d5", w: "#c6e6f7", d: "#24445c", C: "#b8622b", c: "#efa15c", r: "#ffe2b8", V: "#5ee8f7", v: "#e6fdff" },
];
// W = 整根管子的寬度（像素格）：一格寬 20、兩格寬 40、三格以上用 60 的中段
function buildPipeBody(band, W = 20) {
  let g = eartGrid(W, 20);
  let mid = Math.floor(W / 2);
  eartRect(g, 1, 0, W - 2, 20, 'K');
  eartRect(g, 2, 0, W - 4, 20, 'B');
  eartRect(g, 3, 0, 2, 20, 'b');
  eartRect(g, 4, 0, 1, 20, 'w');
  eartRect(g, W - 5, 0, 3, 20, 'd');
  eartRect(g, mid + 1, 0, 1, 20, 'V');   // 星脈
  eartRect(g, mid, 0, 1, 20, 'v');
  if (band) {   // 每段管身中間一道銅箍
    eartRect(g, 1, 8, W - 2, 4, 'K');
    eartRect(g, 2, 9, W - 4, 2, 'C');
    eartRect(g, 2, 9, W - 4, 1, 'c');
    for (let x = 4; x < W - 4; x += 11) eartSet(g, x, 10, 'r');
    eartSet(g, W - 5, 10, 'r');
  }
  return g;
}
function buildPipeMouth(W = 20) {
  let g = buildPipeBody(false, W);
  eartRect(g, 0, 0, W, 9, 'K');
  eartRect(g, 1, 1, W - 2, 7, 'C');
  eartRect(g, 1, 1, W - 2, 1, 'c');
  eartRect(g, 1, 2, 2, 5, 'c');
  eartRect(g, W - 4, 2, 2, 5, 'd');
  eartRect(g, 1, 7, W - 2, 1, 'd');
  for (let x = 4; x < W - 4; x += 4) eartSet(g, x, 4, 'r');
  eartSet(g, W - 5, 4, 'r');
  eartRect(g, 3, 0, W - 6, 1, 'V');    // 管口上緣一圈星脈光
  return g;
}
// 從寬管子切出一格（20 欄）
function sliceGrid(g, x0) {
  let h = eartGrid(20, g.h);
  for (let y = 0; y < g.h; y++) for (let x = 0; x < 20; x++) h.c[y][x] = g.c[y][x0 + x];
  return h;
}
const PIPE_PIECES = { S: [20, 0], L: [40, 0], R: [40, 20], M: [60, 20] };
function buildPipePiece(part, piece) {
  let [W, x0] = PIPE_PIECES[piece] || PIPE_PIECES.S;
  let g = (part === "top") ? buildPipeMouth(W) : buildPipeBody(true, W);
  return W === 20 ? g : sliceGrid(g, x0);
}
// 同一列相鄰的同種水管格子拼成一根寬管：S 單格、L 左半、R 右半、M 中段
function getStarPipePiece(row, col, tile) {
  let line = levelMap[row];
  let left = col > 0 && line[col - 1] === tile, right = col + 1 < line.length && line[col + 1] === tile;
  return left && right ? "M" : left ? "R" : right ? "L" : "S";
}
// part: "top" 管口 / "body" 管身；flip=true 是天花板倒掛管；piece 見 getStarPipePiece
function drawStarPipe(x, y, part, frame, flip, piece = "S") {
  let f = (Math.floor(frame / 20) % 2 + 2) % 2;
  let key = (part === "top" ? "pipeT" : "pipeB") + piece + f;
  let c = eartCached(key, () => buildPipePiece(part, piece), PIPE_PALS[f]);
  if (!flip) { sartImage(c.img, x, y); return; }
  push(); translate(x, y + 40); scale(1, -1); sartImage(c.img, 0, 0); pop();
}
// 橫向導管（世界 1 的 H 管）：把直管轉 90 度、管口朝左；h 是這一欄要畫的高度（1 格或 2 格高＋上緣 6px）
function drawStarPipeH(x, y, h, isMouth, frame) {
  let f = (Math.floor(frame / 20) % 2 + 2) % 2;
  let key = (isMouth ? "pipeT" : "pipeB") + "S" + f;
  let c = eartCached(key, () => buildPipePiece(isMouth ? "top" : "body", "S"), PIPE_PALS[f]);
  push(); translate(x, y + h); rotate(-HALF_PI); sartImage(c.img, 0, 0, h, 40); pop();
}

// ---------- 4. 星火幣（12×14） ----------
// 金幣正面壓著一顆四角星火；旋轉用 4 張圖（正面／斜面／側面／邊緣）
const COIN_PAL = { K: "#5c3500", O: "#d98f2b", G: "#ffcd4d", g: "#fff3b0", S: "#fffbe6", e: "#b8741e" };
function buildCoin(stage) {
  let g = eartGrid(12, 14);
  const rx = [6, 4.6, 2.8, 1.2][stage];
  eartEllipse(g, 6, 7, rx, 7, 'O');
  if (stage < 3) eartEllipse(g, 6, 7, Math.max(0.8, rx - 1.2), 5.8, 'G');
  if (stage === 0) {
    eartRows(g, 2, 3, [
      "...SS...",
      "...gS...",
      "..gSSg..",
      "SSSSSSSS",
      "gSSSSSgg",
      "..gSSg..",
      "...gg...",
      "...gg...",
    ]);
    eartSet(g, 3, 2, 'g'); eartSet(g, 2, 3, 'g');
  } else if (stage === 1) {
    eartRows(g, 4, 4, ["..S.", ".SS.", "SSSS", "gSSg", ".Sg.", "..g."]);
  } else if (stage === 2) {
    eartRect(g, 6, 3, 1, 8, 'g');
  } else {
    eartRect(g, 5, 1, 2, 12, 'e');
  }
  eartOutline(g, 'K');
  return g;
}
// cx, cy 是中心；spin 是旋轉相位（1 = 轉一圈），用 |cos| 的寬度選 4 張圖之一
function drawStarCoin(cx, cy, spin) {
  let w = Math.abs(Math.cos(spin * Math.PI * 2));
  let stage = w > 0.8 ? 0 : w > 0.5 ? 1 : w > 0.22 ? 2 : 3;
  let c = eartCached("coin" + stage, () => buildCoin(stage), COIN_PAL);
  sartImage(c.img, cx - c.w / 2, cy - c.h / 2);
}

// ---------- 5. 星核開關（20×20，取代 1-4 斧頭） ----------
// 石座上浮著一顆被封住的星核，主角碰到就「恢復核心」（遊戲裡的文字已是 CORE RESTORED）
const CORE_PALS = [
  { K: "#1a1030", Y: "#ffcf4a", y: "#fff6cc", O: "#e07a1f", W: "#ffffff", T: "#5d5470", t: "#8a809e", u: "#3b3450", Q: "#9b5de5", q: "#d4b3ff" },
  { K: "#1a1030", Y: "#ffd966", y: "#ffffff", O: "#f08c2a", W: "#ffffff", T: "#5d5470", t: "#8a809e", u: "#3b3450", Q: "#c18cff", q: "#f1e4ff" },
];
function buildCoreGem() {
  let g = eartGrid(12, 12);
  eartRows(g, 1, 1, [
    "...KKKK...",
    "..KyyYYK..",
    ".KyWyYYOK.",
    "KyWyYYYOOK",
    "KyyYYYYOOK",
    "KYYYYYOOOK",
    "KYYYYOOOOK",
    ".KYYOOOOK.",
    "..KOOOOK..",
    "...KKKK...",
  ]);
  return g;
}
function buildCoreBase() {
  let g = eartGrid(20, 9);
  eartRows(g, 0, 0, [
    "........KK..........",
    ".......KtTK.........",
    ".......KtTK.........",
    ".....KKKtTKKK.......",
    "....KttttTTTTK......",
    "....KtQqtTTQuK......",
    "...KtttttTTTTuK.....",
    "..KtttTTTTTTuuuK....",
    "..KKKKKKKKKKKKKK....",
  ]);
  // 往右移 1 格讓石座置中
  let h = eartGrid(20, 9);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 19; x++) h.c[y][x + 1] = g.c[y][x];
  return h;
}
function drawStarCore(x, y, frame) {
  let f = (Math.floor(frame / 15) % 2 + 2) % 2;
  let base = eartCached("coreBase" + f, buildCoreBase, CORE_PALS[f]);
  sartImage(base.img, x, y + 22);
  let bob = Math.round(Math.sin(frame * 0.08) * 2);
  let gem = eartCached("coreGem" + f, buildCoreGem, CORE_PALS[f]);
  // 光暈
  push(); noStroke(); fill(255, 210, 90, f ? 70 : 40); ellipse(x + 20, y + 11 + bob, 34, 30); pop();
  sartImage(gem.img, x + 8, y - 1 + bob);
  // 兩顆繞行的星屑
  push(); noStroke(); fill(255, 246, 204);
  for (let k = 0; k < 2; k++) {
    let a = frame * 0.07 + k * Math.PI;
    let sx = x + 20 + Math.cos(a) * 15, sy = y + 11 + bob + Math.sin(a) * 5;
    rect(Math.round(sx) - 1, Math.round(sy) - 1, 3, 3);
  }
  pop();
}
