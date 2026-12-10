// =====================================================================
// boss_castle.js — 1-4 魔王城：火棒、魔王、斧頭、橋崩塌。
// =====================================================================

// 1-4 魔王城專屬系統
let fireBars = [];

let boss = null;

let bossFireballs = [];

let bridgeCollapsing = false;

let bridgeCollapseTimer = 0;

let bridgeTiles = [];

function updateFireBars(playerW, playerH) {
  for (let fb of fireBars) {
    fb.angle += fb.speed;
    if (gameState !== "PLAYING" || invincibleTimer > 0 || starTimer > 0) continue;

    for (let i = 1; i <= fb.count; i++) {
      let fx = fb.cx + cos(fb.angle) * (i * fb.spacing);
      let fy = fb.cy + sin(fb.angle) * (i * fb.spacing);
      if (abs(characterX - fx) < (playerW / 2 + 7) && abs(characterY - fy) < (playerH / 2 + 7)) {
        takeDamage();
        return;
      }
    }
  }
}

function drawFireBars() {
  for (let fb of fireBars) {
    fill("#555555");
    stroke(0);
    strokeWeight(2);
    ellipse(fb.cx, fb.cy, 20, 20);
    noStroke();

    for (let i = 1; i <= fb.count; i++) {
      let fx = fb.cx + cos(fb.angle) * (i * fb.spacing);
      let fy = fb.cy + sin(fb.angle) * (i * fb.spacing);
      fill("#FF4500");
      ellipse(fx, fy, 18, 18);
      fill("#FFD700");
      ellipse(fx, fy, 9, 9);
    }
  }
}

// ---------------------------------------------------------------------
// 1-4 魔王二階段（暴怒）：血量剩一半時觸發
//   轉換期 BOSS_RAGE_TRANSITION_MS：原地抖動、身體轉紅、頭頂冒白煙，期間無敵、不移動不攻擊
//   之後：身體維持紅色、持續冒白煙，移動、跳躍、噴火頻率提高
// ---------------------------------------------------------------------
const BOSS_RAGE_TRANSITION_MS = 1500;
const BOSS_RAGE_SPEED_MULT = 1.4;          // 移動速度倍率
const BOSS_JUMP_INTERVAL_MS = 2200;        // 一般跳躍間隔
const BOSS_RAGE_JUMP_INTERVAL_MS = 1500;   // 暴怒跳躍間隔
const BOSS_FIRE_INTERVAL_MS = 1900;        // 一般噴火間隔
const BOSS_RAGE_FIRE_INTERVAL_MS = 1200;   // 暴怒噴火間隔
let bossSteam = [];

function isBossInvulnerable() {
  return !!(boss && boss.alive && boss.rageTransitionUntil && millis() < boss.rageTransitionUntil);
}

function startBossRage() {
  boss.raged = true;
  boss.rageTransitionUntil = millis() + BOSS_RAGE_TRANSITION_MS;
  // 轉換期凍結在原地：清掉跳躍中的垂直速度，結束後從靜止開始受重力（在空中觸發就自然落下）
  boss.vy = 0;
  boss.vx = (boss.vx < 0 ? -1 : 1) * abs(boss.vx) * BOSS_RAGE_SPEED_MULT;
  playSFX("stomp");
  floatingTexts.push({ text: "先鋒將領暴怒了！", x: boss.x - 50, y: boss.y - boss.h / 2 - 40, vy: -1.0, life: 90 });
}

