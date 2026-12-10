// =====================================================================
// prologue.js — 序章狀態機（12/8 Gemini 規格，總製作人與 GPT 確認；12/8 晚換上正式 CG、背景與劇本）
// ---------------------------------------------------------------------
// 什麼時候播：只有在存檔選擇畫面「開新遊戲」（選空存檔、或重新開始覆蓋存檔）時播；繼續遊戲照舊。
//   存檔槽在序章開始前就由 startNewGameInSlot() 選好、保存在 saveSystemState，序章結束才真正開始遊戲。
// 階段（台詞與 CG 對應在 prologue_script.js）：
//   OPENING          開場：CG10（百年後的邊境小村）
//   PLAYABLE_HOME    星夜家園：可操作（三層背景），走到長椅旁坐下 → 淡入 CG11
//   HOME_TALK        長椅對話：CG11
//   FLASHBACK        前傳回憶：CG1～9（百年前的星火犧牲與封存）
//   INVASION         侵略爆發：CG13、12、14、15
//   PLAYABLE_FOREST  深林逃亡：可操作（三層背景），後方追兵逼近；被追到就從森林開頭重來（不扣命）；跑進山洞 → 下一段
//   AWAKENING        密室覺醒 8 部曲：CG16～23
//   TITLE_LOGO       標題 logo（沿用星火匯聚動畫），按下開始 → 正式進入 World 1-1
// 全程右上角「跳過 ▶▶」（TITLE_LOGO 除外）：結束序章、清掉序章狀態，進 TITLE_LOGO。正常看完與跳過結果一樣。
// CG 畫面：電影式下方黑邊放對話框，CG 完整顯示在上方，對話框不會擋到人物；CG 緩慢推近、換頁交叉淡入。
// 可操作段落：隱藏 HUD（血條、分數、計時）、禁止攻擊、不倒數；M／O／C／R 等按鍵不作用；ESC 等同跳過。
// 序章結束：resetProgressToDefaults() 把生命、分數、能力、關卡進度全部清回新遊戲預設（存檔槽保留），
//   寫入存檔，再由大地圖的 1-1 正常進關（startLevel 重設地圖、敵人、計時）。
// 配樂：prologue_music.js（每個階段一首）。
//
// 掛載點：ui_startup.js（開新遊戲改呼叫 startPrologue）、sketch.js（draw() 畫序章畫面／覆蓋層、背景、隱藏計時、
//   鎖住輸入）、level_flow.js（startLevel 世界 1 第 90、91 關載入序章地圖）、level_tiles.js（序章地圖畫前景、不畫地磚）、
//   input.js（按鍵、點擊、禁止攻擊）、ui_hud.js（序章中不畫 HUD）、player.js（序章中死亡改成重來這一段）、audio.js（序章中不放關卡音樂）
// =====================================================================

const PROLOGUE_HOME_LEVEL = 90;     // 序章地圖用的內部關卡編號（世界 1）
const PROLOGUE_FOREST_LEVEL = 91;
const PROLOGUE_FADE_MS = 600;
const PROLOGUE_CG_XFADE_MS = 550;        // CG 換頁交叉淡入
const PROLOGUE_TYPE_MS = 38;             // 對話逐字出現：每個字幾毫秒
const PROLOGUE_CHASER_DELAY_MS = 1500;   // 森林開始後多久追兵開始追
const PROLOGUE_CHASER_SPEED = 3.3;       // 主角走路每幀 4px
const PROLOGUE_CHASER_CATCHUP = 4.6;     // 離主角太遠（10 格以上）時加速，保持壓迫感
const PROLOGUE_CAUGHT_MS = 1100;         // 被追到後停多久重來
const PROLOGUE_STAGE_ORDER = ["OPENING", "PLAYABLE_HOME", "HOME_TALK", "FLASHBACK", "INVASION", "PLAYABLE_FOREST", "AWAKENING", "TITLE_LOGO"];

// ---------------------------------------------------------------------
// 素材（序章開始時才載入；圖還沒到時畫「載入中」）
// ---------------------------------------------------------------------
const PROLOGUE_BG_FILES = {
  home_sky: "prologue/bg/home_sky.jpg", home_mid: "prologue/bg/home_mid.webp", home_front: "prologue/bg/home_front.webp",
  forest_sky: "prologue/bg/forest_sky.jpg", forest_mid: "prologue/bg/forest_mid.webp", forest_front: "prologue/bg/forest_front.webp",
  grandma: "prologue/sprites/grandma.png",   // 12/8 Gemini 提供：坐姿 3 格（睜眼／半閉低頭／閉眼），Claude 去背對齊
  // 12/8 Gemini 提供的追兵（Claude 切格、對齊、縮放）：虛空影魂 5 格（飄 0～2、伸爪 3～4）、影獵犬跑步 6 格、撲咬 2 格
  wraith: "prologue/sprites/wraith.webp", hound_run: "prologue/sprites/hound_run.webp", hound_pounce: "prologue/sprites/hound_pounce.webp"
};
let prologueImages = {};   // key → { img, ok, failed }

function prologueImageKeyForCg(n) { return "cg" + n; }
function loadPrologueImage(key, url) {
  if (prologueImages[key]) return;
  prologueImages[key] = { img: null, ok: false, failed: false };
  try {
    loadImage(url, img => { prologueImages[key].img = img; prologueImages[key].ok = true; },
      () => { prologueImages[key].failed = true; });
  } catch (e) { prologueImages[key].failed = true; }
}
// 依播放順序排隊載入（先載開場 CG10 和家園背景）
function preloadPrologueAssets() {
  loadPrologueImage("cg10", "prologue/cg/cg10.jpg");
  for (let k of ["home_sky", "home_mid", "home_front", "grandma"]) loadPrologueImage(k, PROLOGUE_BG_FILES[k]);
  let order = [11, 1, 2, 3, 4, 5, 6, 7, 8, 9, 13, 12, 14, 15];
  for (let n of order) loadPrologueImage("cg" + n, `prologue/cg/cg${String(n).padStart(2, "0")}.jpg`);
  for (let k of ["forest_sky", "forest_mid", "forest_front", "wraith", "hound_run", "hound_pounce"]) loadPrologueImage(k, PROLOGUE_BG_FILES[k]);
  for (let n = 16; n <= 23; n++) loadPrologueImage("cg" + n, `prologue/cg/cg${String(n).padStart(2, "0")}.jpg`);
}
function getPrologueImage(key) { let e = prologueImages[key]; return (e && e.ok) ? e.img : null; }
function isPrologueImageSettled(key) { let e = prologueImages[key]; return !!(e && (e.ok || e.failed)); }

