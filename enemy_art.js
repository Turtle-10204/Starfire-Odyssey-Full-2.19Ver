// =====================================================================
// enemy_art.js — 原創敵人外觀：星蝕軍團（原創化第三部分，總製作人 12/5 核准設計稿第二版）
//   蝕影小妖（取代 goomba）、晶殼甲蟲／飛翼晶甲蟲（取代 koopa / parakoopa）、
//   晶殼（取代 shell）、星海先鋒將領（取代 1-4 魔王外觀）、星蝕火球（魔王火球）
// 畫法：每個造型是一張小像素格（每格 2px），程式自動加外框，畫好的圖會快取起來重複使用。
// 只改外觀：碰撞範圍、行為、數值完全不變。
// entities.js / boss_castle.js 呼叫前都會先檢查函式是否存在；這個檔案沒載入時，自動退回原本的畫法。
//
// 換圖接口（之後由總製作人與 Gemini 提供精靈圖時使用）：
//   1. 在 assets.js 的 preload() 用 loadImage 載入透明背景 PNG（一列橫排、每格一樣寬、腳底對齊格子底部）
//   2. 呼叫 registerEnemySprite(種類, 圖片, { frames: 幀數, frameMs: 每幀毫秒, drawH: 顯示高度px })
//      種類：goomba、koopa、parakoopa、shell、boss、knight
//   註冊後該種類就改用圖片；沒註冊就用下面的程式畫法。
// =====================================================================

// 以左上角為準畫圖片：遊戲在 sketch.js 把 imageMode 全域設成 CENTER，這裡每次都明確切回 CORNER 再還原
function eartImage(img, x, y, w, h, sx, sy, sw, sh) {
  push();
  imageMode(CORNER);
  if (sx === undefined) image(img, x, y, w, h);
  else image(img, x, y, w, h, sx, sy, sw, sh);
  pop();
}

const ENEMY_SPRITES = {};
function registerEnemySprite(key, img, opts = {}) {
  if (!img || !img.width) return false;
  ENEMY_SPRITES[key] = { img, frames: Math.max(1, opts.frames || 1), frameMs: opts.frameMs || 140, drawH: opts.drawH || null };
  return true;
}
// 有註冊精靈圖就畫圖片並回傳 true；hitW/hitH 是碰撞範圍（圖片底部對齊碰撞範圍底部、水平置中）
function drawEnemySpriteIfAny(key, hitW, hitH, dir, frozen) {
  let sp = ENEMY_SPRITES[key];
  if (!sp) return false;
  let fw = sp.img.width / sp.frames, fh = sp.img.height;
  let idx = frozen ? 0 : Math.floor(millis() / sp.frameMs) % sp.frames;
  let dh = sp.drawH || hitH, dw = fw * dh / fh;
  push();
  scale(dir, 1);
  eartImage(sp.img, -dw / 2, hitH / 2 - dh, dw, dh, idx * fw, 0, fw, fh);
  pop();
  return true;
}

const EART_PX = 2;   // 一個像素格 = 2px

