// =====================================================================
// sketch.js — p5 入口：setup() 與 draw() 主迴圈。
// =====================================================================

let oneWayPlatforms = [];
let _lastOneWayMapRef = null;
let _lastOneWayStageKey = "";
let wallSlideParticles = [];

function spawnWallSlideDust(wallX, centerY, hitboxH, wallDir, isBig) {
  let count = isBig ? 4 : 3;
  let halfH = hitboxH * 0.46;
  for (let i = 0; i < count; i++) {
    // 沿著貼牆那一側，從頭頂 (-halfH) 到腳底 (+halfH) 均勻涵蓋並帶隨機微調
    let ratio = (count > 1) ? (i / (count - 1)) : 0.5;
    let spawnY = lerp(centerY - halfH, centerY + halfH, ratio) + random(-4, 4);
    wallSlideParticles.push({
      x: wallX - wallDir * random(0.5, 2.5),
      y: spawnY,
      vx: -wallDir * random(0.25, 0.95) + random(-0.2, 0.2),
      vy: random(-1.2, -0.25),
      size: isBig ? random(2.6, 4.8) : random(1.8, 3.2),
      alpha: random(185, 235),
      life: isBig ? 22 : 18
    });
  }
}

function updateAndDrawWallSlideParticles() {
  push();
  noStroke();
  for (let i = wallSlideParticles.length - 1; i >= 0; i--) {
    let p = wallSlideParticles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy *= 0.93;
    p.size *= 0.96;
    p.alpha -= 10;
    p.life--;

    fill(255, 255, 255, max(0, p.alpha));
    ellipse(p.x, p.y, p.size, p.size);

    if (p.life <= 0 || p.alpha <= 0) {
      wallSlideParticles.splice(i, 1);
    }
  }
  pop();
}

function syncOneWayPlatformsFromMap() {
  if (typeof levelMap === "undefined" || !Array.isArray(levelMap) || levelMap.length === 0) {
    oneWayPlatforms = [];
    _lastOneWayMapRef = null;
    _lastOneWayStageKey = "";
    return;
  }
  let stageKey = `${currentWorld}-${currentLevel}-${window.isInMinerSupplyRoom ? 1 : 0}-${typeof is2_1SubSecret !== "undefined" && is2_1SubSecret ? 1 : 0}`;
  if (_lastOneWayMapRef === levelMap && _lastOneWayStageKey === stageKey) return;

  // 若 1-3 地圖高度已從舊版 15 列擴增，自動將舊座標建立的 movingPlatforms 往上平移對齊 Row 10
  if (currentWorld === 1 && currentLevel === 3 && levelMap.length > 15 && Array.isArray(movingPlatforms)) {
    let addedRows = levelMap.length - 15;
    for (let mp of movingPlatforms) {
      if (!mp._heightAdjustedForExpandedMap) {
        mp.y -= addedRows * TILE_SIZE;
        mp._heightAdjustedForExpandedMap = true;
      }
    }
  }

  let scanned = [];
  for (let r = 0; r < levelMap.length; r++) {
    for (let c = 0; c < levelMap[r].length; c++) {
      if (levelMap[r][c] === '=') {
        scanned.push({
          x: c * TILE_SIZE,
          y: r * TILE_SIZE,
          w: TILE_SIZE,
          h: 14
        });
        // 清成空白，避免未修改的 checkCollision() 將 '=' 視為實心磚塊擋住上方跳躍
        levelMap[r][c] = ' ';
      }
    }
  }
  // 若切換到不同關卡／房間，或本次確實掃描到新的 '=' 平台，才更新陣列；避免同一關卡因陣列參考變動把已建立的平台洗空
  if (_lastOneWayStageKey !== stageKey || scanned.length > 0) {
    oneWayPlatforms = scanned;
  }
  _lastOneWayMapRef = levelMap;
  _lastOneWayStageKey = stageKey;
}

function drawOneWayPlatforms() {
  push();
  noStroke();
  for (let owp of oneWayPlatforms) {
    fill("#6C584C");
    rect(owp.x, owp.y + 4, owp.w, 14, 3);
    fill("#DDB892");
    rect(owp.x, owp.y, owp.w, 7, 3);
    fill("#EDE0D4");
    rect(owp.x + 4, owp.y + 1, owp.w - 8, 2, 1);
  }
  pop();
}

function getEffectiveViewZoom() {
  let z = (controlMode === "MOBILE" && autoFitMobileZoom) ? constrain(height / (15 * TILE_SIZE), 0.45, 1.35) : viewZoom;
  // 12/9 晚：2-5 沙蟲開打時畫面縮小到整間 Boss 房都看得到（world2_sandworm.js）
  if (typeof getSandwormArenaZoom === "function") { let za = getSandwormArenaZoom(z); if (za) return za; }
  return z;
}

function setup() { 
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1); 
  imageMode(CENTER); 
  frameRate(60); 

  if (canvas && canvas.style) {
    canvas.style.touchAction = "none";
    canvas.style.userSelect = "none";
    canvas.style.webkitUserSelect = "none";
  }

  buildTexturePack();

  spriteMetrics["walk"]      = measureSpriteMetrics(walkSpriteSheet, WALK_FRAME_COUNT);
  spriteMetrics["stand"]     = measureSpriteMetrics(standSpriteSheet, STAND_FRAME_COUNT);
  spriteMetrics["jump"]      = measureSpriteMetrics(jumpSpriteSheet, JUMP_FRAME_COUNT);
  spriteMetrics["jumpMove"]  = measureSpriteMetrics(jumpMoveSpriteSheet, JUMP_MOVE_FRAME_COUNT);
  spriteMetrics["falling"]   = measureSpriteMetrics(fallingSpriteSheet, FALLING_FRAME_COUNT);
  spriteMetrics["attack"]    = measureSpriteMetrics(attackSpriteSheet, ATTACK_FRAME_COUNT);
  spriteMetrics["squat"]     = measureSpriteMetrics(squatSpriteSheet, SQUAT_FRAME_COUNT);
  spriteMetrics["squatMove"] = measureSpriteMetrics(squatMoveSpriteSheet, SQUAT_MOVE_FRAME_COUNT);
  spriteMetrics["dead"]      = measureSpriteMetrics(deadSpriteSheet, DEAD_FRAME_COUNT);
  if (typeof measureCharacterSprites === "function") measureCharacterSprites();   // 原創角色精靈圖

  // 防止 Ctrl+D / Ctrl+S 等組合鍵觸發 Chrome 預設書籤或存檔視窗
  window.addEventListener("keydown", function(e) {
    if ((e.ctrlKey || e.metaKey) && (e.key === 'd' || e.key === 'D' || e.key === 's' || e.key === 'S')) {
      e.preventDefault();
    }
  }, { passive: false });
    if (typeof loadMobileControlsConfig === "function") {
    loadMobileControlsConfig();
  }
} 

function applySkyBackground() {
  if (typeof isPrologueMapLevel === "function" && isPrologueMapLevel()) { drawPrologueSky(); return; }   // 序章地圖（prologue.js）
  if (typeof drawLevelBackdrop === "function" && drawLevelBackdrop()) return;   // 關卡三層背景圖（level_backdrops.js；這關還沒放圖就照舊）
  if (currentWorld === 2) {
    if (typeof is2_1SubSecret !== "undefined" && is2_1SubSecret) {
      background("#2B190E");
    } else if (currentLevel === 4) {
      background(window.isInMinerSupplyRoom ? "#2B1E16" : "#05050C");
    } else if (currentLevel === 3 || currentLevel === 5) {
      background("#2B190E");
    } else {
      background("#F6BD60");
    }
  } else if (typeof isAirshipLevel === "function" && isAirshipLevel()) {
    drawAirshipSky();   // 騎士飛船關（airship_level.js）
  } else if (currentLevel === 1 || is1_2Intro) {
    background("#6b8cff");
  } else if (currentLevel === 2) {
    background("#0a0a12");
  } else if (currentLevel === 3) {
    background("#ff9a76");
  } else {
    background("#1a0505");
  }
}

function drawDeathAnimation() {
  let elapsed = millis() - deathAnimTimer;
  // 深淵墜落是在畫面外死亡，直接跳過階段 1（不畫坑口倒地精靈圖），直接進行聚光燈縮光圈
  const STAGE1_MS = deathIsPitFall ? 0 : 600; // 一般死亡播 12 幀 momi_dead.png
  const STAGE3_MS = 650; // 透明圓形聚光燈定格停留
  const STAGE4_MS = 180; // 透明圓形先向外微撐大 1.2 倍（蓄力）
  const STAGE5_MS = 220; // 透明圓形俐落縮小到 0
  const TOTAL_MS = STAGE1_MS + STAGE3_MS + STAGE4_MS + STAGE5_MS;

  if (elapsed >= TOTAL_MS) {
    finishDeathAnimation();
    return;
  }

  if (elapsed < STAGE1_MS) {
    deathAnimStage = 1;
  } else if (elapsed < STAGE1_MS + STAGE3_MS) {
    deathAnimStage = 3;
  } else if (elapsed < STAGE1_MS + STAGE3_MS + STAGE4_MS) {
    deathAnimStage = 4;
  } else {
    deathAnimStage = 5;
  }

  // 1. 繪製靜止的世界底層（背景、地形、敵人、平台）
  applySkyBackground();

  let z = getEffectiveViewZoom();
  let viewWorldW = width / z;
  let viewWorldH = height / z;
  let mapOffsetY = viewWorldH - (levelMap.length * TILE_SIZE);

  push();
  scale(z);
  translate(-deathAnimCameraX, mapOffsetY);

  drawWorld2AtmosphereAndLandmarks();
  drawMap(viewWorldW);
  if (typeof drawOneWayPlatforms === "function") drawOneWayPlatforms();
  drawMovingPlatforms();
  drawEnemies();
  if (currentLevel === 4) {
    drawBossAndFireballs();
  }
  if (currentWorld === 2 && currentLevel === 5) {
    drawSandwormBoss();
  }

  // 只有非深淵墜落死亡（如撞怪、岩漿、時間到）才在原地畫角色死亡精靈圖
  if (!deathIsPitFall) {
    let targetH = (powerLevel >= 2) ? 80 : 53;
    // 原創角色精靈圖的死亡動作（沒有死亡圖的角色暫時用下落代替）；圖片沒載入時用舊圖
    let deadSprite = (typeof getCharacterSprite === "function") ? getCharacterSprite(getActiveCharacterSetId(powerLevel >= 2), "dead") : null;
    let deadImg = deadSprite ? deadSprite.img : deadSpriteSheet;
    let deadCount = deadSprite ? deadSprite.frames : DEAD_FRAME_COUNT;
    let deadFrameIdx = constrain(floor((elapsed / STAGE1_MS) * deadCount), 0, deadCount - 1);

    if (deadImg && deadImg.width > 0) {
      let fw = deadImg.width / deadCount;
      let fh = deadImg.height;
      let metric = deadSprite ? deadSprite.metric : (spriteMetrics["dead"] || { contentHeight: fh, frameBottomPaddings: [] });
      let contentH = (metric.contentHeight > 0) ? metric.contentHeight : fh;
      let dispScale = deadSprite ? getCharacterScale(deadSprite, targetH) : targetH / contentH;
      let hitboxBottomY = deathAnimY + prevHitboxH / 2;
      let bottomPad = (metric.frameBottomPaddings && metric.frameBottomPaddings[deadFrameIdx]) || 0;
      let drawCenterY = hitboxBottomY - (fh * dispScale) / 2 + bottomPad * dispScale;

      push();
      translate(deathAnimX, drawCenterY);
      scale(facingDirection * dispScale, dispScale);
      image(deadImg, 0, 0, fw, fh, deadFrameIdx * fw, 0, fw, fh);
      pop();
    } else {
      push();
      translate(deathAnimX, deathAnimY);
      noStroke();
      fill("#E63946");
      ellipse(0, 0, 32, targetH);
      pop();
    }
  }

  if (typeof drawAbyssShade === "function") drawAbyssShade();   // 深淵黑影
  if (typeof drawSecretWallLayer === "function") {
    drawSecretWallLayer(viewWorldW, viewWorldH);
  }

  if (currentLevel === 4) {
    drawFireBars();
  }

  pop();

  // HUD 畫在聚光燈黑幕下方
  drawNSMBHUD();

  // 2. 階段 3～5：全螢幕純黑遮罩中間挖出「透明圓形洞」（聚光燈縮光圈）
  if (deathAnimStage >= 3) {
    let screenX = (deathAnimX - deathAnimCameraX) * z;
    let screenY = (deathAnimY + mapOffsetY) * z;
    let baseHoleR = max(56, ((powerLevel >= 2 ? 80 : 53) * 0.85) * z);
    let maxScreenR = dist(screenX, screenY, width / 2, height / 2) + Math.hypot(width, height) * 0.5;
    let holeR = baseHoleR;

    if (deathAnimStage === 3) {
      let introT = constrain((elapsed - STAGE1_MS) / 110, 0, 1);
      let easeOut = 1 - pow(1 - introT, 3);
      holeR = lerp(maxScreenR, baseHoleR, easeOut);
    } else if (deathAnimStage === 4) {
      let t4 = constrain((elapsed - STAGE1_MS - STAGE3_MS) / STAGE4_MS, 0, 1);
      holeR = lerp(baseHoleR, baseHoleR * 1.2, t4);
    } else if (deathAnimStage === 5) {
      let t5 = constrain((elapsed - STAGE1_MS - STAGE3_MS - STAGE4_MS) / STAGE5_MS, 0, 1);
      holeR = lerp(baseHoleR * 1.2, 0, t5);
    }

    if (!isNaN(holeR)) {
      push();
      resetMatrix();
      let ctx = drawingContext;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, width, height);
      if (holeR > 1) {
        ctx.arc(screenX, screenY, holeR, 0, TWO_PI, true);
      }
      ctx.fillStyle = "rgb(0, 0, 0)";
      ctx.fill("evenodd");
      ctx.restore();
      pop();
    }
  }
}

