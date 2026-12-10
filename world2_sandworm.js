// =====================================================================
// world2_sandworm.js — 2-5 沙暴巨蟲 BOSS 與解救新角色過場。
// =====================================================================

// <--- 新增以下變數：沙暴巨蟲 BOSS 系統、拯救新角色過場動畫、角色切換系統
let sandwormBoss = null;           // 2-5 沙暴巨蟲實體

let wormRocks = [];                // 招式1：巨石下落陣列

let playerStunTimer = 0;           // 衝刺菇撞到巨蟲刺甲後的 3 秒自暈計時器

let unlockedNewChar = false;       // 是否已擊敗沙暴巨蟲並解鎖新角色

let activeCharacterId = 0;         // 0 = 原本主角, 1 = 解放的新角色（可按 C 切換）

let rescueCutscene = null;         // 走出神殿大門後的拯救新角色過場動畫狀態

// =====================================================================
// 2-5 沙暴巨蟲 BOSS 系統（5大招式＋巨型體節＋踩後震波反制＋完整過關修復）
// =====================================================================
let wormShockwaves = []; // 招式4落地沙浪衝擊波

// =====================================================================
// 12/9 晚（第二批）：Boss 房的地板、天花板、門都從地圖讀，不再寫死第 12～13 格
//   新版 2-5（22 列）沙蟲之前會浮在半空中，就是因為高度寫死。
//   房間：地圖上的 'J' 門（跟騎士房同一套，getMiniBossRooms）；沒有 J 門的舊地圖照舊用最後 58～10 欄。
//   地面 G：房間內各欄最底下那段實心的頂端，取至少 15% 欄位都在的最高那一排（沙坑、柱子不影響）。
//   舊地圖的地面是第 13 列，所以 G − 44 = 舊的 12×TILE+4（TILE_SIZE = 40），數字都對得上。
// =====================================================================
function setupSandwormArena(b) {
  let T = TILE_SIZE;
  let rooms = (typeof getMiniBossRooms === "function") ? getMiniBossRooms() : [];
  let rm = rooms.length ? rooms[rooms.length - 1] : null;   // 最右邊那一間就是 Boss 房
  if (rm) { b.room = rm; b.arenaLeft = rm.innerLeft * T; b.arenaRight = (rm.innerRight + 1) * T; }
  let c0 = floor(b.arenaLeft / T), c1 = floor(b.arenaRight / T) - 1, tops = [];
  const solid = (c, r) => checkCollision(c * T + T / 2, r * T + T / 2, 2, 2);
  for (let c = c0; c <= c1; c++) {   // 每一欄最底下那一段實心的頂端（浮空平台不算）
    let r = levelMap.length - 1;
    if (!solid(c, r)) continue;
    while (r > 0 && solid(c, r - 1)) r--;
    tops.push(r);
  }
  // 取「至少 15% 的欄位都在這個高度」裡最高的那一排：沙坑（比較低）、零星的柱子（比較高）都不會被當成地面
  let cnt = {};
  for (let r of tops) cnt[r] = (cnt[r] || 0) + 1;
  let rowsSorted = Object.keys(cnt).map(Number).sort((a, b2) => a - b2);
  let groundRow = rowsSorted.find(r => cnt[r] >= tops.length * 0.15);
  if (groundRow === undefined) groundRow = levelMap.length - 2;
  let mid = floor((c0 + c1) / 2), ceilRow = 0;
  while (ceilRow < groundRow && solid(mid, ceilRow)) ceilRow++;
  b.groundY = groundRow * T;   // 地面（方塊頂端）的 y
  // 12/9 晚（需求 2-(8)）：萊昂的籠子往後移到右門和城堡中間（城堡＝地圖上的 C）
  let firstC = -1;
  for (let r = 0; r < levelMap.length && firstC < 0; r++) for (let c = 0; c < levelMap[r].length; c++) if (levelMap[r][c] === 'C') { firstC = c; break; }
  for (let r = 0; r < levelMap.length; r++) { let k = levelMap[r].indexOf('C'); if (k >= 0 && k < firstC) firstC = k; }
  b.cageX = (rm && firstC > rm.right) ? ((rm.right + 1 + firstC) / 2) * T : b.arenaRight - 36;
  b.ceilY = ceilRow * T;       // 天花板下緣的 y
  loadSandwormSprites();
  b.headX = b.arenaRight - 180; b.headY = b.groundY - TILE_SIZE + 4;   // 一開始盤在房間右邊的地上
  for (let seg of b.segments) { seg.x = b.headX; seg.y = b.groundY + TILE_SIZE; }
}

// 光束在某個高度能射多遠：從頭往前找那一排第一個實心方塊（'=' 薄平台不擋，跟原本一樣）
function sandwormBeamLengthAtY(b, worldY, maxLen) {
  let T = TILE_SIZE;
  if (maxLen === undefined) maxLen = (b.dir === 1) ? (b.arenaRight - b.headX) + 40 : (b.headX - b.arenaLeft) + 40;
  let r = floor(worldY / T);
  if (r < 0 || r >= levelMap.length) return maxLen;
  for (let d = T * 0.5; d < maxLen; d += T * 0.5) {
    let c = floor((b.headX + b.dir * d) / T);
    if (c < 0 || c >= levelMap[0].length) break;
    let tile = levelMap[r][c];
    if (tile !== ' ' && tile !== 'I' && tile !== 'A' && tile !== 'L' && tile !== 'F' && tile !== '|' && tile !== 'C' && tile !== 'O' && tile !== '=' && tile !== 'J') return d;
  }
  return maxLen;
}

// ---------------------------------------------------------------------
// 新造型（12/9 晚定稿：A 骨甲身體＋B 額頭的騎士盾與晶核；Gemini 畫、Claude 切圖）
//   sandworm/ 裡 12 張圖；還沒讀完時照舊畫原本的圓形體節
// ---------------------------------------------------------------------
const SANDWORM_SPRITE_NAMES = ["head_closed", "head_roar", "head_charge", "head_overheat",
  "shield_0", "shield_1", "shield_2", "shield_3", "body", "body_obsidian", "tail", "fins"];
// 盾在各張頭圖裡的位置（圖的像素：中心 x, y, 寬, 高, 傾斜）：被踩後換成裂開的盾蓋上去
const SANDWORM_SHIELD_POS = { head_closed: [55, 110, 92, 118, -0.18], head_roar: [114, 72, 86, 80, -0.1],
  head_charge: [100, 114, 92, 118, -0.18], head_overheat: [96, 116, 92, 118, -0.18] };
const SANDWORM_HEAD_H = 124, SANDWORM_BODY_H = 70, SANDWORM_TAIL_H = 70;   // 畫在遊戲裡的高度（像素；12/9 深夜縮小到貼近碰撞範圍）
const SANDWORM_BODY_STEP = 50;          // 身體圖沿身體曲線每隔幾像素放一張
const SANDWORM_HEAD_HIT_R = 44;         // 頭的碰撞半徑（加上主角半寬）；身體 30、尾巴 30
const SANDWORM_OUTLINE = "#1a0806";     // 圖的深色外框
let showSandwormHitbox = false;         // 按 H 顯示碰撞範圍（測試用，2-5 關卡中）
let sandwormSprites = null;
function loadSandwormSprites() {
  if (sandwormSprites || typeof loadImage !== "function") return;
  sandwormSprites = {};
  for (let n of SANDWORM_SPRITE_NAMES) loadImage(`sandworm/${n}.webp`, img => { sandwormSprites[n] = img; }, () => {});
}
function sandwormSpritesReady() {
  return !!sandwormSprites && SANDWORM_SPRITE_NAMES.every(n => sandwormSprites[n]);
}
// 盾裂到第幾階段：150 血，踩一下 40 → 110、70、30、倒下；火球也會慢慢扣
function sandwormShieldStage(b) { return b.hp > 110 ? 0 : b.hp > 70 ? 1 : b.hp > 30 ? 2 : 3; }

// 畫一節身體／尾巴：圖裡的「往頭的方向」是左邊；ang = 往前一節（靠頭那一節）的方向
function drawSandwormPiece(img, x, y, ang, h, flash) {
  let w = h * img.width / img.height;
  push(); translate(x, y);
  if (Math.cos(ang) > 0) { rotate(ang); scale(-1, 1); }   // 頭在右邊：左右翻過來（骨刺照樣朝上）
  else rotate(ang - PI);
  if (flash) drawingContext.filter = "brightness(2.2)";
  drawSandwormOutlined(img, 0, 0, w, h);
  drawingContext.filter = "none";
  pop();
}
// 加深色外框的版本（第一次用到時做一次，存在圖上）；以 (cx, cy) 為中心畫
function drawSandwormOutlined(img, cx, cy, w, h) {
  if (!img._outlined) {
    let pad = 8, src = img.canvas || img.elt, c = document.createElement("canvas");
    c.width = img.width + pad * 2; c.height = img.height + pad * 2;
    let g = c.getContext("2d");
    for (let a = 0; a < 16; a++) g.drawImage(src, pad + Math.cos(a / 16 * Math.PI * 2) * 6, pad + Math.sin(a / 16 * Math.PI * 2) * 6);
    g.globalCompositeOperation = "source-in"; g.fillStyle = SANDWORM_OUTLINE; g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = "source-over"; g.drawImage(src, pad, pad);
    img._outlined = { c, pad };
  }
  let o = img._outlined, k = w / img.width, ow = o.c.width * k, oh = o.c.height * k;
  drawingContext.drawImage(o.c, cx - ow / 2, cy - oh / 2, ow, oh);
}
// 按 H：畫出碰撞範圍（頭、身體、尾巴弱點）
function drawSandwormHitboxes(b) {
  let pw = (typeof BASE_HITBOX_W !== "undefined") ? BASE_HITBOX_W / 2 : 14;
  push(); noFill(); strokeWeight(2);
  for (let i = 0; i < b.segments.length; i++) {
    let sg = b.segments[i], isTail = i === b.segments.length - 1;
    stroke(isTail ? color(255, 220, 0) : (i === 0 ? color(255, 60, 60) : color(255, 120, 120, 180)));
    let r = (i === 0 ? SANDWORM_HEAD_HIT_R : 30) + pw;
    ellipse(sg.x, sg.y, r * 2, r * 2);
  }
  pop();
}

