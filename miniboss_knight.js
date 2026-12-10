// =====================================================================
// miniboss_knight.js — 第 5c 步：黑曜石騎士（小魔王）、小魔王房間、特大金幣（星火大碎片）
// ---------------------------------------------------------------------
// 規格（總製作人 12/4 確認）：
//   ・踩 3 下才會倒；平常舉盾往前走；火球無效。只有「喘息中」被踩才會扣血，頭頂平常踩不會傷到騎士。
//   ・招式一 舉盾下砸：主角在 3 格內觸發，砸下時 3 格內與本體都會傷人。
//   ・招式二 舉盾衝刺：主角在 3～5 格觸發，直線衝刺，撞到主角會受傷；結束後停下喘息（可受傷）。
//   ・招式三 跳躍砸盾：主角在 5 格以上觸發，跳向主角位置、盾舉過頭，最高點往下俯衝砸地；
//     落點周圍長出黑曜石尖刺 1 秒，並往左右放出可以跳過的半月形震波。
//     之後疲累喘息；接下來 20 秒所有動作放慢成 0.8 倍、暫停第三招。
//   ・小魔王房間：地圖用 'J'（小魔王房門）標出左右兩欄門。主角進入房間後門關上，打倒騎士後打開。
//     主角死亡時依既有規則從上一個已啟動的中繼點重生，騎士回滿血、門重新打開（敵人與門的狀態都隨關卡重載自動重設）。
//   ・獎勵：打倒後「星火大碎片」從房間中央上方慢慢降落，停在一定高度；拿到後得到約 30 枚小金幣，
//     並補滿這一關的星火碎片（依既有規則，過關時才寫入永久紀錄）。
//   ・畫面上顯示血條（手機版在上方道具框下方、電腦版在底部提示列上方，不擋住主要視野）。
//
// 第二版（總製作人 12/6 核准設計稿）：
//   ・重裝化：碰撞範圍 44×58 → 64×84；外觀改用 enemy_art.js 的 drawKnight2（像素畫，沒載入時用舊畫法）。
//   ・血量 3 → 4；踩到第 2 下（剩 2 滴）進入第二階段：裂紋變熔紅、攻擊間隔變短、蓄力變快、砸地後會連接衝刺。
//   ・舉盾防頭：主角在騎士頭頂上方時，騎士會把盾舉過頭頂 0.6 秒，這時踩下去只會被彈開（喘息中也一樣）；
//     放下後有一段空檔（第一階段 1 秒、第二階段 0.7 秒）不會再舉，要抓這個時機踩。
//   ・盾擋飛行物：火球、飛針、滑行的晶殼碰到騎士會在盾上爆火花、發出「鏘」一聲然後消失，騎士不受傷。
//   ・震波改成半月形：從騎士腳下往左右推出，一邊跑一邊長高，最高 3 格（跑到約 70% 時）。
//
// 掛載點：entities.js（updateEnemies／drawEnemies 各呼叫一次）、level_tiles.js（'J' 的碰撞與繪製）、
//         sketch.js（血條，畫在 HUD 之後）。index.html 在 entities.js 之後載入本檔。
// =====================================================================

const KNIGHT_HP = 4;                     // 第二版：3 → 4（總製作人 12/6）
const KNIGHT_W = 64;                     // 第二版：重裝化 44×58 → 64×84
const KNIGHT_H = 84;
const KNIGHT_RAGE_HP = 1;                // 剩這麼多血（含）以下進入第二階段（總製作人 12/6：改成最後一滴才暴怒）
const KNIGHT_RAGE_COOLDOWN_MS = 550;     // 第二階段攻擊間隔（第一階段 900）
const KNIGHT_RAGE_WINDUP_MULT = 0.8;     // 第二階段蓄力時間倍率
const KNIGHT_GUARD_MS = 600;             // 舉盾防頭持續時間
const KNIGHT_GUARD_GAP_MS = 1000;        // 放下盾後至少這麼久不會再舉（第一階段）
const KNIGHT_RAGE_GUARD_GAP_MS = 700;    // 第二階段的空檔
const KNIGHT_GUARD_ABOVE_TILES = 5;      // 主角在頭頂上方幾格內會觸發舉盾
const KNIGHT_WALK_SPEED = 0.9;
const KNIGHT_ATTACK_COOLDOWN_MS = 900;   // 兩次攻擊之間的走路時間
const KNIGHT_SLAM_RANGE_TILES = 3;
const KNIGHT_CHARGE_RANGE_TILES = 5;
const KNIGHT_SLAM_WINDUP_MS = 650;
const KNIGHT_SLAM_RECOVER_MS = 500;
const KNIGHT_CHARGE_WINDUP_MS = 550;
const KNIGHT_CHARGE_SPEED = 6.5;
const KNIGHT_CHARGE_MAX_TILES = 9;
const KNIGHT_BREATH_MS = 2200;           // 衝刺後喘息（可受傷）
const KNIGHT_JUMP_WINDUP_MS = 450;
const KNIGHT_JUMP_VY = -13;
const KNIGHT_JUMP_GRAVITY = 0.55;
const KNIGHT_JUMP_VY_MAX = 22;           // 起跳速度上限（總製作人 12/5 同意由 19 提高：最高約 11 格）
const KNIGHT_JUMP_VX_MAX = 18;           // 跳躍水平速度上限（總製作人 12/5 同意由 11 提高：最遠約 18 格）
const KNIGHT_DIVE_VY = 16;
const KNIGHT_TIRED_MS = 3000;            // 跳躍砸盾後疲累喘息（可受傷）
const KNIGHT_SLOW_MS = 20000;            // 之後放慢的時間
const KNIGHT_SLOW_FACTOR = 0.8;
const KNIGHT_HIT_INVULN_MS = 500;        // 被踩後短暫無敵，避免一次落地扣兩滴
const KNIGHT_HIT_RECOVER_MS = 900;       // 傷害重置：被踩一下就結束喘息／疲累、重整架勢，這段時間踩頭只會被彈開
const KNIGHT_RAGE_JUMPS = 6;              // 暴怒後連續跳砸的次數（總製作人 12/6）
const KNIGHT_RAGE_JUMP_GAP_MS = 100;      // 每次落地到下一次起跳的間隔
const KNIGHT_WARCRY_BOUNCES = 2;          // 踩頭沒扣血（被盾或頭盔彈開）連續這麼多次 → 戰吼（總製作人 12/6）
const KNIGHT_WARCRY_WINDOW_MS = 2500;     // 這段時間內累積的彈開才算連續
const KNIGHT_WARCRY_COOLDOWN_MS = 1500;   // 兩次戰吼至少間隔
const KNIGHT_WARCRY_PUSH = 24;            // 擊退初速（每幀 ×0.82 遞減，約推開 130px，牆邊會被擋住）
const KNIGHT_DYING_MS = 1700;             // 打倒後：先說台詞再爆開
const KNIGHT_DYING_LINE = "你……你會付出代價的……";
const KNIGHT_RETURN_CHANCE = 0.4;         // 衝刺時折返跑的機率（總製作人 12/6）
const KNIGHT_TURN_MS = 420;               // 折返時煞車＋轉身的時間（前一半往前滑、後半轉身）
const KNIGHT_STOMP_GRACE_MS = 250;       // 踩完往上彈離期間不再判定接觸（不連續彈跳、不因還重疊而受傷）
const KNIGHT_SPIKE_MS = 1000;
const KNIGHT_SPIKE_HALF_TILES = 1.6;
const KNIGHT_WAVE_SPEED = 4.2;
const KNIGHT_WAVE_MAX_TILES = 9;
const KNIGHT_WAVE_MIN_H = 24;            // 半月形震波剛推出時的高度
const KNIGHT_WAVE_MAX_H = 120;           // 最高 3 格（第二版，總製作人 12/6）
const KNIGHT_WAVE_GROW = 1.4;            // 跑到全程 1/1.4 ≈ 70% 時長到最高
const KNIGHT_WAVE_WALL_CHECK_H = 19;     // 撞牆檢查只看離地這麼高的範圍（不把腳下地面當牆）
const KNIGHT_REWARD_COINS = 30;
const KNIGHT_REWARD_LIVES = 3;      // 金幣改成 100 枚換 1 命後，打倒騎士仍固定加 3 命（總製作人 12/6）
const KNIGHT_REWARD_SCORE = 10000;
const KNIGHT_DISPLAY_NAME = "黑曜石騎士";
const KNIGHT_DOOR_RISE_MS = 1500;        // 門從地面慢慢升到頂（總製作人 12/7 實機回饋）
const KNIGHT_CAM_BLEND_MS = 400;         // 交戰後鏡頭滑進房間的時間
// 開場對峙（總製作人 12/8）：交戰後主角自己往前走 5 格 → 門升到頂 → 騎士說話 → 開打
//   玩家 10 秒沒推進對話 → 騎士不耐煩（刺刺的對話框）直接開打，並進入困難模式：攻擊速度 1.5 倍
const KNIGHT_INTRO_WALK_TILES = 5;
const KNIGHT_INTRO_MIN_GAP_TILES = 3;    // 往前走最多走到離騎士 3 格
const KNIGHT_INTRO_IDLE_MS = 10000;
const KNIGHT_HARD_ATTACK_SPEED = 1.5;
const KNIGHT_CAPE_SWING_MS = 700;
const KNIGHT_INTRO_LINES = ["你不能再前進了", "接下來就由我　黑曜石騎士來做你的對手"];
const KNIGHT_IMPATIENT_LINE = "老子腿都站麻了！！！";
const KNIGHT_IMPATIENT_SHOW_MS = 2200;
let knightIntroEnabled = true;           // 舊的自動測試可以關掉開場對峙（正式遊戲一律開啟）

let knightSpikes = [];
let knightWaves = [];
let knightRewards = [];
let knightCoinFx = [];
let knightDust = [];
let knightSparks = [];                   // 盾擋住飛行物時的火花
let knightTestInstantDeath = false;      // 只給自動測試用：true = 打倒時跳過台詞直接爆開（舊測試要立刻檢查打倒結果）
let knightRoars = [];                    // 戰吼的衝擊波圈
let knightBlasts = [];                   // 打倒時的爆炸閃光
let knightFxMapRef = null;
let miniBossRoomCache = { mapRef: null, rooms: [] };