// ---------- 像素格工具 ----------
function eartGrid(w, h) {
  let g = { w, h, c: [] };
  for (let y = 0; y < h; y++) g.c.push(new Array(w).fill('.'));
  return g;
}
function eartSet(g, x, y, ch) { if (x >= 0 && y >= 0 && x < g.w && y < g.h) g.c[y][x] = ch; }
function eartRect(g, x, y, w, h, ch) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) eartSet(g, x + i, y + j, ch); }
function eartRows(g, x0, y0, rows) {   // 用字串列直接畫（'.' 代表不畫）
  rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] !== '.') eartSet(g, x0 + i, y0 + j, row[i]); });
}
function eartEllipse(g, cx, cy, rx, ry, ch) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      let dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) eartSet(g, x, y, ch);
    }
}
// 自動外框：任何透明格只要上下左右有顏色，就畫成外框色
function eartOutline(g, ch = 'K', skip = '') {
  let add = [];
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    if (g.c[y][x] !== '.') continue;
    let n = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
      let v = (g.c[y + dy] || [])[x + dx];
      return v && v !== '.' && v !== ch && !skip.includes(v);
    });
    if (n) add.push([x, y]);
  }
  for (let [x, y] of add) g.c[y][x] = ch;
  return g;
}
// 畫出像素格：同一列連續同色合併成一個 rect
function eartDraw(g, pal, x0, y0, s = EART_PX) {
  noStroke();
  for (let y = 0; y < g.h; y++) {
    let row = g.c[y], x = 0;
    while (x < g.w) {
      let ch = row[x];
      if (ch === '.' || pal[ch] === undefined || pal[ch] === null) { x++; continue; }
      let x1 = x; while (x1 < g.w && row[x1] === ch) x1++;
      fill(pal[ch]);
      rect(x0 + x * s, y0 + y * s, (x1 - x) * s + 0.5, s + 0.5);
      x = x1;
    }
  }
}
// 快取：同一個造型＋配色只算一次，之後用 image() 畫
const _eartCache = {};
function eartCached(key, build, pal, s = EART_PX) {
  let c = _eartCache[key];
  if (!c) {
    let g = build();
    let pg = createGraphics(g.w * s, g.h * s);
    pg.pixelDensity(1); pg.noSmooth();
    pg.push(); pg.noStroke();
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
      let ch = g.c[y][x]; if (ch === '.' || !pal[ch]) continue;
      pg.fill(pal[ch]); pg.rect(x * s, y * s, s, s);
    }
    pg.pop();
    c = _eartCache[key] = { img: pg, w: g.w * s, h: g.h * s };
  }
  return c;
}

// =====================================================================
// 1. 蝕影小妖（30×30，取代 goomba）
//    戴著破舊兜帽的小影子，帽尖頂著一顆星蝕結晶，兜帽裡只看得到兩隻琥珀色眼睛
// =====================================================================
const IMP_PAL = {
  K: "#160f2b", H: "#3e2d72", h: "#6a52b8", S: "#0b0716",
  E: "#ffb347", e: "#fff4cf", C: "#b583ff", c: "#f1e4ff", F: "#241a3a", f: "#3a2d59"
};
function buildImp(blink, step) {
  let g = eartGrid(15, 15);
  eartRows(g, 0, 0, [
    "......C........",
    "......c........",
    ".....HhH.......",
    "....HhhHH......",
    "...HhHHHHH.....",
    "...HSSSSSHH....",
    "..HSSSSSSSHH...",
    "..HSSSSSSSSH...",
    "..HHSSSSSSHHH..",
    ".HhHHHHHHHHHH..",
    ".HhHHHHHHHHhH..",
    ".HHhHHHHHHHHH..",
    ".HH.HHH.HH.HH..",
  ]);
  // 眼睛（眨眼時只剩一條線）
  if (blink) { eartRect(g, 4, 7, 2, 1, 'E'); eartRect(g, 8, 7, 2, 1, 'E'); }
  else { eartRows(g, 4, 6, ["eE..eE", "EE..EE"]); }
  // 小腳：走路兩幀左右交替
  let lf = step ? 3 : 4, rf = step ? 9 : 8;
  eartRows(g, lf, 13, ["FF", "ff"]);
  eartRows(g, rf, 13, ["FF", "ff"]);
  return eartOutline(g, 'K');
}
function drawShadeImp(en, isStunned) {
  if (drawEnemySpriteIfAny("goomba", en.w || 30, en.h || 30, en.vx >= 0 ? 1 : -1, isStunned)) return;
  let t = frameCount;
  let blink = isStunned || (t % 180) < 8;
  let step = !isStunned && Math.floor(t / 8) % 2 === 1;
  let bob = (!isStunned && step) ? -1 : 0;
  let dir = en.vx >= 0 ? 1 : -1;
  let c = eartCached(`imp_${blink}_${step}`, () => buildImp(blink, step), IMP_PAL);
  push();
  scale(dir, 1);
  // 結晶微光
  noStroke(); fill(181, 131, 255, 60 + 40 * sin(t * 0.08));
  ellipse(-2, -14, 9, 9);
  eartImage(c.img, -15, -15 + bob, c.w, c.h);
  pop();
}