// ---------------------------------------------------------------------
// 開場動畫（12/9 晚，總製作人定稿）
//   門升起 → 騎士從右邊走進來 → 兩句台詞（按鍵／點擊推進）→ 地面隆起 → 騎士慘叫
//   → 沙蟲從騎士腳下衝出一口吞掉、騎士的盾「鏘」一聲卡到沙蟲額頭 → 沙蟲轉向主角大吼 → 音樂進、開打
// ---------------------------------------------------------------------
const SANDWORM_INTRO_LINES = ["哼……你以為那樣就能打倒我嗎？", "我黑曜石騎士，可沒有那麼容易——"];
const SANDWORM_INTRO_SCREAM = "啊——————！！！";
const SANDWORM_INTRO_MS = { RUMBLE: 900, SCREAM: 900, GULP: 1300, ROAR: 1500 };

function sandwormIntroGo(I, phase) { I.phase = phase; I.t0 = millis(); }

// 12/9 晚（GPT 審查）：開場期間主角位置真正鎖住——只關方向鍵不夠，擊退、牆跳、衝刺、重力都還會移動
//   進場那一刻存下位置；人在半空中的話放到正下方的地面上（不會停在半空中）
function captureSandwormIntroLock(b, playerH) {
  let T = TILE_SIZE, hh = (playerH || 46) / 2, col = floor(characterX / T);
  let y = characterY;
  for (let r = Math.max(0, floor((characterY + hh) / T)); r < levelMap.length; r++) {
    if (checkCollision(col * T + T / 2, r * T + T / 2, 2, 2)) { y = r * T - hh - 0.1; break; }
  }
  b.intro.lock = { x: characterX, y };
  enforceSandwormIntroLock();
}
// 每格呼叫兩次：沙蟲更新時（物理之前）、sketch.js 物理更新完之後；開場結束（b.intro 清掉）就不再鎖
function enforceSandwormIntroLock() {
  let rc = (typeof rescueCutscene !== "undefined") ? rescueCutscene : null;
  if (rc && rc.lock && rc.phase !== "WALK" && gameState === "PLAYING") {   // 救出萊昂時也鎖住位置
    characterX = rc.lock.x; characterY = rc.lock.y; velocityY = 0; knockbackVX = 0; isOnGround = true; return;
  }
  let b = (typeof sandwormBoss !== "undefined") ? sandwormBoss : null;
  if (!b || !b.intro || !b.intro.lock || gameState !== "PLAYING") return;
  characterX = b.intro.lock.x; characterY = b.intro.lock.y;
  velocityY = 0; knockbackVX = 0; isOnGround = true;
  if (typeof wallJumpLockTimer !== "undefined") { wallJumpLockTimer = 0; wallJumpImpulseVX = 0; }
  dashToggleActive = false; mobileDashLocked = false; currentSprintBonus = 0;
}

function updateSandwormIntro(b, floorY, undergroundY) {
  let I = b.intro, e = millis() - I.t0, T = TILE_SIZE;
  if (I.phase === "DOOR") {
    b.headY = undergroundY;
    if (e > (typeof KNIGHT_DOOR_RISE_MS !== "undefined" ? KNIGHT_DOOR_RISE_MS : 1500) + 200) sandwormIntroGo(I, "KNIGHT_IN");
  } else if (I.phase === "KNIGHT_IN") {
    I.kx = Math.max(I.knightX, I.kx - 3);
    if (I.kx <= I.knightX) { sandwormIntroGo(I, "TALK"); I.line = 0; I.lineT0 = millis(); playSFX("stomp"); }
  } else if (I.phase === "TALK") {
    let line = SANDWORM_INTRO_LINES[I.line];
    if (millis() - I.lineT0 > line.length * 45 + 2500) advanceSandwormIntro();   // 沒按鍵也會自己往下（不會卡住）
  } else if (I.phase === "RUMBLE") {
    if (e > SANDWORM_INTRO_MS.RUMBLE) { sandwormIntroGo(I, "SCREAM"); playSFX("brick"); }
  } else if (I.phase === "SCREAM") {
    if (e > SANDWORM_INTRO_MS.SCREAM) { sandwormIntroGo(I, "GULP"); playSFX("kick"); }
  } else if (I.phase === "GULP") {
    b.headX = I.knightX; b.dir = -1;
    let up = wormY(b, 3.2);
    if (e < 380) b.headY = lerp(undergroundY, up, e / 380);
    else b.headY = lerp(up, floorY - 18, constrain((e - 380) / 600, 0, 1));
    if (!I.knightGone && b.headY < b.groundY - 0.6 * T) { I.knightGone = true; I.shieldT0 = millis(); }   // 頭衝到騎士的位置：吞掉
    if (I.shieldT0 && !I.clang && millis() - I.shieldT0 > 600) {
      I.clang = true; playSFX("brick");
      floatingTexts.push({ text: "鏘！", x: b.headX - 20, y: b.headY - 120, vy: -1.2, life: 50 });
    }
    if (e > SANDWORM_INTRO_MS.GULP) { sandwormIntroGo(I, "ROAR"); I.roar = true; playSFX("stomp"); }
  } else if (I.phase === "ROAR") {
    b.dir = (characterX < b.headX) ? -1 : 1;
    b.headY = lerp(b.headY, floorY - 40 + sin(frameCount * 1.3) * 4, 0.2);
    if (e > SANDWORM_INTRO_MS.ROAR) {
      b.intro = null; b.state = "IDLE"; b.timer = 60;
      floatingTexts.push({ text: "⚠ 沙暴巨蟲覺醒！抓準喘息時機攻擊尾部弱點！", x: characterX - 110, y: characterY - 80, vy: -1, life: 130 });
    }
  }
}

function advanceSandwormIntro() {
  let b = sandwormBoss, I = b && b.intro;
  if (!I || I.phase !== "TALK" || millis() - I.lineT0 < 250) return;
  I.line++; I.lineT0 = millis();
  playSFX("mapMove");
  if (I.line >= SANDWORM_INTRO_LINES.length) { I.line = SANDWORM_INTRO_LINES.length - 1; sandwormIntroGo(I, "RUMBLE"); playSFX("stomp"); }
}
function isSandwormIntroActive() { return !!(typeof sandwormBoss !== "undefined" && sandwormBoss && sandwormBoss.intro && gameState === "PLAYING"); }
// sketch.js：開場中主角不能動（回傳 { left, right } 或 null）
function getSandwormIntroInputOverride() {
  if (isSandwormIntroActive()) return { left: false, right: false };
  // 救出萊昂：先自動往右走到籠子前，之後站著不動（走向城堡時是 WALK_TO_CASTLE，不經過這裡）
  if (rescueCutscene && gameState === "PLAYING" && rescueCutscene.phase !== "WALK") return { left: false, right: rescueCutscene.phase === "WALKUP" };
  return null;
}
// input.js：台詞時任意鍵／點擊推進；其他時候吃掉動作鍵（ESC 照常）
function handleSandwormIntroKey() {
  if (typeof handleRescueKey === "function" && handleRescueKey()) return true;   // 救出萊昂的對話
  if (!isSandwormIntroActive() || keyCode === ESCAPE) return false;
  advanceSandwormIntro(); return true;
}
function handleSandwormIntroPointer() {
  if (typeof handleRescuePointer === "function" && handleRescuePointer()) return true;
  if (!isSandwormIntroActive() || sandwormBoss.intro.phase !== "TALK") return false;
  advanceSandwormIntro(); return true;
}