// ---------------------------------------------------------------------
// 小魔王房間：由地圖上的 'J' 欄位兩兩配對（由左到右：第 1、2 欄一間，第 3、4 欄一間……）
// ---------------------------------------------------------------------
function getMiniBossRooms() {
  if (miniBossRoomCache.mapRef === levelMap) return miniBossRoomCache.rooms;
  let colRows = {};
  for (let r = 0; r < levelMap.length; r++) {
    for (let c = 0; c < levelMap[r].length; c++) {
      if (levelMap[r][c] === 'J') {
        if (!colRows[c]) colRows[c] = [];
        colRows[c].push(r);
      }
    }
  }
  let cols = Object.keys(colRows).map(Number).sort((a, b) => a - b);
  // 相鄰欄位（例如門畫了兩格寬）視為同一扇門，取外側那一欄
  let doors = [];
  for (let c of cols) {
    let last = doors[doors.length - 1];
    if (last && c === last.colMax + 1) { last.colMax = c; last.rows = last.rows.concat(colRows[c]); }
    else doors.push({ colMin: c, colMax: c, rows: colRows[c].slice() });
  }
  let rooms = [];
  for (let i = 0; i + 1 < doors.length; i += 2) {
    let a = doors[i], b = doors[i + 1];
    rooms.push({ leftDoor: a, rightDoor: b, left: a.colMin, right: b.colMax,
                 innerLeft: a.colMax + 1, innerRight: b.colMin - 1,
                 top: Math.min(...a.rows, ...b.rows), bottom: Math.max(...a.rows, ...b.rows) });
  }
  miniBossRoomCache = { mapRef: levelMap, rooms };
  return rooms;
}

function findRoomForX(x) {
  let c = floor(x / TILE_SIZE);
  return getMiniBossRooms().find(rm => c >= rm.innerLeft && c <= rm.innerRight) || null;
}

// 正在交戰的騎士（房間門關著的那一隻）
function getEngagedRoomKnight() {
  if (typeof enemies === "undefined") return null;
  return enemies.find(e => e.type === "obsidianknight" && e.engaged && !e.defeated && e.room) || null;
}

// 門升到哪裡了：回傳門頂端的 y（世界座標）；門完全沒升起時是門底的 y
function getMiniBossDoorTopY(e, door) {
  let top = Math.min(...door.rows), bottom = Math.max(...door.rows);
  let p = constrain((millis() - (e.engagedAt || 0)) / KNIGHT_DOOR_RISE_MS, 0, 1);
  return (bottom + 1) * TILE_SIZE - p * (bottom - top + 1) * TILE_SIZE;
}

function findClosedDoorAt(col) {
  // 12/9 晚：2-5 沙蟲的 Boss 房也用這套門（需求 2-(3)）：開打時兩扇門從地面升起，打倒後打開
  if (typeof sandwormBoss !== "undefined" && sandwormBoss && sandwormBoss.room && sandwormBoss.doorLocked) {
    let rm = sandwormBoss.room, e = { engagedAt: sandwormBoss.engagedAt || 0 };
    if (col >= rm.leftDoor.colMin && col <= rm.leftDoor.colMax) return { e, door: rm.leftDoor };
    if (col >= rm.rightDoor.colMin && col <= rm.rightDoor.colMax) return { e, door: rm.rightDoor };
  }
  if (typeof enemies === "undefined") return null;
  for (let e of enemies) {
    if (e.type !== "obsidianknight" || !e.engaged || e.defeated || !e.room) continue;
    let rm = e.room;
    if (col >= rm.leftDoor.colMin && col <= rm.leftDoor.colMax) return { e, door: rm.leftDoor };
    if (col >= rm.rightDoor.colMin && col <= rm.rightDoor.colMax) return { e, door: rm.rightDoor };
  }
  return null;
}

// 門是否關閉：該門所屬房間裡有「已交戰、尚未被打倒」的騎士（直接由敵人清單推得，關卡重載時自動重設）
//   有傳 row：門是從地面慢慢升起來的，只有已經升過那一格一半的部分才擋路
function isMiniBossDoorClosedAt(col, row) {
  let d = findClosedDoorAt(col);
  if (!d) return false;
  if (row === undefined) return true;
  return getMiniBossDoorTopY(d.e, d.door) <= row * TILE_SIZE + TILE_SIZE / 2;
}

function drawMiniBossDoorTile(tileX, tileY, col) {
  let d = findClosedDoorAt(col);
  if (!d) return;   // 門開著：什麼都不畫（不再畫提示框，總製作人 12/7）
  let topY = getMiniBossDoorTopY(d.e, d.door);
  if (topY >= tileY + TILE_SIZE) return;   // 還沒升到這一格
  let off = Math.max(0, topY - tileY), h = TILE_SIZE - off, y0 = tileY + off;
  push();
  noStroke();
  // 關閉：黑曜石框＋鐵柵（升起中只畫已經升上來的部分）
  fill("#1C1424");
  rect(tileX, y0, TILE_SIZE, h);
  fill("#4B3B5C");
  for (let k = 0; k < 4; k++) rect(tileX + 4 + k * 9, y0, 4, h);
  fill("#7C5CBF");
  if (tileY + TILE_SIZE / 2 - 2 >= y0) rect(tileX, tileY + TILE_SIZE / 2 - 2, TILE_SIZE, 4);
  fill(170, 120, 255, 90 + 60 * sin(frameCount * 0.1));
  rect(tileX + 2, y0 + 2, TILE_SIZE - 4, 2);
  if (off > 0) {   // 正在升起的那一格：頂端發亮、冒灰塵
    fill(200, 170, 255, 200); rect(tileX, y0, TILE_SIZE, 3);
    // 灰塵：依 frameCount、tileX、粒子編號算位置與大小（不用 random()，不消耗遊戲共用的隨機數序列）
    for (let k = 0; k < 3; k++) {
      let t = (frameCount * 0.035 + k * 0.33 + tileX * 0.0137) % 1;   // 0～1 循環：往上飄、變大、變淡
      let sway = Math.sin(frameCount * 0.09 + k * 2.1 + tileX * 0.05) * 2;
      fill(150, 140, 160, 140 * (1 - t));
      circle(tileX + 8 + k * 12 + sway, y0 - 2 - t * 8, 4 + t * 4);
    }
  }
  pop();
}

// 交戰中鏡頭固定在房間裡：畫面左右邊界就是兩扇門（'J'）。房間比畫面窄時置中。
// 由 sketch.js 的 updateCameraPosition() 呼叫，傳入原本算好的 cameraX，回傳修正後的值
let knightCamState = { knight: null, t0: 0 };
function applyKnightArenaCamera(camX, viewWorldW) {
  let e = getEngagedRoomKnight();
  if (!e) { knightCamState.knight = null; return camX; }
  if (knightCamState.knight !== e) knightCamState = { knight: e, t0: millis() };
  let rm = e.room, L = rm.left * TILE_SIZE, R = (rm.right + 1) * TILE_SIZE;
  let target = (R - L >= viewWorldW) ? constrain(camX, L, R - viewWorldW) : L + (R - L - viewWorldW) / 2;
  let blend = constrain((millis() - knightCamState.t0) / KNIGHT_CAM_BLEND_MS, 0, 1);
  return lerp(camX, target, blend * blend * (3 - 2 * blend));
}

// ---------------------------------------------------------------------
// 騎士本體
// ---------------------------------------------------------------------
function initObsidianKnight(en) {
  let bottom = en.y + en.h / 2;
  en.w = KNIGHT_W;
  en.h = KNIGHT_H;
  en.y = bottom - KNIGHT_H / 2;
  en.vx = 0;
  en.vy = 0;
  en.hp = KNIGHT_HP;
  en.maxHp = KNIGHT_HP;
  en.state = "idle";
  en.stateTimer = 0;
  en.attackCooldown = KNIGHT_ATTACK_COOLDOWN_MS;
  en.facing = -1;
  en.engaged = false;
  en.defeated = false;
  en.slowedUntil = 0;
  en.invulnUntil = 0;
  en.stompGraceUntil = 0;
  en.flash = 0;
  en.rage = false;
  en.guardUntil = 0;
  en.guardNextAt = 0;
  en.jumpUsed = false;          // 第一階段：第三招（跳砸）放過一次之後，遠距離改用第二招（衝刺）
  en.rageJumpsLeft = 0;         // 暴怒後還剩幾次連續跳砸
  en.exhausted = false;         // 連續跳砸結束後永久喘息
  en.chargeReturn = false;      // 這次衝刺會不會折返
  en.chargeReturned = false;
  en.room = findRoomForX(en.x);
  en.knightInit = true;
}

function isKnightVulnerable(en) {
  return en.state === "breath" || en.state === "tired";
}

function knightCooldownMs(en) { return en.rage ? KNIGHT_RAGE_COOLDOWN_MS : KNIGHT_ATTACK_COOLDOWN_MS; }
function knightWindupMs(en, ms) { return en.rage ? ms * KNIGHT_RAGE_WINDUP_MULT : ms; }
function isKnightGuarding(en) { return !en.exhausted && !en.dying && millis() < (en.guardUntil || 0); }   // 力竭後不再舉盾（總製作人 12/6）

// 盾擋飛行物：火球、飛針、滑行的晶殼碰到騎士 → 在盾上爆火花、「鏘」、飛行物消失（呼叫端負責移除）
function knightBlocksProjectile(px, py, rx, ry) {
  if (typeof enemies === "undefined") return false;
  for (let en of enemies) {
    if (en.type !== "obsidianknight" || !en.knightInit || en.dead) continue;
    if (abs(px - en.x) < en.w / 2 + rx && abs(py - en.y) < en.h / 2 + ry) {
      let sx = constrain(px, en.x - en.w / 2, en.x + en.w / 2);
      let sy = constrain(py, en.y - en.h / 2, en.y + en.h / 2);
      knightSparks.push({ x: sx, y: sy, t: 0, seed: frameCount });
      playSFX("brick");
      return true;
    }
  }
  return false;
}

