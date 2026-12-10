// =====================================================================
// player.js — 主角受傷死亡、時光倒流、火球與仙人掌飛針、抓牆蹬牆跳。
// =====================================================================

function tryWallJump() {
  if (gameState !== "PLAYING" || isOnGround || isCrouching || isExitingPipe || isExitingCeilingPipe) return false;
  if (playerStunTimer > 0) return false;
  if (!isWallSliding && wallJumpGraceTimer <= 0) return false;

  let wallDir = isWallSliding ? wallSlideDir : lastWallDir;
  if (wallDir !== -1 && wallDir !== 1) return false;

  let jumpDir = -wallDir; // 朝牆壁反方向彈開
  velocityY = -17;
  wallJumpImpulseVX = jumpDir * 5;
  wallJumpLockTimer = 8;
  isWallSliding = false;
  wallSlideDir = 0;
  wallJumpGraceTimer = 0;
  lastWallDir = 0;
  isGliding = false;
  isShortJump = false;
  isActionLocked = false;
  facingDirection = jumpDir;
  playSFX("jump");
  return true;
}

function getPowerTintColor(type) {
  if (type === "fire") return color(255, 165, 130);
  if (type === "feather") return color(255, 245, 150);
  if (type === "speed") return color(135, 225, 255);
  if (type === "cactus") return color(130, 235, 160);
  if (type === "chrono") return color(255, 220, 120);
  return color(255);
}

function takeDamage() {
  if (gameState !== "PLAYING" || invincibleTimer > 0 || starTimer > 0) return;
  playerStunTimer = 0;
  if (tryChronoTimeRewind()) return;
  if (powerLevel === 3) {
    powerLevel = 2;
    powerType = "mushroom";
    currentSprintBonus = 0;
    playSFX("shrink");
    gameState = "TRANSFORM_FREEZE";
    transformTimer = 500;
    transformIsDamage = true;
    transformFromBig = true;
    transformToBig = true;
    isAttacking = false;
    isCrouching = false;
    isGliding = false;
  } else if (powerLevel === 2) {
    powerLevel = 1;
    powerType = "none";
    currentSprintBonus = 0;
    playSFX("shrink");
    gameState = "TRANSFORM_FREEZE";
    transformTimer = 500;
    transformIsDamage = true;
    transformFromBig = true;
    transformToBig = false;
    isAttacking = false;
    isCrouching = false;
    isGliding = false;
  } else {
    handlePlayerDeath();
  }
}

function handlePlayerDeath(isPitFall = false) {
  if (typeof handlePrologueDeath === "function" && handlePrologueDeath()) return;   // 序章中死亡：不扣命，重來這一段
  if (typeof resetWallJumpState === "function") resetWallJumpState();
  if (tryChronoTimeRewind()) return; // 掉進深淵/岩漿也能回溯保命
  if (gameState === "DYING_ANIMATION") return; // 防重複觸發
  playSFX("death");
  deathAnimX = characterX;
  deathAnimCameraX = cameraX;
  deathIsPitFall = isPitFall;
  if (isPitFall) {
    // 深淵墜落是在畫面外死亡，聚光燈圓心對準落坑處的畫面最底緣，不把角色拉回坑口
    deathAnimY = levelMap.length * TILE_SIZE - TILE_SIZE * 0.35;
  } else {
    let maxVisibleY = max(TILE_SIZE * 2, (levelMap.length - 1.2) * TILE_SIZE);
    deathAnimY = constrain(characterY, TILE_SIZE * 2, maxVisibleY);
  }
  gameState = "DYING_ANIMATION";
  deathAnimTimer = millis();
  deathAnimStage = isPitFall ? 3 : 1;
  deathAnimFinished = false;
  isAttacking = false;
  isCrouching = false;
  isGliding = false;
}

