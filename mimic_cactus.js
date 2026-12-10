// =====================================================================
// mimic_cactus.js — 擬態仙人掌 mimiccactus（第 6 步設計提案第 2 節，12/7 總製作人與 GPT 確認）
// ---------------------------------------------------------------------
// 平常：外觀跟地圖上的仙人掌（'K'）一樣，碰到不會受傷、也打不到。
// 現身：玩家從它旁邊走過（越過仙人掌半格以上，上下相差 6 格以內）→ 0.4 秒冒出、張開。冒出途中碰到也不會受傷。
// 攻擊：現身後每 2 秒朝玩家射一根追蹤刺針：每幀 4px，前 3 格會轉向追玩家（每幀轉向有上限），之後直線飛；
//       碰到牆或飛 3 秒消失；砂岩棘晶蹲下護罩可以擋（跟 2-5 沙蟲一樣往後彈）。
// 怎麼打：火球、砂岩棘晶的飛針、無敵星星可以打倒；踩它玩家會受傷並往上彈（無敵星星除外）。
// 離開：玩家離開 12 格以外 → 縮回去恢復偽裝；再走過去會重新現身。
//
// 掛載點（entities.js）：updateEnemies() 開頭 updateMimicNeedles()、種類分派 updateMimicCactus()、
//   接觸判定（偽裝中不碰撞、踩到受傷、護罩擋住）、getEnemyHitResponse()；drawEnemies() 畫本體與刺針。
//   player.js 的時光震波不會定住偽裝中的仙人掌。
// =====================================================================

const MIMIC_EMERGE_MS = 400;           // 冒出／縮回的時間
const MIMIC_FIRE_MS = 2000;            // 射擊間隔
const MIMIC_FIRST_FIRE_MS = 700;       // 現身後第一發
const MIMIC_TRIGGER_DY_TILES = 6;      // 現身條件：上下相差幾格以內
const MIMIC_HIDE_TILES = 12;           // 玩家離開幾格以外就縮回去
const MIMIC_NEEDLE_SPEED = 4;          // 刺針每幀 px
const MIMIC_NEEDLE_HOMING_TILES = 3;   // 前幾格會追蹤
const MIMIC_NEEDLE_TURN = 0.07;        // 追蹤時每幀最多轉幾弧度
const MIMIC_NEEDLE_LIFE_MS = 3000;
const MIMIC_HIT_SOURCES = ["fireball", "needle", "star"];   // 打得倒它的攻擊

let mimicNeedles = [];
let mimicNeedlesMapRef = null;

function isMimicHidden(en) {
  return en.type === "mimiccactus" && (en.mimicState === undefined || en.mimicState === "hidden");
}
// 偽裝中、冒出途中、縮回途中都不會碰撞傷害
function isMimicHarmless(en) {
  return en.type === "mimiccactus" && en.mimicState !== "active";
}

function initMimicCactus(en) {
  en.w = 30; en.h = 38; en.vx = 0; en.vy = 0;
  // 站到腳下的地面上（敵人資料的 row 是地面上方第一個空格）
  let guard = 0;
  while (!checkCollision(en.x, en.y + 1, en.w, en.h) && guard < 400) { en.y += 1; guard++; }
  en.mimicState = "hidden";
  en.mimicSide = 0;          // 玩家原本在哪一邊（-1 左、1 右；0 還沒記）
  en.mimicT = 0;             // 冒出／縮回的進度（ms）
  en.mimicFireTimer = MIMIC_FIRST_FIRE_MS;
  en.mimicInit = true;
}

// 由 entities.js 的 updateEnemies() 呼叫（取代一般敵人的移動）
function updateMimicCactus(en, timeScale, isMovementLocked) {
  if (!en.mimicInit) initMimicCactus(en);
  let dx = characterX - en.x, dy = characterY - en.y;
  let dt = deltaTime * timeScale;
  let far = Math.abs(dx) > MIMIC_HIDE_TILES * TILE_SIZE || Math.abs(dy) > MIMIC_HIDE_TILES * TILE_SIZE;

  if (en.mimicState === "hidden") {
    let near = Math.abs(dy) <= MIMIC_TRIGGER_DY_TILES * TILE_SIZE && !far;
    let side = dx > 0 ? 1 : -1;
    if (!near) { en.mimicSide = 0; return; }
    if (en.mimicSide === 0) { en.mimicSide = side; return; }
    // 玩家越過仙人掌到另一邊半格以上 → 現身
    if (side !== en.mimicSide && Math.abs(dx) > TILE_SIZE / 2) {
      en.mimicState = "emerging"; en.mimicT = 0;
      playSFX("bump");
    }
    return;
  }
  if (en.mimicState === "emerging") {
    en.mimicT += dt;
    if (en.mimicT >= MIMIC_EMERGE_MS) { en.mimicState = "active"; en.mimicT = 0; en.mimicFireTimer = MIMIC_FIRST_FIRE_MS; }
    return;
  }
  if (en.mimicState === "retreating") {
    en.mimicT += dt;
    if (en.mimicT >= MIMIC_EMERGE_MS) { en.mimicState = "hidden"; en.mimicT = 0; en.mimicSide = 0; }
    return;
  }
  // active
  if (far) { en.mimicState = "retreating"; en.mimicT = 0; return; }
  if (isMovementLocked) return;   // 時光震波定身：不射擊
  en.facing = dx >= 0 ? 1 : -1;
  en.mimicFireTimer -= dt;
  if (en.mimicFireTimer <= 0 && gameState === "PLAYING") {
    en.mimicFireTimer = MIMIC_FIRE_MS;
    fireMimicNeedle(en);
  }
}