function knightSetState(en, st, ms = 0) {
  en.state = st;
  en.stateTimer = ms;
}

function knightGroundY(en) { return en.y + en.h / 2; }

function knightMoveX(en, dx) {
  if (dx === 0) return false;
  let nx = en.x + dx;
  if (checkCollision(nx, en.y - 2, en.w, en.h - 4)) return true;   // 被牆或關閉的門擋住
  en.x = nx;
  return false;
}

function knightLandIfNeeded(en) {
  if (checkCollision(en.x, en.y, en.w, en.h) && en.vy >= 0) {
    let guard = 0;
    while (checkCollision(en.x, en.y, en.w, en.h) && guard < 80) { en.y -= 1; guard++; }
    en.vy = 0;
    return true;
  }
  return false;
}

function knightOverlapsPlayer(en, playerW, playerH, pad = 0) {
  return abs(characterX - en.x) < (playerW + en.w) / 2 - 4 + pad &&
         abs(characterY - en.y) < (playerH + en.h) / 2 - 4 + pad;
}

function bouncePlayerOffKnight(en, vy = -12) {
  velocityY = vy;
  isOnGround = false;
  isGliding = false;
  isActionLocked = false;
  isShortJump = false;
  featherFlapsLeft = 2;
}

// 打倒的演出：騎士停下、跑出台詞對話框（約 1.7 秒），然後爆開，才進入原本的打倒流程（開門、大碎片）
function startKnightDeath(en) {
  if (en.dying || en.dead) return;
  if (knightTestInstantDeath) { explodeObsidianKnight(en); return; }
  en.dying = true;
  en.dyingTimer = KNIGHT_DYING_MS;
  en.guardUntil = 0;
  en.vx = 0;
  knightWaves = [];   // 場上殘留的震波一起消失，不會在台詞中被打到
  knightSpikes = [];
  playSFX("stomp");
}
function explodeObsidianKnight(en) {
  defeatObsidianKnight(en);
  en.exploded = true;   // 爆開後不再畫騎士本體
  knightBlasts.push({ x: en.x, y: en.y, t: 0 });
  for (let k = 0; k < 26; k++) {
    let a = (k / 26) * TWO_PI;
    knightDust.push({ x: en.x + cos(a) * 10, y: en.y + sin(a) * 14, vx: cos(a) * random(3, 8), vy: sin(a) * random(3, 8) - 3, life: 1, shard: true });
  }
  for (let k = 0; k < 18; k++) {
    knightDust.push({ x: en.x + random(-20, 20), y: en.y + random(-30, 30), vx: random(-3, 3), vy: random(-5, -1), life: 1, ember: true });
  }
  playSFX("bump");
}

// 戰吼：主角在頭上連續被彈開時，騎士怒吼，把主角往外推到踩不到的位置（不受傷；牆邊會被牆擋住）
function knightWarCry(en, now) {
  en.lastWarCryAt = now;
  en.headBounceTimes = [];
  let dir = Math.sign(characterX - en.x) || -en.facing;
  knockbackVX = dir * KNIGHT_WARCRY_PUSH;
  velocityY = min(velocityY, -7);
  isOnGround = false;
  knightRoars.push({ x: en.x, y: en.y - en.h * 0.35, t: 0 });
  floatingTexts.push({ text: "吼——！", x: en.x - 30, y: en.y - en.h / 2 - 40, vy: -1.2, life: 60 });
  playSFX("bump");
}
function noteKnightHeadBounce(en, now) {
  if (en.exhausted || en.dying) return;
  en.headBounceTimes = (en.headBounceTimes || []).filter(t => now - t < KNIGHT_WARCRY_WINDOW_MS);
  en.headBounceTimes.push(now);
  if (en.headBounceTimes.length >= KNIGHT_WARCRY_BOUNCES && now - (en.lastWarCryAt || -1e9) >= KNIGHT_WARCRY_COOLDOWN_MS) knightWarCry(en, now);
}

function defeatObsidianKnight(en) {
  en.dying = false;
  en.defeated = true;
  en.engaged = false;
  en.dead = true;
  en.deathTimer = 900;
  en.vx = 0;
  score += 8000;
  playSFX("clear");
  floatingTexts.push({ text: "KNIGHT DEFEATED! +8000", x: en.x - 80, y: en.y - 60, vy: -1.3, life: 110 });
  if (isKnightRewardClaimed()) {
    // 這次進關已經領過：不再出現大碎片，不給金幣、獎勵分數，也不補星火碎片（總製作人 12/5 決定）
    floatingTexts.push({ text: "獎勵已領取", x: en.x - 50, y: en.y - 84, vy: -1.1, life: 110 });
  } else {
    spawnKnightReward(en);
  }
  for (let k = 0; k < 14; k++) {
    knightDust.push({ x: en.x + random(-18, 18), y: en.y + random(-24, 24), vx: random(-4, 4), vy: random(-7, -2), life: 1, shard: true });
  }
}

// 速度倍率：時光領域內 ×0.25、跳躍砸盾後的放慢期間 ×0.8（兩者可同時存在 = ×0.2）
function getKnightSpeedScale(en, now) {
  let inChrono = (chronoFieldActive && dist(en.x, en.y, characterX, characterY) < 260);
  let slowed = now < en.slowedUntil;
  return (inChrono ? 0.25 : 1) * (slowed ? KNIGHT_SLOW_FACTOR : 1);
}

