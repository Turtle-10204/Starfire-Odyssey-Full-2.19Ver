// =====================================================================
// bomb_beetle.js — 炸彈甲蟲 bombbeetle（第 6 步設計提案第 3 節，12/7 總製作人與 GPT 確認）
// ---------------------------------------------------------------------
// 核心玩法：玩家的光暴露自己的位置（甲蟲本身不發光、也不是光源）。
// 巡邏：每幀 1px 來回走，碰到牆或走到平台邊緣轉身。
// 偵測：玩家頭燈的光照到甲蟲、中間沒有牆擋住 → 觸發。光的範圍沿用 2-4 礦工頭燈：
//   身邊光圈（戴頭燈 145px，2-4 沒戴頭燈 165px）＋前方光束（光斑中心最遠 400px、半徑 58～190px，光最遠到 590px）。
//   沒有暗幕的關卡照「戴著頭燈」的範圍判定，只是看不到光；2-4 還沒拿頭燈時只有身邊光圈。
// 預警：停 0.3 秒、全身閃紅光，鎖定玩家當時在左邊還是右邊。
// 衝刺：每幀 5px 沿鎖定方向直衝，不追蹤、不轉向；衝出平台邊緣會掉下去，落地後繼續衝。
// 爆炸：撞到牆或玩家就爆炸，以甲蟲為中心 4×4 格去掉四個角（12 格）：
//   範圍內玩家受傷（無敵時間、無敵星星照現有規則）、一般磚塊 B 炸掉；地面、石頭、問號磚、管子不會；不傷其他敵人。
// 提前引爆：火球、砂岩棘晶飛針、無敵星星打中 → 原地爆炸；踩它也是原地爆炸。
// 分數：自爆、被踩引爆 +200；被火球、飛針、星星引爆照現有命中加分（跟擬態仙人掌一樣）。
//
// 掛載點：entities.js（支援清單、命中規則、更新分派、被打倒時改成爆炸、接觸就爆炸、繪圖）、
//   sketch.js（畫面震動、2-4 暗幕上的紅色警示閃光）。爆炸清單 bombBlasts 留給第 5 項礦坑光源使用。
// =====================================================================

const BOMB_PATROL_SPEED = 1;
const BOMB_CHARGE_SPEED = 5;
const BOMB_WARN_MS = 300;
const BOMB_BLAST_MS = 600;               // 爆炸演出（也是之後光源淡出的時間）
const BOMB_SHAKE_MS = 300;
const BOMB_SCORE = 200;
const BOMB_HIT_SOURCES = ["fireball", "needle", "star"];
// 頭燈光束：跟 world2_miner.js 的光斑一樣（中心距離 → 半徑）
const BOMB_LAMP_BEAM = [[0, 40], [55, 58], [125, 92], [215, 130], [315, 165], [400, 190], [590, 0]];   // 最後一個光斑中心 400px、半徑 190 → 光最遠到 590px

let bombBlasts = [];       // { x, y, t0, tiles: [[c, r]...] }
let bombDebris = [];
let bombShakeT0 = -99999;
let bombPlayerW = 28, bombPlayerH = 40;   // 主角目前的碰撞盒（updateEnemies 每幀更新）
let bombFxMapRef = null;

function resetBombFxIfMapChanged() {
  if (bombFxMapRef === levelMap) return;
  bombFxMapRef = levelMap; bombBlasts = []; bombDebris = []; bombShakeT0 = -99999;
}

function initBombBeetle(en) {
  let bottom = en.y + en.h / 2;
  en.w = 32; en.h = 26; en.y = bottom - en.h / 2;
  en.vx = -BOMB_PATROL_SPEED; en.vy = 0;
  en.bombState = "patrol";
  en.bombInit = true;
}