function updatePlayerPhysicsAndInput(viewWorldW) {
  let isBig = (powerLevel >= 2);

  // 統一整合「鍵盤 + 手機虛擬按鍵（含手機 DASH 鎖定）」輸入
  let inputLeft  = keyIsDown(LEFT_ARROW)  || keyIsDown(65) || (controlMode === "MOBILE" && touchControls.left);
  let inputRight = keyIsDown(RIGHT_ARROW) || keyIsDown(68) || (controlMode === "MOBILE" && touchControls.right);
  let inputDown  = keyIsDown(DOWN_ARROW)  || keyIsDown(83) || (controlMode === "MOBILE" && touchControls.down);
  let inputDash  = (controlMode === "MOBILE" ? mobileDashLocked : dashToggleActive);
  if (typeof isPrologueInputLocked === "function" && isPrologueInputLocked()) {   // 序章：坐下對話、被追到、淡出時不能動（坐下時蹲著當坐姿）
    inputLeft = false; inputRight = false; inputDash = false; inputDown = !!(prologue && prologue.sitting);
  }
  let knightIntroInput = (typeof getKnightIntroInputOverride === "function") ? getKnightIntroInputOverride() : null;
  if (!knightIntroInput && typeof getSandwormIntroInputOverride === "function") knightIntroInput = getSandwormIntroInputOverride();   // 2-5 沙蟲開場動畫中也不能動
  if (knightIntroInput) {   // 騎士開場對峙：主角自己往前走，之後站著聽騎士說話（miniboss_knight.js）
    inputLeft = knightIntroInput.left; inputRight = knightIntroInput.right; inputDash = false; inputDown = false;
  }

  // --- 蹲下狀態判斷 ---
  let standHitboxW = isBig ? BIG_HITBOX_W : BASE_HITBOX_W;
  let standHitboxH = isBig ? BIG_HITBOX_H : BASE_HITBOX_H;

  let currentFeetY = characterY + prevHitboxH / 2;
  let standCenterY = currentFeetY - standHitboxH / 2;
  let hasCeilingAbove = checkCollision(characterX, standCenterY, standHitboxW, standHitboxH);

  if (gameState === "PLAYING" && !showSettingsModal && !isAttacking) {
    if (isOnGround && inputDown) {
      isCrouching = true;
    } else if (isCrouching) {
      if (!hasCeilingAbove) {
        isCrouching = false;
      }
    }
  } else if (!hasCeilingAbove) {
    isCrouching = false;
  }

  let crouchHitboxFactor = isCrouching ? (isBig ? 0.5 : 0.75) : 1.0;
  let currentHitboxW = standHitboxW;
  let currentHitboxH = standHitboxH * crouchHitboxFactor;

  if (currentHitboxH !== prevHitboxH) {
    characterY += (prevHitboxH - currentHitboxH) / 2;
    prevHitboxH = currentHitboxH;
  }

  if (gameState !== "ITEM_GUIDE" && !showSettingsModal && !showExitMapConfirmModal) {
    updateMovingPlatforms();
    updateBumpingTiles();
    updateEnemies(currentHitboxW, currentHitboxH, viewWorldW);
    if (gameState === "DYING_ANIMATION") { drawDeathAnimation(); return { aborted: true }; }
    if (gameState === "TRANSFORM_FREEZE" || gameState === "GAME_OVER" || gameState === "LEVEL_INTRO" || gameState === "ITEM_GUIDE") {
      return { aborted: true };
    }
    updatePlayerFireballs();
    updateCactusNeedles();
    if (typeof updateSandstorm === "function") { updateSandstorm(); applySandstormWind(currentHitboxW, currentHitboxH); }   // 沙暴：循環計時、推主角與飛行物（sandstorm.js）
    chronoFieldActive = (powerLevel === 3 && powerType === "chrono" && inputDash && gameState === "PLAYING");

    if (currentWorld === 2 && currentLevel === 4 && gameState === "PLAYING") {
      updateMinerLampAndTorches();
    }

    if (currentLevel === 4) {
      updateFireBars(currentHitboxW, currentHitboxH);
      if (gameState === "DYING_ANIMATION") { drawDeathAnimation(); return { aborted: true }; }
      if (gameState === "TRANSFORM_FREEZE" || gameState === "GAME_OVER" || gameState === "LEVEL_INTRO") {
        return { aborted: true };
      }
      updateBossAndFireballs(currentHitboxW, currentHitboxH, viewWorldW);
      if (gameState === "DYING_ANIMATION") { drawDeathAnimation(); return { aborted: true }; }
      if (gameState === "TRANSFORM_FREEZE" || gameState === "GAME_OVER" || gameState === "LEVEL_INTRO") {
        return { aborted: true };
      }
      updateBridgeCollapse();
    }
    if (currentWorld === 2 && currentLevel === 5) {
      updateSandwormBoss(currentHitboxW, currentHitboxH);
      updateRescueCutscene();
    }
  }

  // --- 1. 處理移動、加速菇漸進衝刺與過場 ---
  let moveX = 0; 
  let isMovingInput = (inputRight || inputLeft) && !isAttacking && !isCrouching;
  let wantsSprint = (powerType === "speed" && inputDash && isMovingInput);

  if (wantsSprint) {
    currentSprintBonus = min(1.0, currentSprintBonus + 0.022);
  } else {
    currentSprintBonus = max(0.0, currentSprintBonus - 0.04);
  }

  let speedMultiplier = 1.0 + currentSprintBonus * 0.85;
  if (starTimer > 0) speedMultiplier = max(speedMultiplier, 1.3);

  let effectiveMoveSpeed = isCrouching ? (MOVE_SPEED / 3) : (MOVE_SPEED * speedMultiplier);

  if (gameState === "PLAYING" && !showSettingsModal && !showExitMapConfirmModal) {
    if (wallJumpLockTimer > 0) {
      wallJumpLockTimer--;
      if (wallJumpLockTimer <= 0) {
        wallJumpLockTimer = 0;
        wallJumpImpulseVX = 0;
      }
    }

    if (playerStunTimer > 0) {
      playerStunTimer -= deltaTime;
      if (playerStunTimer < 0) playerStunTimer = 0;
      currentSprintBonus = 0;
      resetWallJumpState();
    } else if (wallJumpLockTimer > 0) {
      moveX = wallJumpImpulseVX;
      facingDirection = wallJumpImpulseVX > 0 ? 1 : -1;
    } else if (!isAttacking) {
      if (inputRight) { moveX = effectiveMoveSpeed; facingDirection = 1; } 
      if (inputLeft)  { moveX = -effectiveMoveSpeed; facingDirection = -1; } 
    }

    if (abs(knockbackVX) > 0.1) {
      moveX = knockbackVX;
      knockbackVX *= 0.82;
      resetWallJumpState();
    } else {
      knockbackVX = 0;
    }
    
    let totalDX = moveX + platformCarryDX;
    characterX += totalDX; 
    characterX = constrain(characterX, currentHitboxW / 2, levelMap[0].length * TILE_SIZE - currentHitboxW / 2);

    if (flagCol !== -1) {
      let flagWallX = flagCol * TILE_SIZE + TILE_SIZE / 2;
      if (characterX + currentHitboxW / 2 > flagWallX) {
        characterX = flagWallX - currentHitboxW / 2;
      }
    }

    if (checkCollision(characterX, characterY, currentHitboxW, currentHitboxH)) {
      characterX -= totalDX;
      let stepSign = Math.sign(totalDX);
      let maxSteps = Math.ceil(Math.abs(totalDX));
      for (let s = 0; s < maxSteps; s++) {
        if (!checkCollision(characterX + stepSign, characterY, currentHitboxW, currentHitboxH)) {
          characterX += stepSign;
        } else {
          break;
        }
      }
      currentSprintBonus = 0;
      if (wallJumpLockTimer > 0) {
        wallJumpLockTimer = 0;
        wallJumpImpulseVX = 0;
      }
    }
    if (is1_2Intro && isOnGround && inputRight) {
      checkEnterPipe(characterX, characterY, currentHitboxW, currentHitboxH);
    }
    if (currentWorld === 2 && currentLevel === 4 && isOnGround && inputDown) {
      let footRow = floor((characterY + currentHitboxH / 2 + 4) / TILE_SIZE);
      let col = floor(characterX / TILE_SIZE);
      if (footRow >= 0 && footRow < levelMap.length && col >= 0 && col < levelMap[0].length) {
        let belowTile = levelMap[footRow][col];
        if ((belowTile === 'p' && !window.isInMinerSupplyRoom) || (belowTile === 'u' && window.isInMinerSupplyRoom)) {
          let leftCol = col;
          while (leftCol > 0 && levelMap[footRow][leftCol - 1] === belowTile) leftCol--;
          let rightCol = col;
          while (rightCol + 1 < levelMap[footRow].length && levelMap[footRow][rightCol + 1] === belowTile) rightCol++;

          pipeTargetX = ((leftCol + rightCol + 1) / 2) * TILE_SIZE;
          pipeMouthY = footRow * TILE_SIZE;
          pipeClipDir = "ABOVE_Y";
          pipeAlignActive = true;

          gameState = (belowTile === 'p') ? "ENTERING_SUPPLY_PIPE" : "EXITING_SUPPLY_PIPE";
          stateTimer = millis();
          isAttacking = false;
          isCrouching = false;
          isGliding = false;
          if (typeof resetWallJumpState === "function") resetWallJumpState();
          playSFX("shrink");
        }
      }
    }

    if (currentLevel === 4) {
      checkAxeTrigger(characterX, characterY, currentHitboxW, currentHitboxH);
    }

  } else if (gameState === "BOSS_DEFEAT_CUTSCENE") {
    velocityY += gravity;
    characterY += velocityY;
    if (checkCollision(characterX, characterY, currentHitboxW, currentHitboxH)) {
      let bottomTileRow = floor((characterY + currentHitboxH / 2) / TILE_SIZE);
      characterY = bottomTileRow * TILE_SIZE - currentHitboxH / 2 - 0.1;
      velocityY = 0;
      isOnGround = true;
    }
    if (!bridgeCollapsing && boss && !boss.alive) {
      gameState = "WALK_TO_CASTLE";
      castleTargetX = 198 * TILE_SIZE;
    }

  } else if (gameState === "FLAG_SLIDE") {
    velocityY = 5;
    characterY += velocityY;

    let flagCol = floor(characterX / TILE_SIZE);
    let topFlagRow = 3;
    let bottomFlagRow = 11;
    for (let r = 0; r < levelMap.length; r++) {
      let t = levelMap[r][flagCol];
      if (t === 'F' || t === '|' || (currentWorld === 2 && t === 'H')) {
        topFlagRow = r;
        break;
      }
    }
    for (let r = topFlagRow; r < levelMap.length; r++) {
      let t = levelMap[r][flagCol];
      if (t === 'F' || t === '|' || (currentWorld === 2 && t === 'H')) {
        bottomFlagRow = r;
      }
    }
    let maxFlagDrop = max(0, (bottomFlagRow - topFlagRow) * TILE_SIZE);
    flagDropY = constrain(characterY - topFlagRow * TILE_SIZE, 0, maxFlagDrop);

    let groundTopY = (bottomFlagRow + 1) * TILE_SIZE - currentHitboxH / 2 - 0.1;
    if (checkCollision(characterX, characterY, currentHitboxW, currentHitboxH)) {
      let bottomTileRow = floor((characterY + currentHitboxH / 2) / TILE_SIZE);
      groundTopY = bottomTileRow * TILE_SIZE - currentHitboxH / 2 - 0.1;
    }

    if (characterY >= groundTopY) {
      characterY = groundTopY;
      velocityY = 0;
      isOnGround = true;
      flagDropY = maxFlagDrop;
      gameState = "WALK_TO_CASTLE";
    }

  } else if (gameState === "WALK_TO_CASTLE") {
    if (!hideCharacter) {
      moveX = 3;
      facingDirection = 1;
      if (currentWorld === 1 && currentLevel === 4 && typeof stepBossClearAutoWalk === "function") {
        stepBossClearAutoWalk(currentHitboxW, currentHitboxH); // 1-4：有重力與碰撞、會自動跳（boss_castle.js）
      } else {
        characterX += moveX;
      }
      if (characterX >= castleTargetX) {
        characterX = castleTargetX;
        hideCharacter = true;
        stateTimer = millis();
        castleFlagRaised = true;
        castleFlagProgress = 0;

        let foundTopRow = -1;
        let minCCol = Infinity;
        let maxCCol = -Infinity;
        for (let r = 0; r < levelMap.length; r++) {
          for (let c = 0; c < levelMap[r].length; c++) {
            if (levelMap[r][c] === 'C') {
              if (foundTopRow === -1) foundTopRow = r;
              if (c < minCCol) minCCol = c;
              if (c > maxCCol) maxCCol = c;
            }
          }
        }
        castleRoofTopY = (foundTopRow !== -1 ? foundTopRow : 8) * TILE_SIZE;
        if (minCCol <= maxCCol) {
          castleTargetX = ((minCCol + maxCCol + 1) / 2) * TILE_SIZE;
        }
        let topCastleRow = 8;
        for (let r = 0; r < levelMap.length; r++) {
          if (levelMap[r].includes('C')) {
            topCastleRow = r;
            break;
          }
        }
        castleRoofTopY = topCastleRow * TILE_SIZE;
        if (currentWorld === 2 && currentLevel === 4 && (hasMinerHeadlamp || torchCount > 0)) {
          for (let s = 0; s < 14; s++) {
            endClearBonusSmoke.push({
              x: characterX + random(-18, 18),
              y: characterY + random(-25, 10),
              vx: random(-1.5, 1.5),
              vy: random(-2.5, -0.8),
              r: random(10, 22),
              alpha: 240
            });
          }
          hasMinerHeadlamp = false;
          torchCount = 0;
          placedTorches = [];
          playSFX("powerup");
          floatingTexts.push({ text: "礦坑裝備已歸還！", x: characterX - 60, y: characterY - 55, vy: -1.2, life: 80 });
        }
      }
    } else {
      // 12/9 晚：2-5 救出萊昂後，要等萊昂也走進城堡才往下（萊昂是每格移動，電腦很慢時 1.5 秒可能還沒走到）
      let rescueWalkDone = (typeof rescueCutscene === "undefined" || !rescueCutscene || rescueCutscene.phase !== "WALK" || rescueCutscene.leonGone);
      if (millis() - stateTimer > 1500 && rescueWalkDone) {
        // 通關後清除本關所有檢查點（含秘室檢查點）
        if (typeof resetAllCheckpoints === "function") resetAllCheckpoints();
        if (typeof commitStageStarCoins === "function") commitStageStarCoins();

        let curId = `${currentWorld}-${currentLevel}`;
        let node = mapNodesData[curId];
        let wasClearedBefore = !!(node && node.cleared);   // 1-4 重打時不再播放開路動畫
        if (node) {
          node.cleared = true;
          let unlockList = (typeof isSecretClear !== "undefined" && isSecretClear && node.nextSecret)
            ? node.nextSecret
            : (node.nextNormal || []);

          for (let nextId of unlockList) {
            if (mapNodesData[nextId]) {
              mapNodesData[nextId].unlocked = true;
            }
          }
        }

        if (mapNodesData["2-SHOP"]) {
          mapNodesData["2-SHOP"].isOpen = true;
        }

        if (curId === "1-4" && wasClearedBefore) {
          // 已經通關過：通往世界 2 的路早就開了，直接回大地圖停在 1-4
          currentWorld = 1;
          selectedMapNode = "1-4";
          gameState = "WORLD_MAP";
        } else if (curId === "1-4") {
          currentWorld = 1;
          selectedMapNode = "1-4";
          worldTransition = {
            active: true,
            phase: "WHITE_FLAG",
            timer: millis(),
            flagProgress: 0,
            roadProgress: 0,
            spotlightR: max(width, height)
          };
          gameState = "WORLD_MAP";
        } else if (curId === "2-5") {
          if (typeof startEnding === "function") startEnding(); else gameState = "ALL_CLEAR";   // 12/9 晚：先播結尾（world2_sandworm.js），再到通關畫面
        } else if (curId === "1-2" && !wasClearedBefore && typeof startMapAirshipDescent === "function") {
          // 1-2 第一次通關：騎士的飛船從天而降、擋在往 1-3 的吊橋上（airship_level.js）；游標先停在 1-2
          currentWorld = 1;
          selectedMapNode = "1-2";
          gameState = "WORLD_MAP";
          startMapAirshipDescent();
        } else {
          let nextTargets = (typeof isSecretClear !== "undefined" && isSecretClear && node && node.nextSecret)
            ? node.nextSecret
            : (node && node.nextNormal ? node.nextNormal : []);
          if (nextTargets.length > 0 && mapNodesData[nextTargets[0]]) {
            selectedMapNode = nextTargets[0];
          }
          gameState = "WORLD_MAP";
        }

        // 存檔：過關後立即存（2-5 會進全破畫面、不回大地圖，所以不能只靠大地圖自動存）
        if (typeof saveSystemOnLevelCleared === "function") saveSystemOnLevelCleared(curId);
      }
    }

  } else if (gameState === "ENTERING_PIPE") {
    facingDirection = 1;
    pipeClipDir = "LEFT_OF_X";
    if (pipeAlignActive && abs(characterY - pipeTargetY) > 1.5) {
      moveX = 1.2;
      characterY += Math.sign(pipeTargetY - characterY) * min(2.0, abs(pipeTargetY - characterY));
      characterX += moveX;
      stateTimer = millis();
    } else {
      pipeAlignActive = false;
      characterY = pipeTargetY;
      moveX = 2.1;
      characterX = min(pipeTargetX, characterX + moveX);
    }

    if (characterX - currentHitboxW / 2 >= pipeMouthX || millis() - stateTimer > 700) {
      hideCharacter = true;
    }
    if (millis() - stateTimer > 1050) {
      resetPipeTransitionState();
      is1_2Intro = false;
      loadLevelMap(MAP_1_2, typeof SECRET_1_2 !== "undefined" ? SECRET_1_2 : null);
      spawnLevelEnemies(2);

      let pipeCol = 2;
      let groundRow = 13;
      for (let r = levelMap.length - 1; r >= 0; r--) {
        if (levelMap[r][pipeCol] === 'G' || levelMap[r][pipeCol] === 'B') {
          groundRow = r;
          break;
        }
      }
      if (groundRow >= 3) {
        levelMap[groundRow - 1][pipeCol] = 'P';
        levelMap[groundRow - 2][pipeCol] = 'P';
      }

      cameraX = 0;
      characterX = pipeCol * TILE_SIZE + TILE_SIZE / 2;
      characterY = (groundRow - 1) * TILE_SIZE + 12;
      velocityY = 0;
      hideCharacter = false;
      castleFlagRaised = false;
      castleFlagProgress = 0;
      stateTimer = millis();
      isExitingPipe = true;
      gameState = "PLAYING";
    }
  } else if (gameState === "ENTERING_SUPPLY_PIPE") {
    pipeClipDir = "ABOVE_Y";
    if (pipeAlignActive && abs(characterX - pipeTargetX) > 1.5) {
      let stepX = Math.sign(pipeTargetX - characterX) * min(2.2, abs(pipeTargetX - characterX));
      facingDirection = stepX > 0 ? 1 : -1;
      moveX = stepX;
      characterX += stepX;
      stateTimer = millis();
    } else {
      pipeAlignActive = false;
      characterX = pipeTargetX;
      moveX = 0;
      characterY += 1.9;
    }
    if (millis() - stateTimer > 550) {
      resetPipeTransitionState();
      let spawnCopy = initialW2L4Spawns;
      if (!spawnCopy) {
        let fallbackData = buildWorld2Level(4);
        spawnCopy = {
          enemySpawns: (fallbackData.enemySpawns || []).map(sp => ({ ...sp })),
          platformSpawns: (fallbackData.platformSpawns || []).map(pl => ({ ...pl }))
        };
        initialW2L4Spawns = spawnCopy;
      }
      saved2_4MainState = {
        mapStrings: levelMap.map(r => r.join('')),
        secretMapStrings: (typeof secretWallMap !== "undefined" && Array.isArray(secretWallMap))
          ? secretWallMap.map(r => r.join(''))
          : null,
        enemySpawns: spawnCopy.enemySpawns.map(sp => ({ ...sp })),
        platformSpawns: spawnCopy.platformSpawns.map(pl => ({ ...pl }))
      };
      window.isInMinerSupplyRoom = true;
      let roomData = buildWorld2MinerSupplyRoom();
      loadLevelMap(roomData.mapStrings, roomData.secretMapStrings || null);
      movingPlatforms = [];
      enemies = [];
      if (!hasMinerHeadlamp) {
        minerLampPickup = { x: 12.5 * TILE_SIZE + 20, y: 12 * TILE_SIZE + 12, taken: false };
      }
      characterX = 2.5 * TILE_SIZE;
      characterY = 2.2 * TILE_SIZE;
      velocityY = 0;
      cameraX = 0;
      isExitingCeilingPipe = true;
      playSFX("shrink");
      gameState = "PLAYING";
      floatingTexts.push({ text: "礦工裝備補給站（全亮區域）", x: characterX, y: 4.5 * TILE_SIZE, vy: -1, life: 95, isOneUp: true });
    }
  } else if (gameState === "EXITING_SUPPLY_PIPE") {
    pipeClipDir = "ABOVE_Y";
    if (pipeAlignActive && abs(characterX - pipeTargetX) > 1.5) {
      let stepX = Math.sign(pipeTargetX - characterX) * min(2.2, abs(pipeTargetX - characterX));
      facingDirection = stepX > 0 ? 1 : -1;
      moveX = stepX;
      characterX += stepX;
      stateTimer = millis();
    } else {
      pipeAlignActive = false;
      characterX = pipeTargetX;
      moveX = 0;
      characterY += 1.9;
    }
    if (millis() - stateTimer > 550) {
      resetPipeTransitionState();
      window.isInMinerSupplyRoom = false;
      let usedFallback = false;
      let targetState = saved2_4MainState;
      if (!targetState || !Array.isArray(targetState.mapStrings) || targetState.mapStrings.length === 0) {
        usedFallback = true;
        let fallbackData = buildWorld2Level(4);
        targetState = {
          mapStrings: fallbackData.mapStrings,
          secretMapStrings: fallbackData.secretMapStrings || null,
          enemySpawns: initialW2L4Spawns ? initialW2L4Spawns.enemySpawns : (fallbackData.enemySpawns || []),
          platformSpawns: initialW2L4Spawns ? initialW2L4Spawns.platformSpawns : (fallbackData.platformSpawns || [])
        };
      }
      loadLevelMap(targetState.mapStrings, targetState.secretMapStrings || null);
      movingPlatforms = (targetState.platformSpawns || []).map(pl => ({ ...pl }));
      enemies = [];
      for (let sp of (targetState.enemySpawns || [])) {
        let h = sp.type === "goomba" ? 30 : 38;
        enemies.push({
          type: sp.type,
          x: sp.col * TILE_SIZE + 20,
          y: sp.row * TILE_SIZE - h / 2 - 12,
          baseY: sp.row * TILE_SIZE - h / 2 - 24,
          w: 30, h: h, vx: -1.4, vy: 0,
          shellMoving: false, dead: false, flyPhase: random(TWO_PI),
          stunTimer: 0, knockbackX: 0
        });
      }
      characterX = 3 * TILE_SIZE;
      characterY = 12 * TILE_SIZE - currentHitboxH / 2 - 2;
      velocityY = 0;
      cameraX = 0;
      gameState = "PLAYING";
      if (usedFallback) {
        floatingTexts.push({ text: "地圖資料異常，已返回入口", x: characterX - 40, y: characterY - 35, vy: -1, life: 95, isOneUp: true });
      } else {
        floatingTexts.push({ text: "進入幽暗古礦坑！按 [E] 插火把", x: characterX - 40, y: characterY - 35, vy: -1, life: 95, isOneUp: true });
      }
    }
  } else if (gameState === "ENTERING_QUICKSAND") {
    let elapsed = millis() - stateTimer;
    moveX = 0;
    velocityY = 0;
    characterY += 1.2;

    if (elapsed > 550) {
      // 呼叫共用進入秘室函式（會自動清空 movingPlatforms 並讀取秘室資料起點）
      enterSubSecret(null, null, true);
    }
  }

  if (isExitingPipe) {
    moveX = 0;
    velocityY = 0;
    characterY -= 1.5;
    let pipeCol = floor(characterX / TILE_SIZE);
    let pipeTopRow = 11;
    for (let r = 0; r < levelMap.length; r++) {
      if (levelMap[r][pipeCol] === 'P') {
        pipeTopRow = r;
        break;
      }
    }
    pipeMouthY = pipeTopRow * TILE_SIZE;
    pipeClipDir = "ABOVE_Y";
    let targetStandY = pipeTopRow * TILE_SIZE - currentHitboxH / 2 - 0.5;
    if (characterY <= targetStandY) {
      characterY = targetStandY;
      isExitingPipe = false;
      resetPipeTransitionState();
    }
  }

  if (isExitingCeilingPipe) {
    moveX = 0;
    velocityY = 0;
    characterY += 1.4;

    let pipeCol = floor(characterX / TILE_SIZE);
    let mouthBottomY = 4 * TILE_SIZE;
    for (let r = 2; r < levelMap.length; r++) {
      let t = levelMap[r][pipeCol];
      if (t === 'P' || t === 'p' || t === 'u') {
        mouthBottomY = (r + 1) * TILE_SIZE;
      } else {
        break;
      }
    }
    pipeMouthY = mouthBottomY;
    pipeClipDir = "BELOW_Y";

    let headTopY = characterY - currentHitboxH / 2;
    if (headTopY >= mouthBottomY + 2) {
      isExitingCeilingPipe = false;
      resetPipeTransitionState();
      velocityY = 1.5;
    }
  }

  platformCarryDX = 0;

  if (!isExitingPipe && !isExitingCeilingPipe && ((gameState === "PLAYING" && !showSettingsModal) || gameState === "WALK_TO_CASTLE")) {
    if (isGliding && velocityY > 0) {
      velocityY += gravity * 0.2; 
      if (velocityY > 2) velocityY = 2; 
    } else {
      velocityY += gravity;    
    }
    
    let prevFeetY = characterY + currentHitboxH / 2;
    characterY += velocityY; 
    isOnGround = false; 

    let hasSolidCeilingMap = levelHasSolidCeiling();   // 12/9 晚：最上面一排有方塊的地圖也算（角色不會跳出畫面）
    if (hasSolidCeilingMap && characterY - currentHitboxH / 2 < 0) {
      characterY = currentHitboxH / 2;
      if (velocityY < 0) velocityY = 0;
    }
    
    if (velocityY < 0) {
      let headY = characterY - currentHitboxH / 2;
      let hitHiddenLeft  = checkHiddenBlockHit(characterX - currentHitboxW * 0.25, headY);
      let hitHiddenRight = checkHiddenBlockHit(characterX + currentHitboxW * 0.25, headY);
      if (hitHiddenLeft || hitHiddenRight) {
        let topTileRow = floor(headY / TILE_SIZE);
        characterY = (topTileRow + 1) * TILE_SIZE + currentHitboxH / 2 + 0.1;
        velocityY = 0;
      }
    }

    if (checkCollision(characterX, characterY, currentHitboxW, currentHitboxH)) {
      if (velocityY > 0) { 
        let bottomTileRow = floor((characterY + currentHitboxH / 2) / TILE_SIZE);
        characterY = bottomTileRow * TILE_SIZE - currentHitboxH / 2 - 0.1; 
        velocityY = 0; 
        isOnGround = true; 
        isGliding = false; 
        isActionLocked = false; 
        isShortJump = false; 
        featherFlapsLeft = 2;

        if (gameState === "PLAYING" && frameCount % 10 === 0) {
          safePositionHistory.push({ x: characterX, y: characterY });
          if (safePositionHistory.length > 12) safePositionHistory.shift();
        }
      } else if (velocityY < 0) { 
        let topTileRow = floor((characterY - currentHitboxH / 2) / TILE_SIZE);
        characterY = (topTileRow + 1) * TILE_SIZE + currentHitboxH / 2 + 0.1; 
        velocityY = 0; 
        
        checkHitTile(characterX - currentHitboxW * 0.48, characterY - currentHitboxH / 2 - 4);
        checkHitTile(characterX, characterY - currentHitboxH / 2 - 4);
        checkHitTile(characterX + currentHitboxW * 0.48, characterY - currentHitboxH / 2 - 4);
      }
    }

    syncOneWayPlatformsFromMap();

    if (velocityY >= 0 && !isOnGround) {
      let newFeetY = characterY + currentHitboxH / 2;
      for (let mp of movingPlatforms) {
        if (characterX + currentHitboxW / 2 > mp.x && characterX - currentHitboxW / 2 < mp.x + mp.w) {
          if (prevFeetY <= mp.y + 8 && newFeetY >= mp.y) {
            characterY = mp.y - currentHitboxH / 2 - 0.1;
            velocityY = 0;
            isOnGround = true;
            isGliding = false;
            isActionLocked = false;
            isShortJump = false;
            featherFlapsLeft = 2;
            platformCarryDX = mp.dx;
            break;
          }
        }
      }
    }

    if (velocityY >= 0 && !isOnGround) {
      let newFeetY = characterY + currentHitboxH / 2;
      for (let owp of oneWayPlatforms) {
        if (characterX + currentHitboxW / 2 > owp.x && characterX - currentHitboxW / 2 < owp.x + owp.w) {
          if (prevFeetY <= owp.y + 8 && newFeetY >= owp.y) {
            characterY = owp.y - currentHitboxH / 2 - 0.1;
            velocityY = 0;
            isOnGround = true;
            isGliding = false;
            isActionLocked = false;
            isShortJump = false;
            featherFlapsLeft = 2;
            break;
          }
        }
      }
    }

    if (isOnGround) {
      isWallSliding = false;
      wallSlideDir = 0;
      wallJumpGraceTimer = 0;
      lastWallDir = 0;
    } else {
      let touchWallLeft = checkCollision(characterX - 2, characterY, currentHitboxW, currentHitboxH);
      let touchWallRight = checkCollision(characterX + 2, characterY, currentHitboxW, currentHitboxH);

      let canWallSlide = (
        gameState === "PLAYING" &&
        !showSettingsModal &&
        !showExitMapConfirmModal &&
        velocityY > 0 &&
        !isCrouching &&
        !isAttacking &&
        playerStunTimer <= 0 &&
        wallJumpLockTimer <= 0
      );

      if (canWallSlide && ((touchWallLeft && inputLeft) || (touchWallRight && inputRight))) {
        isGliding = false;
        isActionLocked = false;
        isWallSliding = true;
        wallSlideDir = touchWallLeft ? -1 : 1;
        lastWallDir = wallSlideDir;
        wallJumpGraceTimer = 6;
        if (velocityY > 2.5) {
          velocityY = 2.5;
        }
        if (frameCount % 2 === 0) {
          let wallContactX = characterX + wallSlideDir * (currentHitboxW / 2);
          spawnWallSlideDust(wallContactX, characterY, currentHitboxH, wallSlideDir, isBig);
        }
      } else {
        isWallSliding = false;
        wallSlideDir = 0;
        if (wallJumpGraceTimer > 0) {
          wallJumpGraceTimer--;
          if (wallJumpGraceTimer <= 0) {
            wallJumpGraceTimer = 0;
            lastWallDir = 0;
          }
        }
      }
    }

    if (currentWorld === 2 && gameState === "PLAYING") {
      let pCol = floor(characterX / TILE_SIZE);
      let footRow = floor((characterY + currentHitboxH / 2 - 4) / TILE_SIZE);
      let bodyRow = floor(characterY / TILE_SIZE);

      if (footRow >= 0 && footRow < levelMap.length && pCol >= 0 && pCol < levelMap[0].length) {
        if (levelMap[footRow][pCol] === 'V' && !is2_1SubSecret) {
          if (velocityY > 0.5) velocityY = 0.5;
          isOnGround = true;
          isActionLocked = false;

          let bottomOfSandY = (footRow + 1) * TILE_SIZE;
          if (characterY + currentHitboxH / 2 >= bottomOfSandY - 2 && gameState === "PLAYING") {
            gameState = "ENTERING_QUICKSAND";
            stateTimer = millis();
            quicksandExitMode = false;
            playSFX("shrink");
          }
        }
        if (levelMap[footRow][pCol] === 'Q') {
          // 判斷是否為「流沙最上層表面」（正上方不是另一格流沙 'Q'，排除垂直流沙瀑布）
          let aboveTile = (footRow > 0 && levelMap[footRow - 1]) ? levelMap[footRow - 1][pCol] : ' ';
          let isSandSurface = (aboveTile !== 'Q');
          let sandTopY = footRow * TILE_SIZE;
          let feetY = characterY + currentHitboxH / 2;
          // 只有在流沙表層、腳底貼近表面（誤差 <= 12px）、由上往下踩到，且沒有按「蹲下/下鍵」主動潛入時，才托住角色
          let canWalkOnSand = (
            powerLevel === 3 &&
            powerType === "chrono" &&
            isSandSurface &&
            !inputDown &&
            velocityY >= 0 &&
            feetY >= sandTopY - 1 &&
            feetY <= sandTopY + 12
          );

          if (canWalkOnSand) {
            velocityY = 0;
            characterY = sandTopY - currentHitboxH / 2 - 0.1;
            isOnGround = true;
            isGliding = false;
            isActionLocked = false;
            isShortJump = false;
            featherFlapsLeft = 2;
          } else {
            // 垂直流沙瀑布、非時光狀態，或按住下鍵主動潛入時：套用流沙緩慢下沉阻力，絕不卡在瀑布頂端
            if (velocityY > 0.65) velocityY = 0.65;
            isOnGround = true;
            isActionLocked = false;
            isGliding = false;
          }
        }
      }

      let checkRows = (footRow !== bodyRow) ? [bodyRow, footRow] : [bodyRow];
      for (let rCheck of checkRows) {
        if (rCheck >= 0 && rCheck < levelMap.length && pCol >= 0 && pCol < levelMap[0].length) {
          if (levelMap[rCheck][pCol] === 'K') {
            if (starTimer > 0 || (powerLevel === 3 && powerType === "cactus" && isCrouching)) {
              levelMap[rCheck][pCol] = ' ';
              spawnBrickParticles(pCol * TILE_SIZE + 20, rCheck * TILE_SIZE + 20);
              playSFX("brick");
              score += 200;
            } else if (invincibleTimer <= 0) {
              takeDamage();
              if (gameState === "DYING_ANIMATION") {
                drawDeathAnimation();
                return { aborted: true };
              }
              // 踩到仙人掌給予向上小彈開，避免無敵結束後仍原地卡在刺上連續扣血
              velocityY = -8.5;
              isOnGround = false;
              break;
            }
          }
        }
      }
    }
    if (gameState === "PLAYING" && checkLavaHazard(characterX, characterY, currentHitboxW, currentHitboxH)) {
      handlePlayerDeath();
      if (gameState === "DYING_ANIMATION") drawDeathAnimation();
      return { aborted: true };
    }
  }

  if (gameState === "PLAYING") {
    checkFlagpole(characterX, characterY, currentHitboxW, currentHitboxH);
  }

  if (typeof enforceSandwormIntroLock === "function") enforceSandwormIntroLock();   // 2-5 沙蟲開場：物理更新後再把主角放回鎖定的位置

  if (characterY > levelMap.length * TILE_SIZE + 80) {
    handlePlayerDeath(true);
    if (gameState === "DYING_ANIMATION") drawDeathAnimation();
    return { aborted: true };
  }

  return {
    aborted: false,
    moveX: moveX,
    isBig: isBig,
    currentHitboxW: currentHitboxW,
    currentHitboxH: currentHitboxH
  };
}