// ---------------------------------------------------------------------
// 可操作段落的場景配置（世界座標）
//   前景圖的「路面」對齊地面第 13 列的頂端（主角腳下，跟一般關卡一樣），圖底對齊地圖底（y = 600）。
//   這個比例下長椅、山洞跟一般大小的艾莉亞相稱（小艾莉亞太小，序章用一般大小）。
//   一張圖比畫面窄，所以用好幾段接起來：相鄰兩段在接縫處是同一欄像素（一段正、一段左右翻轉），看不出接縫。
//   家園：[右段翻轉][右段][整張翻轉]，長椅在最後一段的右邊；奶奶坐長椅右半、主角走到長椅左半就坐下。
//   森林：[左段翻轉][左段][左段翻轉][整張]，左段是沒有山洞的左邊 66%，山洞在整張的最右邊。
// ---------------------------------------------------------------------
const PROLOGUE_GROUND_ROW = 13;
const PROLOGUE_SCENES = {
  home: { sky: "home_sky", mid: "home_mid", front: "home_front", imgW: 1920, imgH: 1080, groundFrac: 0.865, midFlip: true,
          segments: [{ sx0: 0.4, sx1: 1, flip: true }, { sx0: 0.4, sx1: 1, flip: false }, { sx0: 0, sx1: 1, flip: true }],
          grandmaFrac: 0.85, sitFrac: 0.745, seatFrac: 0.765 },   // 都是最後一段裡的位置（翻轉後）
  forest: { sky: "forest_sky", mid: "forest_mid", front: "forest_front", imgW: 1920, imgH: 823, groundFrac: 0.81, midFlip: false, midCrop: 0.66,
            segments: [{ sx0: 0, sx1: 0.66, flip: true }, { sx0: 0, sx1: 0.66, flip: false }, { sx0: 0, sx1: 0.66, flip: true }, { sx0: 0, sx1: 1, flip: false }],
            caveFrac: 0.88 }
};
function getPrologueSceneLayout(which) {
  let S = PROLOGUE_SCENES[which];
  let feetY = PROLOGUE_GROUND_ROW * TILE_SIZE, bottomY = 15 * TILE_SIZE;
  let s = (bottomY - feetY) / ((1 - S.groundFrac) * S.imgH);   // 世界座標 / 圖片像素
  let w = S.imgW * s, h = S.imgH * s;
  let x = 0, segs = [];
  for (let g of S.segments) { let sw = (g.sx1 - g.sx0) * w; segs.push({ ...g, x, w: sw }); x += sw; }
  let L = { S, s, w, h, top: bottomY - h, feetY, segs, mapW: x };
  let last = segs[segs.length - 1];
  L.cols = Math.ceil(L.mapW / TILE_SIZE);
  let exact = L.cols * TILE_SIZE;   // 地圖寬度是整數格：最後一段稍微拉寬補齊，右邊才不會露出一條空白
  last.w += exact - L.mapW; L.mapW = exact;
  if (which === "home") {
    L.grandmaX = last.x + last.w * S.grandmaFrac;
    L.sitX = last.x + last.w * S.sitFrac;
    L.seatY = L.top + h * S.seatFrac;
  } else {
    L.caveX = last.x + last.w * S.caveFrac;
  }
  return L;
}

function buildPrologueMap(cols) {
  let rows = [];
  for (let r = 0; r < 15; r++) {
    let s = "";
    for (let c = 0; c < cols; c++) s += (r >= PROLOGUE_GROUND_ROW || c === 0 || c === cols - 1) ? "G" : " ";
    rows.push(s);
  }
  return rows;
}
const PROLOGUE_HOME_LAYOUT = getPrologueSceneLayout("home");
const PROLOGUE_FOREST_LAYOUT = getPrologueSceneLayout("forest");
const MAP_PROLOGUE_HOME = buildPrologueMap(PROLOGUE_HOME_LAYOUT.cols);
const MAP_PROLOGUE_FOREST = buildPrologueMap(PROLOGUE_FOREST_LAYOUT.cols);
const PROLOGUE_GRANDMA_COL = PROLOGUE_HOME_LAYOUT.sitX / TILE_SIZE;   // 走到這一欄就坐下（舊測試沿用的名稱）
const PROLOGUE_CAVE_COL = PROLOGUE_FOREST_LAYOUT.caveX / TILE_SIZE;

let prologue = { active: false };

function isPrologueActive() { return !!prologue.active; }
function isProloguePlayableStage() { return prologue.active && (prologue.stage === "PLAYABLE_HOME" || prologue.stage === "PLAYABLE_FOREST"); }
function isPrologueMapLevel() { return prologue.active && currentWorld === 1 && (currentLevel === PROLOGUE_HOME_LEVEL || currentLevel === PROLOGUE_FOREST_LEVEL); }
function isPrologueCgStage(stage) { return !!PROLOGUE_SCRIPT[stage || prologue.stage]; }

// 可操作段落中，這些時候不能動：坐下、被追到、淡出入
function isPrologueInputLocked() {
  if (!isProloguePlayableStage()) return false;
  return !!(prologue.sitting || prologue.caughtT0 || (prologue.fade && prologue.fade.dir === "out"));
}

// ---------------------------------------------------------------------
// 開始、切換階段、結束
// ---------------------------------------------------------------------
// 由 ui_startup.js 在開新遊戲（存檔槽已選好）時呼叫
function startPrologue() {
  prologue = { active: true, stage: null, page: 0, line: 0, t0: millis(), fade: null };
  if (typeof startupState !== "undefined") { startupState.dialog = null; startupState.showHelp = false; }
  preloadPrologueAssets();
  goPrologueStage("OPENING");
}