function fireMimicNeedle(en) {
  let sx = en.x + (en.facing || 1) * 10, sy = en.y - 8;
  let a = Math.atan2(characterY - sy, characterX - sx);
  mimicNeedles.push({ x: sx, y: sy, a, dist: 0, t: 0 });
  en.mimicShotT = millis();
  playSFX("fireball");
}

// 每幀由 updateEnemies() 開頭呼叫
function updateMimicNeedles(playerW, playerH) {
  if (mimicNeedlesMapRef !== levelMap) { mimicNeedlesMapRef = levelMap; mimicNeedles = []; }
  let playing = gameState === "PLAYING";
  for (let i = mimicNeedles.length - 1; i >= 0; i--) {
    let nd = mimicNeedles[i];
    let inChrono = (typeof chronoFieldActive !== "undefined" && chronoFieldActive && dist(nd.x, nd.y, characterX, characterY) < 260);
    let ts = inChrono ? 0.25 : 1;
    nd.t += deltaTime * ts;
    if (nd.dist < MIMIC_NEEDLE_HOMING_TILES * TILE_SIZE) {   // 前 3 格追蹤玩家（轉向有上限）
      let want = Math.atan2(characterY - nd.y, characterX - nd.x);
      let diff = Math.atan2(Math.sin(want - nd.a), Math.cos(want - nd.a));
      nd.a += Math.max(-MIMIC_NEEDLE_TURN, Math.min(MIMIC_NEEDLE_TURN, diff)) * ts;
    }
    let step = MIMIC_NEEDLE_SPEED * ts;
    nd.x += Math.cos(nd.a) * step; nd.y += Math.sin(nd.a) * step; nd.dist += step;
    if (nd.t >= MIMIC_NEEDLE_LIFE_MS || checkCollision(nd.x, nd.y, 6, 6)) { mimicNeedles.splice(i, 1); continue; }
    if (playing && Math.abs(nd.x - characterX) < playerW / 2 + 5 && Math.abs(nd.y - characterY) < playerH / 2 + 4) {
      mimicNeedles.splice(i, 1);
      if (powerLevel === 3 && powerType === "cactus" && isCrouching) {   // 砂岩棘晶護罩擋住（跟沙蟲一樣）
        if (invincibleTimer <= 0) {
          invincibleTimer = 1000;
          knockbackVX = (Math.cos(nd.a) >= 0 ? 1 : -1) * 7.5;
          playSFX("stomp");
          floatingTexts.push({ text: "🌵 尖刺格擋！", x: characterX - 30, y: characterY - 40, vy: -1.2, life: 45 });
        }
        continue;
      }
      takeDamage();
    }
  }
}

function drawMimicNeedles() {
  for (let nd of mimicNeedles) {
    push();
    translate(nd.x, nd.y); rotate(nd.a);
    noStroke();
    let homing = nd.dist < MIMIC_NEEDLE_HOMING_TILES * TILE_SIZE;
    if (homing) { fill(230, 57, 70, 90); ellipse(-6, 0, 22, 8); }   // 追蹤中尾巴發紅光
    fill("#2D6A4F"); rect(-9, -2, 14, 4, 2);
    fill("#FFF3B0"); triangle(5, -3, 12, 0, 5, 3);
    pop();
  }
}