function drawSandwormIntro(b) {
  let I = b.intro;
  if (!I) return;
  let e = millis() - I.t0, T = TILE_SIZE;
  // 騎士
  if (!I.knightGone && I.phase !== "DOOR") {
    push();
    let shake = (I.phase === "SCREAM") ? Math.sin(frameCount * 2.1) * 3 : (I.phase === "RUMBLE" ? Math.sin(frameCount * 1.3) * 1.2 : 0);
    let lift = (I.phase === "GULP") ? Math.max(0, (b.groundY - 0.4 * T) - b.headY) * 0.6 : 0;
    translate(I.kx + shake, b.groundY - 42 - lift);
    scale(characterX < I.kx ? 1 : -1, 1);   // 面向主角（騎士圖本來朝左）
    if (typeof drawKnight2 === "function") drawKnight2({ pose: I.phase === "KNIGHT_IN" ? ((Math.floor(I.kx / 12) % 2) ? "step" : "normal") : (I.phase === "SCREAM" ? "windup" : "normal") });
    pop();
  }
  // 地面隆起：沙塵＋背鰭
  if (I.phase === "RUMBLE" || I.phase === "SCREAM") {
    push(); noStroke(); fill(233, 196, 106, 200);
    let w = 70 + (I.phase === "SCREAM" ? 40 : e / SANDWORM_INTRO_MS.RUMBLE * 30);
    ellipse(I.knightX + sin(frameCount * 0.9) * 4, b.groundY, w, 22);
    if (sandwormSpritesReady() && I.phase === "SCREAM") { let fi = sandwormSprites.fins, fh = 34; imageMode(CENTER); image(fi, I.knightX, b.groundY - fh / 2 + 8, fh * fi.width / fi.height, fh); }
    pop();
  }
  // 慘叫：刺刺的黃色對話框
  if (I.phase === "SCREAM" || (I.phase === "GULP" && e < 300)) {
    push(); translate(I.kx, b.groundY - 150); scale(0.85 + Math.sin(frameCount * 0.6) * 0.04);
    textSize(20); textStyle(BOLD);
    let w = textWidth(SANDWORM_INTRO_SCREAM) * 1.45 + 34, h = 64;
    stroke(40, 0, 0); strokeWeight(3); fill(255, 236, 90);
    beginShape(); for (let i = 0; i < 40; i++) { let a = i / 40 * TWO_PI, r = (i % 2 === 0) ? 1 : 0.78; vertex(Math.cos(a) * w / 2 * r, Math.sin(a) * h / 2 * r * 1.15); } endShape(CLOSE);
    noStroke(); fill(170, 10, 10); textAlign(CENTER, CENTER); text(SANDWORM_INTRO_SCREAM, 0, 1);
    if (typeof dialogVoiceTick === "function") dialogVoiceTick("騎士", "knightScream:" + I.t0, Math.min(SANDWORM_INTRO_SCREAM.length, Math.floor(e / 40)), SANDWORM_INTRO_SCREAM);
    pop();
  }
  // 騎士的盾從沙蟲嘴裡飛起來，「鏘」一聲卡到額頭
  if (I.shieldT0 && sandwormSpritesReady()) {
    let k = constrain((millis() - I.shieldT0) / 600, 0, 1);
    if (k < 1) {
      let sx = I.knightX, sy = b.groundY - 60, tx = b.headX - 18, ty = b.headY - 70;
      let x = lerp(sx, tx, k), y = lerp(sy, ty, k) - Math.sin(k * PI) * 110;
      push(); imageMode(CENTER); translate(x, y); rotate(k * TWO_PI * 1.5); image(sandwormSprites.shield_0, 0, 0, 44, 58); pop();
    } else if (millis() - I.shieldT0 < 760) {
      push(); noStroke(); fill(255, 255, 255, 220 * (1 - (millis() - I.shieldT0 - 600) / 160)); ellipse(b.headX - 18, b.headY - 70, 90, 90); pop();
    }
  }
  // 螢幕座標：台詞框、Boss 名字
  push(); resetMatrix();
  if (I.phase === "TALK") {
    let line = SANDWORM_INTRO_LINES[I.line];
    let bw = min(760, width * 0.9), bh = min(120, height * 0.24), bx = width / 2 - bw / 2, by = height * 0.62 - bh / 2;
    stroke("#9B7BE0"); strokeWeight(4); fill(16, 12, 28, 238); rect(bx, by, bw, bh, 14);
    noStroke(); textAlign(LEFT, TOP); textStyle(BOLD); fill("#C9B6FF"); textSize(min(20, bw * 0.03)); text("黑曜石騎士", bx + 24, by + 14);
    fill("#F1F5F9"); textSize(min(23, bw * 0.034));
    let n = constrain(Math.floor((millis() - I.lineT0) / 45), 0, line.length);
    text(line.slice(0, n), bx + 24, by + 48, bw - 48, bh - 56);
    if (typeof dialogVoiceTick === "function") dialogVoiceTick("騎士", "wormIntro:" + I.lineT0, n, line);
    if ((millis() % 900) < 500) { fill("#C9B6FF"); textAlign(RIGHT, BOTTOM); textSize(14); text(controlMode === "MOBILE" ? "點一下繼續 ▼" : "按任意鍵繼續 ▼", bx + bw - 18, by + bh - 10); }
  }
  if (I.phase === "ROAR") {
    let a = constrain(e / 300, 0, 1) * (1 - constrain((e - 1200) / 300, 0, 1));
    textAlign(CENTER, CENTER); textStyle(BOLD); textSize(min(64, width * 0.05));
    stroke(30, 10, 10, 255 * a); strokeWeight(8); fill(255, 209, 102, 255 * a);
    text("沙暴巨蟲", width / 2 + Math.sin(frameCount * 1.7) * 3, height * 0.28);
    noStroke(); textSize(min(20, width * 0.018)); fill(255, 255, 255, 230 * a);
    text("SANDWORM GUARDIAN", width / 2, height * 0.28 + 52);
  }
  pop();
}

// Boss 戰時背景壓暗多少（0～1），讓沙蟲跟背景的骨骸分得開（level_backdrops.js 呼叫）
function getSandwormBackdropDim() {
  let b = (typeof sandwormBoss !== "undefined") ? sandwormBoss : null;
  if (!b || currentWorld !== 2 || currentLevel !== 5 || !b.camT) return 0;
  return 0.45 * b.camT;
}

// 現在用哪一張頭：蓄力與光束＝晶核發光、出招後喘息＝過熱、被踩反制＝吼叫、其他＝閉嘴
function sandwormHeadSprite(b) {
  if (b.intro && b.intro.roar) return "head_roar";
  if (b.state === "HYPER_BEAM" || (b.state === "TELEGRAPH" && b.nextAttack === "HYPER_BEAM")) return "head_charge";
  if (b.state === "WEAK_EXPOSE") return "head_overheat";
  if (b.state === "COUNTER_SHOCK" || b.state === "TRAIN_CHARGE" || (b.state === "BURROW_AMBUSH" && b.subPhase === "ERUPT")) return "head_roar";
  return "head_closed";
}

// 沙蟲用的高度（全部相對地面 G）
function wormY(b, tilesAboveGround) { return b.groundY - tilesAboveGround * TILE_SIZE; }

// Boss 房的鏡頭：開打後畫面縮小到整間房間都看得到（以電腦全螢幕為準，需求 2-(6)）
function updateSandwormArenaCam(b) {
  let inside = b.room && characterX > b.arenaLeft && characterX < b.arenaRight;
  let want = (b.room && (b.active || b.intro) && inside) ? 1 : 0;
  b.camT = lerp(b.camT || 0, want, want ? 0.06 : 0.04);
  if (Math.abs(b.camT - want) < 0.002) b.camT = want;
}
function getSandwormArenaZoom(baseZoom) {
  let b = sandwormBoss;
  if (!b || !b.room || !(b.camT > 0) || currentWorld !== 2 || currentLevel !== 5) return null;
  let T = TILE_SIZE, rm = b.room;
  let roomW = (rm.right - rm.left + 1) * T, roomH = levelMap.length * T;
  let fit = Math.min(baseZoom, width / roomW, height / roomH);
  return lerp(baseZoom, fit, b.camT);
}
function applySandwormArenaCamera(camX, viewWorldW) {
  let b = sandwormBoss;
  if (!b || !b.room || !(b.camT > 0) || currentWorld !== 2 || currentLevel !== 5) return camX;
  let T = TILE_SIZE, L = b.room.left * T, R = (b.room.right + 1) * T;
  let target = (R - L >= viewWorldW) ? constrain(camX, L, R - viewWorldW) : L + (R - L - viewWorldW) / 2;
  return lerp(camX, target, b.camT);
}