function goPrologueStage(stage) {
  let prevCg = prologue.cgNow || null;
  prologue.stage = stage;
  prologue.page = 0;
  prologue.line = 0;
  prologue.t0 = millis();
  prologue.lineT0 = millis();
  prologue.sitting = false;
  prologue.caughtT0 = null;
  prologue.chaser = null;
  prologue.cgPrev = null;
  prologue.cgNow = null;
  if (stage === "PLAYABLE_HOME") loadPrologueSegment(PROLOGUE_HOME_LEVEL);
  else if (stage === "PLAYABLE_FOREST") loadPrologueSegment(PROLOGUE_FOREST_LEVEL);
  else { clearPrologueGameplay(); gameState = "PROLOGUE"; }
  if (isPrologueCgStage(stage)) setPrologueCg(PROLOGUE_SCRIPT[stage][0].cg, stage === "HOME_TALK" ? null : prevCg);
  prologue.fade = { dir: "in", t0: millis() };
  if (stage === "HOME_TALK") prologue.fade = { dir: "in", t0: millis(), white: false };
  if (typeof setPrologueMusicForStage === "function") setPrologueMusicForStage(stage);
}

function setPrologueCg(n, prev) {
  prologue.cgPrev = prev;
  prologue.cgNow = n;
  prologue.cgT0 = millis();
}

// 淡出後切到下一個階段
function fadeToPrologueStage(stage) {
  if (prologue.fade && prologue.fade.dir === "out") return;
  prologue.fade = { dir: "out", t0: millis(), next: stage };
}
function nextPrologueStage(stage) {
  let i = PROLOGUE_STAGE_ORDER.indexOf(stage);
  return PROLOGUE_STAGE_ORDER[Math.min(i + 1, PROLOGUE_STAGE_ORDER.length - 1)];
}

// 載入可操作段落（startLevel 會重設地圖、敵人、計時器、主角位置等）
function loadPrologueSegment(levelNum) {
  powerLevel = 2; powerType = "mushroom"; reservedItem = null; activeCharacterId = 0;   // 一般大小（跟背景畫的比例相稱）；圖用黑髮村姑裝（character_sprites.js 的 getActiveCharacterSetId）
  currentWorld = 1;
  startLevel(levelNum, false, true);
  gameState = "PLAYING";   // 不顯示「World x-x」關卡開頭
  invincibleTimer = 0; starTimer = 0; isCrouching = false; facingDirection = 1;
  characterX = 3 * TILE_SIZE; characterY = PROLOGUE_GROUND_ROW * TILE_SIZE - 60; velocityY = 0;
  levelTimer = 999;
  if (levelNum === PROLOGUE_FOREST_LEVEL) prologue.chaser = { x: characterX - 7 * TILE_SIZE, t0: millis() };
}

// startLevel() 世界 1 第 90、91 關呼叫
function loadPrologueMap(levelNum) {
  is1_2Intro = false;
  loadLevelMap(levelNum === PROLOGUE_HOME_LEVEL ? MAP_PROLOGUE_HOME : MAP_PROLOGUE_FOREST);
}

// 清掉序章遊玩中留下的東西（跳過、離開可操作段落時）
function clearPrologueGameplay() {
  enemies = []; playerFireballs = []; floatingTexts = []; movingPlatforms = [];
  if (typeof cactusNeedles !== "undefined") cactusNeedles = [];
  isCrouching = false; isAttacking = false; velocityY = 0; knockbackVX = 0;
  if (typeof touchControls !== "undefined") { touchControls.left = touchControls.right = touchControls.down = touchControls.jump = touchControls.fire = false; }
}

// 跳過：結束序章、清掉序章狀態，進 TITLE_LOGO
function skipPrologue() {
  if (!prologue.active || prologue.stage === "TITLE_LOGO") return;
  playSFX("mapMove");
  goPrologueStage("TITLE_LOGO");
}

// TITLE_LOGO 按下開始：恢復正常遊戲狀態，進 World 1-1
function finishPrologue() {
  clearPrologueGameplay();
  prologue = { active: false };
  if (typeof stopPrologueMusic === "function") stopPrologueMusic();
  resetProgressToDefaults();   // 生命、分數、能力、關卡進度清回新遊戲預設（存檔槽保留）
  if (typeof resetAllCheckpoints === "function") resetAllCheckpoints();
  currentWorld = 1;
  selectedMapNode = "1-1";
  if (typeof mapAvatarAtId !== "undefined") mapAvatarAtId = null;
  levelTimer = 400;
  // 跟原本「開新遊戲進大地圖會自動存一次」一樣：先把新遊戲寫進選好的存檔槽（無存檔模式、唯讀槽不寫）
  let slot = saveSystemState.currentSlot;
  if (slot && typeof canWriteSaveSlot === "function" && canWriteSaveSlot(slot) && !saveSystemState.disabledReason) saveGameToSlot(slot, "new_game");
  gameState = "WORLD_MAP";
  playSFX("powerup");
  enterSelectedMapNode();   // 跟從大地圖進 1-1 一樣（startLevel 會重設地圖、敵人、計時）
}

// 序章中死亡（正常不會發生）：不扣命，重來這一段
function handlePrologueDeath() {
  if (!isProloguePlayableStage()) return false;
  goPrologueStage(prologue.stage);
  return true;
}

// ---------------------------------------------------------------------
// 每幀：可操作段落的觸發點、追兵（由 drawPrologueOverlay 呼叫）
// ---------------------------------------------------------------------
function updateProloguePlayable() {
  if (gameState !== "PLAYING" || !isProloguePlayableStage()) return;
  if (prologue.stage === "PLAYABLE_HOME") {
    if (!prologue.sitting && characterX >= PROLOGUE_HOME_LAYOUT.sitX) {
      prologue.sitting = true;   // 走到長椅旁：自動坐下，接著淡入長椅對話（CG11）
      prologue.sitT0 = millis();
      characterX = PROLOGUE_HOME_LAYOUT.sitX; facingDirection = 1;
    }
    if (prologue.sitting && millis() - prologue.sitT0 > 700) fadeToPrologueStage("HOME_TALK");
    return;
  }
  // 森林
  let ch = prologue.chaser;
  if (prologue.caughtT0) {
    if (millis() - prologue.caughtT0 >= PROLOGUE_CAUGHT_MS) goPrologueStage("PLAYABLE_FOREST");   // 從森林開頭重來（不扣命）
    return;
  }
  if (characterX >= PROLOGUE_FOREST_LAYOUT.caveX) { fadeToPrologueStage("AWAKENING"); return; }
  if (ch && millis() - ch.t0 >= PROLOGUE_CHASER_DELAY_MS && !(prologue.fade && prologue.fade.dir === "out")) {
    let gap = characterX - ch.x;
    ch.x += (gap > 10 * TILE_SIZE) ? PROLOGUE_CHASER_CATCHUP : PROLOGUE_CHASER_SPEED;
    if (ch.x + 30 >= characterX - 12) { prologue.caughtT0 = millis(); playSFX("stomp"); }
  }
}