// 回傳 true 代表這隻騎士要從敵人清單移除
function updateObsidianKnight(en, playerW, playerH, viewWorldW) {
  if (!en.knightInit) initObsidianKnight(en);
  en.stunTimer = 0;            // 小魔王不吃時光震波定身（領域緩速仍有效）
  en.isChronoStun = false;
  en.knockbackX = 0;
  if (en.flash > 0) en.flash--;

  if (en.dead) {
    en.deathTimer -= deltaTime;
    return en.deathTimer <= 0;
  }
  if (en.dying) {
    // 台詞中：不動、不攻擊、碰到不會受傷也不能再踩；時間到就爆開
    en.dyingTimer -= deltaTime;
    if (en.dyingTimer <= 0) explodeObsidianKnight(en);
    return false;
  }
  if (!en.engaged && abs(en.x - characterX) > viewWorldW * 1.3) return false;

  let now = millis();
  let slowed = now < en.slowedUntil;
  let spd = getKnightSpeedScale(en, now);
  let dt = deltaTime * spd * (en.hardMode ? KNIGHT_HARD_ATTACK_SPEED : 1);   // 困難模式：出招、冷卻都快 1.5 倍（移動速度不變）
  let dxP = characterX - en.x;
  let distTiles = abs(dxP) / TILE_SIZE;

  // 交戰判定：有房間時，主角進到房間內部（不含門那一欄）才開始，門同時關上；沒有房間時，主角接近 7 格內
  if (!en.engaged && gameState === "PLAYING") {
    if (en.room) {
      let c = floor(characterX / TILE_SIZE);
      if (c >= en.room.innerLeft && c <= en.room.innerRight &&
          characterX - playerW / 2 > en.room.innerLeft * TILE_SIZE + 2 &&
          characterX + playerW / 2 < (en.room.innerRight + 1) * TILE_SIZE - 2) {
        en.engaged = true;
        en.engagedAt = millis();   // 門從這時候開始慢慢升起
        playSFX("stomp");
      }
    } else if (distTiles < 7 && abs(characterY - en.y) < 4 * TILE_SIZE) {
      en.engaged = true;
      en.engagedAt = millis();
    }
    if (en.engaged) {
      knightSetState(en, "walk"); en.attackCooldown = knightCooldownMs(en);
      if (knightIntroEnabled) startKnightIntro(en);
    }
  }

  // 開場對峙中：騎士站著面向主角，不攻擊、碰到也不會受傷
  if (en.engaged && en.introPhase && en.introPhase !== "DONE") {
    en.facing = dxP >= 0 ? 1 : -1;
    updateKnightIntro(en);
    return false;
  }

  // ---- 狀態機 ----
  if (en.engaged) {
    let faceToPlayer = dxP >= 0 ? 1 : -1;
    switch (en.state) {
      case "walk": {
        en.facing = faceToPlayer;
        if (distTiles > 1.2) knightMoveX(en, en.facing * KNIGHT_WALK_SPEED * spd);
        en.attackCooldown -= dt;
        if (en.attackCooldown <= 0) {
          if (en.rage && en.rageJumpsLeft > 0) {
            knightSetState(en, "jumpWindup", knightWindupMs(en, KNIGHT_JUMP_WINDUP_MS));   // 暴怒：連續跳砸（不看距離）
          } else if (distTiles <= KNIGHT_SLAM_RANGE_TILES) knightSetState(en, "slamWindup", knightWindupMs(en, KNIGHT_SLAM_WINDUP_MS));
          else if (distTiles <= KNIGHT_CHARGE_RANGE_TILES || en.jumpUsed) knightSetState(en, "chargeWindup", knightWindupMs(en, KNIGHT_CHARGE_WINDUP_MS));   // 跳砸放過一次後，遠距離也用衝刺
          else if (!slowed) { en.jumpUsed = true; knightSetState(en, "jumpWindup", knightWindupMs(en, KNIGHT_JUMP_WINDUP_MS)); }
          else en.attackCooldown = 300;   // 放慢期間不放第三招：繼續走近
        }
        break;
      }
      case "slamWindup":
        en.stateTimer -= dt;
        if (en.stateTimer <= 0) {
          knightSlamStrike(en, playerW, playerH);
          knightSetState(en, "slamRecover", KNIGHT_SLAM_RECOVER_MS);
        }
        break;
      case "slamRecover":
        en.stateTimer -= dt;
        if (en.stateTimer <= 0) {
          // 第二階段連招：砸地後主角若在 1～5 格內，直接接衝刺（蓄力也比較短）
          if (en.rage && distTiles > 1 && distTiles <= KNIGHT_CHARGE_RANGE_TILES) {
            en.facing = faceToPlayer;
            knightSetState(en, "chargeWindup", knightWindupMs(en, KNIGHT_CHARGE_WINDUP_MS) * 0.7);
          } else { knightSetState(en, "walk"); en.attackCooldown = knightCooldownMs(en); }
        }
        break;
      case "chargeWindup":
        en.facing = faceToPlayer;
        en.stateTimer -= dt;
        if (en.stateTimer <= 0) {
          knightSetState(en, "charge"); en.chargeStartX = en.x; playSFX("kick");
          // 折返跑：有機率衝到底後煞車、轉身再衝回來（en.forceChargeReturn 只給自動測試用）
          en.chargeReturn = (en.forceChargeReturn !== undefined) ? !!en.forceChargeReturn : (random() < KNIGHT_RETURN_CHANCE);
          en.chargeReturned = false;
        }
        break;
      case "charge": {
        let blocked = knightMoveX(en, en.facing * KNIGHT_CHARGE_SPEED * spd);
        if (frameCount % 3 === 0) knightDust.push({ x: en.x - en.facing * 20, y: knightGroundY(en) - 4, vx: -en.facing * random(0.5, 1.5), vy: random(-1.5, -0.5), life: 1 });
        // 破風：身後拉出的風切線
        knightDust.push({ x: en.x - en.facing * (en.w / 2 + 4), y: en.y + random(-en.h * 0.45, en.h * 0.4), vx: -en.facing * random(3, 6), vy: 0, life: 1, wind: true, dir: en.facing });
        if (frameCount % 4 === 0) knightDust.push({ x: en.x + en.facing * (en.w / 2 + 10), y: en.y, vx: en.facing * 1.5, vy: 0, life: 1, bow: true, dir: en.facing });   // 身前的破風弧
        if (blocked || abs(en.x - en.chargeStartX) > KNIGHT_CHARGE_MAX_TILES * TILE_SIZE) {
          if (blocked) playSFX("brick");
          if (en.chargeReturn && !en.chargeReturned) {
            // 折返：先煞車往前滑一小段（撞牆就停在牆邊），再轉身衝回來
            en.chargeReturned = true;
            en.turnSpeed = blocked ? 0 : KNIGHT_CHARGE_SPEED;
            knightSetState(en, "chargeTurn", KNIGHT_TURN_MS);
          } else {
            knightSetState(en, "breath", KNIGHT_BREATH_MS);
          }
        }
        break;
      }
      case "chargeTurn": {
        en.stateTimer -= dt;
        let half = KNIGHT_TURN_MS / 2;
        if (en.stateTimer > half) {
          // 前半：慣性往前滑、速度遞減，腳下冒出煞車火花與塵土
          en.turnSpeed = max(0, en.turnSpeed - 0.55 * spd);
          if (en.turnSpeed > 0 && knightMoveX(en, en.facing * en.turnSpeed * spd)) en.turnSpeed = 0;
          if (frameCount % 2 === 0) knightDust.push({ x: en.x + en.facing * (en.w / 2 - 6), y: knightGroundY(en) - 3, vx: en.facing * random(0.5, 2.5), vy: random(-2.5, -0.8), life: 1, skid: true });
        } else if (!en.turned) {
          en.turned = true;
          en.facing = -en.facing;   // 後半：轉身
          playSFX("kick");
        }
        if (en.stateTimer <= 0) {
          en.turned = false;
          knightSetState(en, "charge"); en.chargeStartX = en.x;   // 往回衝（不再蓄力）
        }
        break;
      }
      case "jumpWindup":
        en.facing = faceToPlayer;
        en.stateTimer -= dt;
        if (en.stateTimer <= 0) {
          // 跳向主角當下的位置：最高點正好在目標上方，之後垂直俯衝，所以「最高點的 X」就是落點。
          // 上升時每幀 X 前進 vx·spd、vy 增加 g·spd，兩者比例固定為 vx / g，與速度倍率（時光領域、疲累放慢）無關，
          // 而且最後一幀只走到最高點為止（見 jumpRise），所以水平位移恰好 = vx × vy0 / g。
          // 由此反推 vx = d × g / vy0；可抵達的最遠距離 = VX_MAX × vy0 / g（vy0 到上限 22 時 = 720px = 18 格）。
          let targetX = characterX;
          if (en.room) targetX = constrain(targetX, en.room.innerLeft * TILE_SIZE + en.w / 2 + 2, (en.room.innerRight + 1) * TILE_SIZE - en.w / 2 - 2);
          let vy0 = constrain(abs(targetX - en.x) / 10 * KNIGHT_JUMP_GRAVITY, abs(KNIGHT_JUMP_VY), KNIGHT_JUMP_VY_MAX);
          let maxReach = KNIGHT_JUMP_VX_MAX * vy0 / KNIGHT_JUMP_GRAVITY;
          let d = constrain(targetX - en.x, -maxReach, maxReach);
          en.jumpTargetX = en.x + d;                                      // 預定落點（沒被牆或天花板擋住時的實際落點）
          en.vx = d * KNIGHT_JUMP_GRAVITY / vy0;
          en.vy = -vy0;
          knightSetState(en, "jumpRise");
          playSFX("jump");
        }
        break;
      case "jumpRise": {
        // 這一幀到最高點為止的比例 f：平常是 1，最後一幀小於 1（只走到最高點，不多走），讓落點不受速度倍率影響
        let dv = KNIGHT_JUMP_GRAVITY * spd;
        let f = (en.vy + dv >= 0) ? constrain(-en.vy / dv, 0, 1) : 1;
        knightMoveX(en, en.vx * spd * f);                 // 會被牆或關閉的門擋住（不穿牆）
        en.vy += dv * f;
        let dy = en.vy * spd * f;
        en.y += dy;
        if (en.vy < 0 && checkCollision(en.x, en.y - 2, en.w, en.h - 4)) { en.y -= dy; en.vy = 0; }  // 撞到天花板：退回、立刻轉俯衝
        if (en.vy >= 0) { knightSetState(en, "jumpDive"); en.vx = 0; en.vy = KNIGHT_DIVE_VY; }
        break;
      }
      case "jumpDive":
        en.y += en.vy * spd;
        if (knightLandIfNeeded(en)) knightJumpLanding(en);
        break;
      case "breath":
      case "tired":
        if (en.exhausted) break;   // 暴怒連續跳砸結束：永久喘息，直到被打倒
        en.stateTimer -= dt;
        if (en.stateTimer <= 0) {
          if (en.state === "tired") en.slowedUntil = millis() + KNIGHT_SLOW_MS;
          knightSetState(en, "walk");
          en.attackCooldown = knightCooldownMs(en);
        }
        break;
      default:
        knightSetState(en, "walk");
    }
  } else {
    en.facing = dxP >= 0 ? 1 : -1;
  }

  // ---- 重力（跳躍、俯衝時自己處理）----
  if (en.state !== "jumpRise" && en.state !== "jumpDive") {
    en.vy += gravity * 0.6;
    en.y += en.vy;
    knightLandIfNeeded(en);
  }
  if (en.y > levelMap.length * TILE_SIZE + 200) return true;   // 掉出地圖（正常房間不會發生）

  // ---- 舉盾防頭：主角在頭頂上方（水平在盾的範圍內、高度在 5 格內）時舉盾 0.6 秒，之後有一段空檔 ----
  // 跳躍、俯衝、衝刺中不舉盾；en.guardDisabled 只給自動測試用來關掉這個機制
  if (en.engaged && !en.guardDisabled && !en.exhausted && en.state !== "jumpRise" && en.state !== "jumpDive" && en.state !== "charge" && en.state !== "chargeTurn" && now >= en.guardNextAt) {
    let playerBottomG = characterY + playerH / 2;
    let headTopG = en.y - en.h / 2;
    let above = playerBottomG < headTopG - 2 && playerBottomG > headTopG - KNIGHT_GUARD_ABOVE_TILES * TILE_SIZE;
    if (above && abs(characterX - en.x) < en.w / 2 + playerW / 2 + 6) {
      en.guardUntil = now + KNIGHT_GUARD_MS;
      en.guardNextAt = en.guardUntil + (en.rage ? KNIGHT_RAGE_GUARD_GAP_MS : KNIGHT_GUARD_GAP_MS);
    }
  }

  // ---- 與主角接觸 ----
  if (gameState === "PLAYING" && knightOverlapsPlayer(en, playerW, playerH)) {
    if (starTimer > 0) {
      startKnightDeath(en);
      return false;
    }
    let playerBottom = characterY + playerH / 2;
    let headTop = en.y - en.h / 2;
    // 踩踏 = 主角正在往下落，而且「上一幀」腳底還在頭盔上緣之上（真的由上往下接觸頭部）。
    // 上一幀沒有紀錄時（剛進入更新範圍），用這一幀位置減掉下落速度推回去。
    let hasPrev = (en.prevPlayerFrame === frameCount - 1);
    let prevBottom = hasPrev ? en.prevPlayerBottom : playerBottom - velocityY;
    let prevHeadTop = hasPrev ? en.prevHeadTop : headTop;
    // 不再限制「這一幀腳底只能踩進頭盔 35%」：沒有終端速度時，高速落下一幀就可能越過那段範圍；方向由上一幀位置判斷
    let isStomp = velocityY > 0 && prevBottom <= prevHeadTop + 8;
    if (now < en.stompGraceUntil && velocityY < 0) {
      // 剛踩完、主角還在往上彈離：這段時間的重疊不算踩踏、也不算受傷（不會連續觸發彈跳）。
      // 一旦主角開始往下落就恢復正常判定，不會穿過騎士。
    } else if (isStomp) {
      bouncePlayerOffKnight(en, -13);
      en.stompGraceUntil = now + KNIGHT_STOMP_GRACE_MS;
      if (isKnightGuarding(en)) {
        // 舉盾防頭：踩到盾面只會被彈開（喘息中也一樣），盾上爆火花
        knightSparks.push({ x: characterX, y: en.y - en.h / 2 - 8, t: 0, seed: frameCount });
        playSFX("brick");
        noteKnightHeadBounce(en, now);
      } else if (isKnightVulnerable(en) && now >= en.invulnUntil) {
        en.hp--;
        en.flash = 12;
        en.invulnUntil = now + KNIGHT_HIT_INVULN_MS;
        playSFX("stomp");
        score += 1000;
        floatingTexts.push({ text: "+1000", x: en.x - 20, y: en.y - 50, vy: -1.5, life: 50 });
        if (en.hp <= 0) startKnightDeath(en);
        else {
          // 傷害重置：每一次喘息／疲累最多只能扣 1 滴，避免一次空檔連踩打死
          en.invulnUntil = now + KNIGHT_HIT_RECOVER_MS;
          if (en.exhausted) {
            // 永久喘息中：繼續喘，只有 0.9 秒踩不動
            floatingTexts.push({ text: "騎士站不起來了！", x: en.x - 60, y: en.y - 80, vy: -1.2, life: 70 });
          } else if (!en.rage && en.hp <= KNIGHT_RAGE_HP) {
            // 第二階段：重整架勢 0.9 秒後連續跳砸 6 次（每次落地 0.1 秒就再跳），之後永久喘息
            en.rage = true;
            en.rageJumpsLeft = KNIGHT_RAGE_JUMPS;
            en.slowedUntil = 0;
            knightSetState(en, "walk");
            en.attackCooldown = KNIGHT_HIT_RECOVER_MS;
            floatingTexts.push({ text: "黑曜石騎士暴怒了！", x: en.x - 80, y: en.y - 80, vy: -1.2, life: 110 });
          } else {
            if (en.state === "tired") en.slowedUntil = now + KNIGHT_SLOW_MS;
            knightSetState(en, "walk");
            en.attackCooldown = knightCooldownMs(en);
            floatingTexts.push({ text: "騎士重整架勢！", x: en.x - 50, y: en.y - 80, vy: -1.2, life: 70 });
          }
        }
      } else {
        if (!isKnightVulnerable(en)) playSFX("brick");   // 鏗！頭盔擋住：不扣騎士血，主角也不受傷
        noteKnightHeadBounce(en, now);   // 沒扣到血的彈開（含剛被踩後 0.9 秒內）都算，連續 2 次就戰吼
      }
    } else if (powerLevel === 3 && powerType === "cactus" && isCrouching) {
      // 砂岩棘晶蹲下護罩：擋住騎士，主角往後彈開、不受傷，騎士不受影響
      let pushDir = (en.x >= characterX) ? 1 : -1;
      knockbackVX = -pushDir * 7;
      if (invincibleTimer <= 0) playSFX("stomp");
      invincibleTimer = max(invincibleTimer, 300);
    } else {
      takeDamage();
    }
  }
  en.prevPlayerBottom = characterY + playerH / 2;
  en.prevHeadTop = en.y - en.h / 2;
  en.prevPlayerFrame = frameCount;
  return false;
}