function updateSandwormBoss(playerW, playerH) {
  if (!sandwormBoss) return;
  let b = sandwormBoss;
  if (!b.sandDust) b.sandDust = [];

  // 1. 玩家走進 48 格大競技場後自動關門開戰
  if (b.groundY === undefined) setupSandwormArena(b);
  updateSandwormArenaCam(b);
  if (!b.active && !b.doorOpened && characterX > b.arenaLeft + 90) {
    b.active = true;
    b.doorLocked = true;
    b.engagedAt = millis();   // 門從地面升起（跟騎士房同一套）
    wormShockwaves = [];
    playSFX("brick");
    // 12/9 晚（需求 2-(7)）：先播開場——黑曜石騎士回來說自己沒死，話沒說完就被沙蟲一口吞掉，沙蟲大吼後才開打
    b.state = "INTRO";
    b.intro = { phase: "DOOR", t0: millis(), kx: b.arenaRight - 60, knightX: b.arenaLeft + (b.arenaRight - b.arenaLeft) * 0.62, line: 0 };
    b.headX = b.intro.knightX; b.headY = b.groundY + 2.5 * TILE_SIZE;
    for (let seg of b.segments) { seg.x = b.headX; seg.y = b.groundY + 3 * TILE_SIZE; }
    captureSandwormIntroLock(b, playerH);
  }
  enforceSandwormIntroLock();

  // 開戰期間把玩家限制在競技場左右石門之間，避免穿牆
  if (b.doorLocked && gameState === "PLAYING") {
    characterX = constrain(characterX, b.arenaLeft + 24, b.arenaRight - 24);
  }

  // 更新掉落巨石（招式1）
  for (let i = wormRocks.length - 1; i >= 0; i--) {
    let rk = wormRocks[i];
    if (rk.warnTimer > 0) {
      rk.warnTimer--;
      continue;
    }
    rk.vy += 0.48;
    rk.y += rk.vy;
    if (gameState === "PLAYING" && invincibleTimer <= 0 && starTimer <= 0 &&
         abs(characterX - rk.x) < (playerW / 2 + rk.r * 0.75) &&
         abs(characterY - rk.y) < (playerH / 2 + rk.r * 0.75)) {
       wormRocks.splice(i, 1);
       if (powerLevel === 3 && powerType === "cactus" && isCrouching) {
         invincibleTimer = 1000;
         knockbackVX = (characterX < rk.x ? -1 : 1) * 7.5;
         playSFX("stomp");
         floatingTexts.push({ text: "🌵 尖刺格擋！", x: characterX - 30, y: characterY - 40, vy: -1.2, life: 45 });
         continue;
       }
       takeDamage();
       return;
     }
    if (rk.y > b.groundY + TILE_SIZE / 2) {
      wormRocks.splice(i, 1);
    }
  }

  // 更新落地沙浪衝擊波（招式4）
  for (let i = wormShockwaves.length - 1; i >= 0; i--) {
    let sw = wormShockwaves[i];
    sw.x += sw.vx;
    sw.life--;
    if (gameState === "PLAYING" && invincibleTimer <= 0 && starTimer <= 0 &&
         abs(characterX - sw.x) < (playerW / 2 + 16) &&
         abs(characterY - sw.y) < (playerH / 2 + 24)) {
       wormShockwaves.splice(i, 1);
       if (powerLevel === 3 && powerType === "cactus" && isCrouching) {
         invincibleTimer = 1000;
         knockbackVX = (sw.vx < 0 ? -1 : 1) * 8.0;
         playSFX("stomp");
         floatingTexts.push({ text: "🌵 尖刺格擋！", x: characterX - 30, y: characterY - 40, vy: -1.2, life: 45 });
         continue;
       }
       takeDamage();
       return;
     }
    if (sw.life <= 0 || sw.x < b.arenaLeft || sw.x > b.arenaRight) {
      wormShockwaves.splice(i, 1);
    }
  }

  if (b.hurtFlash > 0) b.hurtFlash--;
  if (!b.active || b.state === "DEFEATED") {
    // 擊敗後走到神殿右側大門：觸發拯救新角色或直接過關
    if (b.doorOpened && gameState === "PLAYING" && !unlockedNewChar && !rescueCutscene && characterX > b.cageX - 3.4 * TILE_SIZE) {
      startRescueCutscene(b);
    } else if (b.doorOpened && gameState === "PLAYING" && characterX > b.arenaRight - 80) {
      if (unlockedNewChar && !rescueCutscene) {
        gameState = "WALK_TO_CASTLE";
        castleTargetX = b.arenaRight + 20;
      }
    }
    return;
  }

  b.timer--;
  let floorY = b.groundY - TILE_SIZE + 4;          // 頭貼著地面時的中心高度（舊地圖 = 12×TILE+4）
  let undergroundY = b.groundY + 2.5 * TILE_SIZE;  // 藏在地底下的高度

  // === 5 種攻擊模組狀態機 ===
  if (b.state === "INTRO") {
    updateSandwormIntro(b, floorY, undergroundY);
  } else if (b.state === "IDLE") {
    // 12/9 晚：平時盤在地上（貼地，總製作人需求 2-(2)），頭抬一點點；尾巴埋在沙裡，不會白白給人踩
    b.headX += sin(frameCount * 0.06) * 2.2;
    b.headY = lerp(b.headY, floorY - 18 + sin(frameCount * 0.05) * 6, 0.08);
    if (b.timer <= 0) {
      let pool = ["ROCKFALL", "TRAIN_CHARGE", "BURROW_AMBUSH", "ARC_LEAP", "HYPER_BEAM"].filter(a => a !== b.lastAttack);
      b.nextAttack = random(pool);
      b.lastAttack = b.nextAttack;
      b.state = "TELEGRAPH";
      b.timer = 75;
      playSFX("stomp");
    }
  } else if (b.state === "TELEGRAPH") {
    // 前搖蓄力震動
    b.headX += sin(frameCount * 0.9) * 4;
    if (b.timer <= 0) {
      b.state = b.nextAttack;
      if (b.state === "ROCKFALL") {
        // 【招式 1：天崩巨石雨】
        b.timer = 120;
        for (let k = 0; k < 8; k++) {
          wormRocks.push({
            x: random(b.arenaLeft + 80, b.arenaRight - 80),
            y: b.ceilY + 45, vy: 0, r: 22, warnTimer: 35 + k * 9
          });
        }
      } else if (b.state === "TRAIN_CHARGE") {
        // 【招式 2：裝甲列車雙趟狂衝】
        b.dir = (characterX < b.headX) ? -1 : 1;
        b.headX = (b.dir === -1) ? (b.arenaRight - 50) : (b.arenaLeft + 50);
        b.headY = floorY;
        b.vx = b.dir * 11.5;
        b.chargeBounces = 1;
        b.timer = 140;
      } else if (b.state === "BURROW_AMBUSH") {
        // 【招式 3：地底鑽潛追蹤破土】
        b.subPhase = "DIVE";
        b.timer = 95;
        b.ambushX = characterX;
      } else if (b.state === "ARC_LEAP") {
        // 【招式 4：巨蟲天際飛撲＋落地沙浪】
        b.dir = (characterX < b.headX) ? -1 : 1;
        b.arcStartX = b.headX;
        b.arcEndX = constrain(characterX + b.dir * 80, b.arenaLeft + 100, b.arenaRight - 100);
        b.arcProgress = 0;
        b.timer = 85;
      } else if (b.nextAttack === "HYPER_BEAM") {
        // 【招式 5：中左 / 中右全場擴展光束（持續 3 秒 = 180 幀，需蹲下躲避）】
        let arenaMidX = (b.arenaLeft + b.arenaRight) / 2;
        let onRightSide = (characterX < arenaMidX);
        b.dir = onRightSide ? -1 : 1; // 在中右就往左射，在中左就往右射
        b.headX = onRightSide ? (arenaMidX + 260) : (arenaMidX - 260);
        b.headY = wormY(b, 4.5);
        b.beamMaxTimer = 180; // 3 秒（60fps * 3）
        b.timer = 180;
        b.beamHasHit = false;
      }
    }
  } else if (b.state === "ROCKFALL") {
    b.headY = lerp(b.headY, floorY - 18, 0.08);
    if (b.timer <= 0) {
      b.state = "WEAK_EXPOSE";
      b.timer = 95;
    }
  } else if (b.state === "TRAIN_CHARGE") {
    b.headX += b.vx;
    if ((b.vx > 0 && b.headX >= b.arenaRight - 50) || (b.vx < 0 && b.headX <= b.arenaLeft + 50)) {
      if (b.chargeBounces > 0) {
        b.chargeBounces--;
        b.vx *= -1;
        b.dir *= -1;
        playSFX("brick");
      } else {
        b.state = "WEAK_EXPOSE";
        b.timer = 95;
      }
    }
    if (b.timer <= 0) {
      b.state = "WEAK_EXPOSE";
      b.timer = 95;
    }
  } else if (b.state === "BURROW_AMBUSH") {
    if (b.subPhase === "DIVE") {
      b.headY = lerp(b.headY, undergroundY, 0.16);
      // 地面沙塵追蹤玩家位置
      b.ambushX = lerp(b.ambushX, characterX, 0.09);
      b.ambushX = constrain(b.ambushX, b.arenaLeft + 80, b.arenaRight - 80);
      if (b.timer <= 42) {
        b.subPhase = "ERUPT";
        b.headX = b.ambushX;
        b.vy = -Math.sqrt(2 * 0.65 * 15 * TILE_SIZE);   // 12/9 晚：衝出最高 15 格（需求 2-(5)；之前 -21 約 7 格）
        b.headY = floorY;
        playSFX("brick");
      }
    } else {
      b.vy += 0.65;
      b.headY += b.vy;
      if (b.vy > 0 && b.headY >= floorY) {
        b.headY = floorY;
        b.vy = 0;
        b.state = "WEAK_EXPOSE";
        b.timer = 95;
      }
    }
  } else if (b.state === "ARC_LEAP") {
    b.arcProgress = min(1, b.arcProgress + 0.017);
    b.headX = lerp(b.arcStartX, b.arcEndX, b.arcProgress);
    b.headY = floorY - sin(b.arcProgress * PI) * 320;
    if (b.arcProgress >= 1) {
      b.headY = floorY;
      playSFX("brick");
      // 落地向左右兩側噴出沙浪衝擊波！
      wormShockwaves.push({ x: b.headX - 30, y: b.groundY - 0.4 * TILE_SIZE, vx: -7.5, life: 95 });
      wormShockwaves.push({ x: b.headX + 30, y: b.groundY - 0.4 * TILE_SIZE, vx: 7.5, life: 95 });
      b.state = "WEAK_EXPOSE";
      b.timer = 95;
    }
  } else if (b.state === "HYPER_BEAM") {
    // 固定在中左/中右穩定蓄力與擴展，不再亂角度插自己腳
    b.headY = lerp(b.headY, wormY(b, 4.5), 0.15);
    let elapsed = (b.beamMaxTimer || 180) - b.timer; // 0 -> 180
    // 前 30 幀：小小一條預警光線；30 幀後：一路擴大成覆蓋全場的光（持續到 180 幀結束）
    let expandProg = constrain((elapsed - 30) / 75, 0, 1);
    let beamHalfH = lerp(6, 260, expandProg);

    if (expandProg > 0.08 && gameState === "PLAYING" && invincibleTimer <= 0 && starTimer <= 0) {
      let inBeamX = (b.dir === 1)
        ? (characterX >= b.headX - 10 && characterX <= b.arenaRight + 40)
        : (characterX <= b.headX + 10 && characterX >= b.arenaLeft - 40);
      let inBeamY = abs(characterY - b.headY) < beamHalfH;

      // 12/9 晚：用主角身體那一排檢查（之前只看頭部那一排，光束擴大後根本擋不到；需求 2-(4)）
      let isBlocked = inBeamX && sandwormBeamLengthAtY(b, characterY) < Math.abs(characterX - b.headX) - 10;

      // 只有蹲下（isCrouching）才能躲過全場擴展光束，且每次光束最多命中一次
      if (!isBlocked && inBeamX && inBeamY && !isCrouching && !b.beamHasHit) {
        b.beamHasHit = true;
        takeDamage();
      }
    }
    if (b.timer <= 0) {
      b.state = "WEAK_EXPOSE";
      b.timer = 95;
    }
  } else if (b.state === "WEAK_EXPOSE") {
    // 只有大招結束後的 1.5 秒喘息期，巨蟲才會趴低把發光尾核露在地面高度給玩家踩！
    b.headY = lerp(b.headY, floorY, 0.14);
    if (b.timer <= 0) {
      b.state = "IDLE";
      b.timer = 90;
    }
  } else if (b.state === "COUNTER_SHOCK") {
    // 【被踩中後的震波反制狀態】：原地猛烈甩尾把玩家震走，隨後立刻恢復警戒
    b.headX += sin(frameCount * 1.1) * 7;
    b.headY = lerp(b.headY, wormY(b, 5), 0.15);
    if (b.timer <= 0) {
      b.state = "IDLE";
      b.timer = 20;
    }
  }

  // === 更新 16 節巨型身體（非喘息期時，後半段自動蜷縮抬高或沉沙保護弱點） ===
  if (b.segments.length < 16) {
    while (b.segments.length < 16) {
      b.segments.push({ x: b.headX, y: b.headY });
    }
  }
  b.segments[0].x = b.headX;
  b.segments[0].y = b.headY;

  let isTailVulnerable = (b.state === "WEAK_EXPOSE");
  let waveAmp = (b.state === "TRAIN_CHARGE") ? 14 : ((b.state === "COUNTER_SHOCK") ? 18 : 9);
  let waveSpeed = (b.state === "TRAIN_CHARGE") ? 0.28 : 0.16;

  for (let i = 1; i < b.segments.length; i++) {
    let prev = b.segments[i - 1];
    let cur = b.segments[i];
    let dx = prev.x - cur.x;
    let dy = prev.y - cur.y;
    let d = max(0.001, sqrt(dx * dx + dy * dy));
    let nx = dx / d;
    let ny = dy / d;
    // 垂直於連線方向的法向量，用來做蛇形軟Q扭動
    let perpX = -ny;
    let perpY = nx;
    let flexRatio = map(i, 1, b.segments.length - 1, 0.55, 1.35);
    let wave = sin(frameCount * waveSpeed - i * 0.55) * waveAmp * flexRatio;

    let spacing = 31;
    let targetX = prev.x - nx * spacing + perpX * wave;
    let targetY = prev.y - ny * spacing + perpY * wave;

    // 12/9 晚：非喘息期時，尾巴往下埋進沙裡（之前是往上翹，整條蟲看起來像從天花板垂下來）
    if (!isTailVulnerable && b.state !== "BURROW_AMBUSH" && i >= 11) {
      targetY = Math.max(targetY, b.groundY + (i - 10) * 9);
    } else if (i >= 6) {
      targetY = Math.min(targetY, b.groundY - 30);   // 其他時候身體不會鑽進地板
    }
    // 在地上的招式（待機、蓄力、巨石雨、狂衝、喘息）：身體貼地，不會整條翹到半空中
    if (["IDLE", "TELEGRAPH", "ROCKFALL", "TRAIN_CHARGE", "WEAK_EXPOSE"].indexOf(b.state) >= 0) targetY = Math.max(targetY, b.groundY - 1.6 * TILE_SIZE);

    // 軟Q彈性追隨（越往後越有甩鞭感）
    let spring = map(i, 1, b.segments.length - 1, 0.42, 0.28);
    cur.x = lerp(cur.x, targetX, spring);
    cur.y = lerp(cur.y, targetY, spring);
  }

  // 開場動畫：衝出來吞騎士之前，整條蟲藏在沙底下
  if (b.state === "INTRO" && b.intro && ["DOOR", "KNIGHT_IN", "TALK", "RUMBLE", "SCREAM"].indexOf(b.intro.phase) >= 0) {
    for (let seg of b.segments) { seg.x = b.headX; seg.y = b.groundY + 3 * TILE_SIZE; }
  }

  // 鑽潛階段時整條蟲身沉入沙底
  if (b.state === "BURROW_AMBUSH" && b.subPhase === "DIVE") {
    for (let seg of b.segments) {
      seg.y = lerp(seg.y, undergroundY, 0.2);
    }
  }

  if (b.state === "INTRO") return;   // 開場動畫中：不判定碰撞、不受傷

  let tail = b.segments[b.segments.length - 1];

  // 統一傷害與「受擊震波彈開反制」邏輯
  const damageSandworm = (dmg, hitX, hitY, triggerRepel = false) => {
    b.hp -= dmg;
    b.hurtFlash = 10;
    score += 300 * dmg;
    playSFX("kick");
    floatingTexts.push({ text: `-${dmg * 10} 弱點重擊！`, x: hitX - 35, y: hitY - 30, vy: -1.5, life: 55 });

    if (b.hp <= 0) {
      b.hp = 0;
      b.state = "DEFEATED";
      b.active = false;
      b.doorLocked = false;
      b.doorOpened = true;
      wormRocks = [];
      wormShockwaves = [];
      score += 25000;
      playSFX("clear");
      floatingTexts.push({ text: "沙暴巨蟲擊破！神殿大門已開啟！", x: characterX - 95, y: characterY - 70, vy: -1.2, life: 140, isOneUp: true });
      return;
    }

    // 只要被玩家近身踩踏或衝刺撞中，巨蟲立刻釋放高壓沙暴震波把玩家強行彈飛，絕不給連踩！
    if (triggerRepel) {
      let pushDir = (characterX < hitX) ? -1 : 1;
      knockbackVX = pushDir * 15.5;
      velocityY = -13.5;
      invincibleTimer = max(invincibleTimer, 600);
      b.state = "COUNTER_SHOCK";
      b.timer = 32;
      b.shockRingR = 20;
      playSFX("brick");
      floatingTexts.push({ text: "💥 沙暴震波反制！", x: hitX - 45, y: hitY - 55, vy: -1.6, life: 55 });
    }
  };

  // 火球命中尾部弱點（僅在弱點未沉入地底時有效）
  for (let i = playerFireballs.length - 1; i >= 0; i--) {
    let fb = playerFireballs[i];
    if (tail.y < b.groundY + TILE_SIZE / 2 && dist(fb.x, fb.y, tail.x, tail.y) < 42) {
      playerFireballs.splice(i, 1);
      damageSandworm(10, tail.x, tail.y, false);
      if (b.state === "DEFEATED") return;
    }
  }

  // 仙人掌飛針命中尾部弱點
  for (let i = cactusNeedles.length - 1; i >= 0; i--) {
    let nd = cactusNeedles[i];
    if (tail.y < b.groundY + TILE_SIZE / 2 && dist(nd.x, nd.y, tail.x, tail.y) < 42) {
      nd.life = 0;
      damageSandworm(8, tail.x, tail.y, false);
      if (b.state === "DEFEATED") return;
    }
  }

  // 玩家本體與巨蟲碰撞判定
  // 0. 招式 3（BURROW_AMBUSH）地底鑽潛破土衝出瞬間（ERUPT）：直接判定巨蟲頭部衝出點，避免體節延遲與高度過濾漏判
  if (gameState === "PLAYING" && b.state === "BURROW_AMBUSH" && b.subPhase === "ERUPT" && b.headY <= b.groundY + 0.4 * TILE_SIZE) {
    if (dist(characterX, characterY, b.headX, b.headY) < (playerW / 2 + SANDWORM_HEAD_HIT_R)) {
      if (starTimer > 0) {
        damageSandworm(5, b.headX, b.headY, true);
        return;
      } else if (powerLevel === 3 && powerType === "cactus" && isCrouching && invincibleTimer <= 0) {
        invincibleTimer = 1000;
        knockbackVX = (characterX < b.headX ? -1 : 1) * 10.5;
        playSFX("stomp");
        floatingTexts.push({ text: "🌵 尖刺格擋！", x: characterX - 30, y: characterY - 40, vy: -1.2, life: 45 });
      } else if (invincibleTimer <= 0) {
        takeDamage();
        return;
      }
    }
  }

  if (gameState === "PLAYING" && tail.y < b.groundY + TILE_SIZE / 2) {
    // 1. 判定是否命中「發光尾部弱點」
    if (b.state !== "COUNTER_SHOCK" && dist(characterX, characterY, tail.x, tail.y) < (playerW / 2 + 30)) {
      if (velocityY > 0 || starTimer > 0 || (powerType === "speed" && currentSprintBonus >= 0.85)) {
        damageSandworm(40, tail.x, tail.y, true); // 踩踏弱點傷害 40（4 下擊敗），並觸發震波彈開！
        return;
      }
    }

    // 2. 判定前面 15 節巨型帶刺裝甲身體（半徑加大至 34px）
    for (let i = 0; i < b.segments.length - 1; i++) {
      let seg = b.segments[i];
      if (seg.y > b.groundY + TILE_SIZE / 2) continue;
      if (dist(characterX, characterY, seg.x, seg.y) < (playerW / 2 + (i === 0 ? SANDWORM_HEAD_HIT_R : 30))) {   // 12/9 深夜：頭的範圍跟頭的圖一樣大
        if (starTimer > 0) {
          damageSandworm(5, seg.x, seg.y, true);
          return;
        } else if (powerLevel === 3 && powerType === "cactus" && isCrouching && invincibleTimer <= 0) {
          invincibleTimer = 1000;
          knockbackVX = (characterX < seg.x ? -1 : 1) * 10.5;
          playSFX("stomp");
          floatingTexts.push({ text: "🌵 尖刺格擋！", x: characterX - 30, y: characterY - 40, vy: -1.2, life: 45 });
          continue;
        } else if (powerType === "speed" && currentSprintBonus >= 0.85) {
          let pushDir = (characterX < seg.x) ? -1 : 1;
          knockbackVX = pushDir * 10.5;
          velocityY = -7;
          currentSprintBonus = 0;
          playerStunTimer = 3000;
          playSFX("stomp");
          floatingTexts.push({ text: "撞到巨型刺甲！自暈 3 秒！", x: characterX - 65, y: characterY - 50, vy: -1.2, life: 70 });
          return;
        } else if (invincibleTimer <= 0) {
          takeDamage();
          return;
        }
      }
    }
  }
}