// 由 drawEnemies() 在 translate(en.x, en.y) 之後呼叫
function drawMimicCactus(en) {
  if (!en.mimicInit) initMimicCactus(en);
  let st = en.mimicState;
  let p = 0;   // 張開程度 0（偽裝）～1（現身）
  if (st === "emerging") p = Math.min(1, en.mimicT / MIMIC_EMERGE_MS);
  else if (st === "active") p = 1;
  else if (st === "retreating") p = 1 - Math.min(1, en.mimicT / MIMIC_EMERGE_MS);
  if (en.dead) p = 1;
  let bottom = en.h / 2;
  if (p <= 0) { drawMimicDisguise(-20, bottom - TILE_SIZE); return; }

  // 現身：身體長高、手臂舉起、睜開紅眼、張嘴
  let ease = 1 - Math.pow(1 - p, 3);
  let shake = (st === "emerging") ? Math.sin(millis() * 0.08) * 2 * (1 - p) : 0;
  let bodyH = TILE_SIZE - 2 + 16 * ease;
  let top = bottom - bodyH;
  let recoil = (en.mimicShotT && millis() - en.mimicShotT < 150) ? -2 * (en.facing || 1) : 0;
  push();
  translate(shake + recoil, 0);
  noStroke();
  fill("#1B4332"); ellipse(0, bottom, 30, 6);   // 腳下的影子
  fill("#2D6A4F"); rect(-10, top, 20, bodyH, 8);
  let armUp = 10 * ease;
  rect(-18, top + 14 - armUp, 8, 12 + armUp * 0.4, 4);
  rect(10, top + 10 - armUp, 8, 12 + armUp * 0.4, 4);
  fill("#1B4332"); rect(-5, top + 4, 2, bodyH - 7, 1); rect(3, top + 4, 2, bodyH - 7, 1);
  // 刺（現身時比較長、不閃爍）
  fill(255, 253, 240);
  let L = 5 + 4 * ease;
  for (let k = 0; k < 4; k++) {
    let yy = top + 8 + k * (bodyH - 12) / 3;
    triangle(-10, yy - 1.5, -10 - L, yy, -10, yy + 1.5);
    triangle(10, yy - 1.5, 10 + L, yy, 10, yy + 1.5);
  }
  // 臉
  let f = en.facing || 1;
  fill(20, 10, 10); ellipse(-4 + f * 2, top + 13, 7, 7 * ease); ellipse(5 + f * 2, top + 13, 7, 7 * ease);
  let glow = 200 + 55 * Math.sin(millis() * 0.012);
  fill(255, 60, 50, glow); ellipse(-4 + f * 3, top + 13, 3, 3 * ease); ellipse(5 + f * 3, top + 13, 3, 3 * ease);
  fill(20, 10, 10); rect(-5 + f * 2, top + 20, 10, 3 + 3 * ease, 2);
  fill(255, 253, 240); for (let k = 0; k < 3; k++) triangle(-4 + f * 2 + k * 3.3, top + 20, -2.5 + f * 2 + k * 3.3, top + 23, -1 + f * 2 + k * 3.3, top + 20);
  // 頭上的花變成紅色尖角
  fill(230, 57, 70); triangle(-4, top + 1, 0, top - 7 * ease - 2, 4, top + 1);
  pop();
}

// 偽裝：跟 level_tiles.js 畫 'K' 仙人掌一樣（tileX, tileY 是格子左上角）
function drawMimicDisguise(tileX, tileY) {
  noStroke();
  fill("#2D6A4F");
  rect(tileX + 10, tileY + 2, 20, TILE_SIZE - 2, 8);
  rect(tileX + 2, tileY + 12, 8, 12, 4);
  rect(tileX + 30, tileY + 8, 8, 12, 4);
  fill("#1B4332");
  rect(tileX + 15, tileY + 6, 2, TILE_SIZE - 9, 1);
  rect(tileX + 23, tileY + 6, 2, TILE_SIZE - 9, 1);
  let spikeAlpha = map(sin(frameCount * 0.15), -1, 1, 120, 255);
  fill(255, 253, 240, spikeAlpha);
  triangle(tileX + 10, tileY + 7, tileX + 5, tileY + 8.5, tileX + 10, tileY + 10);
  triangle(tileX + 10, tileY + 28, tileX + 5, tileY + 29.5, tileX + 10, tileY + 31);
  triangle(tileX + 30, tileY + 5, tileX + 35, tileY + 6.5, tileX + 30, tileY + 8);
  triangle(tileX + 30, tileY + 24, tileX + 35, tileY + 25.5, tileX + 30, tileY + 27);
  triangle(tileX + 2, tileY + 16.5, tileX - 3, tileY + 18, tileX + 2, tileY + 19.5);
  triangle(tileX + 38, tileY + 12.5, tileX + 43, tileY + 14, tileX + 38, tileY + 15.5);
  fill(255, 243, 176, spikeAlpha);
  triangle(tileX + 14, tileY + 13, tileX + 12, tileY + 14, tileX + 14, tileY + 15);
  triangle(tileX + 26, tileY + 19, tileX + 28, tileY + 20, tileX + 26, tileY + 21);
  fill(230, 57, 70, map(sin(frameCount * 0.15), -1, 1, 200, 255));
  ellipse(tileX + 20, tileY + 2, 10, 8);
}