// =====================================================================
// 2. 晶殼甲蟲（30×38，取代 koopa）／飛翼晶甲蟲（取代 parakoopa）
//    背著多面晶體外殼的獨角甲蟲：一般款青綠晶體、飛翼款緋紅晶體（沿用原本的顏色分辨）
// =====================================================================
const BEETLE_PAL = {
  K: "#0e1a22", C: "#2ec4b6", c: "#b9fff6", d: "#167a73",
  B: "#26323e", b: "#40546a", E: "#ffd166", L: "#1a242e"
};
const BEETLE_RED_PAL = Object.assign({}, BEETLE_PAL, { C: "#e63946", c: "#ffc4c8", d: "#8e1c26" });
function buildBeetle(step) {
  let g = eartGrid(16, 19);
  eartRows(g, 0, 0, [
    "...............c",
    "..............cC",
    ".............cC.",
    "....ccC......Cd.",
    "...cCCcCC...Cd..",
    "..cCCCCcCd..Cd..",
    ".cCCCCCCcCdBBB..",
    ".CcCCCCCCcdBBbB.",
    "CCCcCCCCCCdBBEB.",
    "CCCCcCCCCCdBBBB.",
    "dCCCCcCCCddBbBB.",
    "dCCCCCcCddBBBB..",
    "ddCCCCCdddBBB...",
    ".ddddddddBBB....",
    ".BBBBBBBBBB.....",
    "..bbbbbbbb......",
  ]);
  // 三隻腳（兩幀交替）
  let legs = step ? [2, 6, 9] : [3, 5, 10];
  for (let i = 0; i < legs.length; i++) {
    let x = legs[i];
    eartSet(g, x, 16, 'L'); eartSet(g, x + (i % 2 ? 1 : -1), 17, 'L');
  }
  return eartOutline(g, 'K');
}
function drawCrystalBeetle(en, isStunned) {
  let winged = en.type === "parakoopa";
  if (drawEnemySpriteIfAny(winged ? "parakoopa" : "koopa", en.w || 30, en.h || 38, en.vx >= 0 ? 1 : -1, isStunned)) return;
  let t = frameCount;
  let step = !isStunned && Math.floor(t / 8) % 2 === 1;
  let dir = en.vx >= 0 ? 1 : -1;
  let pal = winged ? BEETLE_RED_PAL : BEETLE_PAL;
  let c = eartCached(`beetle_${winged}_${step}`, () => buildBeetle(step), pal);
  push();
  scale(dir, 1);
  if (winged) {
    // 半透明翅膀：甲蟲本來就會飛，拍動很快
    let flap = isStunned ? 0 : sin(t * 0.9) * 0.5 + 0.5;
    noStroke();
    fill(255, 220, 225, 120);
    push(); translate(-4, -12); rotate(-0.5 - flap * 0.9); ellipse(0, -9, 10, 20); pop();
    fill(255, 255, 255, 150);
    push(); translate(0, -12); rotate(-0.2 - flap * 0.8); ellipse(0, -8, 8, 17); pop();
  }
  eartImage(c.img, -16, -19, c.w, c.h);
  pop();
}