let cameraY = 0;

let camLead = 0; // 平滑後的下墜預看量(像素)

// 這張地圖有沒有「天花板」：角色不能往上超出地圖頂端
// 原本固定的三種（2-1 秘室、1-2 洞內、第 4 關），加上 12/9 晚：地圖最上面一排有任何實心方塊的地圖（例如新版 2-5 的 Boss 房）
let levelCeilingCacheMap = null, levelCeilingCacheValue = false;
function levelHasSolidCeiling() {
  if ((typeof is2_1SubSecret !== "undefined" && is2_1SubSecret) ||
      (currentWorld === 1 && currentLevel === 2 && !is1_2Intro) ||
      (currentLevel === 4)) return true;
  if (!levelMap || !levelMap.length) return false;
  if (levelCeilingCacheMap !== levelMap) {   // 換地圖才重算一次（用跟角色碰撞一樣的規則判斷實心）
    levelCeilingCacheMap = levelMap; levelCeilingCacheValue = false;
    for (let c = 0; c < levelMap[0].length; c++)
      if (checkCollision(c * TILE_SIZE + TILE_SIZE / 2, TILE_SIZE / 2, 2, 2)) { levelCeilingCacheValue = true; break; }
  }
  return levelCeilingCacheValue;
}

function updateCameraPosition(viewWorldW, viewWorldH) {
  let maxCameraX = max(0, levelMap[0].length * TILE_SIZE - viewWorldW);
  cameraX = constrain(characterX - viewWorldW / 3, 0, maxCameraX);
  if (typeof applyKnightArenaCamera === "function") cameraX = applyKnightArenaCamera(cameraX, viewWorldW);   // 騎士交戰中：鏡頭固定在兩扇門之間
  if (typeof applySandwormArenaCamera === "function") cameraX = applySandwormArenaCamera(cameraX, viewWorldW);   // 2-5 沙蟲交戰中：整間房間置中

  let mapPixelH = levelMap.length * TILE_SIZE;
  let bottomAlignedCamY = mapPixelH - viewWorldH;

  // 12/9 晚：鏡頭最高只到地圖最上面一排（之前沒有天花板的地圖可以再往上 12 格）；角色本身還是可以跳到地圖上面，只是暫時出畫面
  let minCameraY = min(0, bottomAlignedCamY);
  let maxCameraY = max(minCameraY, bottomAlignedCamY);

  // ---- 參數 ----
  const DEAD_TOP = 0.30, DEAD_BOTTOM = 0.60; // 角色保持在畫面 30%~60%
  const FALL_START = 6;       // 下墜速度超過此值才開始預看
  const LEAD_PER_SPEED = 14;  // 每多 1 的速度增加多少預看像素
  const MAX_LEAD = 0.20;      // 預看上限(畫面高度比例)

  let vy = (typeof velocityY !== "undefined") ? velocityY : 0;

  // ---- 連續的預看量(沒有開關)----
  let leadTarget = constrain((vy - FALL_START) * LEAD_PER_SPEED, 0, viewWorldH * MAX_LEAD);
  camLead = lerp(camLead, leadTarget, leadTarget > camLead ? 0.08 : 0.04);

  // ---- 死區:下墜越快,下緣越往上(角色在畫面中位置越高,看得到更多下方)----
  let topEdge = viewWorldH * DEAD_TOP;
  let bottomEdge = max(topEdge, viewWorldH * DEAD_BOTTOM - camLead);

  // 相機必須落在「角色在 topEdge~bottomEdge 之間」的範圍內
  let lo = characterY - bottomEdge;
  let hi = characterY - topEdge;
  let targetCamY = constrain(cameraY, lo, hi); // 在死區內 = cameraY,不動

  targetCamY = constrain(targetCamY, minCameraY, maxCameraY);

  if (abs(cameraY - targetCamY) > 600) {
    cameraY = targetCamY;
    camLead = 0;
  } else {
    cameraY = lerp(cameraY, targetCamY, 0.3);
  }
}

