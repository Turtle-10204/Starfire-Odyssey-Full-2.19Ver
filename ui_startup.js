// =====================================================================
// ui_startup.js — 啟動流程（排程第 3 步，介面層）
// ---------------------------------------------------------------------
// 流程：INTRO_ANIM（故事可跳過 → 標題 logo 動畫）→ TITLE_DEMO（簡化版自動演示）
//       → DEVICE_SELECT（原有）→ SAVE_SELECT（三格存檔）→ WORLD_MAP
//
// 掛載點（其他檔案各只有一行）：
//   state.js       gameState 初始值改為 "INTRO_ANIM"
//   sketch.js      draw() 開頭呼叫 drawStartupScreens()
//   input.js       handlePointerTap() 呼叫 handleStartupPointer()；keyPressed() 呼叫 handleStartupKey()；
//                  裝置選擇完成後呼叫 enterSaveSelectScreen()（原本直接進大地圖）
//
// 存檔操作全部透過 save_system.js 的公開介面：
//   listSaveSlots()、startSessionFromSlot()、startNewGameInSlot()、startNoSaveSession()、deleteSaveSlot()
// =====================================================================

const STARTUP_GAME_TITLE = "STARFIRE ODYSSEY";

// 開場故事文案（2026-12-05 總製作人定稿）：每個元素是一幕，直接替換即可，幕數不限。
// 玩家點擊／空白鍵／Enter／→ 換下一幕；右上「跳過 ▶▶」或 Esc 直接跳過全部故事。
const INTRO_STORY_PAGES = [
  "自稱「星海統治者」的侵略軍襲擊邊境小鎮，擊碎了維持世界平衡的「星火核心」。",
  "黑髮少女艾莉亞在逃亡中闖入禁忌山洞，握緊奶奶留下的星火項鍊祈禱，開啟了時間靜止的古代祭壇密室。",
  "依循古書指引，艾莉亞畫下魔法陣並詠唱誓言，喚醒了百年前祖先預言的星火之力。",
  "黑髮化為橘金漸層長髮，身披古代星火祭司服、手持星火燈籠的少女推開石門，踏上奪回星火碎片的旅程。",
  "在沙漠深處，她將與追查星火真相的遺跡少年「萊昂」相遇，兩人誓言擊敗星海侵略者、讓世界重現光明！"
];
// 12/8：開新遊戲改播序章（prologue.js），開機時不再播這五幕（內容先保留，序章測試通過後再整理）
const INTRO_STORY_ON_LAUNCH = false;
const INTRO_PAGE_FADE_MS = 450;     // 每一幕淡入時間
const INTRO_LOGO_MS = 3800;         // 標題 logo 動畫長度（12/6：星火匯聚 → 浴火重生）
const INTRO_GATHER_END = 0.34;      // 0～34%：星火螺旋匯聚到中心
const INTRO_REVEAL_END = 0.62;      // 34～62%：點燃，logo 由中心往外擴散顯現，邊緣一圈火焰
const TITLE_DROP_MS = 1300;         // 標題畫面：logo 從上方掉下、彈力球般彈跳
const TITLE_TEXT_RISE_MS = 550;     // logo 彈完後，提示文字從下方浮起
const TITLE_DEMO_SCROLL_SPEED = 1.6; // 標題演示鏡頭每幀移動的世界座標像素

let startupState = {
  introPhase: INTRO_STORY_ON_LAUNCH ? "STORY" : "LOGO",   // "STORY" | "LOGO"
  phaseStart: 0,
  storyPage: 0,          // 目前顯示第幾幕（0 起算）
  pageStart: 0,
  demoReady: false,
  demoCamX: 0,
  demoFadeStart: 0,
  saveSlots: [],
  selectedSlot: 0,       // 0～2（鍵盤選擇用）
  dialog: null,          // { title, lines, buttons:[{label, action, kind}], selected }
  showHelp: false,
  toast: null,           // { text, until }
  stars: null
};

function isStartupState() {
  return gameState === "INTRO_ANIM" || gameState === "TITLE_DEMO" || gameState === "SAVE_SELECT";
}

// ---------------------------------------------------------------------
// 共用繪圖工具
// ---------------------------------------------------------------------
function measureColorfulLogo(str, size) {
  push();
  textFont("Arial Black, Impact, sans-serif");
  textStyle(BOLD);
  textSize(size);
  let w = 0;
  for (let ch of str) w += (ch === ' ') ? size * 0.35 : textWidth(ch) + 2;
  pop();
  return w;
}

// 新 logo 圖片（兩行：STARFIRE／ODYSSEY）。maxH = 圖片高度；沒給就用 size × 2.6。
// 寬度最多佔畫面 86%。圖片沒載入時退回原本的彩色文字（size 是文字大小）。
const GAME_LOGO_H_PER_SIZE = 2.6;
function drawCenteredGameLogo(cx, cy, size, maxH) {
  if (typeof gameLogoReady !== "undefined" && gameLogoReady && gameLogoImg && gameLogoImg.width > 0) {
    let h = maxH || size * GAME_LOGO_H_PER_SIZE;
    let w = h * gameLogoImg.width / gameLogoImg.height;
    if (w > width * 0.86) { w = width * 0.86; h = w * gameLogoImg.height / gameLogoImg.width; }
    push();
    imageMode(CENTER);
    image(gameLogoImg, cx, cy, w, h);
    pop();
    return;
  }
  let w = measureColorfulLogo(STARTUP_GAME_TITLE, size);
  drawColorfulWorldLogo(STARTUP_GAME_TITLE, cx - w / 2, cy, size);
}

function fitLogoSize(maxSize) {
  let size = maxSize;
  while (size > 16 && measureColorfulLogo(STARTUP_GAME_TITLE, size) > width * 0.86) size -= 2;
  return size;
}

function ensureStartupStars() {
  if (startupState.stars) return;
  startupState.stars = [];
  for (let i = 0; i < 90; i++) {
    startupState.stars.push({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2.2, p: Math.random() * TWO_PI });
  }
}

function drawStarField(alphaScale = 1) {
  ensureStartupStars();
  noStroke();
  for (let s of startupState.stars) {
    let a = (150 + sin(frameCount * 0.05 + s.p) * 100) * alphaScale;
    fill(255, 236, 170, a);
    circle(s.x * width, s.y * height, s.r * 2);
  }
}