function drawSandwormBoss() {
  if (!sandwormBoss) return;
  let b = sandwormBoss;

  // 1. 繪製競技場左右厚重封印石門
  if (b.groundY === undefined) return;
  if (b.doorLocked && !b.room) {   // 地圖上有 J 門時由騎士房的門畫（miniboss_knight.js），這裡只畫舊地圖的石門
    fill("#5C4033");
    stroke("#2B190E");
    strokeWeight(4);
    rect(b.arenaLeft - 18, b.ceilY, 28, b.groundY - b.ceilY);
    rect(b.arenaRight - 10, b.ceilY, 28, b.groundY - b.ceilY);
  }

  // 2. 招式 1：掉落巨石與紅線預警
  for (let rk of wormRocks) {
    if (rk.warnTimer > 0) {
      stroke(255, 59, 48, 180);
      strokeWeight(2.5);
      line(rk.x, b.ceilY + 40, rk.x, b.groundY);
      noStroke();
      fill("#FF3B30");
      triangle(rk.x - 10, b.ceilY + 54, rk.x + 10, b.ceilY + 54, rk.x, b.ceilY + 70);
    } else {
      fill("#7F5539");
      stroke("#3D1E16");
      strokeWeight(2.5);
      ellipse(rk.x, rk.y, rk.r * 2.1, rk.r * 1.9);
    }
  }

  // 3. 招式 3：地底鑽潛沙塵追蹤預警
  if (b.active && b.state === "BURROW_AMBUSH" && b.subPhase === "DIVE") {
    noStroke();
    fill("#E9C46A");
    let rumble = sin(frameCount * 0.8) * 6;
    ellipse(b.ambushX + rumble, b.groundY, 95, 26);
    fill("#FF5400");
    triangle(b.ambushX - 14, b.groundY - 0.8 * TILE_SIZE, b.ambushX + 14, b.groundY - 0.8 * TILE_SIZE, b.ambushX, b.groundY - 1.6 * TILE_SIZE);
  }

  // 3.5 招式 4：飛撲落地與沙浪震波紅線預警（世界座標空間對齊落點）
  if (b.active && b.state === "ARC_LEAP" && b.arcProgress > 0.5 && b.arcProgress < 0.95) {
    let groundY = b.groundY;
    let pulseAlpha = 140 + sin(frameCount * 0.45) * 70;
    push();
    // 落點垂直警示紅線
    stroke(255, 59, 48, pulseAlpha);
    strokeWeight(3);
    line(b.arcEndX, b.ceilY + 2 * TILE_SIZE, b.arcEndX, groundY);
    // 地面落點紅圈與左右沙浪擴散方向預警箭頭
    noStroke();
    fill(255, 59, 48, pulseAlpha);
    ellipse(b.arcEndX, groundY - 2, 54, 14);
    triangle(b.arcEndX - 10, groundY - 24, b.arcEndX + 10, groundY - 24, b.arcEndX, groundY - 8);
    // 左側沙浪擴散預警
    triangle(b.arcEndX - 38, groundY - 14, b.arcEndX - 38, groundY - 2, b.arcEndX - 54, groundY - 8);
    // 右側沙浪擴散預警
    triangle(b.arcEndX + 38, groundY - 14, b.arcEndX + 38, groundY - 2, b.arcEndX + 54, groundY - 8);
    pop();
  }

  // 4. 招式 4：落地沙浪衝擊波
  for (let sw of wormShockwaves) {
    noStroke();
    fill("#F4A261");
    arc(sw.x, sw.y + 16, 44, 52, PI, TWO_PI);
    fill("#FFF3B0");
    arc(sw.x, sw.y + 16, 26, 32, PI, TWO_PI);
  }

  if (b.state === "DEFEATED") return;

  // 4.5 鑽地時沙面上露出背鰭（新造型）
  if (b.active && b.state === "BURROW_AMBUSH" && b.subPhase === "DIVE" && sandwormSpritesReady()) {
    let fi = sandwormSprites.fins, fh = 46, fw = fh * fi.width / fi.height;
    push(); imageMode(CENTER); image(fi, b.ambushX + sin(frameCount * 0.8) * 4, b.groundY - fh / 2 + 6, fw, fh); pop();
  }

  // 5'. 新造型：尾巴 → 身體 → 頭（頭最後畫，蓋在最上面）
  //   12/9 深夜（總製作人實機：看不出碰撞箱和弱點、圖接得不好）：
  //   - 每張圖加深色粗外框（跟背景的骨骸分開）、Boss 戰時背景壓暗（level_backdrops.js）
  //   - 身體改成沿著身體曲線「每隔固定距離」放一張（之前每一節都畫，轉彎時疊成一團）
  //   - 頭、身體畫的大小貼近實際的碰撞範圍；喘息時尾巴上方有「▼ 弱點」箭頭
  if (sandwormSpritesReady()) {
    let S = sandwormSprites, n = b.segments.length, flash = b.hurtFlash > 0, T = TILE_SIZE;
    let tail = b.segments[n - 1], tp = b.segments[n - 2];
    if (tail.y <= b.groundY + T) {
      if (b.state === "WEAK_EXPOSE") {   // 弱點：尾巴發光
        let pulse = 76 + sin(frameCount * 0.35) * 12;
        push(); noStroke(); fill(255, 120, 40, 140); ellipse(tail.x, tail.y, pulse * 1.4, pulse * 1.1);
        noFill(); stroke(255, 230, 120, 230); strokeWeight(4); ellipse(tail.x, tail.y, pulse * 1.05, pulse * 0.85); pop();
      }
      drawSandwormPiece(S.tail, tail.x, tail.y, atan2(tp.y - tail.y, tp.x - tail.x), SANDWORM_TAIL_H, flash);
    }
    // 身體：沿著頭 → 尾的折線，每隔 SANDWORM_BODY_STEP 放一張（從尾巴那端往頭畫，靠頭的蓋在上面）
    let pts = b.segments.slice(0, n - 1), placed = [], acc = 0, next = SANDWORM_BODY_STEP * 0.9;
    for (let k = 1; k < pts.length; k++) {
      let a = pts[k - 1], c = pts[k], len = dist(a.x, a.y, c.x, c.y);
      while (acc + len >= next) {
        let t = (next - acc) / len;
        placed.push({ x: lerp(a.x, c.x, t), y: lerp(a.y, c.y, t), ang: atan2(a.y - c.y, a.x - c.x), idx: placed.length });
        next += SANDWORM_BODY_STEP;
      }
      acc += len;
    }
    for (let q = placed.length - 1; q >= 0; q--) {
      let pc = placed[q];
      if (pc.y > b.groundY + T) continue;
      drawSandwormPiece(pc.idx % 3 === 1 ? S.body_obsidian : S.body, pc.x, pc.y, pc.ang, SANDWORM_BODY_H, flash);
    }
    let hk = sandwormHeadSprite(b), hi = S[hk];
    if (b.headY <= b.groundY + T) {
      let hh = SANDWORM_HEAD_H, hw = hh * hi.width / hi.height, k = hh / hi.height;
      push(); translate(b.headX, b.headY - hh * 0.08);
      if (b.dir === 1) scale(-1, 1);   // 圖是頭朝左；往右時翻過來
      if (flash) drawingContext.filter = "brightness(2.2)";
      drawSandwormOutlined(hi, hw * 0.1, 0, hw, hh);
      let st = sandwormShieldStage(b), sp = SANDWORM_SHIELD_POS[hk];
      if (st > 0 && sp) {   // 裂開的盾蓋在原本的盾上
        push(); translate(hw * 0.1 - hw / 2 + sp[0] * k, -hh / 2 + sp[1] * k); rotate(sp[4]);
        drawingContext.drawImage(S["shield_" + st].canvas || S["shield_" + st].elt, -sp[2] * k * 0.53, -sp[3] * k * 0.53, sp[2] * k * 1.06, sp[3] * k * 1.06); pop();
      }
      drawingContext.filter = "none";
      pop();
    }
    if (b.state === "WEAK_EXPOSE" && tail.y <= b.groundY + T / 2) {   // 「▼ 弱點」箭頭
      let bob = sin(frameCount * 0.25) * 6, ay = tail.y - 70 + bob;
      push(); stroke(60, 20, 0); strokeWeight(4); fill(255, 214, 80);
      triangle(tail.x - 16, ay - 20, tail.x + 16, ay - 20, tail.x, ay);
      noStroke(); fill(255, 240, 200); textAlign(CENTER, BOTTOM); textStyle(BOLD); textSize(18);
      stroke(60, 20, 0); strokeWeight(4); text("弱點", tail.x, ay - 24); pop();
    }
    if (typeof showSandwormHitbox !== "undefined" && showSandwormHitbox) drawSandwormHitboxes(b);
  }

  // 5. 從尾部往頭部繪製 16 節巨型沙暴巨蟲（體型大幅放大！）——新造型的圖還沒讀完時才用
  for (let i = sandwormSpritesReady() ? -1 : b.segments.length - 1; i >= 0; i--) {
    let seg = b.segments[i];
    if (seg.y > b.groundY + TILE_SIZE) continue;
    let isTail = (i === b.segments.length - 1);
    let isHead = (i === 0);

    push();
    translate(seg.x, seg.y);
    if (isTail) {
      // 巨型發光尾部弱點（喘息期亮起強光）
      let pulse = (b.state === "WEAK_EXPOSE") ? (84 + sin(frameCount * 0.35) * 12) : 64;
      noStroke();
      fill(255, 90, 0, b.state === "WEAK_EXPOSE" ? 130 : 60);
      ellipse(0, 0, pulse, pulse);
      fill(b.hurtFlash > 0 ? "#FFFFFF" : "#FF5400");
      stroke("#FFD166");
      strokeWeight(4);
      ellipse(0, 0, 50, 50);
    } else if (!isHead) {
      // 中間 14 節巨蟲體節（i = 1 ~ 14）
      let segR = map(i, 1, 14, 62, 46);
      let prevSeg = b.segments[i - 1];
      let ang = atan2(prevSeg.y - seg.y, prevSeg.x - seg.x);
      rotate(ang);

      noStroke();
      fill(b.hurtFlash > 0 ? "#FFFFFF" : "#582F0E");
      triangle(-8, -segR * 0.42, 8, -segR * 0.42, 0, -segR * 0.88);

      fill(b.hurtFlash > 0 ? "#FFFFFF" : (i % 2 === 0 ? "#8D5524" : "#7F4F24"));
      stroke("#3D1E16");
      strokeWeight(3.5);
      ellipse(0, 0, segR * 1.18, segR * 0.94);

      noStroke();
      fill("#DDB892");
      arc(0, segR * 0.12, segR * 0.72, segR * 0.44, 0, PI);
    } else if (isHead) {
      // 無眼盲眼巨蟲：厚重角質頭殼＋四向環狀獠牙深淵口器
      fill(b.hurtFlash > 0 ? "#FFFFFF" : "#6F4518");
      stroke("#3D1E16");
      strokeWeight(4);
      ellipse(0, 0, 88, 78);

      // 額頭與側邊幾丁質骨板
      noStroke();
      fill(b.hurtFlash > 0 ? "#FFFFFF" : "#8D5524");
      arc(-b.dir * 6, 0, 74, 68, HALF_PI, PI + HALF_PI);

      // 前端張開的深淵口器（無眼盲蟲核心特徵）
      fill("#1A0505");
      stroke("#3D1E16");
      strokeWeight(3);
      ellipse(b.dir * 24, 0, 34, 52);

      // 上下與內圈環狀鋸齒獠牙
      noStroke();
      fill("#FFF8E7");
      triangle(b.dir * 18, -28, b.dir * 52, -16, b.dir * 26, -10);
      triangle(b.dir * 18, 28,  b.dir * 52, 16,  b.dir * 26, 10);
      triangle(b.dir * 24, -10, b.dir * 46, 0,   b.dir * 24, 10);
    }
    pop();
  }

  // 被踩中後的沙暴震波擴散光環特效
  if (b.state === "COUNTER_SHOCK") {
    let tail = b.segments[b.segments.length - 1];
    b.shockRingR = (b.shockRingR || 20) + 18;
    push();
    translate(tail.x, tail.y);
    noFill();
    stroke(255, 209, 102, 220);
    strokeWeight(6);
    ellipse(0, 0, b.shockRingR, b.shockRingR);
    pop();
  }

  // 招式 5：中左/中右全場擴展光束（持續 3 秒，蹲下躲避，遇實體牆壁截斷）
  if (b.state === "HYPER_BEAM") {
    let elapsed = (b.beamMaxTimer || 180) - b.timer;
    let expandProg = constrain((elapsed - 30) / 75, 0, 1);
    let beamHalfH = lerp(6, 260, expandProg);
    let maxBeamLen = (b.dir === 1)
      ? max(120, (b.arenaRight - b.headX) + 40)
      : max(120, (b.headX - b.arenaLeft) + 40);
    let beamLen = sandwormBeamLengthAtY(b, b.headY, maxBeamLen);

    push();
    translate(b.headX, b.headY);
    scale(b.dir, 1);
    noStroke();
    if (sandwormSpritesReady()) {   // 新造型：從額頭晶核射出，先畫一圈蓄力光
      let cy = -39, glow = 30 + sin(frameCount * 0.5) * 8;
      fill(200, 120, 255, 120); ellipse(-5, cy, glow * 2, glow * 2);
      fill(240, 215, 255, 200); ellipse(-5, cy, glow, glow);
    }
    if (expandProg <= 0.05) {
      // 一開始小小一條光線
      fill(255, 225, 120, 210);
      rect(0, -4, beamLen, 8, 4);
      fill("#FFFFFF");
      rect(0, -1.5, beamLen, 3, 2);
    } else {
      // 擴大成覆蓋全場的光：一排一排畫，每一排停在那一排第一個方塊（12/9 晚：方塊後面看得出是安全的）
      let T = TILE_SIZE;
      for (let y = -beamHalfH; y < beamHalfH; y = (floor((b.headY + y) / T) + 1) * T - b.headY) {
        let y2 = Math.min(beamHalfH, (floor((b.headY + y) / T) + 1) * T - b.headY);
        let len = sandwormBeamLengthAtY(b, b.headY + (y + y2) / 2, maxBeamLen);
        let band = (lo, hi, c) => { let a = Math.max(y, lo), z = Math.min(y2, hi); if (z > a) { fill(c); rect(0, a, len, z - a); } };
        band(-beamHalfH, beamHalfH, color(255, 130, 0, 120 + expandProg * 55));
        band(-beamHalfH * 0.55, beamHalfH * 0.55, color(255, 210, 90, 150 + expandProg * 50));
        band(-beamHalfH * 0.22, beamHalfH * 0.22, color(255, 250, 210, 175));
      }
    }
    pop();
  }

  drawSandwormIntro(b);

  // BOSS 血條（依裝置控制模式動態調整寬度與位置）
  if (b.active && b.state !== "INTRO") {
    push();
    resetMatrix();
    let isMobileUI = (typeof controlMode !== "undefined" && controlMode === "MOBILE");
    let barW = isMobileUI ? min(320, width * 0.55) : min(440, width * 0.65);
    let bx = width / 2 - barW / 2;
    let by = isMobileUI ? 76 : (height - 42);
    fill(0, 0, 0, 200);
    stroke("#FFD166");
    strokeWeight(2.5);
    rect(bx - 6, by - 22, barW + 12, 34, 10);
    noStroke();
    fill("#FFD166");
    textSize(isMobileUI ? 12 : 13);
    textAlign(CENTER, TOP);
    text("SANDWORM GUARDIAN（沙暴巨蟲）", width / 2, by - 19);
    fill("#333");
    rect(bx, by - 2, barW, 10, 5);
    fill("#FF5400");
    rect(bx, by - 2, barW * (b.hp / b.maxHp), 10, 5);
    pop();
  }
}