function finishDeathAnimation() {
  if (deathAnimFinished) return; // 防重複扣命
  deathAnimFinished = true;
  deathAnimTimer = 0;
  deathAnimStage = 0;
  deathIsPitFall = false;

  if (typeof touchControls !== "undefined") {
    touchControls.left = false;
    touchControls.right = false;
    touchControls.down = false;
    touchControls.jump = false;
    touchControls.fire = false;
  }
  prevTouchJump = false;
  prevTouchFire = false;
  dashToggleActive = false;
  mobileDashLocked = false;

  lives--;
  if (lives <= 0) {
    lives = 0;
    gameState = "GAME_OVER";
  } else {
    startLevel(currentLevel, false, false);
  }
}

function updatePlayerFireballs() {
  for (let i = playerFireballs.length - 1; i >= 0; i--) {
    let fb = playerFireballs[i];
    fb.x += fb.vx;
    fb.vy += gravity * 0.28;
    fb.y += fb.vy;
    fb.life--;

    // 火球直線飛行（總製作人 12/6：拿掉自動追蹤），碰到牆就消失
    let dir = fb.vx >= 0 ? 1 : -1;
    if (checkCollision(fb.x + dir * 8, fb.y - 3, 4, 8)) {
      spawnFireballPuff(fb.x + dir * 6, fb.y);
      playerFireballs.splice(i, 1);
      continue;
    }

    if (checkCollision(fb.x, fb.y + 6, 12, 12) && fb.vy > 0) {
      fb.vy = -7.5;
    }

    // 黑曜石騎士的盾擋下火球：盾上爆火花、火球消失（miniboss_knight.js）
    if (typeof knightBlocksProjectile === "function" && knightBlocksProjectile(fb.x, fb.y, 14, 14)) fb.life = 0;

    for (let ei = enemies.length - 1; ei >= 0 && fb.life > 0; ei--) {
      let en = enemies[ei];
      // 骷髏（站著或骨頭堆）：火球打到就消失，不造成傷害
      if (en.type === "skeleton" && !en.dead && abs(fb.x - en.x) < en.w / 2 + 14 && abs(fb.y - en.y) < en.h / 2 + 14) {
        fb.life = 0;
        playSFX("stomp");
        break;
      }
      if (isEnemyHittableBy(en, "fireball") && abs(fb.x - en.x) < en.w / 2 + 18 && abs(fb.y - en.y) < en.h / 2 + 18) {
        en.dead = true;
        en.vy = -7;
        score += 300;
        playSFX("kick");
        floatingTexts.push({ text: "+300", x: en.x, y: en.y - 20, vy: -1.5, life: 45 });
        fb.life = 0;
        break;
      }
    }

    if (currentLevel === 4 && boss && boss.alive && !boss.falling && !(typeof isBossInvulnerable === "function" && isBossInvulnerable())) {
      if (abs(fb.x - boss.x) < boss.w / 2 + 14 && abs(fb.y - boss.y) < boss.h / 2 + 14) {
        boss.hp -= 3;
        boss.flashTimer = 8;
        score += 600;
        fb.life = 0;
        if (boss.hp <= 0) {
          boss.falling = true;
          boss.vy = -6;
          score += 15000;
          playSFX("clear");
          floatingTexts.push({ text: "+15000 COMMANDER DEFEATED!", x: boss.x - 60, y: boss.y - 60, vy: -1.5, life: 120 });
          gameState = "BOSS_DEFEAT_CUTSCENE";
        }
      }
    }

    if (fb.life <= 0 || fb.y > levelMap.length * TILE_SIZE + 50) {
      playerFireballs.splice(i, 1);
    }
  }
}

// 火球撞牆的小火花（用擊中特效圖，縮小、稍微久一點）
function spawnFireballPuff(x, y) {
  if (typeof activeEffects === "undefined" || !hitEffectImg) return;
  activeEffects.push({ img: hitEffectImg, x: x, y: y, spawnTime: millis(), duration: 110, scale: 0.13, direction: 1 });
}

function drawPlayerFireballs() {
  for (let fb of playerFireballs) {
    push();
    translate(fb.x, fb.y);
    noStroke();
    fill("#FF2A00");
    ellipse(0, 0, 18, 18);
    fill("#FFD166");
    ellipse(0, 0, 10, 10);
    pop();
  }
}