// 騎士的招式打到主角（重擊、尖刺、震波）：砂岩棘晶蹲下護罩可以格擋，主角往後彈開（跟 2-5 沙蟲一樣）
//   srcX：攻擊來源的 x，主角往遠離它的方向彈
// ---------------------------------------------------------------------
// 開場對峙
// ---------------------------------------------------------------------
function startKnightIntro(en) {
  let dir = (en.x >= characterX) ? 1 : -1;
  let target = characterX + dir * KNIGHT_INTRO_WALK_TILES * TILE_SIZE;
  let limit = en.x - dir * KNIGHT_INTRO_MIN_GAP_TILES * TILE_SIZE;
  if (dir > 0) target = Math.min(target, limit); else target = Math.max(target, limit);
  en.introPhase = "WALK"; en.introT0 = millis(); en.introDir = dir; en.introTargetX = target;
  en.introLine = 0; en.introLastInput = 0;
}

function updateKnightIntro(en) {
  let now = millis();
  if (en.introPhase === "WALK") {
    let reached = (en.introDir > 0) ? characterX >= en.introTargetX - 2 : characterX <= en.introTargetX + 2;
    if (reached || now - en.introT0 > 3000) { en.introPhase = "WAIT"; en.introT0 = now; }   // 卡住最多走 3 秒
  } else if (en.introPhase === "WAIT") {
    if (now - (en.engagedAt || 0) >= KNIGHT_DOOR_RISE_MS + 150) { en.introPhase = "TALK"; en.introLine = 0; en.introLastInput = now; en.introLineT0 = now; playSFX("stomp"); }
  } else if (en.introPhase === "TALK") {
    if (now - en.introLastInput >= KNIGHT_INTRO_IDLE_MS) {   // 10 秒沒推進對話：不耐煩，直接開打＋困難模式
      en.hardMode = true;
      en.impatientT0 = now;
      playSFX("bump");
      finishKnightIntro(en);
    }
  }
}

function finishKnightIntro(en) {
  en.introPhase = "DONE";
  knightSetState(en, "walk");
  en.attackCooldown = knightCooldownMs(en);
}

function advanceKnightIntro(en) {
  if (!en || en.introPhase !== "TALK") return;
  let now = millis();
  if (now - en.introLineT0 < 250) return;
  en.introLastInput = now; en.introLineT0 = now;
  en.introLine++;
  playSFX("mapMove");
  if (en.introLine === 1) en.capeSwingT0 = now;   // 「接下來就由我……」揮動披風
  if (en.introLine >= KNIGHT_INTRO_LINES.length) finishKnightIntro(en);
}

function getIntroKnight() {
  if (typeof enemies === "undefined") return null;
  return enemies.find(e => e.type === "obsidianknight" && e.engaged && !e.defeated && e.introPhase && e.introPhase !== "DONE") || null;
}
// sketch.js 讀輸入時呼叫：開場對峙中主角不能操作；回傳 { left, right } 或 null（沒有鎖）
function getKnightIntroInputOverride() {
  let k = getIntroKnight();
  if (!k) return null;
  let walking = k.introPhase === "WALK";
  return { left: walking && k.introDir < 0, right: walking && k.introDir > 0 };
}
// input.js：對話時任意鍵／點擊推進；走路、等門時吃掉動作鍵（ESC 照常）。回傳 true 代表已處理
function handleKnightIntroKey() {
  let k = getIntroKnight();
  if (!k || gameState !== "PLAYING") return false;
  if (keyCode === ESCAPE) return false;
  if (k.introPhase === "TALK") advanceKnightIntro(k);
  return true;
}
function handleKnightIntroPointer() {
  let k = getIntroKnight();
  if (!k || gameState !== "PLAYING" || k.introPhase !== "TALK") return false;
  advanceKnightIntro(k);
  return true;
}

// 騎士的台詞對話框（螢幕座標，drawMiniBossHud 呼叫）
function drawKnightIntroDialog(k) {
  if (k.introPhase !== "TALK") return;
  let line = KNIGHT_INTRO_LINES[Math.min(k.introLine, KNIGHT_INTRO_LINES.length - 1)];
  let bw = min(760, width * 0.9), bh = min(120, height * 0.24), bx = width / 2 - bw / 2, by = height * 0.62 - bh / 2;
  push();
  stroke("#9B7BE0"); strokeWeight(4); fill(16, 12, 28, 238); rect(bx, by, bw, bh, 14);
  noStroke(); textAlign(LEFT, TOP); textStyle(BOLD); fill("#C9B6FF"); textSize(min(20, bw * 0.03)); text(KNIGHT_DISPLAY_NAME, bx + 24, by + 14);
  fill("#F1F5F9"); textSize(min(23, bw * 0.034));
  let n = constrain(Math.floor((millis() - k.introLineT0) / 45), 0, line.length);   // 逐字出現
  text(line.slice(0, n), bx + 24, by + 48, bw - 48, bh - 56);
  if (typeof dialogVoiceTick === "function") dialogVoiceTick("騎士", "knight:" + k.introLineT0, n, line);   // 騎士說話聲（dialog_voice.js）
  if ((millis() % 900) < 500) { fill("#C9B6FF"); textAlign(RIGHT, BOTTOM); textSize(14); text(controlMode === "MOBILE" ? "點一下繼續 ▼" : "按任意鍵繼續 ▼", bx + bw - 18, by + bh - 10); }
  pop();
}

// 不耐煩：騎士頭上刺刺的對話框（騎士本地座標，drawObsidianKnight 呼叫）
function drawKnightImpatientBubble(en) {
  if (!en.impatientT0) return;
  let e = millis() - en.impatientT0;
  if (e > KNIGHT_IMPATIENT_SHOW_MS) return;
  let pop0 = Math.min(1, e / 120);
  if (typeof dialogVoiceTick === "function") dialogVoiceTick("騎士", "knightAngry:" + en.impatientT0, Math.min(KNIGHT_IMPATIENT_LINE.length, Math.floor(e / 35)), KNIGHT_IMPATIENT_LINE);   // 不耐煩：快速的低沉嗶嗶聲
  push();
  translate(0, -en.h / 2 - 58);
  scale(0.6 + 0.4 * pop0 + Math.sin(e * 0.05) * 0.02);
  textSize(17); textStyle(BOLD);
  let w = textWidth(KNIGHT_IMPATIENT_LINE) * 1.45 + 30, h = 60, spikes = 20;   // 文字要落在刺的內圈裡
  stroke(40, 0, 0); strokeWeight(3); fill(255, 236, 90);
  beginShape();
  for (let i = 0; i < spikes * 2; i++) {
    let a = i / (spikes * 2) * TWO_PI, r = (i % 2 === 0) ? 1 : 0.78;
    vertex(Math.cos(a) * w / 2 * r, Math.sin(a) * h / 2 * r * 1.15);
  }
  endShape(CLOSE);
  noStroke(); fill(170, 10, 10); textAlign(CENTER, CENTER); text(KNIGHT_IMPATIENT_LINE, 0, 1);
  pop();
}