// =====================================================================
// 救出萊昂（12/9 晚，需求 2-(8)）
//   走到籠子前 → 艾莉亞用攻擊動作打壞鎖 → 門打開、萊昂走出來 → 兩人對話（RESCUE_LINES，總製作人之後改）
//   → 兩人一起走向城堡：艾莉亞先進去、萊昂跟著進去 → 結尾（ENDING）
// =====================================================================
const RESCUE_LINES = [   // 【暫定】總製作人之後換成正式台詞
  { who: "艾莉亞", text: "萊昂！你沒事吧？" },
  { who: "萊昂", text: "艾莉亞……你真的來了。那隻沙蟲在這裡守了好幾天。" },
  { who: "艾莉亞", text: "星火碎片就在神殿裡，我們一起去拿回來吧！" },
  { who: "萊昂", text: "嗯。這一次，換我幫你了。" }
];
const RESCUE_LEON_H = 80;   // 萊昂畫在遊戲裡的高度（跟艾莉亞覺醒同高）

function startRescueCutscene(b) {
  rescueCutscene = { phase: "WALKUP", t0: millis(), cageX: b.cageX, cageY: b.groundY, leonX: b.cageX, leonFacing: -1, line: 0, open: 0 };
}
function rescueGo(rc, phase) { rc.phase = phase; rc.t0 = millis(); }
function isRescueLocked() { return !!(rescueCutscene && gameState === "PLAYING" && rescueCutscene.phase !== "WALKUP"); }