// ---------------------------------------------------------------------
// 玩家的光：某個點有沒有被照到
// ---------------------------------------------------------------------
function getPlayerLampInfo() {
  let isBig = (powerLevel >= 2);
  let dark = (currentWorld === 2 && currentLevel === 4 && !window.isInMinerSupplyRoom);
  let lamp = (typeof hasMinerHeadlamp !== "undefined" && hasMinerHeadlamp);
  return {
    lampX: characterX + facingDirection * (isBig ? 10 : 8),
    lampY: characterY - (isBig ? 26 : 16),
    beam: !dark || lamp,                        // 沒有暗幕的關卡當作戴著頭燈
    ambR: (dark && !lamp) ? 165 : 145
  };
}

function bombBeamRadiusAt(d) {
  for (let i = 1; i < BOMB_LAMP_BEAM.length; i++) {
    let [d0, r0] = BOMB_LAMP_BEAM[i - 1], [d1, r1] = BOMB_LAMP_BEAM[i];
    if (d <= d1) return r0 + (r1 - r0) * (d - d0) / (d1 - d0);
  }
  return -1;   // 超出光束
}

function isPointLitByPlayer(px, py) {
  let L = getPlayerLampInfo();
  let lit = dist(px, py, characterX, characterY - 6) <= L.ambR;
  if (!lit && L.beam) {
    let d = (px - L.lampX) * facingDirection;
    if (d > 0) { let r = bombBeamRadiusAt(d); lit = r > 0 && Math.abs(py - (L.lampY + 6)) <= r; }
  }
  if (!lit) return false;
  // 中間不能有牆
  let sx = L.lampX, sy = L.lampY, len = dist(sx, sy, px, py), n = Math.ceil(len / 8);
  for (let i = 1; i < n; i++) {
    let x = sx + (px - sx) * i / n, y = sy + (py - sy) * i / n;
    if (checkCollision(x, y, 2, 2)) return false;
  }
  return true;
}

// ---------------------------------------------------------------------
// 更新（由 entities.js 的 updateEnemies() 呼叫，取代一般敵人的移動）
// 回傳 true 代表已經爆炸，請從 enemies 移除
// ---------------------------------------------------------------------
function updateBombBeetle(en, timeScale, isMovementLocked) {
  if (!en.bombInit) initBombBeetle(en);
  if (isMovementLocked) return false;   // 時光震波定身：停住、不偵測
  let st = en.bombState;

  if (st === "warn") {
    en.bombT += deltaTime * timeScale;
    if (en.bombT >= BOMB_WARN_MS) { en.bombState = "charge"; playSFX("kick"); }
    bombBeetleGravity(en, timeScale);
    return false;
  }

  let speed = (st === "charge" ? BOMB_CHARGE_SPEED : BOMB_PATROL_SPEED) * timeScale;
  let dir = (st === "charge") ? en.bombDir : (en.vx >= 0 ? 1 : -1);
  let onGround = checkCollision(en.x, en.y + en.h / 2 + 2, en.w - 4, 3);

  if (st === "patrol") {
    // 平台邊緣：前腳下面沒有地面就轉身
    if (onGround && !checkCollision(en.x + dir * (en.w / 2 + 2), en.y + en.h / 2 + 4, 4, 4)) dir = -dir;
  }
  let nx = en.x + dir * speed;
  if (checkCollision(nx, en.y - 3, en.w, en.h - 6)) {   // 前面是牆
    if (st === "charge") { explodeBombBeetle(en, "wall"); return true; }
    dir = -dir;
  } else {
    en.x = nx;
  }
  if (st === "patrol") en.vx = dir * BOMB_PATROL_SPEED;
  en.facing = dir;
  bombBeetleGravity(en, timeScale);

  if (st === "patrol" && gameState === "PLAYING" && isPointLitByPlayer(en.x, en.y)) {
    en.bombState = "warn"; en.bombT = 0;
    en.bombDir = (characterX >= en.x) ? 1 : -1;   // 鎖定玩家「當時」在哪一邊
    en.facing = en.bombDir;
    playSFX("bump");
  }
  return false;
}