// =====================================================================
// 3. 晶殼（取代 shell）：滑行時晶面反光會轉動
// =====================================================================
function buildShell(phase) {
  let g = eartGrid(15, 11);
  eartRows(g, 0, 0, [
    "....CCCCCC.....",
    "...CCCCCCCC....",
    "..CCCCCCCCCC...",
    ".CCCCCCCCCCCC..",
    ".CCCCCCCCCCCC..",
    "CCCCCCCCCCCCCC.",
    "CCCCCCCCCCCCCC.",
    "dCCCCCCCCCCCCd.",
    "dddddddddddddd.",
    ".BBBBBBBBBBBB..",
  ]);
  // 晶面：斜線亮面，依 phase 平移
  for (let k = 0; k < 3; k++) {
    let x0 = ((phase + k * 5) % 15) - 4;
    for (let j = 0; j < 8; j++) {
      let x = x0 + j, y = 7 - j;
      if (g.c[y] && g.c[y][x] === 'C') g.c[y][x] = 'c';
    }
  }
  return eartOutline(g, 'K');
}
function drawCrystalShell(en) {
  let moving = !!en.shellMoving;
  if (drawEnemySpriteIfAny("shell", en.w || 30, en.h || 26, 1, !moving)) return;
  let phase = moving ? Math.floor(frameCount / 2) % 15 : 4;
  let c = eartCached(`shell_${phase}`, () => buildShell(phase), BEETLE_PAL);
  push();
  eartImage(c.img, -15, -9, c.w, c.h);
  if (moving && frameCount % 6 < 3) {
    // 亮點位置用確定性計算（每 6 幀換一個位置），不呼叫 random()，避免動到遊戲共用的隨機數序列
    let k = Math.floor(frameCount / 6) + Math.floor((en.x || 0) / 7);
    let sx = (((k * 37) % 17) + 17) % 17 - 8;       // -8 ～ 8
    let sy = (((k * 53) % 7) + 7) % 7;              // 0 ～ 6
    noStroke(); fill(185, 255, 246, 200); rect(-2 + sx, -8 + sy, 2, 2);
  }
  pop();
}