function updateRescueCutscene() {
  let rc = rescueCutscene;
  if (!rc || gameState !== "PLAYING") return;
  let e = millis() - rc.t0, T = TILE_SIZE;
  if (rc.phase === "WALKUP") {   // 自動往右走到籠子前（輸入由 getSandwormIntroInputOverride 接管）
    if (characterX >= rc.cageX - 1.7 * T || e > 4000) { rc.lock = { x: characterX, y: characterY }; rescueGo(rc, "ATTACK"); facingDirection = 1; isAttacking = true; currentFrame = 0; }
  } else if (rc.phase === "ATTACK") {
    if (!rc.broke && e > 420) { rc.broke = true; playSFX("brick"); }
    if (e > 900) rescueGo(rc, "OPEN");
  } else if (rc.phase === "OPEN") {
    rc.open = constrain(e / 500, 0, 1);
    if (e > 650) { rescueGo(rc, "LEON_OUT"); playSFX("1up"); }
  } else if (rc.phase === "LEON_OUT") {
    rc.leonX = Math.max(rc.cageX - 0.55 * T, rc.leonX - 1.4);
    if (rc.leonX <= rc.cageX - 0.55 * T) { rescueGo(rc, "TALK"); rc.line = 0; rc.lineT0 = millis(); }
  } else if (rc.phase === "TALK") {
    let ln = RESCUE_LINES[rc.line];
    if (millis() - rc.lineT0 > ln.text.length * 45 + 3000) advanceRescueCutscene();
  }
  if (rc.lock && rc.phase !== "WALK") {   // 鎖住位置（跟沙蟲開場同一套：物理前後都放回）
    characterX = rc.lock.x; characterY = rc.lock.y; velocityY = 0; knockbackVX = 0;
  }
}
function advanceRescueCutscene() {
  let rc = rescueCutscene;
  if (!rc || rc.phase !== "TALK" || millis() - rc.lineT0 < 250) return;
  rc.line++; rc.lineT0 = millis(); playSFX("mapMove");
  if (rc.line >= RESCUE_LINES.length) {
    rc.line = RESCUE_LINES.length - 1;
    unlockedNewChar = true;   // 萊昂加入（之後在關卡外的設定裡換角色）
    floatingTexts.push({ text: "★ 萊昂加入隊伍！進關前可以在設定裡切換角色！", x: characterX - 110, y: characterY - 80, vy: -1.0, life: 160, isOneUp: true });
    rescueGo(rc, "WALK");
    gameState = "WALK_TO_CASTLE";
    castleTargetX = getCastleDoorX();
  }
}
function getCastleDoorX() {
  let minC = Infinity, maxC = -Infinity;
  for (let r = 0; r < levelMap.length; r++) for (let c = 0; c < levelMap[r].length; c++) if (levelMap[r][c] === 'C') { minC = Math.min(minC, c); maxC = Math.max(maxC, c); }
  return (minC <= maxC) ? ((minC + maxC + 1) / 2) * TILE_SIZE : (sandwormBoss ? sandwormBoss.arenaRight + 20 : characterX + 40);
}
function handleRescueKey() {
  if (!rescueCutscene || gameState !== "PLAYING" || rescueCutscene.phase === "WALK") return false;
  if (keyCode === ESCAPE) return false;
  advanceRescueCutscene(); return true;
}
function handleRescuePointer() {
  if (!rescueCutscene || gameState !== "PLAYING" || rescueCutscene.phase !== "TALK") return false;
  advanceRescueCutscene(); return true;
}