function bombBeetleGravity(en, timeScale) {
  en.vy = Math.min(12, en.vy + gravity * 0.6 * timeScale);
  en.y += en.vy * timeScale;
  if (en.vy >= 0 && checkCollision(en.x, en.y, en.w, en.h)) {
    let guard = 0;
    while (checkCollision(en.x, en.y, en.w, en.h) && guard < 60) { en.y -= 1; guard++; }
    en.vy = 0;
  }
}

// ---------------------------------------------------------------------
// 爆炸
//   cause: "wall" 撞牆、"contact" 撞到／踩到玩家（都 +200）、"hit" 被火球／飛針／星星打中（命中分數已經加過）
// ---------------------------------------------------------------------
// 4×4 沒辦法剛好以一格為中心：左右取離甲蟲最近的格線為中心（左右各 2 格）；
// 上下取甲蟲所在那一列往上 2 列、往下 1 列（甲蟲貼著地面，往下多算會浪費在地底，跳過它的玩家也炸不到）
function getBombBlastTiles(x, y) {
  let cx = Math.round(x / TILE_SIZE), cy = Math.floor(y / TILE_SIZE), tiles = [];
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    if ((i === 0 || i === 3) && (j === 0 || j === 3)) continue;   // 去掉四個角
    tiles.push([cx - 2 + i, cy - 2 + j]);
  }
  return tiles;
}

function explodeBombBeetle(en, cause) {
  resetBombFxIfMapChanged();
  en.dead = true; en.exploded = true;
  let tiles = getBombBlastTiles(en.x, en.y);
  bombBlasts.push({ x: en.x, y: en.y, t0: millis(), tiles });
  bombShakeT0 = millis();
  playSFX("brick"); playSFX("kick");
  if (cause !== "hit") {
    score += BOMB_SCORE;
    floatingTexts.push({ text: "+" + BOMB_SCORE, x: en.x, y: en.y - 30, vy: -1.5, life: 45 });
  }
  for (let k = 0; k < 18; k++) {
    let a = Math.random() * Math.PI * 2, s = 2 + Math.random() * 5;
    bombDebris.push({ x: en.x, y: en.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 2, life: 1, shell: k < 6 });
  }
  // 炸掉一般磚塊
  for (let [c, r] of tiles) {
    if (r < 0 || r >= levelMap.length || c < 0 || c >= levelMap[r].length) continue;
    if (levelMap[r][c] === 'B') {
      levelMap[r][c] = ' ';
      if (typeof spawnBrickParticles === "function") spawnBrickParticles(c * TILE_SIZE + 20, r * TILE_SIZE + 20);
    }
  }
  // 範圍內的玩家受傷
  if (gameState === "PLAYING") {
    let pw = bombPlayerW, ph = bombPlayerH;
    let pl = characterX - pw / 2, pr = characterX + pw / 2, pt = characterY - ph / 2, pb = characterY + ph / 2;
    let hit = tiles.some(([c, r]) => pr > c * TILE_SIZE && pl < (c + 1) * TILE_SIZE && pb > r * TILE_SIZE && pt < (r + 1) * TILE_SIZE);
    if (hit) takeDamage();
  }
}

// 畫面震動（sketch.js 畫世界時加在 translate 上）
function getBombShakeOffset() {
  let e = millis() - bombShakeT0;
  if (e < 0 || e >= BOMB_SHAKE_MS) return [0, 0];
  let m = 5 * (1 - e / BOMB_SHAKE_MS);
  return [(Math.random() - 0.5) * 2 * m, (Math.random() - 0.5) * 2 * m];
}