function draw() {
  // ESC 確認視窗開著：遊戲停住，只畫定格畫面＋視窗（ui_modals.js）
  if ((typeof menuConfirm !== "undefined" && menuConfirm) || (typeof quitBlockedScreen !== "undefined" && quitBlockedScreen)) {
    if (menuConfirm && menuConfirm.needSnap) { drawGameFrame(); try { menuConfirm.snapshot = get(); } catch (e) { } menuConfirm.needSnap = false; }
    drawMenuConfirmOverlay(); return;
  }
  // 騎士飛船關的結尾演出（airship_level.js）
  if (gameState === "AIRSHIP_FINALE" && typeof drawAirshipFinale === "function") { drawAirshipFinale(); return; }
  if (typeof updatePrologueMusic === "function") updatePrologueMusic();   // 序章配樂（prologue_music.js）
  if (typeof updateLevelMusic === "function") updateLevelMusic();   // 關卡與大地圖配樂（level_music.js）
  // 序章：CG 與台詞、標題 logo（prologue.js）
  if (gameState === "PROLOGUE" && typeof drawPrologueScreen === "function") { drawPrologueScreen(); return; }
  drawGameFrame();
  if (typeof isPrologueActive === "function" && isPrologueActive()) drawPrologueOverlay();   // 序章可操作段落：奶奶、追兵、山洞、對話、跳過鈕
}