// 萊昂（NPC）：用萊昂的角色圖
function drawLeonNpc(x, footY, action, facing) {
  let sp = (typeof getCharacterSprite === "function") ? getCharacterSprite("leon", action) : null;
  if (!sp || !sp.img || !sp.img.width) {   // 圖還沒讀到：簡單的人形
    push(); noStroke(); fill("#2EC4B6"); rect(x - 12, footY - 34, 24, 34, 6); fill("#FFD166"); ellipse(x, footY - 44, 24, 24); pop(); return;
  }
  let s = RESCUE_LEON_H / sp.standMetric.contentHeight, fw = sp.img.width / sp.frames, fh = sp.img.height;
  let frame = (action === "walk") ? floor(frameCount / 6) % sp.frames : floor(frameCount / 10) % sp.frames;
  let pad = ((sp.metric.frameBottomPaddings && sp.metric.frameBottomPaddings[frame]) || 0) * s;
  push(); imageMode(CENTER); translate(x, footY - fh * s / 2 + pad); scale(facing, 1);
  image(sp.img, 0, 0, fw * s, fh * s, frame * fw, 0, fw, fh); pop();
}

function drawRescueCutscene() {
  let b = sandwormBoss;
  if (!b || b.groundY === undefined || unlockedNewChar && !rescueCutscene) return;
  let rc = rescueCutscene, T = TILE_SIZE;
  let cx = rc ? rc.cageX : b.cageX, gy = b.groundY;
  // 萊昂：還沒救出時關在籠子裡；走出來；最後跟著艾莉亞走進城堡
  let leonX = rc ? rc.leonX : cx, action = "stand", facing = -1;
  if (rc && rc.phase === "LEON_OUT") action = "walk";
  if (rc && rc.phase === "WALK") {   // 等艾莉亞走過他身邊，再跟在後面 40px
    if (characterX > rc.leonX + 40 || hideCharacter) { rc.leonX = Math.min(rc.leonX + 3, hideCharacter ? castleTargetX : characterX - 40); }
    if (rc.leonX >= castleTargetX - 1 && hideCharacter) rc.leonGone = true;
    leonX = rc.leonX; facing = 1; action = (characterX > rc.leonX + 40 || hideCharacter) && !rc.leonGone ? "walk" : "stand";
  }
  if (!(rc && rc.leonGone)) drawLeonNpc(leonX, gy, action, facing);
  // 籠子（門往右打開）
  let open = rc ? rc.open : 0;
  push(); stroke("#ADB5BD"); strokeWeight(3); noFill();
  rect(cx - 26, gy - 92, 52, 92, 4);
  line(cx - 9, gy - 92, cx - 9, gy); line(cx + 9, gy - 92, cx + 9, gy);
  stroke("#6C757D"); strokeWeight(4);
  let dx = -26 + open * 20;   // 左邊的門往外打開
  if (!rc || rc.phase === "WALKUP" || rc.phase === "ATTACK" || open < 1) line(cx + dx, gy - 92, cx + dx - open * 18, gy);
  // 鎖
  if (!(rc && rc.broke)) { noStroke(); fill("#FFD166"); rect(cx - 33, gy - 52, 14, 12, 3); }
  else if (rc.phase === "ATTACK" || (rc.phase === "OPEN" && millis() - rc.t0 < 300)) { noStroke(); fill(255, 230, 120, 220); ellipse(cx - 26, gy - 46, 40, 40); }
  pop();
  // 台詞框（螢幕座標）
  if (rc && rc.phase === "TALK") {
    let ln = RESCUE_LINES[rc.line];
    push(); resetMatrix();
    let bw = min(760, width * 0.9), bh = min(120, height * 0.24), bx = width / 2 - bw / 2, by = height * 0.62 - bh / 2;
    let isLeon = ln.who === "萊昂";
    stroke(isLeon ? "#2EC4B6" : "#FFB703"); strokeWeight(4); fill(16, 12, 28, 238); rect(bx, by, bw, bh, 14);
    noStroke(); textAlign(LEFT, TOP); textStyle(BOLD); fill(isLeon ? "#8EE3DB" : "#FFD166"); textSize(min(20, bw * 0.03)); text(ln.who, bx + 24, by + 14);
    fill("#F1F5F9"); textSize(min(23, bw * 0.034));
    let n = constrain(Math.floor((millis() - rc.lineT0) / 45), 0, ln.text.length);
    text(ln.text.slice(0, n), bx + 24, by + 48, bw - 48, bh - 56);
    if (typeof dialogVoiceTick === "function") dialogVoiceTick(ln.who, "rescue:" + rc.lineT0, n, ln.text);
    if ((millis() % 900) < 500) { fill("#CBD5E1"); textAlign(RIGHT, BOTTOM); textSize(14); text(controlMode === "MOBILE" ? "點一下繼續 ▼" : "按任意鍵繼續 ▼", bx + bw - 18, by + bh - 10); }
    pop();
  }
}

// =====================================================================
// 結尾（12/9 晚，需求 2-(9)）：兩人走進城堡後畫面漸暗 → 結尾畫面 → 最後兩句話 → 通關畫面
//   ENDING_SLIDES：之後放 Gemini 的結尾圖（img 填 "ending/xxx.webp"），現在只有文字
// =====================================================================
const ENDING_SLIDES = [
  { img: null, text: "之後會有什麼樣的冒險等待他們呢？" },
  { img: null, text: "Starfire Odyssey Demo版結束\n請期待後續更新！" }
];
let endingState = null;
function startEnding() { endingState = { t0: millis(), slide: 0, slideT0: millis(), imgs: {} }; gameState = "ENDING"; }
function advanceEnding() {
  if (!endingState || millis() - endingState.slideT0 < 600) return;
  endingState.slide++; endingState.slideT0 = millis(); playSFX("mapMove");
  if (endingState.slide >= ENDING_SLIDES.length) { endingState = null; gameState = "ALL_CLEAR"; }
}
function handleEndingKey() { if (gameState !== "ENDING") return false; advanceEnding(); return true; }
function drawEnding() {
  let E = endingState;
  if (!E) { gameState = "ALL_CLEAR"; return; }
  background(0);
  let fadeIn = constrain((millis() - E.t0) / 1500, 0, 1);   // 一開始從黑畫面慢慢亮起
  let sl = ENDING_SLIDES[E.slide], a = constrain((millis() - E.slideT0) / 900, 0, 1) * fadeIn;
  if (sl.img) {
    if (!E.imgs[sl.img]) E.imgs[sl.img] = loadImage(sl.img);
    let im = E.imgs[sl.img];
    if (im && im.width) { push(); imageMode(CENTER); tint(255, 255 * a); let k = Math.min(width / im.width, height / im.height); image(im, width / 2, height / 2, im.width * k, im.height * k); pop(); }
  }
  push(); textAlign(CENTER, CENTER); textStyle(BOLD); textSize(min(34, width * 0.03)); fill(255, 236, 200, 255 * a);
  text(sl.text, width / 2, sl.img ? height * 0.86 : height / 2);
  if (millis() - E.slideT0 > 1500 && (millis() % 900) < 500) { textSize(14); textStyle(NORMAL); fill(200, 200, 200, 200); text(controlMode === "MOBILE" ? "點一下繼續" : "按任意鍵繼續", width / 2, height - 40); }
  pop();
}