// ---------------------------------------------------------------------
// CG 與台詞
// ---------------------------------------------------------------------
function getProloguePages() { return PROLOGUE_SCRIPT[prologue.stage] || null; }
function getPrologueCurrentLine() {
  let pages = getProloguePages();
  if (!pages) return null;
  let pg = pages[Math.min(prologue.page, pages.length - 1)];
  return pg.lines[Math.min(prologue.line, pg.lines.length - 1)];
}
function isPrologueLineTyping() {
  let L = getPrologueCurrentLine();
  return !!L && L.who !== "提示" && (millis() - prologue.lineT0) < L.text.length * PROLOGUE_TYPE_MS;
}
// 按一下：字還在跑 → 直接顯示全部；已顯示完 → 下一句；這頁講完 → 下一張 CG；這段講完 → 下一個階段
function advanceProloguePage() {
  let pages = getProloguePages();
  if (!pages || (prologue.fade && prologue.fade.dir === "out") || millis() - prologue.lineT0 < 200) return;
  if (isPrologueLineTyping()) { prologue.lineT0 = millis() - 99999; return; }
  let pg = pages[prologue.page];
  if (prologue.line < pg.lines.length - 1) { prologue.line++; prologue.lineT0 = millis(); playSFX("mapMove"); return; }
  if (prologue.page < pages.length - 1) {
    prologue.page++; prologue.line = 0; prologue.lineT0 = millis();
    setPrologueCg(pages[prologue.page].cg, prologue.cgNow);
    playSFX("mapMove");
    return;
  }
  fadeToPrologueStage(nextPrologueStage(prologue.stage));
}

// ---------------------------------------------------------------------
// 輸入（input.js）
// ---------------------------------------------------------------------
const PROLOGUE_BLOCKED_KEYS = "oOmMcCrRbBiIfF";
function handlePrologueKey() {
  if (!prologue.active) return false;
  if (prologue.stage === "TITLE_LOGO") { handlePrologueLogoPress(); return true; }
  if (keyCode === ESCAPE) { skipPrologue(); return true; }
  if (gameState === "PROLOGUE") { advanceProloguePage(); return true; }   // CG 與台詞：任意鍵往下
  if (isPrologueInputLocked()) return true;
  if (PROLOGUE_BLOCKED_KEYS.includes(key)) return true;   // 設定、大地圖、圖鑑、R 重來、道具、攻擊：序章中不作用
  return false;   // 移動、跳躍照常
}
function handleProloguePointer(px, py) {
  if (!prologue.active) return false;
  if (prologue.stage === "TITLE_LOGO") { handlePrologueLogoPress(); return true; }
  let r = getIntroSkipButtonRect();
  if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) { skipPrologue(); return true; }
  if (gameState === "PROLOGUE") { advanceProloguePage(); return true; }
  return true;   // 可操作段落：HUD 按鈕都不作用（手機十字鍵、跳躍另外讀取，不經過這裡）
}
function handlePrologueLogoPress() {
  let t = millis() - prologue.t0;
  if (t < INTRO_LOGO_MS) { prologue.t0 = millis() - INTRO_LOGO_MS; return; }   // 動畫中按一下：直接跳到結尾
  if (t < INTRO_LOGO_MS + 300) return;
  finishPrologue();
}

// ---------------------------------------------------------------------
// 畫面：可操作段落的三層背景
// ---------------------------------------------------------------------
function getPrologueSceneKey() { return currentLevel === PROLOGUE_HOME_LEVEL ? "home" : "forest"; }
function getPrologueLayout() { return getPrologueSceneKey() === "home" ? PROLOGUE_HOME_LAYOUT : PROLOGUE_FOREST_LAYOUT; }

// 圖片翻轉畫（世界座標）；sx0、sx1 是來源圖的左右範圍（0～1）
function drawPrologueImagePart(img, x, y, w, h, sx0, sx1, flip) {
  let sw = img.width * (sx1 - sx0), sxPix = img.width * sx0;
  push();
  if (flip) { translate(x + w, y); scale(-1, 1); image(img, 0, 0, w, h, sxPix, 0, sw, img.height); }
  else image(img, x, y, w, h, sxPix, 0, sw, img.height);
  pop();
}

// sketch.js 的 applySkyBackground()：天空（螢幕座標，慢速視差）＋遠景（世界座標，半速視差）
function drawPrologueSky() {
  let which = getPrologueSceneKey(), L = getPrologueLayout(), S = L.S;
  background(which === "home" ? "#0B1230" : "#1A1418");
  let sky = getPrologueImage(S.sky);
  if (sky) {   // 填滿畫面（cover），左右多 10% 當視差
    let sc = Math.max(width / sky.width, height / sky.height) * 1.1;
    let w = sky.width * sc, h = sky.height * sc;
    let maxCam = Math.max(1, L.mapW - width / getEffectiveViewZoom());
    let px = -(w - width) * constrain(cameraX / maxCam, 0, 1);
    push(); imageMode(CORNER); image(sky, px, height - h, w, h); pop();
  } else if (which === "home" && typeof drawStarField === "function") drawStarField(0.9);
  // 遠景：跟前景同比例、同對齊，以半速捲動；左右翻轉接續鋪滿
  let mid = getPrologueImage(S.mid);
  if (mid) {
    let z = getEffectiveViewZoom();
    let crop = S.midCrop || 1;
    let midH = mid.height * L.s, midW = mid.width * L.s * crop;
    let parallax = 0.5;
    push();
    scale(z);
    let mapOffY = (height / z) - (levelMap.length * TILE_SIZE);
    translate(-cameraX * parallax, mapOffY);
    imageMode(CORNER);
    let start = Math.floor((cameraX * parallax) / midW) - 1, end = start + Math.ceil((width / z) / midW) + 2;
    for (let k = start; k <= end; k++) {
      drawPrologueImagePart(mid, k * midW, 15 * TILE_SIZE - midH, midW, midH, 0, crop, (Math.abs(k) % 2 === 1) !== !!S.midFlip);
    }
    pop();
  }
}