function updateCactusNeedles() {
  for (let i = cactusNeedles.length - 1; i >= 0; i--) {
    let nd = cactusNeedles[i];
    nd.x += nd.vx;
    nd.life--;

    // 黑曜石騎士的盾擋下飛針：盾上爆火花、飛針消失（不再穿透）
    if (typeof knightBlocksProjectile === "function" && knightBlocksProjectile(nd.x, nd.y, 12, 10)) { cactusNeedles.splice(i, 1); continue; }

    // 穿透擊殺沿途所有怪物
    for (let en of enemies) {
      if (isEnemyHittableBy(en, "needle") && abs(nd.x - en.x) < en.w / 2 + 14 && abs(nd.y - en.y) < en.h / 2 + 12) {
        if (en.type === "skeleton") { scatterSkeleton(en, 250); continue; }   // 骷髏：散成骨頭堆
        en.dead = true;
        en.vy = -7;
        score += 250;
        playSFX("kick");
        floatingTexts.push({ text: "+250", x: en.x, y: en.y - 20, vy: -1.5, life: 45 });
      }
    }

    // 碰到仙人掌刺柱直接擊碎並繼續穿透，碰到硬牆才消失
    let c = floor(nd.x / TILE_SIZE);
    let r = floor(nd.y / TILE_SIZE);
    if (r >= 0 && r < levelMap.length && c >= 0 && c < levelMap[0].length) {
      let t = levelMap[r][c];
      if (t === 'K') {
        levelMap[r][c] = ' ';
        spawnBrickParticles(c * TILE_SIZE + 20, r * TILE_SIZE + 20);
        playSFX("brick");
      } else if (t === 'G' || t === 'B' || t === 'S' || t === 'P' || t === 'E' || t === '?' || t === 'M') {
        nd.life = 0;
      }
    }

    if (nd.life <= 0) cactusNeedles.splice(i, 1);
  }
}

function triggerChronoShockwave() {
  chronoWaveTimer = 450;
  playSFX("powerup");
  if (typeof pruneUnsupportedEnemies === "function") pruneUnsupportedEnemies(); // 掃描前先移除尚未支援的敵人
  for (let en of enemies) {
    if (!en.dead && !(en.type === "skeleton" && en.scattered) && !(en.type === "lavajumper" && en.lavaState === "wait") && !(en.type === "mimiccactus" && isMimicHidden(en)) &&
        dist(en.x, en.y, characterX, characterY) < 260) {
      en.stunTimer = 2500; // 領域內敵人標記震波狀態 2.5 秒（保留原本移動方向，在時間領域內可直接踹飛）
      en.isChronoStun = true;
    }
  }
}

function tryChronoTimeRewind() {
  if (powerLevel === 3 && powerType === "chrono" && safePositionHistory.length > 0) {
    let rewindPt = safePositionHistory[0];
    characterX = rewindPt.x;
    characterY = rewindPt.y;
    velocityY = 0;
    knockbackVX = 0;
    powerLevel = 2;
    powerType = "mushroom";
    dashToggleActive = false;
    mobileDashLocked = false;
    chronoFieldActive = false;
    invincibleTimer = 1800;
    playSFX("1up");
    floatingTexts.push({
      text: "⏳ TIME REWIND!",
      x: characterX - 55,
      y: characterY - 50,
      vy: -1.5,
      life: 90,
      isOneUp: true
    });
    return true;
  }
  return false;
}

function drawCactusNeedles() {
  for (let nd of cactusNeedles) {
    push();
    translate(nd.x, nd.y);
    noStroke();
    fill("#38B000");
    rect(-12, -3, 24, 6, 3);
    fill("#FFF3B0");
    triangle(nd.vx > 0 ? 12 : -12, -4, nd.vx > 0 ? 18 : -18, 0, nd.vx > 0 ? 12 : -12, 4);
    pop();
  }
}