// =====================================================================
// 4. 星海先鋒將領（64×84，取代 1-4 魔王外觀；面向左）
//    靛藍重甲＋星空披風，頭頂星蝕結晶王冠，面罩只露出一條發光細縫，
//    胸口嵌著被奪走的星火核心碎片（打倒時「CORE RESTORED!」就是把它奪回）
// =====================================================================
function buildCommander() {
  let g = eartGrid(34, 44);
  // 星空披風（身體後方，右側）
  eartRows(g, 17, 11, [
    "..NNNNNNNNNN.....",
    ".NNNNNNNNNNNN....",
    ".NNNNNNNNNNNNN...",
    ".NNNNNNNNNNNNNN..",
    ".NNNNNNNNNNNNNN..",
    "NNNNNNNNNNNNNNNN.",
  ]);
  eartRect(g, 17, 17, 16, 14, 'N');
  [[20, 14], [26, 13], [29, 18], [23, 21], [31, 25], [19, 28], [27, 29]].forEach(([x, y]) => eartSet(g, x, y, '*'));
  eartSet(g, 28, 22, '+'); eartSet(g, 22, 27, '+');
  // 王冠結晶
  eartRows(g, 9, 0, [
    "..C....C....C..",
    "..Cc..CcC..cC..",
    ".CCc..CCC..cCC.",
    ".CCCcCCCCCcCCC.",
    "..gggggggggggg.",
  ]);
  // 頭盔
  eartRows(g, 8, 5, [
    "..AAAAAAAAAAAA..",
    ".AaaAAAAAAAAAAA.",
    ".AaAAAAAAAAAAAA.",
    "AAVVVVVVVVVAAAAA",
    "AAVEVVEVVEVAAAAA",
    "AAAAAAAAAAAAAAA.",
    ".AAAaAAAAAAAAA..",
    "..AAAAAAAAAAA...",
  ]);
  // 肩甲（左右）＋結晶尖刺
  eartRows(g, 2, 12, [
    "...C...............C..",
    "..CcAAAA.......AAAAcC.",
    ".AAAAaaAA.....AAaaAAAA",
    "AAaaAAAAAAAAAAAAAAAAAA",
    "AAAAAAAAAAAAAAAAAAAAAA",
    ".AAAAAAAAAAAAAAAAAAAA.",
  ]);
  // 胸甲＋星火核心碎片
  eartRect(g, 7, 18, 14, 10, 'A');
  eartRect(g, 8, 18, 2, 9, 'a');
  eartRows(g, 11, 19, [
    "..o..",
    ".oOo.",
    "oOWOo",
    ".oOo.",
    "..o..",
  ]);
  // 前臂與拳套（左側，面向玩家）
  eartRect(g, 2, 18, 5, 8, 'A');
  eartRect(g, 3, 18, 1, 7, 'a');
  eartRect(g, 1, 26, 7, 5, 'G');
  eartRect(g, 2, 26, 2, 1, 'a');
  // 腰帶
  eartRect(g, 7, 28, 14, 2, 'g');
  eartRect(g, 13, 28, 3, 2, 'o');
  // 腰部連接底盤
  eartRect(g, 7, 30, 14, 1, 'A');
  return eartOutline(g, 'K', '');
}
// 下半身：履帶底盤。phase 由魔王的 x 座標算出，所以移動時履帶自然捲動、停下就停住，方向也自動正確
function buildTread(phase) {
  let g = eartGrid(34, 12);
  eartRect(g, 3, 0, 28, 2, 'A'); eartRect(g, 4, 0, 26, 1, 'a');
  eartRect(g, 13, 0, 8, 1, 'g');
  eartRect(g, 4, 2, 26, 9, 'T');
  eartEllipse(g, 4.5, 6.5, 4, 4.5, 'T'); eartEllipse(g, 29.5, 6.5, 4, 4.5, 'T');
  for (let x = 1; x < 33; x++) if ((x + phase) % 3 === 0) {
    for (let y of [2, 10]) if (g.c[y][x] === 'T') g.c[y][x] = 'l';
  }
  for (let cx of [5, 11, 17, 23, 29]) {
    eartEllipse(g, cx + 0.5, 6.5, 2.6, 2.6, 'R');
    eartSet(g, cx, 6, 'h');
    let sp = [[0, -2], [2, 0], [0, 2]][phase % 3];   // 輪輻跟著轉
    eartSet(g, cx + sp[0], 6 + sp[1], 'w');
  }
  return eartOutline(g, 'K');
}
const _treadCache = {};
let _commanderGrid = null;
function commanderPalette(rageMix, flashing) {
  let L = (a, b) => rageMix > 0 ? lerpColor(color(a), color(b), rageMix) : color(a);
  if (flashing) return { R: "#ffffff", T: "#ffffff", l: "#ffffff", h: "#ffffff", w: "#ffffff", K: "#ffffff", A: "#ffffff", a: "#ffffff", G: "#ffffff", g: "#ffffff", C: "#ffffff", c: "#ffffff", V: "#ffffff", E: "#ffffff", N: "#ffffff", "*": "#ffffff", "+": "#ffffff", o: "#ffffff", O: "#ffffff", W: "#ffffff" };
  return {
    K: color("#0c0a1c"),
    A: L("#2b3266", "#6e1420"), a: L("#4d5aa6", "#b8323f"),
    G: L("#1c2148", "#4a0d16"), g: L("#c9a54a", "#e0a03a"),
    C: L("#a77bff", "#ff5a6e"), c: L("#efe2ff", "#ffd1d6"),
    V: L("#20e3ff", "#ff3b30"), E: color("#ffffff"),
    N: L("#141a3d", "#2a0a14"), "*": color("#cfd8ff"), "+": color("#ffe9a8"),
    o: color("#ff9a2e"), O: color("#ffd166"), W: color("#fffbe8"),
    T: L("#23263a", "#331216"), l: L("#646a86", "#8a4048"), R: L("#474e70", "#7a2a33"), h: L("#c9a54a", "#e0a03a"), w: L("#9aa3c8", "#e08a92")
  };
}
// boss 物件沿用原本欄位：x, y, raged, falling, flashTimer；rageMix 由呼叫端算好傳入（0～1）
function drawVanguardCommander(boss, rageMix) {
  let flashing = boss.flashTimer > 0;
  if (ENEMY_SPRITES.boss) {
    // 精靈圖版：暴怒用紅色濾色、被打中閃白（不另外畫圖）
    push();
    if (flashing) tint(255, 255, 255, 140);
    else if (rageMix > 0) tint(255, 255 - 150 * rageMix, 255 - 150 * rageMix);
    drawEnemySpriteIfAny("boss", boss.w || 64, boss.h || 84, 1, false);
    pop();
    return;
  }
  if (!_commanderGrid) _commanderGrid = buildCommander();
  let pal = commanderPalette(rageMix, flashing);
  // 核心碎片脈動光
  noStroke();
  let pulse = 0.5 + 0.5 * sin(frameCount * 0.12);
  fill(255, 170, 60, 50 + 50 * pulse);
  ellipse(-3, -4, 22 + pulse * 6, 22 + pulse * 6);
  // 34×44 格 × 2px = 68×88，對齊原本 64×84 的範圍
  eartDraw(_commanderGrid, pal, -34, -46);
  // 履帶底盤（第 31 格列開始）
  let phase = ((Math.floor((boss.x || 0) / 3) % 3) + 3) % 3;
  if (!_treadCache[phase]) _treadCache[phase] = buildTread(phase);
  eartDraw(_treadCache[phase], pal, -34, -46 + 31 * EART_PX);
  // 跳躍時：底盤下方噴射火焰
  if (boss.vy && boss.vy !== 0 && !boss.falling) {
    noStroke();
    for (let jx of [-20, 0, 20]) {
      let fl = 6 + (frameCount % 4) * 2;
      fill(167, 123, 255, 180); rect(jx - 5, 40, 10, fl + 4);
      fill(255, 154, 46); rect(jx - 3, 40, 6, fl);
      fill(255, 243, 196); rect(jx - 1, 40, 2, fl - 3);
    }
  }
}