// level_tiles.js 的 drawMap()：序章地圖不畫地磚，改畫前景（世界座標，跟主角同速）
function drawPrologueSceneryFront() {
  let which = getPrologueSceneKey(), L = getPrologueLayout(), S = L.S;
  let img = getPrologueImage(S.front);
  push(); imageMode(CORNER); noStroke();
  if (!img) { fill(which === "home" ? "#3B4A2A" : "#2B2A22"); rect(0, L.feetY, L.mapW, 15 * TILE_SIZE - L.feetY); pop(); return; }
  let z = getEffectiveViewZoom(), viewL = cameraX - 50, viewR = cameraX + width / z + 50;
  for (let g of L.segs) {
    if (g.x + g.w < viewL || g.x > viewR) continue;   // 畫面外的段不畫
    drawPrologueImagePart(img, g.x, L.top, g.w, L.h, g.sx0, g.sx1, g.flip);
  }
  if (which === "home") drawPrologueGrandma(L.grandmaX, L.seatY, L.s);
  pop();
}

// 奶奶艾薇妲：坐在長椅上、面向左邊的艾莉亞（Gemini 的 3 格坐姿圖；圖沒載入時畫佔位小人）
//   x：身體中心；seatY：椅面高度。圖的腳底對齊地面，椅面高度對齊長椅
//   播放（Gemini 建議）：平常停在第 0 格 1.5～2 秒，接著快速播 1 → 2 → 1 → 0（每格約 5 幀），像輕輕呼吸、眨一次眼
const PROLOGUE_GRANDMA_FRAMES = 3;
const PROLOGUE_GRANDMA_SEAT_FRAC = 0.70;    // 圖中椅面（坐的位置）離圖頂的比例
const PROLOGUE_GRANDMA_HOLD_MS = [1700, 2000, 1500, 1850];   // 每次停留時間輪流用（不用 random，每次播放都一樣）
const PROLOGUE_GRANDMA_BLINK_MS = 85;        // 1、2、1 每格的時間
let prologueGrandmaAnim = { t0: 0, n: 0 };
function getPrologueGrandmaFrame() {
  let A = prologueGrandmaAnim, now = millis();
  if (!A.t0) { A.t0 = now; A.n = 0; }
  let hold = PROLOGUE_GRANDMA_HOLD_MS[A.n % PROLOGUE_GRANDMA_HOLD_MS.length];
  let t = now - A.t0;
  if (t < hold) return 0;
  let k = Math.floor((t - hold) / PROLOGUE_GRANDMA_BLINK_MS);
  if (k < 3) return [1, 2, 1][k];
  A.t0 = now; A.n++;
  return 0;
}
function drawPrologueGrandma(x, seatY, s) {
  let feetY = PROLOGUE_GROUND_ROW * TILE_SIZE;
  let img = getPrologueImage("grandma");
  if (img) {
    let fw = img.width / PROLOGUE_GRANDMA_FRAMES, fh = img.height;
    let h = (feetY - seatY) / (1 - PROLOGUE_GRANDMA_SEAT_FRAC), w = h * fw / fh;
    let f = getPrologueGrandmaFrame();
    push(); imageMode(CORNER);
    image(img, x - w / 2, feetY - h, w, h, f * fw, 0, fw, fh);
    pop();
    return;
  }
  drawPrologueGrandmaPlaceholder(x, seatY, feetY);
}
// 佔位小人（圖片載入失敗時用）
function drawPrologueGrandmaPlaceholder(x, seatY, feetY) {
  push(); translate(x, 0); noStroke();
  // 裙子：坐在椅面上，前襬垂到地面
  fill("#7A4630"); rect(-20, seatY - 8, 26, 12, 5);
  fill("#6B3F2A"); rect(-22, seatY - 2, 12, feetY - seatY - 4, 3);
  fill("#3A2418"); rect(-24, feetY - 6, 12, 6, 2);                  // 鞋
  // 上身
  fill("#F3E6CF"); rect(-4, seatY - 40, 18, 34, 6);                  // 上衣
  fill("#3E6FA8"); quad(-7, seatY - 40, 17, seatY - 40, 15, seatY - 22, -5, seatY - 22);   // 藍色披肩
  fill("#2C5486"); triangle(-7, seatY - 40, -2, seatY - 22, -9, seatY - 26);
  fill("#F3E6CF"); rect(-14, seatY - 26, 14, 7, 3);                  // 往前伸的手臂
  fill("#F2D2B6"); circle(-15, seatY - 22, 7);                       // 手
  fill("#FFD46B"); circle(4, seatY - 30, 5);                         // 項鍊墜飾
  // 頭
  fill("#F2D2B6"); circle(3, seatY - 50, 20);
  fill("#E8E8EE"); arc(4, seatY - 53, 23, 20, PI * 0.95, TWO_PI * 1.02); circle(11, seatY - 60, 11);   // 白髮與髮髻
  fill("#3A2A22"); circle(-3, seatY - 50, 2.5);                      // 眼睛（看向左邊）
  pop();
}

// ---------------------------------------------------------------------
// 畫面：CG 與對話框（gameState === "PROLOGUE"）
//   版面：上方是 CG（完整顯示、緩慢推近），下方黑邊放對話框，不擋人物
// ---------------------------------------------------------------------
function getPrologueCgLayout() {
  let band = constrain(height * 0.22, 118, 190);
  let w = width, h = w * 9 / 16;
  if (h <= height - band) {
    // 直式畫面：CG 用整個寬度，剩下的空間給對話框（最多到畫面 45%），CG 和對話框一起置中
    band = Math.max(band, Math.min(height - h - 40, height * 0.45));
  } else {
    h = height - band; w = h * 16 / 9;
  }
  let x = (width - w) / 2, y = Math.max(0, (height - band - h) / 2);
  return { x, y, w, h, bandY: y + h, band };
}