// 揮動披風：畫在騎士身體後面，往後甩開再落下（騎士本地座標，已經依面向翻轉）
function drawKnightCapeSwing(en) {
  if (!en.capeSwingT0) return;
  let e = millis() - en.capeSwingT0;
  if (e > KNIGHT_CAPE_SWING_MS) return;
  let p = e / KNIGHT_CAPE_SWING_MS, lift = Math.sin(p * Math.PI);   // 0 → 1 → 0
  push();
  noStroke();
  fill("#3b1c52");
  beginShape();
  vertex(-6, -26);
  bezierVertex(-26 - 24 * lift, -30 - 18 * lift, -46 - 20 * lift, -4 - 22 * lift, -40 - 16 * lift, 30 - 30 * lift);
  bezierVertex(-28, 24 - 10 * lift, -16, 34, -4, 30);
  endShape(CLOSE);
  fill("#22102f");
  beginShape();
  vertex(-8, -20);
  bezierVertex(-22 - 16 * lift, -20 - 12 * lift, -34 - 14 * lift, 0 - 16 * lift, -30 - 10 * lift, 26 - 22 * lift);
  bezierVertex(-22, 22 - 8 * lift, -14, 28, -6, 26);
  endShape(CLOSE);
  fill(176, 108, 255, 120 * lift); for (let k = 0; k < 4; k++) circle(-30 - 20 * lift + k * 6, -10 - 10 * lift + k * 9, 3);   // 披風上的星光
  pop();
}

function knightHurtPlayer(srcX) {
  if (powerLevel === 3 && powerType === "cactus" && isCrouching) {
    if (invincibleTimer > 0) return;   // 剛格擋過，不重複彈
    invincibleTimer = 1000;
    knockbackVX = (characterX < srcX ? -1 : 1) * 7.5;
    playSFX("stomp");
    floatingTexts.push({ text: "🌵 尖刺格擋！", x: characterX - 30, y: characterY - 40, vy: -1.2, life: 45 });
    return;
  }
  takeDamage();
}

function knightSlamStrike(en, playerW, playerH) {
  playSFX("brick");
  let gy = knightGroundY(en);
  for (let k = 0; k < 16; k++) {
    let side = k % 2 ? 1 : -1;
    knightDust.push({ x: en.x + side * random(10, KNIGHT_SLAM_RANGE_TILES * TILE_SIZE), y: gy - 4, vx: side * random(0.5, 2), vy: random(-3, -1), life: 1 });
  }
  if (gameState !== "PLAYING") return;
  let playerBottom = characterY + playerH / 2;
  let inRange = abs(characterX - en.x) <= KNIGHT_SLAM_RANGE_TILES * TILE_SIZE + playerW / 2;
  let nearGround = playerBottom >= gy - TILE_SIZE && playerBottom <= gy + TILE_SIZE;
  if (inRange && nearGround) knightHurtPlayer(en.x);
}

function knightJumpLanding(en) {
  playSFX("brick");
  let gy = knightGroundY(en);
  knightSpikes.push({ x: en.x, y: gy, half: KNIGHT_SPIKE_HALF_TILES * TILE_SIZE, t: 0, life: KNIGHT_SPIKE_MS });
  for (let dir of [-1, 1]) {
    knightWaves.push({ x: en.x + dir * (en.w / 2 + 4), y: gy, dir, startX: en.x, alive: true, h: KNIGHT_WAVE_MIN_H, rage: !!en.rage });
  }
  if (en.rage && en.rageJumpsLeft > 0) {
    en.rageJumpsLeft--;
    if (en.rageJumpsLeft > 0) {
      knightSetState(en, "jumpWindup", KNIGHT_RAGE_JUMP_GAP_MS);   // 落地 0.1 秒就再跳
    } else {
      en.exhausted = true;   // 6 次跳完：永久喘息，盾也放下了
      en.guardUntil = 0;
      knightSetState(en, "breath", KNIGHT_BREATH_MS);
      floatingTexts.push({ text: "騎士力竭了！", x: en.x - 50, y: en.y - 80, vy: -1.2, life: 90 });
    }
    return;
  }
  knightSetState(en, "tired", KNIGHT_TIRED_MS);
}

// ---------------------------------------------------------------------
// 尖刺、震波、特大金幣、金幣特效（每幀由 updateEnemies 開頭呼叫）
// ---------------------------------------------------------------------
function resetKnightFxIfMapChanged() {
  if (knightFxMapRef === levelMap) return;
  knightFxMapRef = levelMap;
  knightSpikes = [];
  knightWaves = [];
  knightRewards = [];
  knightCoinFx = [];
  knightDust = [];
  knightSparks = [];
  knightRoars = [];
  knightBlasts = [];
}

function playerBoxOverlap(x0, y0, x1, y1, playerW, playerH) {
  let pl = characterX - playerW / 2, pr = characterX + playerW / 2;
  let pt = characterY - playerH / 2, pb = characterY + playerH / 2;
  return pr > x0 && pl < x1 && pb > y0 && pt < y1;
}

function updateMiniBossFx(playerW, playerH) {
  resetKnightFxIfMapChanged();
  let playing = gameState === "PLAYING";

  for (let i = knightSpikes.length - 1; i >= 0; i--) {
    let s = knightSpikes[i];
    s.t += deltaTime;
    let grow = constrain(s.t / 120, 0, 1);
    let h = 26 * grow;
    if (playing && grow > 0.5 && playerBoxOverlap(s.x - s.half, s.y - h, s.x + s.half, s.y, playerW, playerH)) knightHurtPlayer(s.x);
    if (s.t >= s.life) knightSpikes.splice(i, 1);
  }

  for (let i = knightWaves.length - 1; i >= 0; i--) {
    let w = knightWaves[i];
    w.x += w.dir * KNIGHT_WAVE_SPEED;
    // 半月形：跑越遠長越高，最高 3 格
    let progress = constrain(abs(w.x - w.startX) / (KNIGHT_WAVE_MAX_TILES * TILE_SIZE), 0, 1);
    w.h = KNIGHT_WAVE_MIN_H + (KNIGHT_WAVE_MAX_H - KNIGHT_WAVE_MIN_H) * min(1, progress * KNIGHT_WAVE_GROW);
    let ww = knightWaveWidth(w.h);
    // 前方撞牆檢查只看離地 3～22px（不能把腳下的地面當成牆）
    let blocked = checkCollision(w.x + w.dir * ww, w.y - 3 - KNIGHT_WAVE_WALL_CHECK_H / 2, 4, KNIGHT_WAVE_WALL_CHECK_H);
    let noFloor = !checkCollision(w.x, w.y + 4, 4, 4);
    // 判定範圍：半月的前緣到內弧（面向前進方向），高度 = 目前高度
    let x0 = w.dir > 0 ? w.x - ww * 0.15 : w.x - ww, x1 = w.dir > 0 ? w.x + ww : w.x + ww * 0.15;
    if (playing && playerBoxOverlap(x0, w.y - w.h, x1, w.y, playerW, playerH)) knightHurtPlayer(w.x - w.dir * 10);
    if (blocked || noFloor || abs(w.x - w.startX) > KNIGHT_WAVE_MAX_TILES * TILE_SIZE) knightWaves.splice(i, 1);
  }

  for (let i = knightRewards.length - 1; i >= 0; i--) {
    let r = knightRewards[i];
    r.t += deltaTime;
    if (r.y < r.targetY) r.y = min(r.targetY, r.y + 0.9);   // 從上方慢慢降落，到一定高度就停住
    let bob = (r.y >= r.targetY) ? sin(r.t * 0.004) * 4 : 0;
    if (playing && playerBoxOverlap(r.x - 22, r.y + bob - 22, r.x + 22, r.y + bob + 22, playerW, playerH)) {
      collectKnightReward(r);
      knightRewards.splice(i, 1);
    }
  }

  for (let i = knightCoinFx.length - 1; i >= 0; i--) {
    let c = knightCoinFx[i];
    c.x += c.vx; c.y += c.vy; c.vy += 0.35; c.vx *= 0.98;
    c.life--;
    if (c.life <= 0) {
      // 金幣已在拿到大碎片時入帳（creditKnightRewardCoins），這裡只放音效與小金幣動畫
      playSFX("coin");
      if (typeof coins !== "undefined") coins.push({ x: c.x, y: c.y, vy: -8, life: 20 });
      knightCoinFx.splice(i, 1);
    }
  }

  for (let i = knightRoars.length - 1; i >= 0; i--) { knightRoars[i].t += deltaTime; if (knightRoars[i].t > 500) knightRoars.splice(i, 1); }
  for (let i = knightBlasts.length - 1; i >= 0; i--) { knightBlasts[i].t += deltaTime; if (knightBlasts[i].t > 600) knightBlasts.splice(i, 1); }
  for (let i = knightSparks.length - 1; i >= 0; i--) {
    knightSparks[i].t += deltaTime;
    if (knightSparks[i].t > 260) knightSparks.splice(i, 1);
  }

  for (let i = knightDust.length - 1; i >= 0; i--) {
    let d = knightDust[i];
    d.x += d.vx; d.y += d.vy; d.vy += d.shard ? 0.35 : ((d.wind || d.bow) ? 0 : 0.05);
    d.life -= d.shard ? 0.02 : (d.wind ? 0.08 : (d.bow ? 0.1 : 0.04));
    if (d.life <= 0) knightDust.splice(i, 1);
  }
}

function knightWaveWidth(h) { return 14 + h * 0.28; }

// 從 (x, y) 往下找第一個實心地面的上緣（騎士在空中被打倒時，獎勵仍以地面為基準）
function findFloorYBelow(x, y) {
  let c = floor(x / TILE_SIZE);
  for (let r = max(0, floor(y / TILE_SIZE)); r < levelMap.length; r++) {
    if (checkCollision(c * TILE_SIZE + TILE_SIZE / 2, r * TILE_SIZE + TILE_SIZE / 2, 2, 2)) return r * TILE_SIZE;
  }
  return y;
}

function spawnKnightReward(en) {
  let rm = en.room;
  let x = rm ? (rm.innerLeft + rm.innerRight + 1) / 2 * TILE_SIZE : en.x;
  let gy = findFloorYBelow(x, en.y - en.h / 2);
  let startY = (typeof cameraY !== "undefined" ? cameraY : gy - 8 * TILE_SIZE) - 30;
  knightRewards.push({ x, y: min(startY, gy - 4 * TILE_SIZE), targetY: gy - 2.6 * TILE_SIZE, t: 0 });
}