function updateBossSteam() {
  if (boss && boss.alive && boss.raged && !boss.falling) {
    let transition = isBossInvulnerable();
    if (frameCount % (transition ? 2 : 6) === 0) {
      bossSteam.push({
        x: boss.x - 15 + random(-12, 12),
        y: boss.y - boss.h / 2 - 10,
        vx: random(-0.4, 0.4),
        vy: random(-2.2, -1.2),
        r: random(8, 14),
        life: 1
      });
    }
  }
  for (let i = bossSteam.length - 1; i >= 0; i--) {
    let p = bossSteam[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy *= 0.98;
    p.r += 0.35;
    p.life -= 0.022;
    if (p.life <= 0) bossSteam.splice(i, 1);
  }
}

function drawBossSteam() {
  push();
  noStroke();
  for (let p of bossSteam) {
    fill(255, 255, 255, 190 * p.life);
    circle(p.x, p.y, p.r * 2);
  }
  pop();
}

// ---------------------------------------------------------------------
// 1-4 打倒魔王後的自動走向城堡：有重力與碰撞，前方被擋住或前方沒有地面時自動跳
// （原本直接水平移動，會穿過橋墩、從橋下的岩漿上方走過去）
// ---------------------------------------------------------------------
const BOSS_CLEAR_WALK_SPEED = 3;
const BOSS_CLEAR_JUMP_VELOCITY = -15;
let bossClearWalkStuckFrames = 0;

function isSolidTileForAutoWalk(c, r) {
  if (r < 0 || c < 0 || c >= levelMap[0].length) return false;
  if (r >= levelMap.length) return false;
  return checkCollision(c * TILE_SIZE + TILE_SIZE / 2, r * TILE_SIZE + TILE_SIZE / 2, 2, 2);
}

function stepBossClearAutoWalk(hw, hh) {
  let prevX = characterX;

  // 水平：被擋住就不前進
  let blocked = checkCollision(characterX + BOSS_CLEAR_WALK_SPEED, characterY, hw, hh);
  if (!blocked) characterX += BOSS_CLEAR_WALK_SPEED;

  // 前方腳下有沒有地面（坑洞或岩漿都算沒有）
  let aheadCol = floor((characterX + hw / 2 + 4) / TILE_SIZE);
  let footRow = floor((characterY + hh / 2 + 2) / TILE_SIZE);
  let groundAhead = isSolidTileForAutoWalk(aheadCol, footRow);
  if (isOnGround && (blocked || !groundAhead)) {
    velocityY = BOSS_CLEAR_JUMP_VELOCITY;
    isOnGround = false;
  }

  // 垂直：重力與落地、撞頭
  velocityY += gravity;
  characterY += velocityY;
  if (checkCollision(characterX, characterY, hw, hh)) {
    if (velocityY > 0) {
      let bottomRow = floor((characterY + hh / 2) / TILE_SIZE);
      characterY = bottomRow * TILE_SIZE - hh / 2 - 0.1;
      isOnGround = true;
    } else {
      let topRow = floor((characterY - hh / 2) / TILE_SIZE);
      characterY = (topRow + 1) * TILE_SIZE + hh / 2 + 0.1;
    }
    velocityY = 0;
  } else if (velocityY > 0) {
    isOnGround = false;
  }

  // 保險：卡住約 2 秒或掉出地圖，直接送到城堡，確保一定能通關
  bossClearWalkStuckFrames = (characterX > prevX + 0.5) ? 0 : bossClearWalkStuckFrames + 1;
  if (bossClearWalkStuckFrames > 120 || characterY > levelMap.length * TILE_SIZE) {
    characterX = castleTargetX;
    bossClearWalkStuckFrames = 0;
  }
}

function updateBossAndFireballs(playerW, playerH, viewWorldW = width) {
  if (!boss) return;

  for (let i = bossFireballs.length - 1; i >= 0; i--) {
    let bf = bossFireballs[i];
    bf.x += bf.vx;
    bf.y += (bf.targetY - bf.y) * 0.04;

    if (gameState === "PLAYING" && invincibleTimer <= 0 && starTimer <= 0 &&
         abs(characterX - bf.x) < (playerW / 2 + 12) && abs(characterY - bf.y) < (playerH / 2 + 8)) {
       bossFireballs.splice(i, 1);
       if (powerLevel === 3 && powerType === "cactus" && isCrouching) {
         invincibleTimer = 1000;
         knockbackVX = (bf.vx < 0 ? -1 : 1) * 7.5;
         playSFX("stomp");
         floatingTexts.push({ text: "🌵 尖刺格擋！", x: characterX - 30, y: characterY - 40, vy: -1.2, life: 45 });
         continue;
       }
       takeDamage();
       return;
     }

    if (bf.x < cameraX - 100 || bf.x > cameraX + viewWorldW + 200) {
      bossFireballs.splice(i, 1);
    }
  }

  updateBossSteam();
  if (!boss.alive) return;

  if (boss.flashTimer > 0) boss.flashTimer--;

  if (boss.falling) {
    boss.vy += gravity * 0.7;
    boss.y += boss.vy;
    if (boss.y > (levelMap.length + 1) * TILE_SIZE) {
      boss.alive = false;
      bossFireballs = [];
    }
    return;
  }

  if (!boss.raged && boss.hp > 0 && boss.hp <= boss.maxHp / 2) startBossRage();
  let rageTransition = isBossInvulnerable();
  if (boss.raged && !rageTransition && boss.rageTransitionUntil) {
    // 轉換期剛結束：重新計時，避免一結束就同時跳躍又噴火
    boss.rageTransitionUntil = 0;
    boss.lastJumpTime = millis();
    boss.lastFireTime = millis() - BOSS_RAGE_FIRE_INTERVAL_MS * 0.5;
  }

  if (abs(characterX - boss.x) < viewWorldW * 0.85 && gameState === "PLAYING") {
    if (!rageTransition) {
      boss.x += boss.vx;
      if (boss.x <= boss.minX) {
        boss.x = boss.minX;
        boss.vx = abs(boss.vx);
      } else if (boss.x >= boss.maxX) {
        boss.x = boss.maxX;
        boss.vx = -abs(boss.vx);
      }
    }

    let jumpInterval = boss.raged ? BOSS_RAGE_JUMP_INTERVAL_MS : BOSS_JUMP_INTERVAL_MS;
    if (!rageTransition && millis() - boss.lastJumpTime > jumpInterval && boss.vy === 0) {
      boss.vy = -13;
      boss.lastJumpTime = millis();
    }

    let groundRow = (boss.groundRow !== undefined) ? boss.groundRow : (levelMap.length - 4);
    let bridgeSurfaceY = groundRow * TILE_SIZE;
    if (!rageTransition) {   // 轉換期不受重力，X、Y 都凍結
      boss.vy += gravity * 0.65;
      boss.y += boss.vy;
      let bridgeTopY = bridgeSurfaceY - boss.h / 2;
      if (boss.y >= bridgeTopY) {
        boss.y = bridgeTopY;
        boss.vy = 0;
      }
    }

    let fireInterval = boss.raged ? BOSS_RAGE_FIRE_INTERVAL_MS : BOSS_FIRE_INTERVAL_MS;
    if (!rageTransition && millis() - boss.lastFireTime > fireInterval) {
      let aimHigh = random() < 0.5;
      let fireY = aimHigh ? (bridgeSurfaceY - 68) : (bridgeSurfaceY - 26);
      bossFireballs.push({
        x: boss.x - boss.w / 2,
        y: boss.y - 10,
        targetY: fireY,
        vx: -5.2
      });
      boss.lastFireTime = millis();
    }

    if (invincibleTimer <= 0 && starTimer <= 0 &&
         abs(characterX - boss.x) < (playerW + boss.w) / 2 - 6 &&
         abs(characterY - boss.y) < (playerH + boss.h) / 2 - 6) {
       if (powerLevel === 3 && powerType === "cactus" && isCrouching) {
         invincibleTimer = 1000;
         knockbackVX = (characterX < boss.x ? -1 : 1) * 9.5;
         playSFX("stomp");
         floatingTexts.push({ text: "🌵 尖刺格擋！", x: characterX - 30, y: characterY - 40, vy: -1.2, life: 45 });
       } else {
         takeDamage();
       }
     }
  }
}

function drawBossAndFireballs() {
  for (let bf of bossFireballs) {
    if (typeof drawCommanderOrb === "function") { drawCommanderOrb(bf); continue; }   // 原創化第三部分：星蝕火球（enemy_art.js）
    push();
    translate(bf.x, bf.y);
    fill("#FF2A00");
    ellipse(0, 0, 34, 18);
    fill("#FFA500");
    ellipse(-4, 0, 22, 12);
    fill("#FFFF66");
    ellipse(-8, 0, 12, 6);
    pop();
  }

  drawBossSteam();
  if (!boss || !boss.alive) return;

  push();
  translate(boss.x, boss.y);
  let rageT = isBossInvulnerable();
  if (rageT) translate(random(-3, 3), random(-2, 2));   // 轉換期抖動
  let red = boss.raged && !boss.falling;
  // 暴怒配色（轉換期間由原色漸變成紅色）
  let rageMix = !red ? 0 : (rageT ? constrain(1 - (boss.rageTransitionUntil - millis()) / BOSS_RAGE_TRANSITION_MS, 0, 1) : 1);
  let rc = (normal, rageCol) => rageMix > 0 ? lerpColor(color(normal), color(rageCol), rageMix) : normal;

  if (!boss.falling) {
    fill(0);
    rect(-35, -boss.h / 2 - 22, 70, 8, 3);
    fill(isBossInvulnerable() && frameCount % 8 < 4 ? "#FFFFFF" : "#FF3B30");
    rect(-34, -boss.h / 2 - 21, 68 * (boss.hp / boss.maxHp), 6, 2);
  }

  if (typeof drawVanguardCommander === "function") {
    drawVanguardCommander(boss, rageMix);            // 原創化第三部分：星海先鋒將領（履帶版，enemy_art.js）
    pop();
    return;
  }
  // 以下是原本的畫法：只有 enemy_art.js 沒載入時才會用到
  let isFlashing = boss.flashTimer > 0;
  fill(isFlashing ? 255 : rc("#1B4332", "#7F1D1D"));
  arc(10, 5, 62, 68, -HALF_PI, HALF_PI);
  fill(isFlashing ? 255 : "#F8F9FA");
  triangle(36, -15, 48, -10, 38, -2);
  triangle(40, 5, 52, 10, 38, 16);

  fill(isFlashing ? 255 : rc("#D97706", "#DC2626"));
  rect(-26, -24, 46, 56, 12);
  fill(isFlashing ? 255 : rc("#FDE68A", "#FCA5A5"));
  rect(-24, -14, 24, 40, 6);

  fill(isFlashing ? 255 : rc("#15803D", "#B91C1C"));
  rect(-34, -44, 38, 30, 8);
  fill(isFlashing ? 255 : "#DC2626");
  triangle(-22, -44, -10, -56, -4, -44);
  fill(isFlashing ? 255 : "#FFFFFF");
  triangle(-28, -42, -38, -54, -20, -44);

  fill("#FF0000");
  rect(-30, -34, 8, 6);
  fill(255);
  triangle(-32, -20, -28, -14, -24, -20);
  triangle(-22, -20, -18, -14, -14, -20);

  fill(isFlashing ? 255 : rc("#B45309", "#7F1D1D"));
  rect(-22, 28, 18, 14, 4);
  rect(4, 28, 18, 14, 4);
  pop();
}

function checkAxeTrigger(cx, cy, cw, ch) {
  let col = floor(cx / TILE_SIZE);
  let row = floor(cy / TILE_SIZE);
  for (let r = row - 1; r <= row + 1; r++) {
    for (let c = col - 1; c <= col + 1; c++) {
      if (r >= 0 && r < levelMap.length && c >= 0 && c < levelMap[0].length) {
        if (levelMap[r][c] === 'A') {
          levelMap[r][c] = ' ';
          bridgeCollapsing = true;
          bridgeCollapseTimer = millis();
          bossFireballs = [];
          score += 15000;
          playSFX("clear");
          floatingTexts.push({ text: "+15000 CORE RESTORED!", x: c * TILE_SIZE - 40, y: r * TILE_SIZE - 30, vy: -1.5, life: 120 });

          characterX = c * TILE_SIZE + TILE_SIZE / 2;
          characterY = (r + 1) * TILE_SIZE - ch / 2 - 0.1;
          velocityY = 0;
          isOnGround = true;

          gameState = "BOSS_DEFEAT_CUTSCENE";
          isAttacking = false;
          isCrouching = false;
          return;
        }
      }
    }
  }
}

function updateBridgeCollapse() {
  if (!bridgeCollapsing) return;
  if (millis() - bridgeCollapseTimer > 65) {
    bridgeCollapseTimer = millis();
    if (bridgeTiles.length > 0) {
      let tilePos = bridgeTiles.shift();
      levelMap[tilePos.r][tilePos.c] = ' ';
      playSFX("brick");
      spawnBrickParticles(tilePos.c * TILE_SIZE + TILE_SIZE / 2, tilePos.r * TILE_SIZE + TILE_SIZE / 2);
    } else {
      bridgeCollapsing = false;
      if (boss && boss.alive) {
        boss.falling = true;
        boss.vy = 2;
      }
    }
  }
}