function drawPrologueCgImage(n, L, alpha, t) {
  let img = getPrologueImage("cg" + n);
  if (!img) return false;
  let zoom = 1 + 0.045 * constrain(t / 9000, 0, 1);   // 緩慢推近
  let w = L.w * zoom, h = L.h * zoom;
  push();
  drawingContext.save();
  drawingContext.beginPath(); drawingContext.rect(L.x, L.y, L.w, L.h); drawingContext.clip();
  imageMode(CORNER);
  if (alpha < 1) tint(255, 255 * alpha);
  image(img, L.x - (w - L.w) / 2, L.y - (h - L.h) / 2, w, h);
  drawingContext.restore();
  pop();
  return true;
}

function drawPrologueScreen() {
  if (prologue.stage === "TITLE_LOGO") {
    let t = millis() - prologue.t0;
    background("#070A14");
    drawIntroRebirth(Math.min(t, INTRO_LOGO_MS));
    if (t >= INTRO_LOGO_MS) {
      push(); textAlign(CENTER, CENTER); textStyle(BOLD);
      textSize(min(20, width * 0.04)); fill(255, 220, 150, 220);
      text("第一章：星火啟程", width / 2, height * 0.78);
      textSize(min(24, width * 0.046));
      fill(255, 230, 160, 140 + 115 * Math.abs(Math.sin(millis() * 0.004)));
      text(controlMode === "MOBILE" ? "點擊畫面開始" : "按任意鍵開始", width / 2, height * 0.86);
      pop();
    }
    drawPrologueFade();
    return;
  }
  background(0);
  let L = getPrologueCgLayout();
  let tNow = millis() - prologue.cgT0;
  let x = constrain(tNow / PROLOGUE_CG_XFADE_MS, 0, 1);
  let shown = false;
  if (prologue.cgPrev && x < 1) shown = drawPrologueCgImage(prologue.cgPrev, L, 1, tNow + 9000) || shown;
  shown = drawPrologueCgImage(prologue.cgNow, L, prologue.cgPrev ? x : 1, tNow) || shown;
  if (!shown) {   // 圖還沒載完
    push(); fill(200, 210, 230, 160); textAlign(CENTER, CENTER); textSize(16);
    let failed = isPrologueImageSettled("cg" + prologue.cgNow);
    text(failed ? "（CG 載入失敗）" : "載入中" + ".".repeat(1 + Math.floor(millis() / 400) % 3), width / 2, L.y + L.h / 2); pop();
  }
  drawPrologueDialogBand(L);
  startupButton(getIntroSkipButtonRect(), "跳過 ▶▶", { size: 15 });
  drawPrologueFade();
}

// 下方黑邊裡的對話框：名牌＋逐字出現的台詞；旁白置中、系統提示用框起來的樣式
function drawPrologueDialogBand(L) {
  let line = getPrologueCurrentLine();
  if (!line) return;
  let pad = Math.min(28, width * 0.04);
  let bw = Math.min(980, width - pad * 2), bx = (width - bw) / 2;
  let by = L.bandY + 10, bh = L.band - 20;
  let ts = constrain(Math.min(L.band * 0.15, width * 0.046), 14, 23);
  let n = (line.who === "提示") ? line.text.length : constrain(Math.floor((millis() - prologue.lineT0) / PROLOGUE_TYPE_MS), 0, line.text.length);
  let shown = line.text.slice(0, n);
  if (typeof dialogVoiceTick === "function") dialogVoiceTick(line.who, "pro:" + prologue.stage + ":" + prologue.page + ":" + prologue.line, n, line.text);   // 角色說話聲（dialog_voice.js）
  push();
  textFont("sans-serif");
  if (line.who === "提示") {
    let blink = 0.65 + 0.35 * Math.abs(Math.sin(millis() * 0.004));
    textStyle(BOLD); textSize(ts);
    let tw = Math.min(bw, textWidth("[ " + line.text + " ]") + 48);
    stroke(255, 209, 102, 220 * blink); strokeWeight(2); fill(30, 24, 8, 220);
    rect(width / 2 - tw / 2, by + bh / 2 - ts * 1.1, tw, ts * 2.2, 10);
    noStroke(); fill(255, 225, 150); textAlign(CENTER, CENTER);
    text("[ " + line.text + " ]", width / 2, by + bh / 2);
  } else {
    let isNarr = (line.who === "旁白");
    // 框的高度依整句的行數決定（直式畫面黑邊很高時不會留一大片空白；逐字出現時框不會跟著變大）
    textStyle(NORMAL); textSize(ts);
    let fullLines = (typeof wrapCjkLines === "function") ? wrapCjkLines(line.text, bw - 44).length : 1;
    let need = 14 + (isNarr ? ts * 0.4 : ts * 1.5) + Math.max(2, fullLines) * ts * 1.4 + 14;
    bh = Math.min(bh, Math.max(need, ts * 4.2));
    noStroke(); fill(12, 16, 30, 230); rect(bx, by, bw, bh, 12);
    stroke(255, 255, 255, 40); strokeWeight(1); noFill(); rect(bx, by, bw, bh, 12); noStroke();
    let tx = bx + 22, ty = by + 14;
    if (!isNarr) {
      textStyle(BOLD); textSize(ts * 0.85);
      let col = PROLOGUE_SPEAKER_COLORS[line.who] || "#FFFFFF";
      let nw = textWidth(line.who) + 22;
      fill(col); rect(tx - 4, ty - 2, nw, ts * 1.25, 6);
      fill(20, 18, 30); textAlign(LEFT, TOP); text(line.who, tx + 7, ty + 1);
      ty += ts * 1.5;
    } else {
      ty += ts * 0.4;
    }
    textStyle(NORMAL); textSize(ts);
    fill(isNarr ? color(232, 217, 181) : color(241, 245, 249));
    let maxW = bw - 44;
    let lines = (typeof wrapCjkLines === "function") ? wrapCjkLines(shown, maxW) : [shown];
    textAlign(isNarr ? CENTER : LEFT, TOP);
    let maxLines = Math.max(2, Math.floor((by + bh - 8 - ty) / (ts * 1.4)));
    lines.slice(0, maxLines).forEach((ln, i) => text(ln, isNarr ? width / 2 : tx, ty + i * ts * 1.4));
    if (n >= line.text.length && (millis() % 900) < 520) {
      fill(255, 209, 102); textAlign(RIGHT, BOTTOM); textSize(14);
      text("▼", bx + bw - 14, by + bh - 8);
    }
  }
  // 頁碼
  let pages = getProloguePages();
  noStroke(); fill(170, 180, 200, 150); textAlign(LEFT, BOTTOM); textSize(12); textStyle(NORMAL);
  text(`${prologue.page + 1} / ${pages.length}`, bx + 6, by + bh + 14);
  pop();
}