// 與 addCoinAndScore 相同的帳目規則（每枚 +100 分、金幣 +1、每 COINS_PER_LIFE 枚換 1UP），但不逐枚播音效與動畫
function creditKnightRewardCoins(n) {
  let ups = 0;
  for (let k = 0; k < n; k++) {
    score += 100;
    coinCount++;
    if (coinCount >= COINS_PER_LIFE) {
      coinCount -= COINS_PER_LIFE;
      triggerOneUp(characterX, characterY - 30 - ups * 18);   // 同時多個 1UP 時文字上下錯開
      ups++;
    }
  }
}

// ---------------------------------------------------------------------
// 獎勵每次進關只能領一次（總製作人 12/5 決定方案 A）：
//  從大地圖進關、Game Over 後重來 → 重設（startLevel 呼叫 resetKnightRewardForNewEntry）
//  死亡重生 → 保留：騎士仍會出現、可以再打（打倒、踩踏分數照給），但不再給大碎片的金幣、獎勵分數與星火碎片
//  不寫入存檔
// ---------------------------------------------------------------------
let knightRewardClaimed = {};
// 圖鑑用：曾經拿過哪幾關騎士的星火大碎片（寫入存檔；跟上面「每次進關只給一次」的紀錄分開）
let knightShardsGot = {};
function resetKnightRewardForNewEntry() { knightRewardClaimed = {}; }
function getKnightRewardKey() {
  return (typeof getCurrentStarCoinStageKey === "function") ? getCurrentStarCoinStageKey() : `${currentWorld}-${currentLevel}`;
}
function isKnightRewardClaimed() { return !!knightRewardClaimed[getKnightRewardKey()]; }

function collectKnightReward(r) {
  playSFX("starCoin");
  score += KNIGHT_REWARD_SCORE;
  floatingTexts.push({ text: `星火大碎片！+${KNIGHT_REWARD_SCORE}`, x: r.x - 80, y: r.y - 40, vy: -1.2, life: 120 });
  // 30 枚小金幣：拿到的當下立刻入帳（死亡、過關、離開關卡都不會遺失），噴出的金幣只是動畫
  creditKnightRewardCoins(KNIGHT_REWARD_COINS);
  for (let k = 0; k < KNIGHT_REWARD_LIVES; k++) triggerOneUp(characterX, characterY - 30 - k * 18);   // 文字上下錯開
  for (let k = 0; k < KNIGHT_REWARD_COINS; k++) {
    let a = random(-PI * 0.95, -PI * 0.05);
    let sp = random(3, 8);
    knightCoinFx.push({ x: r.x, y: r.y, vx: cos(a) * sp, vy: sin(a) * sp, life: floor(random(25, 75)) });
  }
  knightRewardClaimed[getKnightRewardKey()] = true;
  knightShardsGot[getKnightRewardKey()] = true;   // 圖鑑：這一關的大碎片以炫彩顯示
  fillStageStarShardsForRun();
}

// 補滿這一關的星火碎片（寫入本局暫存，正式過關時才寫入永久紀錄，與一般星火碎片相同）
function fillStageStarShardsForRun() {
  if (typeof getCurrentStarCoinStageKey === "function" && typeof getStageStarCoinLayoutInfo === "function") {
    let key = getCurrentStarCoinStageKey();
    let info = getStageStarCoinLayoutInfo();
    let total = Math.max(info.totalCoins || 0, levelStarCoins.length);
    if (!runCollectedStarCoinIndices[key]) runCollectedStarCoinIndices[key] = {};
    for (let i = 0; i < total; i++) runCollectedStarCoinIndices[key][i] = true;
    for (let sc of levelStarCoins) sc.collectedThisRun = true;
  }
}

// ---------------------------------------------------------------------
// 繪製（世界座標，drawEnemies 開頭呼叫）
// ---------------------------------------------------------------------
function drawMiniBossFx() {
  resetKnightFxIfMapChanged();   // 換關後的第一次繪製也不畫上一關殘留的特效
  push();
  noStroke();
  // 黑曜石尖刺
  for (let s of knightSpikes) {
    let grow = constrain(s.t / 120, 0, 1);
    let fade = s.t > s.life - 200 ? (s.life - s.t) / 200 : 1;
    let n = 7;
    for (let k = 0; k < n; k++) {
      let x = s.x - s.half + (k + 0.5) * (2 * s.half / n);
      let h = (18 + (k % 2) * 10) * grow;
      fill(30, 20, 40, 255 * fade);
      triangle(x - 7, s.y, x + 7, s.y, x, s.y - h);
      fill(150, 100, 230, 200 * fade);
      triangle(x - 2, s.y - 2, x + 2, s.y - 2, x, s.y - h + 3);
    }
  }
  // 半月形震波（往前進方向彎的新月，跑越遠越高；第二階段是熔紅色）
  for (let w of knightWaves) {
    let ww = knightWaveWidth(w.h);
    let progress = constrain(abs(w.x - w.startX) / (KNIGHT_WAVE_MAX_TILES * TILE_SIZE), 0, 1);
    let a = 235 * (1 - max(0, progress - 0.85) / 0.15);
    push();
    translate(w.x, w.y);
    scale(w.dir, 1);
    fill(w.rage ? color(255, 90, 60, a * 0.3) : color(176, 108, 255, a * 0.3));
    knightCrescentShape(ww * 1.35, w.h * 1.08, 0.2);
    fill(w.rage ? color(255, 110, 70, a) : color(150, 90, 240, a));
    knightCrescentShape(ww, w.h, 0.35);
    fill(w.rage ? color(255, 225, 200, a) : color(235, 215, 255, a));
    knightCrescentShape(ww * 0.82, w.h * 0.96, 0.55);
    pop();
  }
  // 盾擋住飛行物的火花（位置用固定角度計算，不用 random）
  for (let sp of knightSparks) {
    let k = sp.t / 260;
    push();
    translate(sp.x, sp.y);
    for (let j = 0; j < 9; j++) {
      let ang = -PI + (j + 0.5) * PI / 9 + ((sp.seed % 7) - 3) * 0.04;
      let r0 = 6 + 22 * k, r1 = r0 + 10 * (1 - k);
      stroke(255, 220, 140, 255 * (1 - k)); strokeWeight(2);
      line(cos(ang) * r0, sin(ang) * r0 * 0.9, cos(ang) * r1, sin(ang) * r1 * 0.9);
    }
    noStroke(); fill(255, 245, 220, 230 * (1 - k)); circle(0, 0, 14 * (1 - k) + 4);
    pop();
  }
  // 戰吼：兩圈向外擴散的衝擊波
  for (let r of knightRoars) {
    let k = r.t / 500;
    push(); noFill();
    for (let j = 0; j < 2; j++) {
      let kk = constrain(k - j * 0.2, 0, 1);
      if (kk <= 0) continue;
      stroke(255, 120, 90, 230 * (1 - kk)); strokeWeight(5 - 3 * kk);
      ellipse(r.x, r.y, 40 + 220 * kk, 30 + 150 * kk);
    }
    pop();
  }
  // 打倒時的爆炸閃光
  for (let bl of knightBlasts) {
    let k = bl.t / 600;
    push(); noStroke();
    fill(255, 240, 200, 255 * (1 - k)); circle(bl.x, bl.y, 40 + 200 * k);
    fill(255, 150, 60, 200 * (1 - k)); circle(bl.x, bl.y, 20 + 140 * k);
    noFill(); stroke(190, 140, 255, 220 * (1 - k)); strokeWeight(4);
    circle(bl.x, bl.y, 60 + 300 * k);
    pop();
  }
  // 塵土與碎片
  for (let d of knightDust) {
    if (d.shard) { fill(60, 40, 80, 255 * d.life); rect(d.x - 3, d.y - 3, 6, 6, 1); }
    else if (d.wind) {   // 破風線：越新越長、越亮
      let len = 22 + 34 * d.life;
      fill(255, 255, 255, 220 * d.life);
      rect(d.dir > 0 ? d.x - len : d.x, d.y - 1.5, len, 3);
    }
    else if (d.bow) {   // 破風弧：身前一道向外擴散的弧線
      push(); noFill(); stroke(255, 255, 255, 200 * d.life); strokeWeight(3);
      let r = 30 + (1 - d.life) * 40;
      arc(d.x - d.dir * r * 0.6, d.y, r * 1.2, r * 2.4, d.dir > 0 ? -0.9 : PI - 0.9, d.dir > 0 ? 0.9 : PI + 0.9);
      pop();
    }
    else if (d.ember) { fill(255, 170 + 60 * d.life, 60, 255 * d.life); rect(d.x - 2, d.y - 2, 5, 5); }   // 爆開的火星
    else if (d.skid) { fill(255, 210, 120, 230 * d.life); rect(d.x - 2, d.y - 2, 4, 4); }   // 煞車火花
    else { fill(200, 190, 210, 150 * d.life); circle(d.x, d.y, 10 * (1.4 - d.life)); }
  }
  // 特大金幣：以星火碎片為基準，周圍閃著炫彩光芒
  for (let r of knightRewards) {
    let bob = (r.y >= r.targetY) ? sin(r.t * 0.004) * 4 : 0;
    push();
    translate(r.x, r.y + bob);
    for (let k = 0; k < 10; k++) {
      let a = r.t * 0.002 + k * TWO_PI / 10;
      colorMode(HSB, 360, 100, 100, 255);
      fill((r.t * 0.15 + k * 36) % 360, 70, 100, 140);
      push(); rotate(a); triangle(0, -8, 0, 8, 46 + 6 * sin(r.t * 0.01 + k), 0); pop();
      colorMode(RGB, 255);
    }
    fill(255, 236, 160, 120);
    circle(0, 0, 58);
    if (typeof drawItemArt === "function" && drawItemArt("starcoin", 0, 0, 50)) { pop(); continue; }   // 新的星火碎片圖
    fill("#E8A317");
    circle(0, 0, 40);
    fill("#FFD166");
    circle(0, 0, 32);
    fill("#FFF4D6");
    beginShape();
    for (let p = 0; p < 10; p++) {
      let rr = (p % 2 === 0) ? 13 : 5.5;
      let a = -HALF_PI + p * PI / 5;
      vertex(cos(a) * rr, sin(a) * rr);
    }
    endShape(CLOSE);
    pop();
  }
  // 小金幣特效
  for (let c of knightCoinFx) {
    fill("#E8A317"); ellipse(c.x, c.y, 12, 14);
    fill("#FFD166"); ellipse(c.x, c.y, 7, 10);
  }
  pop();
}