// =====================================================================
// 5. 星蝕火球（魔王火球，34×18）：外圈紫色星蝕火焰、中心是被奪走的星火
// =====================================================================
function drawCommanderOrb(bf) {
  push();
  translate(bf.x, bf.y);
  noStroke();
  let w = sin(frameCount * 0.6) * 2;
  fill(120, 60, 220, 110); ellipse(4, 0, 38 + w, 20);
  fill("#8b5cf6"); ellipse(2, 0, 30, 15);
  fill("#ff9a2e"); ellipse(-3, 0, 20, 11);
  fill("#fff3c4"); ellipse(-7, 0, 9, 6);
  fill(200, 170, 255, 200);
  rect(10 + (frameCount % 4) * 2, -5, 2, 2); rect(13 - (frameCount % 3) * 2, 4, 2, 2);
  pop();
}

// =====================================================================
// 6. 黑曜石騎士第二版（64×84 重裝騎士，總製作人 12/6 核准設計稿）
//    帶角大頭盔＋發光面罩、層疊肩甲、胸甲黑曜石裂紋、腰帶寶石、裙甲、護脛、破損披風、背上大劍、星蝕紋章塔盾
//    姿勢：normal、step、guard（舉盾防頭）、windup（舉盾）、charge（衝刺）、breath（喘息跪地）
//    第二階段裂紋由紫轉熔紅。由 miniboss_knight.js 的 drawObsidianKnight 呼叫（原點 = 碰撞範圍中心，面向右）
// =====================================================================
const KN2_PAL_BASE = {
  K: "#07060c", A: "#2c2836", a: "#4c465c", d: "#17141f",
  P: "#b06cff", p: "#6a3db3", V: "#efd2ff",
  C: "#3d3550", c: "#9a86c4",
  N: "#3b1c52", n: "#22102f",
  S: "#1f1b29", s: "#5c5470", E: "#c084ff", e: "#5e3896",
  M: "#a4abc2", m: "#5d6378", g: "#b8923a", L: "#120f19"
};
// 第二階段：裂紋從紫色變成熔紅
const KN2_PAL_RAGE = Object.assign({}, KN2_PAL_BASE, { P: "#ff5a3c", p: "#b8321e", V: "#ffd0b8", E: "#ff7a4a", e: "#a0301c", c: "#e08a7a" });