// ---------------------------------------------------------------------
// 畫面：可操作段落的覆蓋層（drawGameFrame() 之後由 sketch.js 呼叫，螢幕座標）
// ---------------------------------------------------------------------
function drawPrologueOverlay() {
  updateProloguePlayable();
  if (!isProloguePlayableStage()) { drawPrologueFade(); return; }
  let z = getEffectiveViewZoom();
  let mapOffY = (height / z) - (levelMap.length * TILE_SIZE);
  const S = (wx, wy) => [(wx - cameraX) * z, (wy + mapOffY) * z];
  push(); noStroke();
  if (prologue.stage === "PLAYABLE_HOME") {
    if (!prologue.sitting) drawPrologueHint(PROLOGUE_PLAY_TEXT.homeHint);
  } else {
    // 追兵：黑霧牆＋霧前緣的虛空影魂與影獵犬（Gemini 正式圖；圖沒載入時畫黑影士兵佔位）；追兵走過的地方整片黑壓壓
    let ch = prologue.chaser;
    if (ch) {
      let [hx, gy] = S(ch.x, PROLOGUE_GROUND_ROW * TILE_SIZE);
      fill(6, 4, 12, 235); rect(0, 0, Math.max(0, hx - 200 * z), height);
      // 霧的前緣：從全黑平滑漸淡到透明（用畫布漸層；疊色塊會出現一條條細直紋）
      let fx0 = hx - 200 * z, fx1 = hx + 40 * z, ctx = drawingContext;
      let grad = ctx.createLinearGradient(fx0, 0, fx1, 0);
      grad.addColorStop(0, "rgba(6,4,12,0.92)"); grad.addColorStop(0.5, "rgba(8,5,16,0.55)"); grad.addColorStop(1, "rgba(10,6,20,0)");
      ctx.save(); ctx.fillStyle = grad; ctx.fillRect(fx0, 0, fx1 - fx0, height); ctx.restore();
      if (!drawPrologueChaserSprites(hx, gy, z)) drawPrologueChaserFigures(hx, gy, z);
    }
    if (!prologue.caughtT0) {
      drawPrologueHint(PROLOGUE_PLAY_TEXT.forestHint);
      if (millis() - prologue.t0 < 4200) {   // 開頭艾莉亞邊跑邊喊（頭上的對話泡泡）
        let [px, py] = S(characterX, characterY - 46 - (PROLOGUE_ARIA_DISPLAY_H - 80));   // 序章艾莉亞放大過，泡泡跟著往上
        drawPrologueBubble(PROLOGUE_PLAY_TEXT.forestShout, px, py);
      }
    } else {
      fill(0, 0, 0, 150); rect(0, 0, width, height);
      fill(255, 120, 120); textAlign(CENTER, CENTER); textStyle(BOLD); textSize(min(30, width * 0.06)); text(PROLOGUE_PLAY_TEXT.caught, width / 2, height / 2);
    }
  }
  pop();
  startupButton(getIntroSkipButtonRect(), "跳過 ▶▶", { size: 15 });
  drawPrologueFade();
}

// 序章兩段可操作關卡的艾莉亞顯示高度（只放大圖，碰撞框不變；地上沒有障礙物所以不影響操作）
//   12/8：奶奶換成正式圖後跟長椅同比例，原本 80px 的艾莉亞站在旁邊像小娃娃 → 放大到跟背景畫相稱
const PROLOGUE_ARIA_DISPLAY_H = 150;
function getPrologueAriaDisplayHeight(normalH) {
  return isProloguePlayableStage() ? PROLOGUE_ARIA_DISPLAY_H : normalH;
}