function drawGameFrame() { 
  if (controlMode === "MOBILE") {
    updateMobileTouchState();
  }

  if (typeof drawStartupScreens === "function" && drawStartupScreens()) return; // 啟動流程（ui_startup.js）
  if (gameState === "DEVICE_SELECT") {
    drawDeviceSelect();
    return;
  }

  if (gameState === "ENDING") {   // 2-5 通關後的結尾（world2_sandworm.js）
    if (typeof drawEnding === "function") drawEnding();
    return;
  }

  if (gameState === "WORLD_MAP") {
    drawWorldMap();
    if (typeof drawMapAirshipOverlay === "function") drawMapAirshipOverlay();   // 打完騎士飛船回來時的白畫面淡出
    if (typeof showCollectionBook !== "undefined" && showCollectionBook) drawCollectionBook();
    if (showSettingsModal) drawSettingsModal();
    if (isEditingMobileControls && typeof drawMobileControlsEditor === "function") {
      drawMobileControlsEditor();
    }
    return;
  }

  if (gameState === "LEVEL_INTRO") {
    drawLevelIntro();
    return;
  }

  if (gameState === "GAME_OVER") {
    drawGameOver();
    return;
  }

  if (gameState === "DYING_ANIMATION") {
    drawDeathAnimation();
    return;
  }

  updateBGM();

  applySkyBackground();

  let z = getEffectiveViewZoom();
  let viewWorldW = width / z;
  let viewWorldH = height / z;

  // 關卡倒數計時器（開啟設定、道具圖鑑或編輯按鍵時暫停倒數）
  if (gameState === "PLAYING" && !showSettingsModal && !showExitMapConfirmModal && !isEditingMobileControls && !(typeof isPrologueActive === "function" && isPrologueActive())) {   // 序章不倒數
    if (millis() - lastLevelTimerTick >= 1000) {
      lastLevelTimerTick = millis();
      levelTimer--;
      if (levelTimer <= 0) {
        levelTimer = 0;
        handlePlayerDeath();
        return;
      }
    }
  }

  if (gameState !== "ITEM_GUIDE" && !showSettingsModal && !showExitMapConfirmModal && !isEditingMobileControls) {
    if (invincibleTimer > 0) {
      invincibleTimer -= deltaTime;
      if (invincibleTimer < 0) invincibleTimer = 0;
    }
    if (starTimer > 0) {
      starTimer -= deltaTime;
      if (starTimer < 0) starTimer = 0;
    }
  }

  // --- 0.5 秒時間靜止變身／縮小演出 (TRANSFORM_FREEZE) ---
  if (gameState === "TRANSFORM_FREEZE") {
    transformTimer -= deltaTime;
    updateCameraPosition(viewWorldW, viewWorldH);

    push();
    scale(z);
    translate(-cameraX, -cameraY);

    drawWorld2AtmosphereAndLandmarks();
    if (typeof drawAirshipCabinBack === "function") drawAirshipCabinBack();   // 騎士飛船關：船艙裡的木牆
    drawMap(viewWorldW);
    if (typeof drawOneWayPlatforms === "function") drawOneWayPlatforms();
    drawMovingPlatforms();
    if (currentWorld === 2 && currentLevel === 5 && typeof drawSandwormBoss === "function") {
      drawSandwormBoss();
    } else if (currentWorld === 1 && currentLevel === 4 && typeof drawBoss === "function") {
      drawBoss();
    }
    drawEnemies();
    if (currentLevel === 4) {
      drawBossAndFireballs();
    }

    let showPhaseA = (floor(transformTimer / 100) % 2 === 0);
    let phaseBig = showPhaseA ? transformFromBig : transformToBig;
    // 變身閃爍：艾莉雅小 ↔ 覺醒版兩組圖交替（新圖沒載入時用舊圖）
    let tSprite = (typeof getCharacterSprite === "function") ? getCharacterSprite(getActiveCharacterSetId(phaseBig), "stand") : null;
    let activeSpriteSheet = tSprite ? tSprite.img : standSpriteSheet;
    let activeFrameCount = tSprite ? tSprite.frames : STAND_FRAME_COUNT;
    let metric = tSprite ? tSprite.metric : (spriteMetrics["stand"] || spriteMetrics["walk"]);
    let frameWidth = activeSpriteSheet.width / activeFrameCount;
    let frameHeight = activeSpriteSheet.height;

    let displayRealH = phaseBig ? 80 : 53;
    let displayScale = displayRealH / metric.contentHeight;
    let currentHitboxH = (powerLevel >= 2) ? BIG_HITBOX_H : BASE_HITBOX_H;
    let hitboxBottomY = characterY + currentHitboxH / 2;
    let frameBottomPad = metric.frameBottomPaddings[0] || 0;
    let drawCenterY = hitboxBottomY - (frameHeight * displayScale) / 2 + frameBottomPad * displayScale;

    push();
    translate(characterX, drawCenterY);
    scale(facingDirection * displayScale, displayScale);
    if (!showPhaseA && powerLevel === 3) {
      tint(getPowerTintColor(powerType));
    }
    image(activeSpriteSheet, 0, 0, frameWidth, frameHeight, 0, 0, frameWidth, frameHeight);
    noTint();
    pop();

    if (typeof updateAndDrawStarCoins === "function") updateAndDrawStarCoins();

    if (typeof drawAbyssShade === "function") drawAbyssShade();   // 深淵黑影
    if (typeof drawSecretWallLayer === "function") {
      drawSecretWallLayer(viewWorldW, viewWorldH);
    }

    if (currentLevel === 4) {
      drawFireBars();
    }

    pop();

    drawNSMBHUD();
    if (controlMode === "MOBILE") drawMobileControls();

    if (transformTimer <= 0) {
      let oldHitboxH = transformFromBig ? BIG_HITBOX_H : BASE_HITBOX_H;
      let newHitboxH = (powerLevel >= 2) ? BIG_HITBOX_H : BASE_HITBOX_H;
      characterY += (oldHitboxH - newHitboxH) / 2;
      prevHitboxH = newHitboxH;
      if (transformIsDamage) {
        invincibleTimer = 1000;
      }
      gameState = "PLAYING";
    }
    return;
  }

  let moveX = 0, isBig = (powerLevel >= 2);
  let currentHitboxW = isBig ? BIG_HITBOX_W : BASE_HITBOX_W;
  let currentHitboxH = prevHitboxH || (isBig ? BIG_HITBOX_H : BASE_HITBOX_H);

  if (!isEditingMobileControls) {
    let physRes = updatePlayerPhysicsAndInput(viewWorldW);
    if (physRes.aborted) return;
    moveX = physRes.moveX;
    isBig = physRes.isBig;
    currentHitboxW = physRes.currentHitboxW;
    currentHitboxH = physRes.currentHitboxH;
  }

  // --- 3. 判斷動畫狀態 ---
  const isJumping = !isOnGround; 
  
  if (gameState === "FLAG_SLIDE") {
    animationState = "falling";
  } else if (isWallSliding) {
    animationState = "falling";
  } else if (gameState === "WALK_TO_CASTLE" || gameState === "ENTERING_PIPE") {
    animationState = "walk";
  } else if (isAttacking) {
    animationState = "attack"; 
  } else if (isActionLocked) {
    animationState = "jump";
  } else {
    if (isGliding) {
      animationState = "falling";
    } else if (isJumping) {
      if (previousAnimation === "jump") {
        animationState = "falling";
      } else if (moveX !== 0) {
        animationState = "jumpMove"; 
      } else {
        if (velocityY > 0) {
          animationState = "falling";
        } else {
          animationState = "jump";
          isActionLocked = true; 
        }
      }
    } else if (isCrouching) {
      if (moveX !== 0) {
        animationState = "squatMove";
      } else {
        animationState = "squat";
      }
    } else {
      if (moveX !== 0) {
        animationState = "walk";
      } else {
        animationState = "stand";
      }
    }
  }

  let activeSpriteSheet;
  let activeFrameCount;

  if (animationState === "attack") { activeSpriteSheet = attackSpriteSheet; activeFrameCount = ATTACK_FRAME_COUNT; }
  else if (animationState === "squatMove") { activeSpriteSheet = squatMoveSpriteSheet; activeFrameCount = SQUAT_MOVE_FRAME_COUNT; }
  else if (animationState === "squat") { activeSpriteSheet = squatSpriteSheet; activeFrameCount = SQUAT_FRAME_COUNT; }
  else if (animationState === "falling") { activeSpriteSheet = fallingSpriteSheet; activeFrameCount = FALLING_FRAME_COUNT; } 
  else if (animationState === "jumpMove") { activeSpriteSheet = jumpMoveSpriteSheet; activeFrameCount = JUMP_MOVE_FRAME_COUNT; } 
  else if (animationState === "jump") { activeSpriteSheet = jumpSpriteSheet; activeFrameCount = JUMP_FRAME_COUNT; } 
  else if (animationState === "walk") { activeSpriteSheet = walkSpriteSheet; activeFrameCount = WALK_FRAME_COUNT; } 
  else { activeSpriteSheet = standSpriteSheet; activeFrameCount = STAND_FRAME_COUNT; }

  // 原創角色精靈圖（character_sprites.js）：艾莉雅小／艾莉雅覺醒／萊昂。圖片沒載入時退回上面的舊圖
  let charSprite = (typeof getCharacterSprite === "function") ? getCharacterSprite(getActiveCharacterSetId(isBig), animationState) : null;
  if (charSprite) { activeSpriteSheet = charSprite.img; activeFrameCount = charSprite.frames; }
  
  const frameWidth = activeSpriteSheet.width / activeFrameCount; 
  const frameHeight = activeSpriteSheet.height; 

  let WALK_REAL_HEIGHT = isBig ? 80 : 53;
  if (charSprite && typeof getPrologueAriaDisplayHeight === "function") WALK_REAL_HEIGHT = getPrologueAriaDisplayHeight(WALK_REAL_HEIGHT);   // 序章：跟背景畫（長椅、奶奶）同比例
  let metric = charSprite ? charSprite.metric : (spriteMetrics[animationState] || spriteMetrics["walk"]);

  let targetContentHeight = WALK_REAL_HEIGHT;
  if (!charSprite && (animationState === "squat" || animationState === "squatMove")) {
    targetContentHeight = WALK_REAL_HEIGHT * 0.78 * 1.15;
  }

  // 新圖：整個角色共用一個倍率（所有動作已經是同一個比例）；舊圖：照原本每個動作各自縮放
  let displayScale = charSprite ? getCharacterScale(charSprite, WALK_REAL_HEIGHT) : targetContentHeight / metric.contentHeight;
  let displayScaleY = displayScale * (charSprite ? charSprite.squash : 1);   // 用代替動作的蹲姿時壓扁

  // --- 4. 動態播放速率控制 ---
  if (animationState !== previousAnimation) { 
    // 新圖：從蹲著走停下或轉身時已經是蹲姿，直接停在蹲到底那格，不重播「蹲下去」的過程
    currentFrame = (charSprite && animationState === "squat" && previousAnimation === "squatMove") ? activeFrameCount - 1 : 0;
    lastFrameTime = millis(); 
    previousAnimation = animationState; 
  } 

  let currentFrameInterval = BASE_FRAME_INTERVAL;
  if (animationState === "walk") {
    currentFrameInterval = BASE_FRAME_INTERVAL / (1.0 + currentSprintBonus * 1.35);
  } else if (animationState === "jumpMove") {
    currentFrameInterval = isShortJump ? 25 : 60; 
  } else if (animationState === "squat") {
    currentFrameInterval = 60; 
  }
  // 新圖的格數比舊圖少：每格播久一點，讓一輪動作的總時間不變
  if (charSprite) currentFrameInterval *= getCharacterFrameIntervalScale(animationState, activeFrameCount);

  if (gameState !== "ITEM_GUIDE" && !showSettingsModal && millis() - lastFrameTime >= currentFrameInterval) { 
    currentFrame++;
    lastFrameTime = millis(); 
    
    if (animationState === "attack") {
      if (currentFrame >= activeFrameCount) {
        isAttacking = false; 
        currentFrame = activeFrameCount - 1; 
      }
    } else if (animationState === "squat") {
      currentFrame = min(currentFrame, activeFrameCount - 1);
    } else if (animationState === "jump" && currentFrame >= activeFrameCount) {
      isActionLocked = false;
      animationState = "falling";
      previousAnimation = "jump"; 
      currentFrame = 0;
    } else {
      currentFrame = currentFrame % activeFrameCount;
    }
  }
  currentFrame = min(currentFrame, activeFrameCount - 1);

  // 新圖的走路、蹲著走：依實際移動距離換格，腳步跟移動速度對上（不會像在滑冰）；每幀最多前進一格
  let walkDx = abs(characterX - charWalkLastX); charWalkLastX = characterX;
  if (charSprite && (animationState === "walk" || animationState === "squatMove")) {
    let stride = getCharacterStride(getActiveCharacterSetId(isBig), charSprite.action, displayScale);
    if (stride > 0) {
      if (walkDx > 30) walkDx = 0;   // 傳送、重生等瞬間位移不算
      let rate = (animationState === "walk") ? CHARACTER_WALK_ANIM_RATE : 1;   // 只放慢走路，蹲著走不變
      charWalkPhase += min(max(walkDx, 0.6) / (stride / activeFrameCount) * rate, 1);
      currentFrame = floor(charWalkPhase) % activeFrameCount;
    }
  }

  // 新圖的跳躍：依上升／下落速度挑格（不再照時間循環播放），起跳蹲姿不會出現在空中，原地跳到最高點就接下落
  // 下落也依速度挑格，不再循環
  if (charSprite && animationState === "falling" && !isOnGround) {
    currentFrame = getCharacterAirFrame("falling", activeFrameCount, velocityY);
  }
  if (charSprite && (animationState === "jump" || animationState === "jumpMove") && !isOnGround) {
    currentFrame = getCharacterAirFrame(charSprite.action, activeFrameCount, velocityY);
    if (animationState === "jump" && velocityY >= 0) isActionLocked = false;   // 下一幀起換成下落
  }

  // --- 射擊與火焰花攻擊邏輯 ---
  // 出手時機：攻擊動作的一半左右（舊圖 12 格是第 6～7 格；新圖 4 格是第 2 格）
  let fireFrameA = floor(activeFrameCount * 0.5), fireFrameB = floor(activeFrameCount * 7 / 12);
  if (charSprite) fireFrameA = fireFrameB = getCharacterFireFrame(getActiveCharacterSetId(isBig), activeFrameCount);   // 新圖：在放出法術的那一格發射
  if (isAttacking && (currentFrame === fireFrameA || currentFrame === fireFrameB) && !hasFiredThisAttack) {
    let muzzleOffsetX = (WALK_REAL_HEIGHT * 0.75) * facingDirection; 
    let muzzleOffsetY = isBig ? -15 : -10; 
    
    let startX = characterX + muzzleOffsetX;
    let startY = characterY + muzzleOffsetY;

    if (powerType === "fire") {
      playSFX("fireball");
      playerFireballs.push({
        x: startX,
        y: startY,
        vx: 11.5 * facingDirection,
        vy: -1.2,
        life: 110
      });
    } else if (powerType === "cactus") {
      playSFX("shoot");
      cactusNeedles.push({
        x: startX,
        y: startY,
        vx: 15 * facingDirection,
        life: 70
      });
    } else {
      playSFX("shoot");
    }

    if (typeof pruneUnsupportedEnemies === "function") pruneUnsupportedEnemies(); // 掃描前先移除尚未支援的敵人
    let hitX = startX;
    let hitY = startY;
    let maxDistance = viewWorldW; 
    let step = 10;           
    let currentDistance = 0;

    while (currentDistance < maxDistance) {
      hitX += step * facingDirection;
      currentDistance += step;

      let hitEnemy = false;
      for (let ei = enemies.length - 1; ei >= 0; ei--) {
        let en = enemies[ei];
        if (isEnemyHittableBy(en, "attack") && abs(hitX - en.x) < en.w / 2 + 8 && abs(hitY - en.y) < en.h / 2 + 8) {
          en.dead = true;
          en.vy = -6;
          score += 200;
          playSFX("kick");
          floatingTexts.push({ text: "+200", x: en.x, y: en.y - 20, vy: -1.5, life: 45 });
          hitEnemy = true;
          break;
        }
      }
      if (hitEnemy) break;

      if (currentLevel === 4 && boss && boss.alive && !boss.falling && !(typeof isBossInvulnerable === "function" && isBossInvulnerable())) {
        if (abs(hitX - boss.x) < boss.w / 2 && abs(hitY - boss.y) < boss.h / 2) {
          let dmg = (powerType === "fire") ? 3 : 1;
          boss.hp -= dmg;
          boss.flashTimer = 6;
          score += 200 * dmg;
          if (boss.hp <= 0) {
            boss.falling = true;
            boss.vy = -6;
            score += 15000;
            playSFX("clear");
            floatingTexts.push({ text: "+15000 COMMANDER DEFEATED!", x: boss.x - 60, y: boss.y - 60, vy: -1.5, life: 120 });
            gameState = "BOSS_DEFEAT_CUTSCENE";
          }
          break;
        }
      }
      
      let c = floor(hitX / TILE_SIZE);
      let r = floor(hitY / TILE_SIZE);
      
      if (r >= 0 && r < levelMap.length && c >= 0 && c < levelMap[0].length) {
        let tile = levelMap[r][c];
        if (tile !== ' ' && tile !== 'X' && tile !== 'I' && tile !== 'A' && tile !== 'L' && tile !== '|' && tile !== 'F' && tile !== 'C') { 
          if (tile === 'B') {
            levelMap[r][c] = ' ';
            score += 50;
            playSFX("brick");
            spawnBrickParticles(c * TILE_SIZE + TILE_SIZE / 2, r * TILE_SIZE + TILE_SIZE / 2);
          } else if (tile === '?') {
            levelMap[r][c] = 'E';
            addCoinAndScore(c * TILE_SIZE + TILE_SIZE / 2, r * TILE_SIZE);
          } else if (tile === 'M' || tile === '*') {
            levelMap[r][c] = 'E';
            spawnPowerupFromBlock(tile, c * TILE_SIZE + TILE_SIZE / 2, r * TILE_SIZE - TILE_SIZE / 2);
          } else if (tile === 't') {
            levelMap[r][c] = 'E';
            addBumpTile(r, c);
            torchCount += 16;
            playSFX("powerup");
            floatingTexts.push({ text: "獲得 16 根火把！", x: c * TILE_SIZE - 30, y: r * TILE_SIZE - 20, vy: -1.5, life: 70, isOneUp: true });
          }
          break; 
        }
      }
    }

    let effectScale = isBig ? 0.24 : 0.166;

    activeEffects.push({
      img: muzzleFlashImg,
      x: startX,
      y: startY,
      spawnTime: millis(),
      duration: 50,      
      scale: effectScale,      
      direction: facingDirection
    });

    activeEffects.push({
      img: hitEffectImg,
      x: hitX,
      y: hitY,
      spawnTime: millis(),
      duration: 50,      
      scale: effectScale,      
      direction: facingDirection
    });

    hasFiredThisAttack = true; 
  }

  // --- 5. 攝影機跟隨（支援水平 cameraX + 垂直 cameraY 動態高度） ---
  updateCameraPosition(viewWorldW, viewWorldH);

  // --- 6. 繪製世界（套用視角縮放） ---
  push(); 
  scale(z);
  let bombShake = (typeof getBombShakeOffset === "function") ? getBombShakeOffset() : [0, 0];   // 炸彈甲蟲爆炸時畫面輕微震動
  translate(-cameraX + bombShake[0], -cameraY + bombShake[1]); 

  drawWorld2AtmosphereAndLandmarks();
  if (typeof drawAirshipCabinBack === "function") drawAirshipCabinBack();   // 騎士飛船關：船艙裡的木牆
  // 第三層：密室背景內牆層（無碰撞，墊在玩家與互動方塊後方）
  if (typeof drawSecretBgLayer === "function") {
    drawSecretBgLayer(viewWorldW);
  }

  // 第二層：互動地形與角色層
  drawMap(viewWorldW);

  if (castleFlagRaised) {
    castleFlagProgress = min(1, castleFlagProgress + 0.035);
    let poleHeight = 56 * castleFlagProgress;
    let poleBaseY = castleRoofTopY + 12;
    let poleTopY = poleBaseY - poleHeight;
    let isSecretFlag = (typeof isSecretClear !== "undefined" && isSecretClear);

    push();
    stroke(isSecretFlag ? "#FFD166" : "#FFFFFF");
    strokeWeight(4);
    line(castleTargetX, poleBaseY, castleTargetX, poleTopY);

    noStroke();
    fill(isSecretFlag ? "#FF4D6D" : "#FFD166");
    ellipse(castleTargetX, poleTopY, 11, 11);

    if (castleFlagProgress > 0.3) {
      let wave = sin(frameCount * 0.2) * 2.5;
      fill(isSecretFlag ? "#C1121F" : "#E63946");
      stroke(isSecretFlag ? "#FFD166" : "#540B0E");
      strokeWeight(1.5);
      beginShape();
      vertex(castleTargetX, poleTopY + 3);
      vertex(castleTargetX + 36, poleTopY + 12 + wave);
      vertex(castleTargetX, poleTopY + 24);
      endShape(CLOSE);

      noStroke();
      fill("#FFD166");
      ellipse(castleTargetX + 12, poleTopY + 13 + wave * 0.4, 7, 7);
    }
    pop();
  }
  drawOneWayPlatforms();
  drawMovingPlatforms();
  drawEnemies();
  if (currentLevel === 4) {
    drawBossAndFireballs();
  }
  if (currentWorld === 2 && currentLevel === 5) {
    drawSandwormBoss();
    drawRescueCutscene();
  }
  if (gameState !== "ITEM_GUIDE" && !showSettingsModal && !showExitMapConfirmModal) {
    updateAndDrawItems(currentHitboxW, currentHitboxH);
  }
  drawPlayerFireballs();
  drawCactusNeedles();

  if (gameState === "PLAYING" && !showSettingsModal && !showExitMapConfirmModal) {
    checkCollectOpenCoins(currentHitboxW, currentHitboxH);
  }
  updateAndDrawCoins(); 
  updateAndDrawBrickParticles();
  updateAndDrawWallSlideParticles();
  if (typeof updateAndDrawStarCoins === "function") updateAndDrawStarCoins();

  let isInvincibleHidden = (invincibleTimer > 0 && floor(invincibleTimer / 100) % 2 === 1);
  if (!hideCharacter && !isInvincibleHidden) {
    let hitboxBottomY = characterY + currentHitboxH / 2;
    let frameBottomPad = metric.frameBottomPaddings[currentFrame] || 0;
    let realFeetOffsetFromCanvasBottom = frameBottomPad * displayScaleY;
    let drawCenterY = hitboxBottomY - (frameHeight * displayScaleY) / 2 + realFeetOffsetFromCanvasBottom;

    let usePipeClip = (
      pipeClipDir !== "NONE" &&
      (gameState === "ENTERING_PIPE" ||
       gameState === "ENTERING_SUPPLY_PIPE" ||
       gameState === "EXITING_SUPPLY_PIPE" ||
       isExitingPipe ||
       isExitingCeilingPipe)
    );
    if (usePipeClip) {
      drawingContext.save();
      drawingContext.beginPath();
      if (pipeClipDir === "LEFT_OF_X") {
        drawingContext.rect(cameraX - 200, -1000, (pipeMouthX - (cameraX - 200)), levelMap.length * TILE_SIZE + 2000);
      } else if (pipeClipDir === "ABOVE_Y") {
        drawingContext.rect(cameraX - 200, -1000, viewWorldW + 400, pipeMouthY + 1000);
      } else if (pipeClipDir === "BELOW_Y") {
        drawingContext.rect(cameraX - 200, pipeMouthY, viewWorldW + 400, levelMap.length * TILE_SIZE + 1000);
      }
      drawingContext.clip();
    }

    if (currentSprintBonus > 0.45 && moveX !== 0) {
      push();
      translate(characterX - facingDirection * 14, drawCenterY);
      scale(facingDirection * displayScale, displayScaleY);
      tint(100, 220, 255, 110);
      image(activeSpriteSheet, 0, 0, frameWidth, frameHeight, currentFrame * frameWidth, 0, frameWidth, frameHeight);
      noTint();
      pop();
    }

    if (powerLevel === 3 && powerType === "cactus" && isCrouching) {
      push();
      translate(characterX, characterY);
      noFill();
      stroke("#38B000");
      strokeWeight(3);
      ellipse(0, 0, currentHitboxW + 22, currentHitboxH + 14);
      pop();
    }
    if (chronoWaveTimer > 0) {
      chronoWaveTimer -= deltaTime;
      let progress = 1 - max(0, chronoWaveTimer) / 450;
      push();
      translate(characterX, characterY);
      noFill();
      stroke(255, 209, 102, 220 * (1 - progress));
      strokeWeight(5 * (1 - progress) + 1);
      ellipse(0, 0, progress * 520, progress * 520);
      pop();
    }
    if (chronoFieldActive) {
      push();
      translate(characterX, characterY);
      fill(255, 209, 102, 35);
      stroke("#FFD166");
      strokeWeight(2);
      ellipse(0, 0, 520, 520);
      pop();
    }
    if (powerType === "feather") {
      push();
      translate(characterX - facingDirection * 12, drawCenterY - 4);
      fill("#FFF3B0");
      stroke("#E09F3E");
      strokeWeight(2);
      let wingFlap = sin(frameCount * 0.25) * 6;
      ellipse(0, wingFlap, 18, 28);
      pop();
    }

    if (activeCharacterId === 1 && !charSprite) {   // 萊昂的圖沒載入時才用原本的色塊
      push();
      translate(characterX, hitboxBottomY);
      scale(facingDirection * (isBig ? 1.35 : 1.0), (isBig ? 1.35 : 1.0) * (isCrouching ? 0.65 : 1.0));
      noStroke();
      fill(starTimer > 0 ? color((frameCount * 20) % 255, 200, 255) : "#2EC4B6");
      rect(-12, -34, 24, 34, 6);
      fill("#FFD166");
      ellipse(0, -44, 24, 24);
      fill("#E63946");
      rect(-15, -52, 30, 7, 3);
      fill(0);
      ellipse(5, -45, 4, 5);
      pop();
    } else {
      push(); 
 
      translate(characterX, drawCenterY); 
      scale(facingDirection * displayScale, displayScaleY); 
      if (starTimer > 0) {
        colorMode(HSB, 360, 100, 100);
        tint((frameCount * 18) % 360, 85, 100);
      } else if (powerLevel === 3) {
        tint(getPowerTintColor(powerType));
      }
      image(activeSpriteSheet, 0, 0, frameWidth, frameHeight, currentFrame * frameWidth, 0, frameWidth, frameHeight); 
      noTint();
      colorMode(RGB, 255);
      pop(); 
    }

    if (usePipeClip) {
      drawingContext.restore();
    }

    if (playerStunTimer > 0) {
      push();
      translate(characterX, characterY - currentHitboxH / 2 - 14);
      for (let s = 0; s < 3; s++) {
        let ang = frameCount * 0.18 + s * (TWO_PI / 3);
        noStroke();
        fill("#FFD700");
        ellipse(cos(ang) * 16, sin(ang) * 5, 7, 7);
      }
      pop();
    }
  }

  if (gameState === "ENTERING_PIPE" || isExitingPipe || isExitingCeilingPipe || gameState === "ENTERING_SUPPLY_PIPE" || gameState === "EXITING_SUPPLY_PIPE") {
    drawPipesOnly();
  }

  for (let i = activeEffects.length - 1; i >= 0; i--) {
    let ef = activeEffects[i];
    if (millis() - ef.spawnTime > ef.duration) {
      activeEffects.splice(i, 1); 
    } else {
      push();
      translate(ef.x, ef.y);
      scale(ef.direction * ef.scale, ef.scale); 
      image(ef.img, 0, 0); 
      pop();
    }
  }

  if (typeof drawAirshipCabinFacade === "function") drawAirshipCabinFacade();   // 騎士飛船關：主角在船艙外時，外牆蓋住船艙
  updateAndDrawFloatingTexts();

  // 繪製前景可穿越假牆圖層 ('X')，含最外層向內半弧形缺口與玩家中心 6 格圓形透視遮罩
  if (typeof drawAbyssShade === "function") drawAbyssShade();   // 深淵黑影
  if (typeof drawSecretWallLayer === "function") {
    drawSecretWallLayer(viewWorldW, viewWorldH);
  }

  // 讓旋轉火棒顯示在假牆最上層，不被假牆吃掉
  if (currentLevel === 4) {
    drawFireBars();
  }

  if (currentWorld === 2 && currentLevel === 4) {
    drawMinerLampAndTorches(viewWorldW, viewWorldH);
    if (typeof drawBombWarningsOverDark === "function") drawBombWarningsOverDark();   // 炸彈甲蟲的紅色警示閃光（暗幕上面也看得到，不照亮環境）
  }
  if (typeof drawSandstormOverlay === "function") drawSandstormOverlay();   // 沙暴：沙霧、飛沙、風向箭頭（螢幕座標）

  let pipeFadeAlpha = 0;
  if (gameState === "ENTERING_PIPE") {
    let elapsed = millis() - stateTimer;
    if (elapsed > 650) {
      pipeFadeAlpha = map(elapsed, 650, 1100, 0, 255, true);
    }
  } else if (gameState === "ENTERING_SUPPLY_PIPE" || gameState === "EXITING_SUPPLY_PIPE") {
    let elapsed = millis() - stateTimer;
    if (elapsed > 250) {
      pipeFadeAlpha = map(elapsed, 250, 550, 0, 255, true);
    }
  } else if (gameState === "ENTERING_QUICKSAND") {
    let elapsed = millis() - stateTimer;
    if (elapsed > 150) {
      pipeFadeAlpha = map(elapsed, 150, 550, 0, 255, true);
    }
  } else if (isExitingPipe) {
    let elapsed = millis() - stateTimer;
    if (elapsed < 350) {
      pipeFadeAlpha = map(elapsed, 0, 350, 255, 0, true);
    }
  } else if (typeof quicksandFadeInTimer !== "undefined" && millis() - quicksandFadeInTimer < 400) {
    pipeFadeAlpha = map(millis() - quicksandFadeInTimer, 0, 400, 255, 0, true);
  }

  if (pipeFadeAlpha > 0) {
    push();
    resetMatrix();
    noStroke();
    fill(0, 0, 0, pipeFadeAlpha);
    rect(0, 0, width, height);
    pop();
  }

  pop(); 

  drawNSMBHUD();
  if (typeof drawMiniBossHud === "function") drawMiniBossHud();   // 黑曜石騎士血條（miniboss_knight.js）

  if (isEditingMobileControls && typeof drawMobileControlsEditor === "function") {
    drawMobileControlsEditor();
  } else if (controlMode === "MOBILE" && gameState === "PLAYING" && !showSettingsModal) {
    drawMobileControls();
  }

  if (gameState === "ITEM_GUIDE" && activeGuideData) {
    drawItemGuideModal();
  }

  if (showSettingsModal) {
    drawSettingsModal();
  }

  if (showExitMapConfirmModal) {
    drawExitMapConfirmModal();
  }

  if (gameState === "ALL_CLEAR") {
    fill(0, 0, 0, 190);
    rect(0, 0, width, height);
    fill("#FFD700");
    textSize(min(52, width * 0.06));
    textAlign(CENTER, CENTER);
    text("STARFIRE VICTORY!", width / 2, height / 2 - 60);
    fill("#FF6B6B");
    textSize(min(24, width * 0.032));
    text(
      unlockedNewChar
        ? `你擊敗了沙暴巨蟲，並與萊昂並肩奪回星火碎片！（目前：${activeCharacterId === 1 ? "萊昂" : "艾莉亞"}）`
        : "你擊退了星海侵略者，讓世界重現光明！",
      width / 2,
      height / 2 - 5
    );
    fill(255);
    textSize(min(24, width * 0.032));
    text(`FINAL SCORE: ${score}`, width / 2, height / 2 + 42);
    textSize(17);
    fill("#FFD166");
    text(
      unlockedNewChar
        ? (controlMode === "MOBILE" ? "點擊螢幕返回大地圖（設定裡可以換角色）" : "按 [M] 返回大地圖選關畫面  ｜  設定 [O] 裡可以換角色")
        : (controlMode === "MOBILE" ? "點擊螢幕返回大地圖" : "按 [M] 返回大地圖選關畫面"),
      width / 2,
      height / 2 + 88
    );
  }
}