// pose: normal | step | guard（舉盾防頭）| windup（舉盾準備砸地）| breath（喘息跪地）| charge（衝刺）
function buildKnight2(pose) {
  let g = eartGrid(32, 42);
  let low = (pose === "breath") ? 4 : 0;            // 喘息時整個人往下沉
  let lean = (pose === "charge") ? 2 : 0;           // 衝刺時往前傾
  const R = (x, y, w, h, ch) => eartRect(g, x + lean, y + low, w, h, ch);
  const ROWS = (x, y, rows) => eartRows(g, x + lean, y + low, rows);

  // ---- 破損披風（身體後方，左側）----
  for (let y = 13; y < 38; y++) {
    let w = 5 + Math.floor((y - 13) / 5);
    for (let x = 0; x < w; x++) {
      let xx = 9 - x - Math.floor((y - 13) / 6);
      if (y > 33 && (xx + y) % 3 === 0) continue;   // 破損的下襬
      eartSet(g, xx, y + low, (x === 0 || (y + x) % 7 === 0) ? 'n' : 'N');
    }
  }
  // ---- 背上的大劍（劍柄從左肩後露出）----
  if (pose !== "breath") {
    R(6, 2, 2, 11, 'M'); R(7, 2, 1, 11, 'm');
    R(4, 11, 6, 1, 'g'); R(6, 0, 2, 2, 'g');
  }
  // ---- 頭盔：帶角的大頭盔＋發光面罩 ----
  let hy = (pose === "guard" || pose === "windup") ? 5 : 1;   // 舉盾時頭壓低
  // 向外上方彎的長角
  [[10, 2, 'C'], [9, 1, 'C'], [8, 0, 'C'], [8, -1, 'C'], [7, -2, 'c'], [11, 2, 'C'],
   [21, 2, 'C'], [22, 1, 'C'], [23, 0, 'C'], [23, -1, 'C'], [24, -2, 'c'], [20, 2, 'C']].forEach(([x, y, ch]) => eartSet(g, x + lean, hy + 2 + y + low, ch));
  ROWS(10, hy, [
    "............",
    "............",
    "..cAAAAAAc..",
    "..AaaAAAAAA.",
    "..AaAAAAAAAA",
    "..AAVVVVVVAA",
    "..AAAPAAPAAA",
    "..AAAAAAAAA.",
    "...dAAAAAd..",
  ]);
  // ---- 肩甲（層疊）----
  ROWS(7, hy + 8, [
    "..AAAAA......AAAA...",
    ".AaaaAAA....AaaAAA..",
    "AAAAAAAAAAAAAAAAAAA.",
    "dAAaAAAAAAAAAAAaAAd.",
    ".ddAAAAAAAAAAAAAdd..",
  ]);
  // ---- 胸甲＋黑曜石裂紋 ----
  R(9, hy + 13, 13, 11, 'A');
  R(10, hy + 13, 2, 10, 'a');
  ROWS(12, hy + 14, [
    "..P......",
    "..pP.....",
    "...pP..P.",
    "....pPP..",
    ".....p...",
    "....Pp...",
    "...P.....",
  ]);
  R(9, hy + 24, 13, 2, 'g');          // 腰帶
  R(14, hy + 24, 3, 2, 'E');          // 腰帶上的星蝕寶石
  // ---- 裙甲 ----
  ROWS(8, hy + 26, [
    "AAAAAAAAAAAAAAA",
    "AaAAAAaAAAAAaAA",
    "dAAAAdAAAAAdAAd",
  ]);
  // ---- 腿與護脛（breath 時跪下）----
  if (pose === "breath") {
    R(9, 33, 6, 4, 'A'); R(16, 34, 6, 3, 'A');
    R(8, 37, 9, 3, 'L'); R(16, 37, 9, 3, 'L');
  } else {
    let st = (pose === "step") ? 1 : 0;
    R(10 - st, 29 + hy - 1, 5, 9, 'A'); R(17 + st, 29 + hy - 1, 5, 9, 'A');
    R(11 - st, 29 + hy - 1, 1, 8, 'a'); R(18 + st, 29 + hy - 1, 1, 8, 'a');
    R(9 - st, 38, 7, 3, 'L'); R(16 + st, 38, 7, 3, 'L');
    R(9 - st, 38, 7, 1, 'd'); R(16 + st, 38, 7, 1, 'd');
  }
  // ---- 塔盾 ----
  const shieldV = (x0, y0) => {     // 直立塔盾 10×28，盾面有星蝕紋章
    eartRect(g, x0, y0, 10, 28, 'S');
    eartRect(g, x0, y0, 10, 1, 's'); eartRect(g, x0, y0 + 27, 10, 1, 's');
    eartRect(g, x0, y0, 1, 28, 's'); eartRect(g, x0 + 9, y0, 1, 28, 's');
    eartRows(g, x0 + 2, y0 + 8, [
      "..EE..",
      ".EeeE.",
      "EeEEeE",
      "EeEEeE",
      ".EeeE.",
      "..EE..",
      "..e...",
      "..E...",
      "..e...",
    ]);
    eartRect(g, x0 + 4, y0 + 2, 2, 4, 'e'); eartRect(g, x0 + 4, y0 + 21, 2, 4, 'e');
  };
  const shieldH = (x0, y0) => {     // 橫舉在頭頂 28×8
    eartRect(g, x0, y0, 28, 8, 'S');
    eartRect(g, x0, y0, 28, 1, 's'); eartRect(g, x0, y0 + 7, 28, 1, 's');
    eartRect(g, x0, y0, 1, 8, 's'); eartRect(g, x0 + 27, y0, 1, 8, 's');
    eartRows(g, x0 + 10, y0 + 2, ["..EEEE..", ".EeEEeE.", "..EEEE.."]);
    eartRect(g, x0 + 3, y0 + 3, 4, 2, 'e'); eartRect(g, x0 + 21, y0 + 3, 4, 2, 'e');
  };
  if (pose === "guard") {
    shieldH(3, 0);
    R(19, 4, 3, 10, 'A');                 // 舉盾的手臂
  } else if (pose === "windup") {
    shieldH(5, 0);
    R(19, 3, 3, 11, 'A');
  } else if (pose === "breath") {
    shieldV(21, 14);                       // 盾插在地上，人靠著喘氣
  } else {
    shieldV(21 + lean, 11 + low);
    R(19, hy + 15, 3, 8, 'A');             // 持盾手臂
  }
  return eartOutline(g, 'K');
}