// 追兵正式圖：虛空影魂（後排，飄在霧牆前緣、偶爾伸爪）＋影獵犬（前排狂奔，追上時撲咬）
//   圖檔每格的錨點（切圖時算好）：影魂＝兜帽中心、影獵犬＝身體中心與地面
const PROLOGUE_CHASER_SHEETS = {
  wraith:       { frames: 5, ax: 291.8, by: 432, h: 175 },   // h：顯示高度（整格，含下半身的霧）
  hound_run:    { frames: 6, ax: 267, gy: 258, s: 0.46 },     // s：縮放（身體約 100px 高）
  hound_pounce: { frames: 2, ax: 233, gy: 238, s: 0.46 }
};
// 站位（世界座標，相對霧的前緣；負的往左）。dark：後排壓暗
const PROLOGUE_CHASER_CAST = [
  { kind: "wraith", dx: -260, sc: 0.85, dark: 0.55, ph: 1.3 },   // 影魂飄在獵犬後上方（比獵犬高，疊在後面也看得到）
  { kind: "wraith", dx: -150, sc: 1, dark: 0.8, ph: 0 },
  { kind: "hound", dx: -185, sc: 0.92, dark: 0.75, ph: 0.2 },
  { kind: "hound", dx: -55, sc: 1, dark: 1, ph: 0, lead: true }   // 帶頭的這隻，鼻尖大約在追兵判定線上
];
function drawPrologueChaserSprites(hx, gy, z) {
  let W = getPrologueImage("wraith"), R = getPrologueImage("hound_run"), P = getPrologueImage("hound_pounce");
  if (!W || !R || !P) return false;
  let now = millis(), caught = !!prologue.caughtT0, sinceCaught = caught ? now - prologue.caughtT0 : 0;
  push(); imageMode(CORNER);
  for (let c of PROLOGUE_CHASER_CAST) {
    tint(255 * c.dark);
    if (c.kind === "wraith") {
      let S = PROLOGUE_CHASER_SHEETS.wraith, fw = W.width / S.frames, fh = W.height;
      // 平常飄：0 1 2 1 循環（每格 200ms）；每 3.6 秒伸爪一次（3、4 各 220ms）；追上時一直伸爪
      let t = now + c.ph * 1000, f;
      let cyc = t % 3600;
      if (caught || cyc > 3160) f = (caught ? (Math.floor(sinceCaught / 220) % 2) : (cyc > 3380 ? 1 : 0)) + 3;
      else f = [0, 1, 2, 1][Math.floor(t / 200) % 4];
      let h = S.h * c.sc * z, w = h * fw / fh, sc = h / fh;
      let bob = Math.sin(t * 0.003) * 5 * z;
      let x = hx + c.dx * z - S.ax * sc, y = gy - h - 6 * z + bob;
      image(W, x, y, w, h, f * fw, 0, fw, fh);
    } else {
      let pounce = c.lead && caught;
      let S = pounce ? PROLOGUE_CHASER_SHEETS.hound_pounce : PROLOGUE_CHASER_SHEETS.hound_run, img = pounce ? P : R;
      let fw = img.width / S.frames, fh = img.height, sc = S.s * c.sc * z;
      let f = pounce ? (sinceCaught < 140 ? 0 : 1) : Math.floor((now + c.ph * 1000) / 75) % S.frames;   // 跑步每格 75ms
      let lunge = pounce ? Math.min(1, sinceCaught / 260) * 40 * z : 0;   // 撲出去往前衝一點
      let x = hx + c.dx * z + lunge - S.ax * sc, y = gy - S.gy * sc;
      image(img, x, y, fw * sc, fh * sc, f * fw, 0, fw, fh);
    }
  }
  noTint(); pop();
  return true;
}

// 佔位畫法（圖片載入失敗時用）：黑影士兵（螢幕座標；hx：霧的前緣，gy：地面）。後排的比較暗、比較小
const PROLOGUE_CHASER_FIGURES = [   // dx：離霧前緣多遠（世界座標，負的往左）；h：身高
  { dx: -175, h: 135, ph: 2.1 }, { dx: -110, h: 150, ph: 0.7 }, { dx: -55, h: 140, ph: 3.6 }, { dx: 0, h: 158, ph: 1.4 }
];
function drawPrologueChaserFigures(hx, gy, z) {
  let t = millis() * 0.008;
  for (let i = 0; i < PROLOGUE_CHASER_FIGURES.length; i++) {
    let F = PROLOGUE_CHASER_FIGURES[i];
    let back = 1 - i / PROLOGUE_CHASER_FIGURES.length;   // 越後排越暗
    let h = F.h * z, w = h * 0.36;
    let x = hx + F.dx * z + Math.sin(t * 0.7 + F.ph) * 3 * z;
    let y = gy - Math.abs(Math.sin(t + F.ph)) * 4 * z;   // 跑步上下晃
    noStroke(); fill(8, 5, 16, 255 - back * 60);
    // 斗篷身體（下寬上窄）＋頭罩
    quad(x - w * 0.55, y, x + w * 0.55, y, x + w * 0.32, y - h * 0.72, x - w * 0.32, y - h * 0.72);
    ellipse(x, y - h * 0.8, w * 0.72, h * 0.3);
    triangle(x - w * 0.36, y - h * 0.82, x + w * 0.36, y - h * 0.82, x - w * 0.05, y - h);
    // 紅眼（朝右看，偶爾一起眨）
    let blink = (Math.sin(t * 0.5 + F.ph * 2) > 0.96) ? 0.25 : 1;
    fill(255, 50, 40, 170 + 85 * Math.sin(t * 2 + F.ph));
    ellipse(x + w * 0.06, y - h * 0.8, w * 0.16, w * 0.09 * blink);
    ellipse(x + w * 0.24, y - h * 0.8, w * 0.16, w * 0.09 * blink);
  }
}

// 上方的系統提示（可操作段落）
function drawPrologueHint(msg) {
  let mobile = (typeof controlMode !== "undefined" && controlMode === "MOBILE");
  let s = "[ " + msg + (mobile ? "（左右鍵移動）" : "（方向鍵移動）") + " ]";
  push();
  textStyle(BOLD); textSize(min(18, width * 0.036)); textAlign(CENTER, CENTER);
  let tw = textWidth(s) + 40, y = 74;
  let blink = 0.6 + 0.4 * Math.abs(Math.sin(millis() * 0.004));
  stroke(255, 209, 102, 220 * blink); strokeWeight(2); fill(20, 16, 6, 200);
  rect(width / 2 - tw / 2, y - 20, tw, 40, 10);
  noStroke(); fill(255, 225, 150); text(s, width / 2, y);
  pop();
}

// 角色頭上的對話泡泡（螢幕座標，泡泡底部尖角指向 x, y）
function drawPrologueBubble(msg, x, y) {
  push();
  textSize(min(16, width * 0.034)); textStyle(BOLD);
  let w = textWidth(msg) + 28, h = 36;
  let bx = constrain(x - w / 2, 8, width - w - 8), by = y - h - 12;
  stroke(30, 20, 30); strokeWeight(2); fill(255, 250, 240);
  rect(bx, by, w, h, 10);
  noStroke(); fill(255, 250, 240); triangle(x - 7, by + h - 1, x + 7, by + h - 1, x, by + h + 10);
  fill(60, 20, 30); textAlign(CENTER, CENTER); text(msg, bx + w / 2, by + h / 2);
  pop();
}

// 淡入淡出（淡出結束時切到下一個階段）
function drawPrologueFade() {
  let f = prologue.fade;
  if (!f) return;
  let p = constrain((millis() - f.t0) / PROLOGUE_FADE_MS, 0, 1);
  let a = (f.dir === "out") ? p : 1 - p;
  push(); resetMatrix(); noStroke(); fill(0, 0, 0, 255 * a); rect(0, 0, width, height); pop();
  if (p >= 1) {
    if (f.dir === "out") { prologue.fade = null; goPrologueStage(f.next); }
    else prologue.fade = null;
  }
}