function startupButton(rect, label, opts = {}) {
  push();
  let hover = mouseX >= rect.x && mouseX <= rect.x + rect.w && mouseY >= rect.y && mouseY <= rect.y + rect.h;
  let base = opts.kind === "danger" ? "#C0392B" : (opts.kind === "primary" ? "#2E86DE" : "#2C3E5C");
  if (opts.disabled) base = "#3A4357";
  fill(base);
  stroke(opts.focused ? "#FFD166" : (hover ? "#9FB3D1" : "#43536F"));
  strokeWeight(opts.focused ? 3 : 1.5);
  rect_(rect.x, rect.y, rect.w, rect.h, 10);
  noStroke();
  fill(opts.disabled ? "#8A94A7" : "#FFFFFF");
  textFont("sans-serif");
  textStyle(BOLD);
  textAlign(CENTER, CENTER);
  textSize(opts.size || min(18, rect.h * 0.42));
  text(label, rect.x + rect.w / 2, rect.y + rect.h / 2);
  pop();
}

// p5 的 rect 與參數名稱 rect 衝突，包一層避免混淆
function rect_(x, y, w, h, r) { rect(x, y, w, h, r); }

function inRectXY(px, py, r) {
  return r && px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

function showStartupToast(text, ms = 2200) {
  startupState.toast = { text, until: millis() + ms };
}

function drawStartupToast() {
  let t = startupState.toast;
  if (!t) return;
  if (millis() > t.until) { startupState.toast = null; return; }
  push();
  textFont("sans-serif");
  textStyle(BOLD);
  textSize(min(17, width * 0.04));
  let w = min(width * 0.9, textWidth(t.text) + 40);
  let h = 44;
  let x = width / 2 - w / 2, y = height - h - 24;
  fill(15, 20, 32, 235);
  stroke("#FFD166");
  strokeWeight(1.5);
  rect_(x, y, w, h, 12);
  noStroke();
  fill("#FFF4D6");
  textAlign(CENTER, CENTER);
  text(t.text, width / 2, y + h / 2);
  pop();
}

// ---------------------------------------------------------------------
// INTRO_ANIM：故事（可跳過）→ 標題 logo 動畫
// ---------------------------------------------------------------------
function startIntroAnim() {
  gameState = "INTRO_ANIM";
  startupState.introPhase = INTRO_STORY_ON_LAUNCH ? "STORY" : "LOGO";
  startupState.phaseStart = millis();
  startupState.storyPage = 0;
  startupState.pageStart = millis();
}

// 跳過全部故事，直接進標題 logo 動畫
function skipIntroStory() {
  if (startupState.introPhase !== "STORY") return;
  startupState.introPhase = "LOGO";
  startupState.phaseStart = millis();
}

// 換下一幕；最後一幕再按就進 logo 動畫
function advanceIntroStory() {
  if (startupState.introPhase !== "STORY") return;
  if (startupState.storyPage >= INTRO_STORY_PAGES.length - 1) return skipIntroStory();
  startupState.storyPage++;
  startupState.pageStart = millis();
  playSFX("mapMove");
}

// 中文逐字換行：句號、逗號、右引號等標點不放在行首（接在上一行行尾）
const NO_LINE_START_CHARS = "，。、！？；：」』）》〉…—,.!?;:)";
const NO_LINE_END_CHARS = "「『（《〈(";
function wrapCjkLines(str, maxW) {
  let lines = [], cur = "";
  for (let ch of str) {
    if (cur.length > 0 && textWidth(cur + ch) > maxW && !NO_LINE_START_CHARS.includes(ch)) {
      // 左引號、左括號不留在行尾；短的引號內名稱（例如「萊昂」）不拆成兩行：從左引號起整段移到下一行
      let carry = "";
      let open = -1;
      for (let k = cur.length - 1; k >= 0 && k >= cur.length - 6; k--) {
        if (NO_LINE_END_CHARS.includes(cur[k])) { open = k; break; }
        if (NO_LINE_START_CHARS.includes(cur[k])) break;   // 已經遇到右引號或標點，表示括號已閉合
      }
      if (open >= 0) {
        carry = cur.slice(open);
        cur = cur.slice(0, open);
      }
      // 左引號在行首（open === 0）時，切割後 cur 為空：不輸出空白行，名稱留在同一行繼續，避免把「萊昂」拆開
      if (cur.length > 0) lines.push(cur);
      cur = carry + ch;
    } else {
      cur += ch;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function getIntroSkipButtonRect() {
  let w = min(130, width * 0.3), h = 40;
  return { x: width - w - 16, y: 16, w, h };
}

function drawIntroAnim() {
  if (startupState.phaseStart === 0) startupState.phaseStart = millis();
  let t = millis() - startupState.phaseStart;
  background("#070A14");

  if (startupState.introPhase === "STORY") {
    drawStarField(0.6);
    if (startupState.pageStart === 0) startupState.pageStart = millis();
    let page = constrain(startupState.storyPage, 0, INTRO_STORY_PAGES.length - 1);
    let local = millis() - startupState.pageStart;
    let a = local < INTRO_PAGE_FADE_MS ? map(local, 0, INTRO_PAGE_FADE_MS, 0, 255) : 255;

    push();
    textFont("sans-serif");
    textStyle(BOLD);
    textAlign(CENTER, CENTER);
    let ts = min(28, width * 0.05, height * 0.06);
    textSize(ts);
    fill(255, 244, 214, a);
    // 寬螢幕限制行寬，讓每行長度適中；標點不落在行首
    let lines = wrapCjkLines(INTRO_STORY_PAGES[page], min(width * 0.8, ts * 22));
    let lh = ts * 1.6;
    let y0 = height * 0.46 - (lines.length - 1) * lh / 2;
    for (let i = 0; i < lines.length; i++) text(lines[i], width / 2, y0 + i * lh);

    // 幕數指示點
    let n = INTRO_STORY_PAGES.length, gap = 18;
    noStroke();
    for (let i = 0; i < n; i++) {
      fill(i === page ? color(255, 209, 102) : color(255, 255, 255, 70));
      circle(width / 2 - (n - 1) * gap / 2 + i * gap, height * 0.78, i === page ? 10 : 7);
    }

    // 換頁提示（閃爍）
    textStyle(NORMAL);
    textSize(min(16, width * 0.035));
    textAlign(CENTER, BOTTOM);
    fill(200, 210, 230, 120 + 100 * abs(sin(millis() * 0.004)));
    let last = page >= n - 1;
    text(controlMode === "MOBILE" || width < 600
      ? (last ? "點擊畫面開始 ▶" : "點擊畫面繼續 ▶")
      : (last ? "點擊或按空白鍵／Enter 開始 ▶" : "點擊或按空白鍵／Enter 繼續 ▶"), width / 2, height - 22);
    pop();

    startupButton(getIntroSkipButtonRect(), "跳過 ▶▶", { size: 15 });
    return;
  }

  // LOGO 階段（總製作人 12/6）：星火螺旋匯聚 → 點燃 → logo 由中心往外擴散顯現，邊緣燃起火焰（浴火重生）
  drawIntroRebirth(t);
  if (t >= INTRO_LOGO_MS) startTitleDemo();
}

// 動畫用的固定亂數（不使用 p5 的 random()，避免動到遊戲共用的亂數序列）
function introHash(i) {
  let x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}
function getIntroLogoSize() {
  let h = min(height * 0.5, 420);
  let img = (typeof gameLogoReady !== "undefined" && gameLogoReady && gameLogoImg && gameLogoImg.width > 0) ? gameLogoImg : null;
  let w = img ? h * img.width / img.height : width * 0.7;
  if (w > width * 0.86) { h *= width * 0.86 / w; w = width * 0.86; }
  return { w, h };
}
// 火焰粒子：從 (x, y) 往上竄、左右搖曳，顏色由白黃 → 橘 → 紅 → 透明；age 0～1
// 呼叫端先切成 blendMode(ADD)，火焰疊在一起會越疊越亮
function drawIntroFlame(x, y, age, size, seed) {
  if (age < 0 || age > 1) return;
  let rise = age * (50 + 40 * introHash(seed + 3)) * size / 10;
  let sway = Math.sin(age * 9 + seed) * 7 * age;
  let r = size * (1.25 - age * 0.9);
  let fx = x + sway, fy = y - rise;
  let a = 1 - age;
  fill(255, 80 + 60 * a, 20, 120 * a); circle(fx, fy, r * 1.9);          // 外焰：橘紅
  fill(255, 160 + 60 * a, 60, 170 * a); circle(fx, fy, r * 1.15);        // 中焰：橘黃
  if (age < 0.5) { fill(255, 250, 210, 220 * (1 - age * 2)); circle(fx, fy, r * 0.55); }   // 焰心：白黃
}
function drawIntroGlow(cx, cy, rw, rh, alpha) {
  // 柔和的放射狀熱光（邊緣淡出，不會有一圈硬邊）
  let ctx = drawingContext;
  ctx.save();
  ctx.translate(cx, cy); ctx.scale(1, rh / rw);
  let g = ctx.createRadialGradient(0, 0, 0, 0, 0, rw);
  g.addColorStop(0, `rgba(255,170,60,${0.55 * alpha})`);
  g.addColorStop(0.5, `rgba(255,90,30,${0.25 * alpha})`);
  g.addColorStop(1, "rgba(255,60,20,0)");
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rw, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function drawIntroRebirth(t) {
  let p = constrain(t / INTRO_LOGO_MS, 0, 1);
  let cx = width / 2, cy = height * 0.45;
  let L = getIntroLogoSize();
  let maxR = Math.hypot(L.w, L.h) / 2 + 10;
  drawStarField(1);
  push();
  noStroke();

  // 1. 星火匯聚：26 顆星火螺旋往中心收，越靠近越亮，留下短短的尾巴
  let g = constrain(p / INTRO_GATHER_END, 0, 1);
  if (g < 1) {
    let e = g * g * (3 - 2 * g);
    for (let i = 0; i < 26; i++) {
      for (let k = 0; k < 4; k++) {   // 尾巴
        let ee = max(0, e - k * 0.035);
        let ang = i * (TWO_PI / 26) + ee * 5.2;
        let rad = (1 - ee) * max(width, height) * 0.6 + 4;
        fill(255, 190 + (i % 3) * 22, 70, (220 - k * 55) * (0.4 + 0.6 * e));
        circle(cx + cos(ang) * rad, cy + sin(ang) * rad * 0.6, 7 - k * 1.3);
      }
    }
    fill(255, 210, 110, 200 * e); circle(cx, cy, 10 + 40 * e);   // 中心越聚越亮
  }

  // 2. 點燃：一瞬間的白光爆閃
  let ig = (p - INTRO_GATHER_END) / 0.08;
  if (ig > 0 && ig < 1) drawIntroGlow(cx, cy, 80 + max(width, height) * 0.7 * ig, 80 + max(width, height) * 0.5 * ig, 1.6 * (1 - ig));

  // 3. logo 由中心往外擴散顯現（圓形遮罩越來越大）
  let rv = constrain((p - INTRO_GATHER_END) / (INTRO_REVEAL_END - INTRO_GATHER_END), 0, 1);
  if (rv > 0) {
    let er = 1 - Math.pow(1 - rv, 2.2);
    let R = er * maxR;
    // 背後的熱光
    drawIntroGlow(cx, cy, L.w * 0.75 * er + 40, L.h * 0.85 * er + 40, min(1, rv * 2));
    drawingContext.save();
    drawingContext.beginPath();
    drawingContext.ellipse(cx, cy, R * 1.15, R * 0.95, 0, 0, Math.PI * 2);
    drawingContext.clip();
    drawCenteredGameLogo(cx, cy, fitLogoSize(min(64, width * 0.075)), L.h);
    drawingContext.restore();
    // 擴散的邊緣：一圈火焰
    if (rv < 1) {
      blendMode(ADD);
      let edgeFade = min(1, (1 - rv) * 4);
      for (let i = 0; i < 64; i++) {
        let ang = i * (TWO_PI / 64) + introHash(i) * 0.1;
        let ex = cx + cos(ang) * R * 1.15, ey = cy + sin(ang) * R * 0.95;
        for (let k = 0; k < 3; k++) {
          let age = ((t * 0.0024 + introHash(i * 3 + k)) % 1);
          push(); drawingContext.globalAlpha = edgeFade;
          drawIntroFlame(ex, ey, age, 14 + 10 * introHash(i + k * 50), i * 7 + k);
          pop();
        }
      }
      blendMode(BLEND);
    }
  }

  // 4. 顯現之後：logo 周圍持續竄起火星與火苗，慢慢減弱
  if (rv > 0.6) {
    let fade = min(1, (rv - 0.6) * 2.5) * (1 - constrain((p - INTRO_REVEAL_END) / (1 - INTRO_REVEAL_END), 0, 1) * 0.6);
    blendMode(ADD);
    // logo 下緣與兩側燃起的火苗（畫在 logo 後面看起來像從底下燒上來，所以先畫火再補畫一次 logo）
    for (let i = 0; i < 70; i++) {
      let u = introHash(i + 900);
      let ex = cx + (u - 0.5) * L.w * 1.08;
      let ey = cy + L.h * (0.44 + 0.1 * introHash(i + 400)) - Math.pow(Math.abs(u - 0.5) * 2, 2.5) * L.h * 0.55;
      let age = ((t * 0.0012 + introHash(i + 77)) % 1);
      push(); drawingContext.globalAlpha = fade; drawIntroFlame(ex, ey, age, 14 + 10 * introHash(i + 10), i * 13); pop();
    }
    blendMode(BLEND);
    drawCenteredGameLogo(cx, cy, fitLogoSize(min(64, width * 0.075)), L.h);
    for (let i = 0; i < 22; i++) {   // 往上飄的小火星
      let age = ((t * 0.0006 + introHash(i + 300)) % 1);
      let ex = cx + (introHash(i + 600) - 0.5) * L.w * 1.2 + Math.sin(age * 6 + i) * 10;
      let ey = cy + L.h * 0.4 - age * L.h * 1.3;
      fill(255, 200, 90, 230 * (1 - age) * fade); rect(ex, ey, 3, 3);
    }
  }
  pop();
}

// 彈力球落下（0～1 → 0～1，最後停在 1）：落下後彈兩次、越彈越低
function titleBounceEase(x) {
  const n1 = 7.5625, d1 = 2.75;
  if (x < 1 / d1) return n1 * x * x;
  if (x < 2 / d1) { x -= 1.5 / d1; return n1 * x * x + 0.75; }
  if (x < 2.5 / d1) { x -= 2.25 / d1; return n1 * x * x + 0.9375; }
  x -= 2.625 / d1; return n1 * x * x + 0.984375;
}
// 標題畫面的出場進度：logo 落下彈跳完成之前，演示畫面先停住
function getTitleIntroTime() { return millis() - (startupState.titleStart || 0); }
function isTitleDropDone() { return getTitleIntroTime() >= TITLE_DROP_MS; }

// ---------------------------------------------------------------------
// TITLE_DEMO：簡化版自動演示（鏡頭自動捲過 1-1，敵人照常走動，沒有主角）
// ---------------------------------------------------------------------
function startTitleDemo() {
  gameState = "TITLE_DEMO";
  startupState.demoReady = false;
  startupState.demoFadeStart = millis();
  startupState.titleStart = millis();   // logo 落下彈跳、文字浮起、演示開始捲動都從這裡算
  try {
    // 用遊戲本身的流程載入 1-1，再把狀態切回 TITLE_DEMO。
    // 演示期間 gameState 不是 PLAYING，敵人不會與主角碰撞、星幣也不會被撿。
    currentWorld = 1;
    startLevel(1, true);
    gameState = "TITLE_DEMO";
    startupState.demoCamX = 0;
    startupState.demoReady = true;
  } catch (e) {
    // 載入失敗時退回只顯示標題，不影響之後的流程
    gameState = "TITLE_DEMO";
    startupState.demoReady = false;
  }
}

const TITLE_DEMO_SURFACE_AT = 0.72;   // 畫面較矮時，地表在畫面上的高度比例
function getTitleDemoSurfaceRow() {
  // 地表 = 由上往下第一個「超過一半都是地面 G」的列
  for (let r = 0; r < levelMap.length; r++) {
    let row = levelMap[r], n = 0;
    for (let c = 0; c < row.length; c++) if (row[c] === 'G') n++;
    if (n > row.length / 2) return r;
  }
  return levelMap.length - 1;
}
function getTitleDemoCameraY(viewWorldH) {
  let mapH = levelMap.length * TILE_SIZE;
  let bottomAligned = mapH - viewWorldH;
  if (viewWorldH >= mapH) return bottomAligned;
  let surfaceY = getTitleDemoSurfaceRow() * TILE_SIZE;
  return min(bottomAligned, surfaceY - viewWorldH * TITLE_DEMO_SURFACE_AT);
}

function drawTitleDemo() {
  let z = getEffectiveViewZoom();
  let viewWorldW = width / z;
  let viewWorldH = height / z;

  if (startupState.demoReady && levelMap && levelMap.length > 0) {
    let mapW = levelMap[0].length * TILE_SIZE;
    let demoMoving = isTitleDropDone();   // logo 彈完之後演示才開始動（總製作人 12/6）
    if (demoMoving) startupState.demoCamX += TITLE_DEMO_SCROLL_SPEED;
    if (startupState.demoCamX > mapW - viewWorldW) {
      startupState.demoCamX = 0;           // 捲到底就從頭開始
      startupState.demoFadeStart = millis();
    }
    cameraX = startupState.demoCamX;

    // 隱形主角放在鏡頭中央（讓畫面附近的敵人照常更新）、高度放到地圖外（不影響假牆透視）
    characterX = cameraX + viewWorldW / 2;
    characterY = -100000;

    // 鏡頭：畫面裝得下整張地圖時貼齊地圖底部（電腦版原本的視角）；
    // 畫面比較矮（例如手機橫放）時改成對準地表，地表放在畫面約 72% 高的位置，不會整個畫面都是地底石頭
    cameraY = getTitleDemoCameraY(viewWorldH);

    if (demoMoving) {
      if (typeof updateEnemies === "function") updateEnemies(BASE_HITBOX_W, BASE_HITBOX_H, viewWorldW);
      if (typeof updateMovingPlatforms === "function") updateMovingPlatforms();
    }

    applySkyBackground();
    push();
    scale(z);
    translate(-cameraX, -cameraY);
    drawWorld2AtmosphereAndLandmarks();
    if (typeof drawSecretBgLayer === "function") drawSecretBgLayer(viewWorldW);
    drawMap(viewWorldW);
    if (typeof drawOneWayPlatforms === "function") drawOneWayPlatforms();
    drawMovingPlatforms();
    drawEnemies();
    if (typeof updateAndDrawStarCoins === "function") updateAndDrawStarCoins();
    if (typeof drawAbyssShade === "function") drawAbyssShade();   // 深淵黑影
    if (typeof drawSecretWallLayer === "function") drawSecretWallLayer(viewWorldW, viewWorldH);
    pop();
  } else {
    background("#1A2639");
    drawStarField(0.8);
  }

  // 疊加層：上方漸層、標題、提示
  push();
  noStroke();
  for (let i = 0; i < 12; i++) {
    fill(10, 14, 28, 150 - i * 12);
    rect(0, i * (height * 0.035), width, height * 0.035);
  }
  pop();

  // logo：從畫面上方掉下來，碰到基準點後像彈力球一樣彈起、越彈越低（總製作人 12/6）
  let size = fitLogoSize(min(60, width * 0.07));
  let logoH = min(height * 0.3, 300);
  let baseY = height * 0.2;
  let tt = getTitleIntroTime();
  let drop = titleBounceEase(constrain(tt / TITLE_DROP_MS, 0, 1));
  let startY = -logoH * 0.7;
  drawCenteredGameLogo(width / 2, startY + (baseY - startY) * drop, size, logoH);

  push();
  textFont("sans-serif");
  textStyle(BOLD);
  textAlign(CENTER, CENTER);
  // 提示文字：logo 彈完之後才從下方浮上來，到位後開始閃爍
  let rt = constrain((tt - TITLE_DROP_MS) / TITLE_TEXT_RISE_MS, 0, 1);
  let rise = 1 - Math.pow(1 - rt, 3);
  let textY = height * 0.8 + (1 - rise) * height * 0.25;
  let blink = rt < 1 || (floor((tt - TITLE_DROP_MS - TITLE_TEXT_RISE_MS) / 600) % 2 === 0);
  if (rt > 0 && blink) {
    textSize(min(22, width * 0.045));
    stroke(0, 255 * rise);
    strokeWeight(4);
    fill(255, 244, 214, 255 * rise);
    text("按任意鍵或點擊畫面開始", width / 2, textY);
  }
  noStroke();
  textStyle(NORMAL);
  textSize(12);
  fill(255, 255, 255, 150);
  textAlign(RIGHT, BOTTOM);
  text("DEMO", width - 14, height - 10);
  pop();

  // 開始與循環時的淡入
  let ft = millis() - startupState.demoFadeStart;
  if (ft < 500) {
    push();
    noStroke();
    fill(0, map(ft, 0, 500, 255, 0));
    rect(0, 0, width, height);
    pop();
  }
}

function leaveTitleDemo() {
  // 清掉演示用的關卡內容，進度則在選存檔時由存檔系統清回預設
  enemies = [];
  movingPlatforms = [];
  cameraX = 0;
  cameraY = 0;
  startupState.demoReady = false;
  gameState = "DEVICE_SELECT";
  playSFX("powerup");
}

// ---------------------------------------------------------------------
// SAVE_SELECT：三格存檔
// ---------------------------------------------------------------------
function enterSaveSelectScreen() {
  gameState = "SAVE_SELECT";
  startupState.dialog = null;
  startupState.showHelp = false;
  refreshSaveSlotSummaries();
  // 預設選第一格有存檔的槽位
  let firstUsed = startupState.saveSlots.findIndex(s => s.exists);
  startupState.selectedSlot = firstUsed >= 0 ? firstUsed : 0;
}

function refreshSaveSlotSummaries() {
  startupState.saveSlots = (typeof listSaveSlots === "function") ? listSaveSlots() : [];
}

function isStorageUnavailableForSaveSelect() {
  let s = startupState.saveSlots;
  return s.length > 0 && s.every(x => x.status === "unavailable");
}

function getSaveSelectLayout() {
  // compact = 直式窄螢幕（卡片上下排）；其餘（電腦、手機橫式）卡片左右排
  let compact = width < 560 && height > width;
  let short = !compact && height < 480;
  let topY = compact ? height * 0.2 : (short ? height * 0.3 : height * 0.26);
  let cards = [];
  if (compact) {
    let w = min(width * 0.9, 460), h = min(110, height * 0.15), gap = 12;
    for (let i = 0; i < 3; i++) cards.push({ x: width / 2 - w / 2, y: topY + i * (h + gap), w, h });
  } else {
    let gap = short ? 14 : 24;
    let w = min(260, (width - 40 - gap * 2) / 3), h = min(220, height * 0.36);
    let total = w * 3 + gap * 2;
    for (let i = 0; i < 3; i++) cards.push({ x: width / 2 - total / 2 + i * (w + gap), y: topY, w, h });
  }
  let last = cards[2];
  let btnY = last.y + last.h + (compact ? 18 : 30);
  let bw = compact ? min((width * 0.9 - 20) / 3, 150) : min(170, (width - 60) / 3), bh = (compact || short) ? 42 : 48;
  let total = bw * 3 + 20;
  let bx = width / 2 - total / 2;
  return {
    compact,
    short,
    cards,
    settingsBtn: { x: bx, y: btnY, w: bw, h: bh },
    helpBtn: { x: bx + bw + 10, y: btnY, w: bw, h: bh },
    miniBtn: { x: bx + (bw + 10) * 2, y: btnY, w: bw, h: bh },
    backBtn: { x: 16, y: 16, w: compact ? 84 : 100, h: 36 },
    noSaveBtn: { x: width / 2 - min(320, width * 0.8) / 2, y: topY + 40, w: min(320, width * 0.8), h: 64 }
  };
}

function formatSaveTime(iso) {
  if (!iso) return "";
  let d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  let pad = n => String(n).padStart(2, "0");
  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function describeSaveSlot(s) {
  // 回傳 { title, lines[], tone }，tone：normal / empty / warn
  if (s.status === "ok") {
    let node = s.selectedMapNode || "";
    return {
      title: `存檔 ${s.slot}`,
      lines: [
        `世界 ${s.currentWorld}　位置 ${node}`,
        (s.clearedCount == null) ? "" : `已通關 ${s.clearedCount} 關　星火碎片 ${s.starCoinCount ?? 0}`,
        `命數 ${s.lives ?? "-"}　分數 ${s.score ?? 0}`,
        formatSaveTime(s.savedAt)
      ],
      tone: "normal"
    };
  }
  if (s.status === "empty") return { title: `存檔 ${s.slot}`, lines: ["（空）", "點擊開始新遊戲"], tone: "empty" };
  if (s.status === "corrupt") return { title: `存檔 ${s.slot}`, lines: ["存檔損壞", "會先備份原資料，再開始新遊戲"], tone: "warn" };
  if (s.status === "newer") return { title: `存檔 ${s.slot}`, lines: ["較新版本的存檔", "這個版本無法讀取，也不會覆蓋"], tone: "warn" };
  return { title: `存檔 ${s.slot}`, lines: ["無法讀取"], tone: "warn" };
}

function drawSaveSelect() {
  background("#1A2639");
  drawStarField(0.35);
  let L = getSaveSelectLayout();

  let size = fitLogoSize(L.compact ? 30 : (L.short ? 26 : 40));
  // 窄螢幕時 logo 往下讓出左上角「返回」鍵的位置
  let logoY = L.compact ? max(height * 0.07, L.backBtn.y + L.backBtn.h + size * 0.75) : (L.short ? 34 : height * 0.1);
  drawCenteredGameLogo(width / 2, logoY, size);

  push();
  textFont("sans-serif");
  textStyle(BOLD);
  textAlign(CENTER, CENTER);
  fill("#FFD166");
  textSize(L.compact || L.short ? 20 : 26);
  text("選擇存檔", width / 2, L.compact ? (L.cards[0].y + logoY) / 2 + size * 0.3 : (L.short ? (logoY + L.cards[0].y) / 2 + 6 : height * 0.18));
  pop();

  startupButton(L.backBtn, "← 返回", { size: 15 });

  if (isStorageUnavailableForSaveSelect()) {
    push();
    textFont("sans-serif");
    textAlign(CENTER, CENTER);
    textStyle(BOLD);
    fill("#FFB4A2");
    textSize(min(18, width * 0.04));
    text("這個瀏覽器無法存檔（例如無痕模式或儲存空間被封鎖），進度不會保留。", width * 0.05, L.noSaveBtn.y - 70, width * 0.9, 60);
    pop();
    startupButton(L.noSaveBtn, "不存檔直接玩", { kind: "primary", focused: true, size: 20 });
  } else {
    for (let i = 0; i < 3; i++) drawSaveSlotCard(L.cards[i], startupState.saveSlots[i] || { slot: i + 1, status: "empty" }, i === startupState.selectedSlot, L.compact);
  }

  startupButton(L.settingsBtn, "⚙ 設定");
  startupButton(L.helpBtn, "📖 操作說明");
  startupButton(L.miniBtn, "🎮 小遊戲");

  push();
  textFont("sans-serif");
  textAlign(CENTER, BOTTOM);
  fill(190, 200, 220, 160);
  textSize(12);
  text(controlMode === "MOBILE" ? "點擊存檔開始遊戲" : "←→ 選擇　Enter 確認　Esc 返回", width / 2, height - 8);
  pop();

  if (startupState.showHelp) drawStartupHelp();
  if (startupState.dialog) drawStartupDialog();
  drawStartupToast();
}

function drawSaveSlotCard(r, s, focused, compact) {
  let d = describeSaveSlot(s);
  push();
  let hover = inRectXY(mouseX, mouseY, r);
  fill(d.tone === "warn" ? "#3B2A2A" : (d.tone === "empty" ? "#22314A" : "#24344D"));
  stroke(focused ? "#FFD166" : (hover ? "#9FB3D1" : "#3C4E6C"));
  strokeWeight(focused ? 3.5 : 1.5);
  rect_(r.x, r.y, r.w, r.h, 14);
  noStroke();
  textFont("sans-serif");
  textStyle(BOLD);
  fill(d.tone === "warn" ? "#FFB4A2" : "#FFFFFF");
  if (compact) {
    textAlign(LEFT, TOP);
    textSize(18);
    text(d.title, r.x + 16, r.y + 12);
    textStyle(NORMAL);
    textSize(13);
    fill(d.tone === "warn" ? "#FFD6CC" : "#CBD5E1");
    let lines = d.lines.filter(Boolean);
    for (let i = 0; i < lines.length; i++) text(lines[i], r.x + 16, r.y + 38 + i * 17);
  } else {
    // 依卡片高度縮放文字，手機橫式的矮卡片也放得下
    let lineGap = min(24, r.h * 0.62 / 4);
    textAlign(CENTER, TOP);
    textSize(min(22, r.h * 0.13));
    text(d.title, r.x + r.w / 2, r.y + r.h * 0.08);
    textStyle(NORMAL);
    textSize(min(14, lineGap * 0.72, r.w / 15));
    fill(d.tone === "warn" ? "#FFD6CC" : "#CBD5E1");
    let lines = d.lines.filter(Boolean);
    for (let i = 0; i < lines.length; i++) text(lines[i], r.x + r.w / 2, r.y + r.h * 0.3 + i * lineGap);
  }
  pop();
}

function drawStartupHelp() {
  push();
  fill(0, 0, 0, 180);
  noStroke();
  rect(0, 0, width, height);
  let w = min(620, width * 0.92), h = min(460, height * 0.86);
  let x = width / 2 - w / 2, y = height / 2 - h / 2;
  fill("#1E2A40");
  stroke("#FFD166");
  strokeWeight(2);
  rect_(x, y, w, h, 16);
  noStroke();
  textFont("sans-serif");
  textStyle(BOLD);
  textAlign(CENTER, TOP);
  fill("#FFD166");
  textSize(22);
  text("操作說明", width / 2, y + 16);

  let rows = [
    ["移動", "← → 或 A D", "虛擬方向鍵"],
    ["跳躍（可抓牆、蹬牆跳）", "空白鍵 / W / ↑", "JUMP"],
    ["蹲下", "↓ / S", "▼"],
    ["射擊", "F", "FIRE"],
    ["加速／時光領域", "Ctrl / Shift", "DASH"],
    ["空投備用道具", "B", "點上方道具框"],
    ["插火把（2-4）", "E / T", "點火把框"],
    ["切換角色（解鎖後，關卡外）", "設定 O → 角色", "設定 → 角色"],
    ["回大地圖", "M", "右上角「地圖」"],
    ["設定", "O", "右上角「設定」"],
    ["靜音", "U", "設定視窗"]
  ];
  let colX = [x + 24, x + w * 0.46, x + w * 0.74];
  let rowH = min(28, (h - 110) / (rows.length + 1));
  textSize(min(15, w * 0.03, rowH * 0.8));
  fill("#9FB3D1");
  textAlign(LEFT, TOP);
  text("功能", colX[0], y + 58);
  text("電腦", colX[1], y + 58);
  text("手機", colX[2], y + 58);
  textStyle(NORMAL);
  fill("#E6ECF5");
  for (let i = 0; i < rows.length; i++) {
    let ry = y + 58 + (i + 1) * rowH;
    for (let c = 0; c < 3; c++) text(rows[i][c], colX[c], ry);
  }
  textAlign(CENTER, BOTTOM);
  fill("#FFD166");
  textStyle(BOLD);
  textSize(14);
  text("按任意鍵或點擊畫面關閉", width / 2, y + h - 12);
  pop();
}

// ---------------------------------------------------------------------
// 確認／訊息視窗
// ---------------------------------------------------------------------
function openStartupDialog(title, lines, buttons) {
  startupState.dialog = { title, lines, buttons, selected: 0 };
}

function getStartupDialogLayout() {
  let d = startupState.dialog;
  let w = min(520, width * 0.92);
  let lineH = 24;
  let h = 120 + d.lines.length * lineH;
  let x = width / 2 - w / 2, y = height / 2 - h / 2;
  let n = d.buttons.length;
  let gap = 10;
  let bw = min(150, (w - 40 - gap * (n - 1)) / n), bh = 44;
  let total = bw * n + gap * (n - 1);
  let rects = d.buttons.map((b, i) => ({ x: width / 2 - total / 2 + i * (bw + gap), y: y + h - bh - 18, w: bw, h: bh }));
  return { x, y, w, h, rects, lineH };
}

function drawStartupDialog() {
  let d = startupState.dialog;
  let L = getStartupDialogLayout();
  push();
  fill(0, 0, 0, 170);
  noStroke();
  rect(0, 0, width, height);
  fill("#1E2A40");
  stroke("#FFD166");
  strokeWeight(2);
  rect_(L.x, L.y, L.w, L.h, 16);
  noStroke();
  textFont("sans-serif");
  textStyle(BOLD);
  textAlign(CENTER, TOP);
  fill("#FFD166");
  textSize(21);
  text(d.title, width / 2, L.y + 18);
  textStyle(NORMAL);
  fill("#E6ECF5");
  textSize(15);
  for (let i = 0; i < d.lines.length; i++) text(d.lines[i], width / 2, L.y + 56 + i * L.lineH);
  pop();
  for (let i = 0; i < d.buttons.length; i++) {
    startupButton(L.rects[i], d.buttons[i].label, { kind: d.buttons[i].kind, focused: i === d.selected, size: 16 });
  }
}

function runStartupDialogButton(i) {
  let d = startupState.dialog;
  if (!d || !d.buttons[i]) return;
  let action = d.buttons[i].action;
  startupState.dialog = null;
  if (typeof action === "function") action();
}

function cancelStartupDialog() {
  let d = startupState.dialog;
  if (!d) return;
  let idx = d.buttons.findIndex(b => b.cancel);
  if (idx >= 0) runStartupDialogButton(idx);
  else startupState.dialog = null;
}

// ---------------------------------------------------------------------
// 存檔操作（依 save_system.js 的回傳值處理）
// ---------------------------------------------------------------------
function enterWorldMapFromSaveSelect() {
  startupState.dialog = null;
  startupState.showHelp = false;
  gameState = "WORLD_MAP";
  playSFX("powerup");
}

function messageThenWorldMap(title, lines, then = enterWorldMapFromSaveSelect) {
  openStartupDialog(title, lines, [{ label: "確定", kind: "primary", action: then, cancel: true }]);
}

// 開新遊戲（存檔槽已由 startNewGameInSlot 選好）：播序章，結束後直接進 1-1（prologue.js）
function enterNewGameFromSaveSelect() {
  if (typeof startPrologue === "function") startPrologue();
  else enterWorldMapFromSaveSelect();
}

function messageThenStay(title, lines) {
  openStartupDialog(title, lines, [{ label: "確定", kind: "primary", action: refreshSaveSlotSummaries, cancel: true }]);
  refreshSaveSlotSummaries();
}

function handleNewGameResult(res, slot) {
  if (res === "ok") return enterNewGameFromSaveSelect();
  if (res === "unavailable") return messageThenWorldMap("無法存檔", ["這個瀏覽器無法存檔，進度不會保留。", "仍可以直接遊玩。"], enterNewGameFromSaveSelect);
  if (res === "uncertain") return messageThenWorldMap("無法確認存檔狀態", [`無法確認存檔 ${slot} 是否已清除。`, "為了保護資料，本次遊戲不會存檔。"], enterNewGameFromSaveSelect);
  if (res === "readonly") return messageThenStay("無法覆蓋", [`存檔 ${slot} 是較新版本建立的，`, "這個版本不會覆蓋它，請選擇其他存檔。"]);
  playSFX("stomp");
  return messageThenStay("無法開始新遊戲", [`存檔 ${slot} 刪除失敗，原本的存檔仍完整保留。`, "請再試一次，或選擇其他存檔。"]);
}

function handleContinueResult(res, slot, wasWritable = true) {
  if (res === "loaded" || res === "empty") return enterWorldMapFromSaveSelect();
  if (res === "corrupt") {
    // 存檔系統在「備份失敗」時同樣回傳 corrupt，但會把該槽設為唯讀、保留原損壞資料。
    // 用公開介面 canWriteSaveSlot() 判斷：不能寫入就改成無存檔模式，本次不寫任何槽位。
    let writable = (typeof canWriteSaveSlot === "function") ? canWriteSaveSlot(slot) : false;
    if (!writable) {
      startNoSaveSession("corrupt_backup_failed");
      playSFX("stomp");
      if (!wasWritable) {
        // 這一格在讀取前就已經不能寫入（例如本次稍早刪除時無法確認），不能斷定備份結果
        return messageThenWorldMap("存檔損壞", [`存檔 ${slot} 已損壞，這一格本次無法寫入。`, "為了保護資料，本次遊戲不會存檔。"]);
      }
      return messageThenWorldMap("存檔損壞且無法備份", [`存檔 ${slot} 已損壞，原資料未能成功備份。`, "為了保護資料，本次遊戲不會存檔。"]);
    }
    return messageThenWorldMap("存檔損壞", [`存檔 ${slot} 已損壞，原資料已備份。`, "將以新遊戲開始。"]);
  }
  if (res === "unavailable") return messageThenWorldMap("無法存檔", ["這個瀏覽器無法讀取或寫入存檔，", "本次進度不會保留，仍可以直接遊玩。"]);
  playSFX("stomp");
  return messageThenStay("無法讀取", [`存檔 ${slot} 是較新版本建立的，`, "這個版本無法讀取，也不會覆蓋它。"]);
}

function startNewGameFromSaveSelect(slot) {
  handleNewGameResult(startNewGameInSlot(slot), slot);
}

function continueFromSaveSelect(slot) {
  let wasWritable = (typeof canWriteSaveSlot === "function") ? canWriteSaveSlot(slot) : true;
  handleContinueResult(startSessionFromSlot(slot), slot, wasWritable);
}

function deleteFromSaveSelect(slot) {
  let res = deleteSaveSlotDetailed(slot); // deleted / still_present / unverified / invalid
  refreshSaveSlotSummaries();
  if (res === "deleted") {
    showStartupToast(`存檔 ${slot} 已刪除`);
    playSFX("brick");
  } else if (res === "unverified") {
    playSFX("stomp");
    messageThenStay("無法確認刪除結果", [`無法確認存檔 ${slot} 是否已刪除。`, "為了保護資料，這一格本次不會再寫入。"]);
  } else if (res === "still_present") {
    playSFX("stomp");
    messageThenStay("刪除失敗", [`存檔 ${slot} 沒有被刪除，原資料仍完整保留。`]);
  } else {
    playSFX("stomp");
    messageThenStay("無法刪除", ["目前無法使用儲存空間，存檔沒有變動。"]);
  }
}

function openSaveSlot(index) {
  let s = startupState.saveSlots[index] || { slot: index + 1, status: "empty" };
  let slot = s.slot;
  playSFX("mapMove");
  if (s.status === "empty") return startNewGameFromSaveSelect(slot);
  if (s.status === "corrupt") {
    return openStartupDialog(`存檔 ${slot} 損壞`, ["這格存檔的資料已損壞。", "會先備份原資料，再開始新遊戲。"], [
      { label: "開始新遊戲", kind: "primary", action: () => continueFromSaveSelect(slot) },
      { label: "取消", cancel: true }
    ]);
  }
  if (s.status === "newer") {
    return messageThenStay(`存檔 ${slot}`, ["這是較新版本的遊戲建立的存檔，", "這個版本無法讀取，也不會覆蓋它。"]);
  }
  // 有存檔：繼續／重新開始／刪除
  openStartupDialog(`存檔 ${slot}`, describeSaveSlot(s).lines.filter(Boolean), [
    { label: "繼續遊戲", kind: "primary", action: () => continueFromSaveSelect(slot) },
    { label: "重新開始", action: () => confirmOverwrite(slot) },
    { label: "刪除", kind: "danger", action: () => confirmDelete(slot) },
    { label: "取消", cancel: true }
  ]);
}

function confirmOverwrite(slot) {
  openStartupDialog("確定重新開始？", [`存檔 ${slot} 目前的進度會永久刪除，`, "這個動作無法復原。"], [
    { label: "確定覆蓋", kind: "danger", action: () => startNewGameFromSaveSelect(slot) },
    { label: "取消", cancel: true }
  ]);
  startupState.dialog.selected = 1; // 預設停在「取消」，避免誤按
}

function confirmDelete(slot) {
  openStartupDialog("確定刪除存檔？", [`存檔 ${slot} 會永久刪除，`, "這個動作無法復原。"], [
    { label: "確定刪除", kind: "danger", action: () => deleteFromSaveSelect(slot) },
    { label: "取消", cancel: true }
  ]);
  startupState.dialog.selected = 1;
}

function playWithoutSaving() {
  startNoSaveSession("player_choice");
  enterWorldMapFromSaveSelect();
}

// ---------------------------------------------------------------------
// 掛載點：繪製與輸入
// ---------------------------------------------------------------------
// 由 sketch.js 的 draw() 呼叫。回傳 true 代表這一幀已由啟動流程處理。
function drawStartupScreens() {
  if (gameState === "INTRO_ANIM") { drawIntroAnim(); return true; }
  if (gameState === "TITLE_DEMO") { drawTitleDemo(); return true; }
  if (gameState === "SAVE_SELECT") {
    drawSaveSelect();
    if (showSettingsModal && typeof drawSettingsModal === "function") drawSettingsModal();
    if (isEditingMobileControls && typeof drawMobileControlsEditor === "function") drawMobileControlsEditor();
    return true;
  }
  return false;
}

// 由 input.js 的 handlePointerTap() 呼叫（設定視窗與手機按鍵編輯器已在更前面處理）。回傳 true 代表已處理。
function handleStartupPointer(px, py) {
  if (gameState === "INTRO_ANIM") {
    if (startupState.introPhase === "STORY") {
      if (inRectXY(px, py, getIntroSkipButtonRect())) skipIntroStory();
      else advanceIntroStory();
    }
    return true;
  }
  if (gameState === "TITLE_DEMO") {
    leaveTitleDemo();
    return true;
  }
  if (gameState !== "SAVE_SELECT") return false;

  if (startupState.dialog) {
    let L = getStartupDialogLayout();
    for (let i = 0; i < L.rects.length; i++) {
      if (inRectXY(px, py, L.rects[i])) { runStartupDialogButton(i); return true; }
    }
    return true; // 點視窗外不做事，避免誤關
  }
  if (startupState.showHelp) { startupState.showHelp = false; return true; }

  let L = getSaveSelectLayout();
  if (inRectXY(px, py, L.backBtn)) { gameState = "DEVICE_SELECT"; playSFX("mapMove"); return true; }
  if (inRectXY(px, py, L.settingsBtn)) { showSettingsModal = true; playSFX("mapMove"); return true; }
  if (inRectXY(px, py, L.helpBtn)) { startupState.showHelp = true; playSFX("mapMove"); return true; }
  if (inRectXY(px, py, L.miniBtn)) { showStartupToast("🎮 小遊戲即將推出，敬請期待！"); playSFX("coin"); return true; }

  if (isStorageUnavailableForSaveSelect()) {
    if (inRectXY(px, py, L.noSaveBtn)) playWithoutSaving();
    return true;
  }
  for (let i = 0; i < 3; i++) {
    if (inRectXY(px, py, L.cards[i])) {
      startupState.selectedSlot = i;
      openSaveSlot(i);
      return true;
    }
  }
  return true;
}

// 由 input.js 的 keyPressed() 呼叫。回傳 true 代表已處理。
function handleStartupKey() {
  if (gameState === "INTRO_ANIM") {
    if (startupState.introPhase === "STORY") {
      if (keyCode === ESCAPE) skipIntroStory();
      else if (keyCode === ENTER || keyCode === 32 || keyCode === RIGHT_ARROW) advanceIntroStory();
    }
    return true;
  }
  if (gameState === "TITLE_DEMO") {
    leaveTitleDemo();
    return true;
  }
  if (gameState !== "SAVE_SELECT") return false;

  if (showSettingsModal) {
    if (keyCode === ESCAPE) showSettingsModal = false;
    return true;
  }
  let d = startupState.dialog;
  if (d) {
    if (keyCode === LEFT_ARROW || key === 'a' || key === 'A') d.selected = (d.selected + d.buttons.length - 1) % d.buttons.length;
    else if (keyCode === RIGHT_ARROW || key === 'd' || key === 'D') d.selected = (d.selected + 1) % d.buttons.length;
    else if (keyCode === ENTER || keyCode === 32) runStartupDialogButton(d.selected);
    else if (keyCode === ESCAPE) cancelStartupDialog();
    return true;
  }
  if (startupState.showHelp) { startupState.showHelp = false; return true; }

  if (keyCode === ESCAPE) { gameState = "DEVICE_SELECT"; playSFX("mapMove"); return true; }
  // H 說明、O 設定在任何情況都可用（包含無法存檔時）
  if (key === 'h' || key === 'H') { startupState.showHelp = true; playSFX("mapMove"); return true; }
  if (key === 'o' || key === 'O') { showSettingsModal = true; playSFX("mapMove"); return true; }
  if (isStorageUnavailableForSaveSelect()) {
    if (keyCode === ENTER || keyCode === 32) playWithoutSaving();
    return true;
  }
  let L = getSaveSelectLayout();
  let prevKeys = L.compact ? [UP_ARROW, LEFT_ARROW] : [LEFT_ARROW, UP_ARROW];
  let nextKeys = L.compact ? [DOWN_ARROW, RIGHT_ARROW] : [RIGHT_ARROW, DOWN_ARROW];
  if (prevKeys.includes(keyCode) || key === 'a' || key === 'A' || key === 'w' || key === 'W') {
    startupState.selectedSlot = (startupState.selectedSlot + 2) % 3; playSFX("mapMove");
  } else if (nextKeys.includes(keyCode) || key === 'd' || key === 'D' || key === 's' || key === 'S') {
    startupState.selectedSlot = (startupState.selectedSlot + 1) % 3; playSFX("mapMove");
  } else if (keyCode === ENTER || keyCode === 32) {
    openSaveSlot(startupState.selectedSlot);
  }
  return true;
}