// ---------------------------------------------------------------------
// 繪圖
// ---------------------------------------------------------------------
// 由 drawEnemies() 在 translate(en.x, en.y) 之後呼叫
function drawBombBeetle(en) {
  if (!en.bombInit) initBombBeetle(en);
  let f = en.facing || (en.vx >= 0 ? 1 : -1);
  let st = en.bombState;
  let red = (st === "warn" && (millis() % 100) < 60) || (st === "charge" && (millis() % 160) < 90);
  let walk = (st === "charge") ? millis() * 0.06 : millis() * 0.015;
  push();
  scale(f, 1);
  noStroke();
  // 腳
  fill("#1A1418");
  for (let k = -1; k <= 1; k++) {
    let off = Math.sin(walk + k * 2) * 2;
    rect(k * 8 - 2 + off, 7, 3, 6, 1);
  }
  // 殼
  stroke("#0D0A0C"); strokeWeight(2);
  fill(red ? "#C1121F" : "#3A2E39");
  arc(0, 8, 32, 30, Math.PI, Math.PI * 2, CHORD);
  noStroke();
  fill(red ? "#FF6B6B" : "#5A4A5C"); ellipse(-4, -2, 12, 6);         // 殼上的反光
  fill(red ? "#FFD166" : "#E63946");                                  // 背上的引信紋（警示色）
  rect(-1, -6, 2, 14);
  fill(red ? "#FFF3B0" : "#F4A261"); circle(-8, 2, 4); circle(6, 2, 4);
  // 頭
  fill("#1A1418"); ellipse(15, 4, 12, 10);
  fill(red ? "#FFFFFF" : "#FFB703"); circle(18, 2, 3);
  // 觸角
  stroke("#1A1418"); strokeWeight(1.5);
  line(17, 0, 22, -6); line(15, 0, 18, -7);
  noStroke();
  if (red) { fill(255, 40, 40, 70); ellipse(0, 2, 46, 34); }   // 紅色閃光（只是警示，不照亮環境）
  pop();
}

// 爆炸火光與碎片（由 drawEnemies() 開頭呼叫）
function drawBombFx() {
  resetBombFxIfMapChanged();
  let now = millis();
  noStroke();
  for (let b of bombBlasts) {
    let p = (now - b.t0) / BOMB_BLAST_MS;
    if (p > 1) continue;
    // 範圍內的格子閃一下（讓玩家看得出 12 格的範圍）
    if (p < 0.35) {
      fill(255, 150, 40, 120 * (1 - p / 0.35));
      for (let [c, r] of b.tiles) rect(c * TILE_SIZE, r * TILE_SIZE, TILE_SIZE, TILE_SIZE);
    }
    let R = 40 + 90 * Math.min(1, p * 2.2);
    fill(70, 60, 60, 160 * (1 - p)); circle(b.x, b.y - p * 30, R * 1.2);
    fill(255, 110, 30, 230 * (1 - p)); circle(b.x, b.y, R);
    fill(255, 210, 90, 255 * (1 - p)); circle(b.x, b.y, R * 0.6);
    fill(255, 255, 230, 255 * (1 - p)); circle(b.x, b.y, R * 0.25);
  }
  bombBlasts = bombBlasts.filter(b => now - b.t0 < BOMB_BLAST_MS);
  for (let d of bombDebris) {
    d.x += d.vx; d.y += d.vy; d.vy += 0.35; d.life -= 0.022;
    fill(d.shell ? color(58, 46, 57, 255 * d.life) : color(255, 170, 60, 255 * d.life));
    if (d.shell) rect(d.x - 3, d.y - 2, 6, 4); else circle(d.x, d.y, 4);
  }
  bombDebris = bombDebris.filter(d => d.life > 0);
}

// 2-4 暗幕畫完之後呼叫（世界座標）：衝刺、預警中的紅色閃光畫在暗幕上面，玩家在黑暗中也看得到；
// 只是警示，不會照亮周圍
function drawBombWarningsOverDark() {
  if (typeof enemies === "undefined") return;
  noStroke();
  for (let en of enemies) {
    if (en.type !== "bombbeetle" || en.dead) continue;
    let st = en.bombState;
    let on = (st === "warn" && (millis() % 100) < 60) || (st === "charge" && (millis() % 160) < 90);
    if (!on) continue;
    fill(255, 40, 40, 120); ellipse(en.x, en.y + 2, 30, 20);
    fill(255, 120, 120, 200); ellipse(en.x, en.y + 2, 14, 8);
  }
}