function knightCrescentShape(w, h, inner) {
  beginShape();
  for (let k = 0; k <= 16; k++) { let t = -HALF_PI + HALF_PI * k / 16; vertex(w * cos(t), h * sin(t)); }
  for (let k = 16; k >= 0; k--) { let t = -HALF_PI + HALF_PI * k / 16; vertex(w * inner * cos(t) - w * 0.15, h * 0.9 * sin(t)); }
  endShape(CLOSE);
}

// 依狀態決定第二版造型的姿勢
function knightPose(en) {
  if (!en.dead && isKnightGuarding(en)) return "guard";
  switch (en.state) {
    case "walk": return (Math.floor(Math.abs(en.x) / 12) % 2) ? "step" : "normal";   // 移動時依位置換腳，停下就停住
    case "slamWindup": case "jumpWindup": case "jumpRise": case "jumpDive": return "windup";
    case "chargeWindup": case "charge": return "charge";
    case "chargeTurn": return (en.stateTimer > KNIGHT_TURN_MS / 2) ? "charge" : "windup";   // 煞車時前傾，轉身時壓低重心
    case "breath": case "tired": return "breath";
    default: return "normal";
  }
}

// 騎士本體造型。原點在敵人中心。第二版用 enemy_art.js 的 drawKnight2；沒載入時用下面的舊畫法。
function drawKnightDyingBubble(en) {
  // 台詞對話框：騎士頭上，白底黑框＋小尾巴，文字逐字出現
  let k = 1 - en.dyingTimer / KNIGHT_DYING_MS;
  let n = constrain(floor(k * 1.6 * KNIGHT_DYING_LINE.length), 0, KNIGHT_DYING_LINE.length);
  let s = KNIGHT_DYING_LINE.slice(0, n);
  push();
  textSize(16); textStyle(BOLD); textAlign(CENTER, CENTER);
  let w = textWidth(KNIGHT_DYING_LINE) + 28, h = 34, by = -en.h / 2 - 46;
  stroke(30, 10, 20); strokeWeight(3); fill(255, 250, 240);
  rect(-w / 2, by - h / 2, w, h, 8);
  noStroke(); fill(255, 250, 240); triangle(-8, by + h / 2 - 2, 8, by + h / 2 - 2, 0, by + h / 2 + 12);
  stroke(30, 10, 20); strokeWeight(3); line(-8, by + h / 2, 0, by + h / 2 + 12); line(8, by + h / 2, 0, by + h / 2 + 12);
  noStroke(); fill(90, 10, 30); text(s, 0, by);
  pop();
}

function drawObsidianKnight(en) {
  if (!en.knightInit) return;
  if (en.dead && en.exploded) return;   // 已經爆開
  if (en.dying) {
    // 台詞中：顫抖、身體越來越紅，最後 0.3 秒閃白準備爆開
    let k = 1 - en.dyingTimer / KNIGHT_DYING_MS;
    push();
    translate(Math.sin(frameCount * 2.3) * (1 + 3 * k), 0);
    push(); scale(en.facing, 1);
    if (typeof drawKnight2 === "function") drawKnight2({ pose: "breath", rage: true, flash: en.dyingTimer < 300 && frameCount % 4 < 2 });
    pop();
    drawKnightDyingBubble(en);
    pop();
    return;
  }
  if (en.capeSwingT0) { push(); scale(en.facing, 1); drawKnightCapeSwing(en); pop(); }   // 開場對峙：揮動披風（畫在身體後面）
  if (typeof drawKnight2 === "function") {
    push();
    if (en.dead) {
      let a = constrain(en.deathTimer / 900, 0, 1);
      drawingContext.globalAlpha = a;
      rotate((1 - a) * 0.6 * en.facing);
    }
    let pose = knightPose(en);
    let shake = (en.state === "slamWindup" || en.state === "chargeWindup" || en.state === "jumpWindup") ? Math.sin(frameCount * 1.9) : 0;
    translate(shake, 0);
    scale(en.facing, 1);
    drawKnight2({ pose, rage: !!en.rage, flash: en.flash > 0 && en.flash % 4 < 2 });
    pop();
    drawKnightImpatientBubble(en);   // 不耐煩的刺刺對話框
    return;
  }
  push();
  if (en.dead) {
    let a = constrain(en.deathTimer / 900, 0, 1);
    drawingContext.globalAlpha = a;
    rotate((1 - a) * 0.6 * en.facing);
  }
  let flashing = en.flash > 0 && en.flash % 4 < 2;
  let windShake = (en.state === "slamWindup" || en.state === "chargeWindup" || en.state === "jumpWindup") ? Math.sin(frameCount * 1.9) : 0;   // 不用 random()
  translate(windShake, 0);
  scale(en.facing, 1);
  noStroke();
  let H = en.h / 2;
  let tired = isKnightVulnerable(en);
  let bodyTilt = tired ? 0.18 : 0;
  rotate(bodyTilt);
  // 腿
  fill(flashing ? 255 : "#1E1626");
  let step = (en.state === "walk") ? sin(frameCount * 0.2) * 3 : 0;
  rect(-12, H - 18, 9, 18, 2);
  rect(3 + step, H - 18, 9, 18, 2);
  // 身體（黑曜石鎧甲＋紫色裂光）
  fill(flashing ? 255 : "#2A1F36");
  rect(-16, -H + 18, 32, 30, 6);
  stroke(flashing ? 255 : color(150, 100, 230, 200));
  strokeWeight(2);
  line(-8, -H + 24, -2, -H + 34); line(-2, -H + 34, 6, -H + 28); line(-2, -H + 34, -4, -H + 44);
  noStroke();
  // 頭盔（尖角、紫光眼縫）
  fill(flashing ? 255 : "#1E1626");
  rect(-13, -H, 26, 20, 7);
  triangle(-13, -H + 4, -18, -H - 8, -6, -H);
  fill(flashing ? 255 : (tired ? color(255, 180, 120) : color(190, 140, 255)));
  rect(0, -H + 8, 11, 3, 1.5);
  // 喘息：頭頂冒白氣（可受傷提示）
  if (tired && !en.dead) {
    fill(255, 255, 255, 160);
    for (let k = 0; k < 3; k++) {
      let t = (frameCount * 2 + k * 20) % 60;
      circle(4 + sin(t * 0.2) * 4, -H - 4 - t * 0.5, 6 + t * 0.1);
    }
  }
  // 盾牌位置依狀態：平常舉在前方，下砸蓄力舉高，跳躍時舉過頭頂，喘息時拄地
  let sx = 16, sy = -6, sr = 0;
  if (en.state === "slamWindup") { sx = 10; sy = -H - 8; sr = -0.5; }
  else if (en.state === "slamRecover") { sx = 22; sy = H - 18; sr = 0.4; }
  else if (en.state === "jumpRise" || en.state === "jumpWindup") { sx = 0; sy = -H - 14; sr = -HALF_PI; }
  else if (en.state === "jumpDive") { sx = 0; sy = H - 6; sr = HALF_PI; }
  else if (tired) { sx = 18; sy = H - 16; sr = 0.25; }
  else if (en.state === "charge" || en.state === "chargeWindup") { sx = 20; sy = -4; sr = 0; }
  push();
  translate(sx, sy);
  rotate(sr);
  fill(flashing ? 255 : "#140E1C");
  rect(-6, -22, 14, 44, 5);
  fill(flashing ? 255 : "#3B2A52");
  rect(-3, -18, 8, 36, 3);
  fill(flashing ? 255 : color(170, 120, 255, 220));
  beginShape(); vertex(1, -10); vertex(5, 0); vertex(1, 10); vertex(-3, 0); endShape(CLOSE);
  pop();
  pop();
}

// ---------------------------------------------------------------------
// 血條（螢幕座標；sketch.js 在 HUD 之後呼叫）
// 手機版放在上方道具框下方、電腦版放在底部提示列上方，不擋住主要視野
// ---------------------------------------------------------------------
function drawMiniBossHud() {
  if (typeof enemies === "undefined" || gameState === "DEVICE_SELECT") return;
  let k = enemies.find(e => e.type === "obsidianknight" && e.engaged && !e.defeated);
  if (!k) return;
  if (k.introPhase === "TALK") { push(); resetMatrix(); drawKnightIntroDialog(k); pop(); }   // 開場對峙的台詞
  push();
  resetMatrix();
  let isMobileUI = (typeof controlMode !== "undefined" && controlMode === "MOBILE");
  let barW = isMobileUI ? min(220, width * 0.4) : min(300, width * 0.4);
  let bx = width / 2 - barW / 2;
  let by = isMobileUI ? 86 : (height - 72);   // 手機版在上方道具框下方、電腦版在底部提示列上方，都不重疊
  fill(0, 0, 0, 190);
  stroke("#9B7BE0");
  strokeWeight(2);
  rect(bx - 6, by - 20, barW + 12, 32, 10);
  noStroke();
  fill("#E2D4FF");
  textSize(isMobileUI ? 11 : 12);
  textAlign(CENTER, TOP);
  text(KNIGHT_DISPLAY_NAME + (k.rage ? "　暴怒" : "") + (isKnightVulnerable(k) ? "　喘息中！" : ""), width / 2, by - 17);
  let gap = 6, segW = (barW - gap * (k.maxHp - 1)) / k.maxHp;
  for (let i = 0; i < k.maxHp; i++) {
    fill(i < k.hp ? (k.rage ? "#FF5A3C" : "#9B5DE5") : "#3A3346");
    rect(bx + i * (segW + gap), by - 1, segW, 9, 4);
  }
  pop();
}