const _kn2Cache = {};
// opts: { pose, rage(bool), flash(bool) }
function drawKnight2(opts) {
  if (ENEMY_SPRITES.knight) {   // 換圖接口：註冊 "knight" 精靈圖後改畫圖片（暴怒紅色濾色、被打中閃白）
    push();
    if (opts.flash) tint(255, 255, 255, 140); else if (opts.rage) tint(255, 150, 130);
    drawEnemySpriteIfAny("knight", 64, 84, 1, opts.pose === "breath");
    pop();
    return;
  }
  let pose = opts.pose || "normal";
  let pal = opts.flash ? Object.fromEntries(Object.keys(KN2_PAL_BASE).map(k => [k, "#ffffff"])) : (opts.rage ? KN2_PAL_RAGE : KN2_PAL_BASE);
  let key = pose + (opts.rage ? "_r" : "") + (opts.flash ? "_f" : "");
  if (!_kn2Cache[key]) _kn2Cache[key] = eartCached("kn2_" + key, () => buildKnight2(pose), pal);
  let c = _kn2Cache[key];
  // 裂紋微光（第二階段更亮）
  noStroke();
  let pulse = 0.5 + 0.5 * Math.sin(frameCount * (opts.rage ? 0.25 : 0.1));
  if (opts.rage) fill(255, 90, 60, 40 + 50 * pulse); else fill(176, 108, 255, 25 + 35 * pulse);
  ellipse(2, -8, 46, 56);
  eartImage(c.img, -32, -42, c.w, c.h);
  // 喘息時頭頂冒白煙（位置用 frameCount 計算，不用 random）
  if (pose === "breath") {
    for (let i = 0; i < 4; i++) {
      let t = ((frameCount * 0.6 + i * 25) % 100) / 100;
      fill(235, 235, 245, 180 * (1 - t));
      ellipse(-2 + Math.sin(i * 2.1 + t * 4) * 6, -30 - t * 26, 8 + t * 12, 8 + t * 12);
    }
  }
}

