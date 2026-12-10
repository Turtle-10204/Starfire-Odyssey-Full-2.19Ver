// =====================================================================
// level_tiles.js — 地形：碰撞、磚塊/問號磚、水管、旗桿、移動平台、地圖繪製。
// =====================================================================

// 假牆透視圓形遮罩的當前平滑半徑（px）
let secretWallRevealRadius = 0;
// 假牆第一層專用離屏緩衝圖層（使用 destination-out 橡皮擦模式，徹底杜絕路徑方向反轉）
let secretWallBuffer = null;

// 動態快取洞窟專用藍色磚塊貼圖（與地底藍色地板同色系，不殘留紅磚底色）
function getCaveBrickTexture() {
  if (textures["BRICK_CAVE"]) return textures["BRICK_CAVE"];
  let g = createGraphics(TILE_SIZE, TILE_SIZE);
  g.noStroke();

  // 深藍磚縫底色
  g.fill("#0B192C");
  g.rect(0, 0, TILE_SIZE, TILE_SIZE);

  let half = TILE_SIZE / 2;
  // 上半排兩塊藍磚
  g.fill("#1D4ED8");
  g.rect(1, 1, half - 2, half - 2, 2);
  g.rect(half + 1, 1, half - 2, half - 2, 2);

  // 下半排交錯藍磚
  g.rect(1, half + 1, half / 2 - 1, half - 2, 2);
  g.rect(half / 2 + 1, half + 1, half - 2, half - 2, 2);
  g.rect(half * 1.5 + 1, half + 1, half / 2 - 2, half - 2, 2);

  // 上緣高光（對齊地板上緣亮藍色）
  g.fill("#3B82F6");
  g.rect(1, 1, half - 2, 3, 1);
  g.rect(half + 1, 1, half - 2, 3, 1);
  g.rect(1, half + 1, half / 2 - 1, 3, 1);
  g.rect(half / 2 + 1, half + 1, half - 2, 3, 1);
  g.rect(half * 1.5 + 1, half + 1, half / 2 - 2, 3, 1);

  textures["BRICK_CAVE"] = g;
  return g;
}

function addBumpTile(r, c) {
  bumpingTiles.push({ r: r, c: c, offsetY: -10 });
}

function updateBumpingTiles() {
  for (let i = bumpingTiles.length - 1; i >= 0; i--) {
    bumpingTiles[i].offsetY += 1.5;
    if (bumpingTiles[i].offsetY >= 0) {
      bumpingTiles.splice(i, 1);
    }
  }
}

function getTileBumpOffset(r, c) {
  for (let bt of bumpingTiles) {
    if (bt.r === r && bt.c === c) return bt.offsetY;
  }
  return 0;
}

function checkLavaHazard(cx, cy, cw, ch) {
  let left = cx - cw / 2 + 4;
  let right = cx + cw / 2 - 4;
  let bottom = cy + ch / 2;
  let startCol = floor(left / TILE_SIZE);
  let endCol = floor(right / TILE_SIZE);
  let row = floor(bottom / TILE_SIZE);

  if (row >= 0 && row < levelMap.length) {
    for (let c = startCol; c <= endCol; c++) {
      if (c >= 0 && c < levelMap[0].length && levelMap[row][c] === 'L') {
        return true;
      }
    }
  }
  return false;
}

function updateMovingPlatforms() {
  for (let mp of movingPlatforms) {
    let oldX = mp.x;
    mp.x += mp.speed;
    if (mp.x <= mp.minX) {
      mp.x = mp.minX;
      mp.speed *= -1;
    } else if (mp.x >= mp.maxX) {
      mp.x = mp.maxX;
      mp.speed *= -1;
    }
    mp.dx = mp.x - oldX;
  }
}

function drawMovingPlatforms() {
  if (!Array.isArray(movingPlatforms) || movingPlatforms.length === 0) return;

  push();

  // 第一層：先畫所有移動平台的導軌（對齊編輯器的細虛線風格）
  let isCastle = (currentLevel === 4);
  let railColor = isCastle ? color(148, 163, 184, 210) : color(255, 250, 220, 220);

  for (let mp of movingPlatforms) {
    let halfW = mp.w / 2;
    let halfH = mp.h / 2;
    let centerY = mp.y + halfH;
    let points = [];

    if (Array.isArray(mp.waypoints) && mp.waypoints.length >= 2) {
      for (let wp of mp.waypoints) {
        points.push({ x: wp.x + halfW, y: wp.y + halfH });
      }
    } else {
      let startX = (typeof mp.minX === "number") ? mp.minX + halfW : mp.x + halfW;
      let endX   = (typeof mp.maxX === "number") ? mp.maxX + halfW : mp.x + halfW;
      let startY = (typeof mp.minY === "number") ? mp.minY + halfH : centerY;
      let endY   = (typeof mp.maxY === "number") ? mp.maxY + halfH : centerY;

      if (abs(endX - startX) > 1 || abs(endY - startY) > 1) {
        points.push({ x: startX, y: startY });
        points.push({ x: endX, y: endY });
      }
    }

    if (points.length >= 2) {
      stroke(railColor);
      strokeWeight(2);
      noFill();
      drawingContext.setLineDash([4, 4]);
      beginShape();
      for (let pt of points) vertex(pt.x, pt.y);
      endShape();
      drawingContext.setLineDash([]);

      for (let pt of points) {
        fill("#38BDF8");
        stroke("#0F172A");
        strokeWeight(1.5);
        ellipse(pt.x, pt.y, 8, 8);
      }
    }
  }

  // 第二層：再畫移動平台本體
  for (let mp of movingPlatforms) {
    fill(isCastle ? "#8D99AE" : "#E07A5F");
    stroke("#2B2D42");
    strokeWeight(2);
    rect(mp.x, mp.y, mp.w, mp.h, 4);
    fill(isCastle ? "#EDF2F4" : "#F2CC8F");
    noStroke();
    rect(mp.x + 4, mp.y + 3, mp.w - 8, 5, 2);
  }

  pop();
}

function checkEnterPipe(cx, cy, cw, ch) {
  if (!isOnGround) return;
  let rightEdge = cx + cw / 2 + 6;
  let col = floor(rightEdge / TILE_SIZE);
  let startRow = floor((cy - ch / 2 + 4) / TILE_SIZE);
  let endRow = floor((cy + ch / 2 - 4) / TILE_SIZE);

  if (col < 0 || col >= levelMap[0].length) return;
  for (let row = startRow; row <= endRow; row++) {
    if (row >= 0 && row < levelMap.length && levelMap[row][col] === 'H') {
      let mouthCol = col;
      while (mouthCol > 0 && levelMap[row][mouthCol - 1] === 'H') {
        mouthCol--;
      }
      let endCol = col;
      while (endCol + 1 < levelMap[row].length && levelMap[row][endCol + 1] === 'H') {
        endCol++;
      }
      let bottomPipeRow = row;
      while (bottomPipeRow + 1 < levelMap.length && levelMap[bottomPipeRow + 1][mouthCol] === 'H') {
        bottomPipeRow++;
      }

      pipeMouthX = mouthCol * TILE_SIZE;
      pipeTargetX = ((mouthCol + endCol + 1) / 2) * TILE_SIZE + cw / 2;
      pipeTargetY = (bottomPipeRow + 1) * TILE_SIZE - ch / 2 - 0.5;
      pipeClipDir = "LEFT_OF_X";
      pipeAlignActive = true;

      gameState = "ENTERING_PIPE";
      stateTimer = millis();
      isAttacking = false;
      isCrouching = false;
      isGliding = false;
      if (typeof resetWallJumpState === "function") resetWallJumpState();
      playSFX("shrink");
      return;
    }
  }
}

function checkHiddenBlockHit(hitX, hitY) {
  let col = floor(hitX / TILE_SIZE);
  let row = floor(hitY / TILE_SIZE);

  if (row >= 0 && row < levelMap.length && col >= 0 && col < levelMap[0].length) {
    if (levelMap[row][col] === 'I') {
      levelMap[row][col] = 'E';
      addBumpTile(row, col);
      addCoinAndScore(col * TILE_SIZE + TILE_SIZE / 2, row * TILE_SIZE);
      return true;
    }
  }
  return false;
}

function checkHitTile(hitX, hitY) {
  let col = floor(hitX / TILE_SIZE);
  let row = floor(hitY / TILE_SIZE);

  if (row >= 0 && row < levelMap.length && col >= 0 && col < levelMap[0].length) {
    let tile = levelMap[row][col];
    
    if (tile === '?') {
      levelMap[row][col] = 'E'; 
      addBumpTile(row, col);
      addCoinAndScore(col * TILE_SIZE + TILE_SIZE / 2, row * TILE_SIZE);
    } else if (tile === 'M' || tile === '*') {
      levelMap[row][col] = 'E';
      addBumpTile(row, col);
      spawnPowerupFromBlock(tile, col * TILE_SIZE + TILE_SIZE / 2, row * TILE_SIZE - TILE_SIZE / 2);
    } else if (tile === 't') {
      levelMap[row][col] = 'E';
      addBumpTile(row, col);
      torchCount += 16;
      playSFX("powerup");
      floatingTexts.push({ text: "獲得 16 根火把！", x: col * TILE_SIZE - 30, y: row * TILE_SIZE - 20, vy: -1.5, life: 70, isOneUp: true });
    } else if (tile === 'B') {
      if (powerLevel >= 2) {
        levelMap[row][col] = ' ';
        score += 50;
        playSFX("brick");
        spawnBrickParticles(col * TILE_SIZE + TILE_SIZE / 2, row * TILE_SIZE + TILE_SIZE / 2);
      } else {
        addBumpTile(row, col);
        playSFX("stomp");
      }
    }
  }
}

function spawnBrickParticles(bx, by) {
  let dirs = [[-3, -8], [3, -8], [-2, -5], [2, -5]];
  for (let d of dirs) {
    brickParticles.push({
      x: bx,
      y: by,
      vx: d[0],
      vy: d[1],
      life: 40
    });
  }
}

function updateAndDrawBrickParticles() {
  let isCaveBrick = (currentLevel === 2 && !is1_2Intro) || (currentWorld === 2 && (currentLevel === 3 || currentLevel === 4 || currentLevel === 5));
  for (let i = brickParticles.length - 1; i >= 0; i--) {
    let p = brickParticles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.5;
    p.life--;

    fill(isCaveBrick ? "#2563EB" : (currentLevel === 4 ? "#6c757d" : "#A33B20"));
    rect(p.x - 6, p.y - 6, 12, 12);

    if (p.life <= 0) {
      brickParticles.splice(i, 1);
    }
  }
}

function checkFlagpole(cx, cy, cw, ch) {
  // 1. 偵測 World 2 中繼存檔旗 ('R')：依是否在 2-1 秘室分別寫入獨立檢查點，互不覆蓋
  let pCol = floor(cx / TILE_SIZE);
  let pRow = floor(cy / TILE_SIZE);
  for (let r = pRow - 1; r <= pRow + 1; r++) {
    for (let c = pCol - 1; c <= pCol + 1; c++) {
      if (r >= 0 && r < levelMap.length && c >= 0 && c < levelMap[0].length) {
        if (levelMap[r][c] === 'R') {
          for (let fr = 0; fr < levelMap.length; fr++) {
            if (levelMap[fr][c] === 'R') levelMap[fr][c] = 'r';
          }

          let inSubSecret = (typeof is2_1SubSecret !== "undefined" && is2_1SubSecret);
          if (inSubSecret) {
            window.subSecretCheckpointState = {
              active: true,
              world: currentWorld,
              level: currentLevel,
              col: c,
              x: c * TILE_SIZE + TILE_SIZE / 2,
              y: (r - 1) * TILE_SIZE
            };
          } else {
            checkpointState = {
              active: true,
              world: currentWorld,
              level: currentLevel,
              x: c * TILE_SIZE + TILE_SIZE / 2,
              y: (r - 1) * TILE_SIZE
            };
          }

          playSFX("powerup");
          floatingTexts.push({
            text: inSubSecret ? "SECRET CHECKPOINT!" : "CHECKPOINT!",
            x: c * TILE_SIZE - 30,
            y: r * TILE_SIZE - 45,
            vy: -1.5,
            life: 90,
            isOneUp: true
          });

          if (powerLevel === 1) {
            transformFromBig = false;
            transformToBig = true;
            powerLevel = 2;
            powerType = "mushroom";
            gameState = "TRANSFORM_FREEZE";
            transformTimer = 500;
            transformIsDamage = false;
          }
        }

        // 2. 偵測 World 2 秘密終點旗杆 ('H')
        if (currentWorld === 2 && levelMap[r][c] === 'H') {
          isSecretClear = true;
          playSFX("1up");
          score += 10000;
          floatingTexts.push({ text: "SECRET GOAL! +10000", x: c * TILE_SIZE - 50, y: r * TILE_SIZE - 30, vy: -1.5, life: 120, isOneUp: true });

          characterX = c * TILE_SIZE + TILE_SIZE / 2;
          velocityY = 0;
          isGliding = false;
          isAttacking = false;
          isCrouching = false;
          gameState = "FLAG_SLIDE";

          let minCastleCol = 9999;
          let maxCastleCol = -1;
          for (let cr = 0; cr < levelMap.length; cr++) {
            for (let cc = c + 1; cc < levelMap[cr].length; cc++) {
              if (levelMap[cr][cc] === 'C') {
                minCastleCol = min(minCastleCol, cc);
                maxCastleCol = max(maxCastleCol, cc);
              }
            }
          }
          if (maxCastleCol !== -1) {
            castleTargetX = ((minCastleCol + maxCastleCol + 1) / 2) * TILE_SIZE;
          } else {
            castleTargetX = (c + 7.5) * TILE_SIZE;
          }
          return;
        }
      }
    }
  }
  if (flagCol === -1 || gameState !== "PLAYING") return;

  const isFlagTile = (t) => (t === '|' || t === 'F' || (currentWorld === 2 && t === 'H'));
  let topFlagRow = 3;
  let bottomFlagRow = 11;
  for (let r = 0; r < levelMap.length; r++) {
    if (isFlagTile(levelMap[r][flagCol])) {
      topFlagRow = r;
      break;
    }
  }
  for (let r = topFlagRow; r < levelMap.length; r++) {
    if (isFlagTile(levelMap[r][flagCol])) {
      bottomFlagRow = r;
    }
  }
  let poleTopY = topFlagRow * TILE_SIZE - 8;
  let poleBottomY = (bottomFlagRow + 1) * TILE_SIZE;
  if (cy + ch / 2 < poleTopY || cy - ch / 2 > poleBottomY) return;

  let flagX = flagCol * TILE_SIZE + TILE_SIZE / 2;
  if (cx + cw / 2 >= flagX - 6) {
    let isRedSecretFlag = (currentWorld === 2 && levelMap[topFlagRow] && levelMap[topFlagRow][flagCol] === 'H');
    if (isRedSecretFlag) {
      isSecretClear = true;
    }
    characterX = flagX;
    velocityY = 0;
    isGliding = false;
    isAttacking = false;
    isCrouching = false;
    gameState = "FLAG_SLIDE";
    playSFX(isRedSecretFlag ? "1up" : "clear");

    // 改用相對於旗桿頂端 (topFlagRow) 的格數差計算評分，
    // 無論地圖增加多少列（15 列或 25+ 列），抓到旗桿最頂端都能穩定拿到 10000 分 + 1UP！
    let grabRow = floor(cy / TILE_SIZE);
    let poleSpanRows = max(1, bottomFlagRow - topFlagRow);
    let relRow = grabRow - topFlagRow;
    let normalizedRel = (relRow / poleSpanRows) * 8; // 標準化到 8 格高旗桿刻度

    let earnedPoints = 200;
    if (isRedSecretFlag || relRow <= 0 || normalizedRel <= 0.35) {
      earnedPoints = 10000;
      triggerOneUp(flagX + 25, cy - 30);
    } else if (normalizedRel <= 1.35) {
      earnedPoints = 8000;
    } else if (normalizedRel <= 2.35) {
      earnedPoints = 4000;
    } else if (normalizedRel <= 3.35) {
      earnedPoints = 2000;
    } else if (normalizedRel <= 4.35) {
      earnedPoints = 1000;
    } else if (normalizedRel <= 5.35) {
      earnedPoints = 800;
    } else if (normalizedRel <= 6.85) {
      earnedPoints = 400;
    } else {
      earnedPoints = 200;
    }

    score += earnedPoints;

    floatingTexts.push({
      text: (isRedSecretFlag ? "SECRET GOAL! +" : "+") + earnedPoints,
      x: flagX + 25,
      y: cy,
      vy: -1.5,
      life: 120,
      isOneUp: isRedSecretFlag
    });

    let minCastleCol = 9999;
    let maxCastleCol = -1;
    for (let r = 0; r < levelMap.length; r++) {
      for (let c = flagCol + 1; c < levelMap[r].length; c++) {
        if (levelMap[r][c] === 'C') {
          minCastleCol = min(minCastleCol, c);
          maxCastleCol = max(maxCastleCol, c);
        }
      }
    }
    if (maxCastleCol !== -1) {
      castleTargetX = ((minCastleCol + maxCastleCol + 1) / 2) * TILE_SIZE;
    } else {
      castleTargetX = flagX + 8 * TILE_SIZE;
    }
  }
}

function drawPipesOnly() {
  let useSceneArt = (typeof sceneArtReady === "function" && sceneArtReady());
  push();
  imageMode(CORNER);
  for (let row = 0; row < levelMap.length; row++) {
    for (let col = 0; col < levelMap[row].length; col++) {
      let tile = levelMap[row][col];
      if (tile === 'P' || tile === 'p' || tile === 'u' || tile === 'V' ) {
        let isCeilingPipe = (row >= 2 && levelMap[0][col] === 'B' && levelMap[1][col] === 'B' && levelMap[2][col] === tile);
        let isMouth = isCeilingPipe
          ? (row === levelMap.length - 1 || levelMap[row + 1][col] !== tile)
          : (row === 0 || levelMap[row - 1][col] !== tile);
        if (useSceneArt) drawStarPipe(col * TILE_SIZE, row * TILE_SIZE, isMouth ? "top" : "body", frameCount, isCeilingPipe, getStarPipePiece(row, col, tile));
        else image(isMouth ? textures["PIPE_TOP"] : textures["PIPE"], col * TILE_SIZE, row * TILE_SIZE);
      } else if (tile === 'H') {
        if (row > 0 && levelMap[row - 1][col] === 'H') continue;

        let isDoubleH = (row + 1 < levelMap.length && levelMap[row + 1][col] === 'H');
        let pipeHHeight = isDoubleH ? TILE_SIZE * 2 : TILE_SIZE;
        let isLeftMouth = (col === 0 || levelMap[row][col - 1] !== 'H');
        let px = col * TILE_SIZE;
        let py = row * TILE_SIZE - 6;
        let ph = pipeHHeight + 6;

        if (useSceneArt) { drawStarPipeH(px, py, ph, isLeftMouth, frameCount); continue; }
        noStroke();
        fill("#1B7F3A");
        rect(px, py, TILE_SIZE, ph);
        fill("#2EC4B6");
        rect(px, py + 5, TILE_SIZE, 6);
        fill("#80ED99");
        rect(px, py + 15, TILE_SIZE, 14);
        fill("#134E27");
        rect(px, py + ph - 10, TILE_SIZE, 10);

        if (isLeftMouth) {
          fill("#0D3B1E");
          rect(px - 2, py - 3, 12, ph + 6, 2);
          fill("#1B7F3A");
          rect(px, py - 1, 8, ph + 2);
          fill("#80ED99");
          rect(px + 2, py + 12, 4, 18);
        }
      }
    }
  }
  pop();
}

// 第二大關：天然無接縫沙漠層岩／砂岩材質（消除樂高積木格線感）
function drawWorld2SandstoneTile(pg, col, row, x, y, hasTopCover, isStepTile = false) {
  pg.push();
  pg.noStroke();

  // 1. 基底暖沙岩色（無外框線，格與格完全無縫融接）
  pg.fill(isStepTile ? "#C9935B" : "#D8A46F");
  pg.rect(x, y, TILE_SIZE + 0.6, TILE_SIZE + 0.6);

  // 2. 根據座標產生固定不閃爍的天然風化紋理（每格紋路不同，不重複）
  let hash = ((col * 73856093) ^ (row * 19349663)) >>> 0;
  let variant = hash % 4;

  // 橫向沉積岩層色帶（跨格連貫感）
  pg.fill("rgba(181, 121, 68, 0.32)");
  let bandY1 = 8 + (row % 3) * 4;
  let bandY2 = 24 + ((row + 1) % 3) * 3;
  pg.rect(x, y + bandY1, TILE_SIZE + 0.5, 4);
  pg.rect(x, y + bandY2, TILE_SIZE + 0.5, 3);

  // 3. 風化凹痕與小砂礫（取代原本像樂高凸點的圓角方塊）
  pg.fill("rgba(138, 86, 44, 0.42)");
  if (variant === 0) {
    pg.ellipse(x + 12, y + 16, 10, 3.5);
    pg.ellipse(x + 30, y + 31, 7, 2.5);
  } else if (variant === 1) {
    pg.ellipse(x + 26, y + 14, 11, 3);
    pg.ellipse(x + 10, y + 29, 8, 3);
  } else if (variant === 2) {
    pg.ellipse(x + 18, y + 21, 13, 3.2);
    pg.fill("rgba(247, 224, 188, 0.45)");
    pg.ellipse(x + 8, y + 11, 5, 2);
  } else {
    pg.ellipse(x + 9, y + 18, 7, 2.8);
    pg.ellipse(x + 28, y + 27, 10, 3.2);
  }

  // 4. 細微風化裂紋線
  pg.stroke("rgba(122, 74, 36, 0.35)");
  pg.strokeWeight(1.2);
  if (variant % 2 === 0) {
    pg.line(x + 6, y + 22, x + 16, y + 24);
    pg.line(x + 16, y + 24, x + 21, y + 22);
  } else {
    pg.line(x + 20, y + 13, x + 31, y + 15);
  }
  pg.noStroke();

  // 5. 若頂部暴露在空氣中（上方沒有其他實心方塊或假牆蓋住），鋪一層柔軟亮沙頂層
  if (!hasTopCover) {
    pg.fill(isStepTile ? "#E6BE8A" : "#F3D5A5");
    pg.rect(x, y, TILE_SIZE + 0.5, 7);
    pg.beginShape();
    pg.vertex(x, y + 6);
    for (let s = 0; s <= 4; s++) {
      let sx = x + (s / 4) * TILE_SIZE;
      let sy = y + 7 + Math.sin((col + s / 4) * 2.1) * 2;
      pg.vertex(sx, sy);
    }
    pg.vertex(x + TILE_SIZE, y + 6);
    pg.endShape(pg.CLOSE);

    pg.fill("#FFF1D6");
    pg.rect(x, y, TILE_SIZE + 0.5, 2);
  }

  pg.pop();
}

// 繪製「無頂部草皮」的純泥土／地下岩石方塊（從貼圖 50% 以下裁取，完全避開草皮鋸齒尖端的綠色像素）
function drawDirtTileWithoutGrass(tex, drawX, drawY, targetGfx = null) {
  if (!tex) return;
  let srcY = Math.ceil(tex.height * 0.5);
  let srcH = Math.max(1, tex.height - srcY);
  if (targetGfx) {
    targetGfx.image(tex, drawX, drawY, TILE_SIZE, TILE_SIZE, 0, srcY, tex.width, srcH);
  } else {
    image(tex, drawX, drawY, TILE_SIZE, TILE_SIZE, 0, srcY, tex.width, srcH);
  }
}

// ---------------------------------------------------------------------
// 深淵黑影：最底列是空的欄位（掉下去會死的深淵），畫一層由下往上的黑色漸層，
// 越往上越透明；地圖底部以下（若畫面看得到）全黑。只是畫面效果，不影響碰撞與死亡判定。
// 依 levelMap 參考快取深淵欄位，換關或重新載入時自動重算。
// ---------------------------------------------------------------------
const ABYSS_SHADE_TILES = 3.5;      // 漸層高度（格）
const ABYSS_SHADE_MAX_ALPHA = 235;  // 最底部的不透明度
let _abyssCache = { map: null, rows: 0, runs: [] };
function getAbyssRuns() {
  if (_abyssCache.map === levelMap && _abyssCache.rows === levelMap.length) return _abyssCache.runs;
  let runs = [];
  let last = levelMap[levelMap.length - 1] || [];
  let start = -1;
  for (let c = 0; c <= last.length; c++) {
    let open = c < last.length && (last[c] === ' ' || last[c] === undefined);
    if (open && start < 0) start = c;
    if (!open && start >= 0) { runs.push([start, c - 1]); start = -1; }
  }
  _abyssCache = { map: levelMap, rows: levelMap.length, runs };
  return runs;
}
function drawAbyssShade() {
  if (!levelMap || !levelMap.length) return;
  let runs = getAbyssRuns();
  if (!runs.length) return;
  let bottomY = levelMap.length * TILE_SIZE;
  let h = ABYSS_SHADE_TILES * TILE_SIZE;
  const BANDS = 14;
  push();
  noStroke();
  for (let [c0, c1] of runs) {
    let x = c0 * TILE_SIZE, w = (c1 - c0 + 1) * TILE_SIZE;
    for (let i = 0; i < BANDS; i++) {
      let t = (i + 1) / BANDS;                       // 0（上）→ 1（下）
      fill(0, 0, 0, ABYSS_SHADE_MAX_ALPHA * t * t);  // 越往下越黑
      rect(x, bottomY - h + i * (h / BANDS), w, h / BANDS + 0.5);
    }
    fill(0, 0, 0, 255);
    rect(x, bottomY, w, 20 * TILE_SIZE);            // 地圖底部以下全黑
  }
  pop();
}

function drawMap(viewWorldW = width) {
  if (typeof isPrologueMapLevel === "function" && isPrologueMapLevel()) { drawPrologueSceneryFront(); return; }   // 序章地圖：畫背景圖的前景，不畫地磚（prologue.js）
  let isUnderground = (currentLevel === 2 && !is1_2Intro);
  let useSceneArt = (typeof sceneArtReady === "function" && sceneArtReady());   // 原創場景外觀（scene_art.js），沒載入就用原本的畫法
  push();
  imageMode(CORNER);

  for (let row = 0; row < levelMap.length; row++) {
    for (let col = 0; col < levelMap[row].length; col++) {
      let tile = levelMap[row][col];
      let tileX = col * TILE_SIZE;
      let tileY = row * TILE_SIZE + getTileBumpOffset(row, col);

      if (tileX + TILE_SIZE > cameraX && tileX < cameraX + viewWorldW) {
        if (tile === 'V') {
          noStroke();
          fill("#B07D3B");
          rect(tileX, tileY, TILE_SIZE, TILE_SIZE);
          fill("#8C5A1E");
          let wave = sin(frameCount * 0.12 + col) * 6;
          ellipse(tileX + 20 + wave, tileY + 8, 28, 7);
          ellipse(tileX + 20 - wave, tileY + 24, 22, 6);
          continue;
        }
        if (tile === 'Q' || tile === 'Z') {
          continue;
        }
        if (tile === 'J') {   // 小魔王房門（miniboss_knight.js）：主角進房後關閉
          if (typeof drawMiniBossDoorTile === "function") drawMiniBossDoorTile(tileX, tileY, col);
          continue;
        }
        if (tile === 'K') {
          noStroke();
          fill("#2D6A4F");
          rect(tileX + 10, tileY + 2, 20, TILE_SIZE - 2, 8);
          rect(tileX + 2, tileY + 12, 8, 12, 4);
          rect(tileX + 30, tileY + 8, 8, 12, 4);

          fill("#1B4332");
          rect(tileX + 15, tileY + 6, 2, TILE_SIZE - 9, 1);
          rect(tileX + 23, tileY + 6, 2, TILE_SIZE - 9, 1);

          let spikePulse = sin(frameCount * 0.15 + col * 0.5 + row * 0.3);
          let spikeAlpha = map(spikePulse, -1, 1, 120, 255);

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

          if (row > 0 && levelMap[row - 1][col] !== 'K') {
            let flowerAlpha = map(spikePulse, -1, 1, 200, 255);
            fill(230, 57, 70, flowerAlpha);
            ellipse(tileX + 20, tileY + 2, 10, 8);
          }
          continue;
        }
        if (tile === 'R' || tile === 'r') {
          stroke("#FFFFFF");
          strokeWeight(4);
          line(tileX + 20, tileY, tileX + 20, tileY + TILE_SIZE);
          noStroke();
          if (row > 0 && levelMap[row - 1][col] !== 'R' && levelMap[row - 1][col] !== 'r') {
            fill(tile === 'r' ? "#38B000" : "#F77F00");
            triangle(tileX + 22, tileY + 2, tileX + 46, tileY + 12, tileX + 22, tileY + 22);
          }
          continue;
        }
        if (tile === 'W') {
          noStroke();
          fill("#FFFFFF");
          rect(tileX, tileY + 4, TILE_SIZE, 22, 10);
          ellipse(tileX + 10, tileY + 6, 20, 16);
          ellipse(tileX + 28, tileY + 6, 22, 18);
          continue;
        }
        if (currentWorld === 2 && (tile === 'G' || tile === 'S')) {
          let aboveTile = (row > 0 && levelMap[row - 1]) ? levelMap[row - 1][col] : ' ';
          let aboveSecret = (row > 0 && typeof secretWallMap !== "undefined" && Array.isArray(secretWallMap) && secretWallMap[row - 1])
            ? secretWallMap[row - 1][col]
            : ' ';
          let hasCoverAbove = isSolidTileForSecretEdge(aboveTile) || aboveTile === 'Q' || aboveSecret === 'X';
          drawWorld2SandstoneTile(window, col, row, tileX, tileY, hasCoverAbove, tile === 'S');
          continue;
        }
        if (typeof isAirshipLevel === "function" && isAirshipLevel() && (tile === 'G' || tile === 'B')) {
          if (tile === 'G') drawAirshipDeckTile(tileX, tileY, row, col); else drawAirshipCrateTile(tileX, tileY);   // 騎士飛船關
          continue;
        }
        if (tile === 'G') {
          let tex = textures["G_DAY"];
          if (currentLevel === 4) tex = textures["G_CASTLE"];
          else if (currentLevel === 3) tex = textures["G_SKY"];
          else if (isUnderground) tex = textures["G_UNDER"];

          // 只有最頂層露出天空空間的 'G' 才畫草皮；
          // 正上方若為第二層實心方塊，或正上方為第一層假牆 'X'（代表埋在地底），一律改畫純泥土避免草皮漏餡
          let aboveTile = (row > 0 && levelMap[row - 1]) ? levelMap[row - 1][col] : ' ';
          let aboveSecret = (row > 0 && typeof secretWallMap !== "undefined" && Array.isArray(secretWallMap) && secretWallMap[row - 1])
            ? secretWallMap[row - 1][col]
            : ' ';
          let hasCoverAbove = isSolidTileForSecretEdge(aboveTile) || aboveSecret === 'X';
          if (hasCoverAbove && currentLevel !== 4) {
            drawDirtTileWithoutGrass(tex, tileX, tileY);
          } else {
            image(tex, tileX, tileY);
          }
        } else if (tile === 'B') {
          let isCaveTheme = isUnderground || (currentWorld === 2 && (currentLevel === 3 || currentLevel === 4 || currentLevel === 5));
          if (useSceneArt) drawStoneBrick(tileX, tileY, isCaveTheme);   // 星岩磚（scene_art.js）
          else image(isCaveTheme ? getCaveBrickTexture() : textures["BRICK"], tileX, tileY);
        } else if (tile === '?' || tile === 'M' || tile === '*' || tile === 't') {
          if (useSceneArt) { drawStarBox(tileX, tileY, frameCount); continue; }   // 星火匣（scene_art.js）
          image(textures["QBOX"], tileX, tileY);
          if (floor(frameCount / 15) % 2 === 0) {
            noStroke();
            fill(255, 255, 220, 75);
            rect(tileX + 3, tileY + 3, TILE_SIZE - 6, TILE_SIZE - 6, 3);
          }
        } else if (tile === 'E') {
          if (useSceneArt) drawStarBoxEmpty(tileX, tileY);   // 熄滅的星火匣
          else image(textures["EMPTY"], tileX, tileY);
        } else if (tile === 'O') {
          if (useSceneArt) {   // 星火幣：沿用原本的旋轉速度與每欄錯開的相位
            drawStarCoin(tileX + TILE_SIZE / 2, tileY + TILE_SIZE / 2, (frameCount * 0.08 + col * 0.5) / TWO_PI);
            continue;
          }
          let spinW = max(5, abs(cos(frameCount * 0.08 + col * 0.5)) * 18);
          fill("#FFD166");
          stroke("#B8860B");
          strokeWeight(2);
          ellipse(tileX + TILE_SIZE / 2, tileY + TILE_SIZE / 2, spinW, 24);
          noStroke();
        } else if (tile === 'T') {
          fill("#C87D4B");
          rect(tileX, tileY, TILE_SIZE, TILE_SIZE * 0.45);
          fill("#8D5524");
          rect(tileX, tileY + TILE_SIZE * 0.45, TILE_SIZE, TILE_SIZE * 0.55);
        } else if (tile === 'D') {
          fill("#D4A373");
          rect(tileX, tileY, TILE_SIZE, TILE_SIZE * 0.4);
          fill("#6C757D");
          rect(tileX + 6, tileY + TILE_SIZE * 0.4, TILE_SIZE - 12, TILE_SIZE * 0.3);
        } else if (tile === 'L') {
          noStroke();
          fill("#FF2A00");
          rect(tileX, tileY, TILE_SIZE, TILE_SIZE);
          fill("#FF9E00");
          let wave = sin(frameCount * 0.1 + col) * 4;
          rect(tileX, tileY + 4 + wave, TILE_SIZE, 8);
        } else if (tile === 'A') {
          if (useSceneArt) { drawStarCore(tileX, tileY, frameCount); continue; }   // 星核開關（取代斧頭）
          noStroke();
          fill("#ADB5BD");
          rect(tileX + 18, tileY + 6, 4, 28);
          fill("#FFD700");
          arc(tileX + 20, tileY + 14, 24, 18, -HALF_PI, HALF_PI);
        } else if (tile === 'P' || tile === 'p' || tile === 'u') {
          let isCeilingPipe = (row >= 2 && levelMap[0][col] === 'B' && levelMap[1][col] === 'B' && levelMap[2][col] === tile);
          let isMouth = isCeilingPipe
            ? (row === levelMap.length - 1 || levelMap[row + 1][col] !== tile)
            : (row === 0 || levelMap[row - 1][col] !== tile);
          if (useSceneArt) drawStarPipe(tileX, tileY, isMouth ? "top" : "body", frameCount, isCeilingPipe, getStarPipePiece(row, col, tile));   // 星脈導管
          else image(isMouth ? textures["PIPE_TOP"] : textures["PIPE"], tileX, tileY);
        } else if (tile === 'H') {
          if (currentWorld === 2) {
            stroke("#FFD166");
            strokeWeight(5);
            line(tileX + 20, tileY, tileX + 20, tileY + TILE_SIZE);
            noStroke();
            if (row > 0 && levelMap[row - 1][col] !== 'H') {
              fill("#E63946");
              let fy = tileY + flagDropY;
              triangle(tileX + 22, fy + 2, tileX + 52, fy + 14, tileX + 22, fy + 26);
            }
            continue;
          }
          if (!(row > 0 && levelMap[row - 1][col] === 'H')) {
            let isDoubleH = (row + 1 < levelMap.length && levelMap[row + 1][col] === 'H');
            let pipeHHeight = isDoubleH ? TILE_SIZE * 2 : TILE_SIZE;
            let isLeftMouth = (col === 0 || levelMap[row][col - 1] !== 'H');
            let px = tileX;
            let py = tileY - 6;
            let ph = pipeHHeight + 6;

            if (useSceneArt) { drawStarPipeH(px, py, ph, isLeftMouth, frameCount); continue; }   // 橫向星脈導管
            noStroke();
            fill("#1B7F3A");
            rect(px, py, TILE_SIZE, ph);
            fill("#2EC4B6");
            rect(px, py + 5, TILE_SIZE, 6);
            fill("#80ED99");
            rect(px, py + 15, TILE_SIZE, 14);
            fill("#134E27");
            rect(px, py + ph - 10, TILE_SIZE, 10);

            if (isLeftMouth) {
              fill("#0D3B1E");
              rect(px - 2, py - 3, 12, ph + 6, 2);
              fill("#1B7F3A");
              rect(px, py - 1, 8, ph + 2);
              fill("#80ED99");
              rect(px + 2, py + 12, 4, 18);
            }
          }
        } else if (tile === '=') {
          noStroke();
          fill("#6C584C");
          rect(tileX, tileY + 4, TILE_SIZE, 14, 3);
          fill("#DDB892");
          rect(tileX, tileY, TILE_SIZE, 7, 3);
          fill("#EDE0D4");
          rect(tileX + 4, tileY + 1, TILE_SIZE - 8, 2, 1);
        } else if (tile === 'S') {
          image(textures["STAIR"], tileX, tileY);
        } else if (tile === 'F') {
          noStroke();
          fill("#FFFFFF");
          rect(tileX + TILE_SIZE / 2 - 4, tileY, 8, TILE_SIZE);
        } else if (tile === '|') {
          noStroke();
          fill("#FFFFFF");
          rect(tileX + TILE_SIZE / 2 - 4, tileY, 8, TILE_SIZE);
          if (row === 0 || (levelMap[row - 1][col] !== '|' && levelMap[row - 1][col] !== 'F')) {
            fill("#2ECC71");
            let fy = tileY + flagDropY;
            triangle(tileX + TILE_SIZE / 2 - 4, fy, tileX + TILE_SIZE / 2 - 36, fy + 15, tileX + TILE_SIZE / 2 - 4, fy + 30);
          }
        } else if (tile === 'C') {
          let isTop = (row === 0 || levelMap[row - 1][col] !== 'C');
          let isBottom = (row === levelMap.length - 1 || levelMap[row + 1][col] !== 'C');
          let isLeftEdge = (col === 0 || levelMap[row][col - 1] !== 'C');
          let isRightEdge = (col === levelMap[0].length - 1 || levelMap[row][col + 1] !== 'C');

          // 找出同一列連續 'C' 的左右邊界，僅在整座城堡「最底層 (isBottom)」的水平正中央畫唯一一扇大拱門，
          // 徹底避免上下兩層 'C' 各畫一扇門造成一上一下雙拱門重疊
          let leftC = col;
          while (leftC > 0 && levelMap[row][leftC - 1] === 'C') leftC--;
          let rightC = col;
          while (rightC + 1 < levelMap[0].length && levelMap[row][rightC + 1] === 'C') rightC++;
          let castleWidth = rightC - leftC + 1;
          let centerDoorCol = Math.floor((leftC + rightC) / 2);
          let isCenterDoor = (isBottom && !isTop && castleWidth >= 3 && col === centerDoorCol);

          let isW2 = (currentWorld === 2);
          let isSecretCastle = (isW2 && typeof is2_1SubSecret !== "undefined" && is2_1SubSecret);

          if (isTop) {
            let tex = !isW2
              ? textures["CASTLE_TOP"]
              : (isSecretCastle
                  ? (textures["CASTLE_SLATE_TOP"] || textures["CASTLE_TOP"])
                  : (textures["CASTLE_SAND_TOP"] || textures["CASTLE_TOP"]));
            image(tex, tileX, tileY);
          } else if (isCenterDoor) {
            let tex = !isW2
              ? textures["CASTLE_DOOR"]
              : (isSecretCastle
                  ? (textures["CASTLE_SLATE_DOOR"] || textures["CASTLE_DOOR"])
                  : (textures["CASTLE_SAND_DOOR"] || textures["CASTLE_DOOR"]));
            image(tex, tileX, tileY);
          } else {
            let tex = !isW2
              ? textures["CASTLE_WALL"]
              : (isSecretCastle
                  ? (textures["CASTLE_SLATE_WALL"] || textures["CASTLE_WALL"])
                  : (textures["CASTLE_SAND_WALL"] || textures["CASTLE_WALL"]));
            image(tex, tileX, tileY);
            if (!isBottom && (isLeftEdge || isRightEdge)) {
              fill(isSecretCastle ? "#112A38" : (isW2 ? "#2B190E" : "#1A0505"));
              rect(tileX + 13, tileY + 10, 14, 20, 7, 7, 0, 0);
            }
          }
        }
      }
    }
  }

  let startC = max(0, floor(cameraX / TILE_SIZE) - 2);
  let endC = min(levelMap[0].length - 1, ceil((cameraX + viewWorldW) / TILE_SIZE) + 2);

  noStroke();
  for (let col = startC; col <= endC; col++) {
    for (let row = 0; row < levelMap.length; row++) {
      if (levelMap[row][col] !== 'Q') continue;

      let tileX = col * TILE_SIZE;
      let tileY = row * TILE_SIZE;
      let isTopSand = (row === 0 || levelMap[row - 1][col] !== 'Q');

      // 完整填滿該格流沙，不拉斜坡、不留邊緣縫隙
      fill("#D4A373");
      rect(tileX, tileY, TILE_SIZE + 0.5, TILE_SIZE + 0.5);

      // 若是流沙最上層表面，畫一條柔和的沙丘波浪頂緣
      if (isTopSand) {
        fill("#E6CCB2");
        beginShape();
        vertex(tileX, tileY + 6);
        for (let s = 0; s <= 8; s++) {
          let t = s / 8;
          let sx = tileX + t * TILE_SIZE;
          let waveY = sin(frameCount * 0.08 + (col + t) * 1.4) * 2.5;
          vertex(sx, tileY + waveY);
        }
        vertex(tileX + TILE_SIZE, tileY + 6);
        endShape(CLOSE);
      }

      // 流沙內部流動波紋
      fill(250, 237, 205, 165);
      let wave = sin(frameCount * 0.09 + col * 0.7 + row * 0.5) * 3;
      ellipse(tileX + 20 + wave, tileY + 14, 14, 4);
      ellipse(tileX + 20 - wave, tileY + 30, 12, 3.5);
    }
  }

  pop();
}

// 取得前景假牆磚 ('X') 對應的關卡偽裝貼圖
function getSecretWallBaseTexture() {
  if (currentWorld === 2) return null;
  let isUnderground = (currentLevel === 2 && !is1_2Intro);
  if (currentLevel === 4) return textures["G_CASTLE"];
  if (currentLevel === 3) return textures["G_SKY"];
  if (isUnderground) return textures["G_UNDER"];
  return textures["G_DAY"];
}

// 同步第三層（密室背景內牆圖層 secretBgMap）：
// 凡第一層 secretWallMap 放置了 'X'，就自動在第三層對應座標生成無碰撞背景內牆 'W'
function syncSecretBgMap() {
  if (typeof secretWallMap === "undefined" || !Array.isArray(secretWallMap) || secretWallMap.length === 0) {
    secretBgMap = [];
    return;
  }
  let numRows = secretWallMap.length;
  if (!Array.isArray(secretBgMap) || secretBgMap.length !== numRows) {
    secretBgMap = new Array(numRows);
  }
  for (let r = 0; r < numRows; r++) {
    let rowStr = secretWallMap[r] || "";
    let bgRow = "";
    for (let c = 0; c < rowStr.length; c++) {
      bgRow += (rowStr[c] === 'X') ? 'W' : ' ';
    }
    secretBgMap[r] = bgRow;
  }
}

// 繪製第三層：密室背景內牆層（純無草皮的深色土壁／石壁材質，墊在玩家與互動方塊後方，無任何碰撞）
function drawSecretBgLayer() {
  if (typeof secretWallMap === "undefined" || !secretWallMap || secretWallMap.length === 0) return;

  let startC = Math.max(0, Math.floor(cameraX / TILE_SIZE) - 2);
  let endC = Math.min((secretWallMap[0] ? secretWallMap[0].length : 0) - 1, Math.ceil((cameraX + width) / TILE_SIZE) + 2);

  push();
  noStroke();
  for (let r = 0; r < secretWallMap.length; r++) {
    let rowStr = secretWallMap[r];
    if (!rowStr) continue;
    for (let c = startC; c <= endC; c++) {
      if (rowStr[c] !== 'X') continue;
      let bx = c * TILE_SIZE;
      let by = r * TILE_SIZE;

      if (typeof currentWorld !== "undefined" && currentWorld === 2) {
        // 第二大關（沙漠／神殿／礦坑）：暗色砂岩岩壁與風化層理
        let isMine = (typeof currentTheme !== "undefined" && currentTheme === "dark_mine");
        fill(isMine ? "#262322" : "#7F5838");
        rect(bx, by, TILE_SIZE + 0.5, TILE_SIZE + 0.5);
        fill(isMine ? "#1A1817" : "#634127");
        rect(bx + 5, by + 10, 14, 5, 2);
        rect(bx + 21, by + 26, 12, 5, 2);
        stroke(isMine ? "rgba(255,255,255,0.06)" : "rgba(58, 34, 16, 0.45)");
        strokeWeight(1.2);
        noFill();
        rect(bx + 0.5, by + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
        noStroke();
      } else {
        // 第一大關：暗色地下磚牆
        fill("#4A2C18");
        rect(bx, by, TILE_SIZE + 0.5, TILE_SIZE + 0.5);
        stroke("#361E0F");
        strokeWeight(1.5);
        line(bx, by + TILE_SIZE * 0.5, bx + TILE_SIZE, by + TILE_SIZE * 0.5);
        line(bx + TILE_SIZE * 0.5, by, bx + TILE_SIZE * 0.5, by + TILE_SIZE * 0.5);
        line(bx + TILE_SIZE * 0.25, by + TILE_SIZE * 0.5, bx + TILE_SIZE * 0.25, by + TILE_SIZE);
        line(bx + TILE_SIZE * 0.75, by + TILE_SIZE * 0.5, bx + TILE_SIZE * 0.75, by + TILE_SIZE);
        noStroke();
      }
    }
  }
  pop();
}

// 判斷底層地形方塊是否屬於「實心方塊」
function isSolidTileForSecretEdge(tile) {
  if (!tile || tile === ' ' || tile === 'X' || tile === 'Z') return false;
  return (
    tile !== 'I' &&
    tile !== 'A' &&
    tile !== 'L' &&
    tile !== 'F' &&
    tile !== '|' &&
    tile !== 'C' &&
    tile !== 'O' &&
    tile !== 'Q' &&
    tile !== 'V' &&
    tile !== 'K' &&
    tile !== 'R' &&
    tile !== 'r' &&
    !(currentWorld === 2 && tile === 'H')
  );
}

// 繪製第一層（最前景可穿越假牆圖層 'X'）：
function drawSecretWallLayer(viewWorldW = width, viewWorldH = height) {
  if (typeof secretWallMap === "undefined" || !Array.isArray(secretWallMap) || secretWallMap.length === 0) {
    secretWallRevealRadius = 0;
    return;
  }

  let camY = (typeof cameraY === "number") ? cameraY : 0;
  let numRows = secretWallMap.length;
  let numCols = secretWallMap[0] ? secretWallMap[0].length : 0;
  let startC = max(0, floor(cameraX / TILE_SIZE) - 2);
  let endC = min(numCols - 1, ceil((cameraX + viewWorldW) / TILE_SIZE) + 2);
  if (endC < startC) return;

  const isSecretAt = (rr, cc) => {
    return rr >= 0 && rr < numRows &&
           secretWallMap[rr] && cc >= 0 && cc < secretWallMap[rr].length &&
           secretWallMap[rr][cc] === 'X';
  };

  const isBlockedOrConnectedAt = (rr, cc) => {
    if (rr < 0 || rr >= numRows || cc < 0 || cc >= numCols) return true;
    if (isSecretAt(rr, cc)) return true;
    let baseTile = (levelMap[rr] && levelMap[rr][cc]) ? levelMap[rr][cc] : ' ';
    return isSolidTileForSecretEdge(baseTile);
  };

  let visibleTiles = [];
  for (let r = 0; r < numRows; r++) {
    for (let c = startC; c <= endC; c++) {
      if (isSecretAt(r, c)) {
        visibleTiles.push({ r: r, c: c });
      }
    }
  }
  if (visibleTiles.length === 0) {
    secretWallRevealRadius = 0;
    return;
  }

  // 檢查玩家是否進入 'X' 區域
  let isPlayerInsideSecretWall = false;
  if (
    typeof characterX === "number" &&
    typeof characterY === "number" &&
    !hideCharacter &&
    gameState !== "DEVICE_SELECT" &&
    gameState !== "WORLD_MAP"
  ) {
    let isBig = (typeof powerLevel !== "undefined" && powerLevel >= 2);
    let hbW = isBig ? BIG_HITBOX_W : BASE_HITBOX_W;
    let hbH = (typeof prevHitboxH === "number" && prevHitboxH > 0) ? prevHitboxH : (isBig ? BIG_HITBOX_H : BASE_HITBOX_H);
    let pStartCol = floor((characterX - hbW / 2 + 2) / TILE_SIZE);
    let pEndCol   = floor((characterX + hbW / 2 - 2) / TILE_SIZE);
    let pStartRow = floor((characterY - hbH / 2 + 2) / TILE_SIZE);
    let pEndRow   = floor((characterY + hbH / 2 - 2) / TILE_SIZE);

    for (let pr = pStartRow; pr <= pEndRow; pr++) {
      for (let pc = pStartCol; pc <= pEndCol; pc++) {
        if (isSecretAt(pr, pc)) {
          isPlayerInsideSecretWall = true;
          break;
        }
      }
      if (isPlayerInsideSecretWall) break;
    }
  }

  let maxRevealRadius = 6 * TILE_SIZE;
  let targetRadius = isPlayerInsideSecretWall ? maxRevealRadius : 0;
  let easing = isPlayerInsideSecretWall ? 0.16 : 0.22;
  secretWallRevealRadius = lerp(secretWallRevealRadius, targetRadius, easing);
  if (abs(secretWallRevealRadius - targetRadius) < 0.8) {
    secretWallRevealRadius = targetRadius;
  }

  let bufW = max(1, ceil(viewWorldW));
  let bufH = max(1, ceil(viewWorldH));
  if (!secretWallBuffer || secretWallBuffer.width !== bufW || secretWallBuffer.height !== bufH) {
    secretWallBuffer = createGraphics(bufW, bufH);
  }

  secretWallBuffer.clear();
  secretWallBuffer.push();
  secretWallBuffer.imageMode(CORNER);

  let baseTex = getSecretWallBaseTexture();

  for (let t of visibleTiles) {
    let drawX = t.c * TILE_SIZE - cameraX;
    let drawY = t.r * TILE_SIZE - camY;
    let hasCoverAbove = isBlockedOrConnectedAt(t.r - 1, t.c);

    if (currentWorld === 2) {
      drawWorld2SandstoneTile(secretWallBuffer, t.c, t.r, drawX, drawY, hasCoverAbove, false);
    } else if (baseTex) {
      if (hasCoverAbove && currentLevel !== 4) {
        drawDirtTileWithoutGrass(baseTex, drawX, drawY, secretWallBuffer);
      } else {
        secretWallBuffer.image(baseTex, drawX, drawY);
      }
    } else {
      secretWallBuffer.noStroke();
      secretWallBuffer.fill("#7F5539");
      secretWallBuffer.rect(drawX, drawY, TILE_SIZE, TILE_SIZE);
    }

    // 假牆視覺暗示（Visual Tell）：本體與一般地面零色差，僅在入口邊緣顯示裂縫與動態落沙
    secretWallBuffer.push();
    secretWallBuffer.noStroke();

    let leftOpen  = !isBlockedOrConnectedAt(t.r, t.c - 1);
    let rightOpen = !isBlockedOrConnectedAt(t.r, t.c + 1);
    let topOpen   = !isBlockedOrConnectedAt(t.r - 1, t.c);
    let botOpen   = !isBlockedOrConnectedAt(t.r + 1, t.c);

    // 2. 入口交界處的內凹陰影與深色鋸齒裂縫
    let crackColor = (currentWorld === 2) ? "rgba(58, 30, 10, 0.88)" : "rgba(15, 10, 8, 0.88)";
    let edgeShadow = (currentWorld === 2) ? "rgba(65, 35, 12, 0.36)" : "rgba(10, 8, 6, 0.36)";

    if (leftOpen) {
      secretWallBuffer.noStroke();
      secretWallBuffer.fill(edgeShadow);
      secretWallBuffer.rect(drawX, drawY, 8, TILE_SIZE);

      secretWallBuffer.stroke(crackColor);
      secretWallBuffer.strokeWeight(2.6);
      secretWallBuffer.noFill();
      secretWallBuffer.beginShape();
      secretWallBuffer.vertex(drawX + 1, drawY + 2);
      secretWallBuffer.vertex(drawX + 6, drawY + 13);
      secretWallBuffer.vertex(drawX + 2, drawY + 25);
      secretWallBuffer.vertex(drawX + 5, drawY + TILE_SIZE - 2);
      secretWallBuffer.endShape();

      let leftTile = (levelMap[t.r] && t.c > 0) ? levelMap[t.r][t.c - 1] : ' ';
      if (leftTile === 'Q') {
        secretWallBuffer.noStroke();
        secretWallBuffer.fill("rgba(230, 204, 178, 0.72)");
        secretWallBuffer.ellipse(drawX + 6, drawY + 14, 12, 4);
        secretWallBuffer.ellipse(drawX + 8, drawY + 28, 15, 4.5);
      }
    }

    if (rightOpen) {
      secretWallBuffer.noStroke();
      secretWallBuffer.fill(edgeShadow);
      secretWallBuffer.rect(drawX + TILE_SIZE - 8, drawY, 8, TILE_SIZE);

      secretWallBuffer.stroke(crackColor);
      secretWallBuffer.strokeWeight(2.6);
      secretWallBuffer.noFill();
      secretWallBuffer.beginShape();
      secretWallBuffer.vertex(drawX + TILE_SIZE - 1, drawY + 3);
      secretWallBuffer.vertex(drawX + TILE_SIZE - 6, drawY + 16);
      secretWallBuffer.vertex(drawX + TILE_SIZE - 2, drawY + 28);
      secretWallBuffer.vertex(drawX + TILE_SIZE - 5, drawY + TILE_SIZE - 3);
      secretWallBuffer.endShape();
    }

    if (topOpen) {
      secretWallBuffer.noStroke();
      secretWallBuffer.fill(edgeShadow);
      secretWallBuffer.rect(drawX, drawY, TILE_SIZE, 9);

      secretWallBuffer.stroke(crackColor);
      secretWallBuffer.strokeWeight(2.4);
      secretWallBuffer.noFill();
      secretWallBuffer.beginShape();
      secretWallBuffer.vertex(drawX + 3, drawY + 6);
      secretWallBuffer.vertex(drawX + 14, drawY + 9);
      secretWallBuffer.vertex(drawX + 26, drawY + 7);
      secretWallBuffer.vertex(drawX + TILE_SIZE - 3, drawY + 9);
      secretWallBuffer.endShape();
    }

    if (botOpen) {
      secretWallBuffer.stroke(crackColor);
      secretWallBuffer.strokeWeight(2.4);
      secretWallBuffer.line(drawX + 6, drawY + TILE_SIZE - 3, drawX + 20, drawY + TILE_SIZE - 6);
      secretWallBuffer.line(drawX + 20, drawY + TILE_SIZE - 6, drawX + 34, drawY + TILE_SIZE - 3);
    }

    // 3. 動態落沙／落塵微粒（在入口邊緣持續往下飄落，吸引玩家注意力）
    if (leftOpen || rightOpen || topOpen || botOpen) {
      secretWallBuffer.noStroke();
      secretWallBuffer.fill(currentWorld === 2 ? "rgba(243, 213, 165, 0.85)" : "rgba(180, 160, 140, 0.8)");
      let cycle = (frameCount * 0.65 + t.c * 11 + t.r * 7) % TILE_SIZE;
      let px = leftOpen ? drawX + 4 : (rightOpen ? drawX + TILE_SIZE - 4 : drawX + 12 + ((t.c * 13) % 16));
      let py = drawY + cycle;
      secretWallBuffer.ellipse(px, py, 3, 3);
      secretWallBuffer.ellipse(px + 5, drawY + ((cycle + 18) % TILE_SIZE), 2.5, 2.5);
    }

    secretWallBuffer.pop();
  }

  if (secretWallRevealRadius > 0.5) {
    let bufCtx = secretWallBuffer.drawingContext;
    bufCtx.save();
    bufCtx.globalCompositeOperation = "destination-out";
    secretWallBuffer.noStroke();
    secretWallBuffer.fill(0, 0, 0, 255);
    secretWallBuffer.ellipse(
      characterX - cameraX,
      characterY - camY,
      secretWallRevealRadius * 2,
      secretWallRevealRadius * 2
    );
    bufCtx.restore();
  }
  secretWallBuffer.pop();

  push();
  imageMode(CORNER);
  image(secretWallBuffer, cameraX, camY);

  if (secretWallRevealRadius > 0.5) {
    let shadowAlpha = map(secretWallRevealRadius, 0, maxRevealRadius, 0, 92, true);
    let ctx = drawingContext;
    ctx.save();
    ctx.beginPath();
    for (let t of visibleTiles) {
      ctx.rect(t.c * TILE_SIZE, t.r * TILE_SIZE, TILE_SIZE, TILE_SIZE);
    }
    ctx.clip();

    noStroke();
    fill(10, 12, 22, shadowAlpha);
    ellipse(characterX, characterY, secretWallRevealRadius * 2, secretWallRevealRadius * 2);
    ctx.restore();
  }

  pop();
}

function checkCollision(cx, cy, cw, ch) {
  let left = cx - cw / 2;
  let right = cx + cw / 2;
  let top = cy - ch / 2;
  let bottom = cy + ch / 2; 

  let startCol = floor(left / TILE_SIZE);
  let endCol = floor(right / TILE_SIZE);
  let startRow = floor(top / TILE_SIZE);
  let endRow = floor(bottom / TILE_SIZE);

  for (let r = startRow; r <= endRow; r++) {
    for (let c = startCol; c <= endCol; c++) {
      if (r >= 0 && r < levelMap.length && c >= 0 && c < levelMap[0].length) {
        let tile = levelMap[r][c];
        if (tile !== ' ' && tile !== 'X' && tile !== 'Z' && tile !== 'I' && tile !== 'A' && tile !== 'L' && tile !== 'F' && tile !== '|' && tile !== 'C' && tile !== 'O'  && tile !== 'Q' && tile !== 'V' && tile !== 'K' && tile !== 'R' && tile !== 'r' && !(currentWorld === 2 && tile === 'H') && !(tile === 'J' && !(typeof isMiniBossDoorClosedAt === "function" && isMiniBossDoorClosedAt(c, r)))) { 
          return true; 
        }
      }
    }
  }
  return false;
}

// =====================================================================
// 星星大金幣系統（2x2 佔用格，地圖字元 'Z' 為左上角基準格）
// 支援「主地圖＋所有子密室」共用同一關卡進度與本局跨區狀態同步
// =====================================================================
if (typeof collectedStarCoins === "undefined") window.collectedStarCoins = {};
if (typeof levelStarCoins === "undefined") window.levelStarCoins = [];
// 記錄本局（尚未進城堡前）在主地圖與各密室之間已吃到的星星金幣全域編號
if (typeof runCollectedStarCoinIndices === "undefined") window.runCollectedStarCoinIndices = {};
let _lastScannedLevelMapRef = null;
let _lastScannedStageKey = "";
let _lastScannedRoomKey = "";

// 統一關卡 Key（主地圖與密室共用，例如 "2-1"）
function getCurrentStarCoinStageKey() {
  let w = (typeof currentWorld !== "undefined") ? currentWorld : 1;
  let l = (typeof currentLevel !== "undefined") ? currentLevel : 1;
  return `${w}-${l}`;
}

// 取得目前所在的子區域識別（主地圖為 "main"，2-1 密室為 "sub"，日後擴充其他密室也自動區分）
function getCurrentStarCoinRoomKey() {
  if (typeof is2_1SubSecret !== "undefined" && is2_1SubSecret) return "sub";
  if (typeof window !== "undefined" && window.currentSubSecretId) return String(window.currentSubSecretId);
  return "main";
}

// 計算某張地圖字串陣列裡包含幾顆 'Z'
function countStarCoinsInMapStrings(mapRows) {
  if (!Array.isArray(mapRows)) return 0;
  let count = 0;
  for (let r = 0; r < mapRows.length; r++) {
    let row = mapRows[r];
    if (!row) continue;
    for (let c = 0; c < row.length; c++) {
      if (row[c] === 'Z') count++;
    }
  }
  return count;
}

// 取得本關「主地圖 + 所有密室」的總大金幣數量與目前房間的起始編號偏移量
function getStageStarCoinLayoutInfo() {
  let w = (typeof currentWorld !== "undefined") ? currentWorld : 1;
  let l = (typeof currentLevel !== "undefined") ? currentLevel : 1;
  let roomKey = getCurrentStarCoinRoomKey();
  let baseIndex = 0;
  let totalCoins = 0;

  if (w === 2 && typeof buildWorld2Level === "function") {
    let lvlData = buildWorld2Level(l);
    if (lvlData) {
      let mainCount = countStarCoinsInMapStrings(lvlData.mapStrings);
      totalCoins += mainCount;

      if (roomKey !== "main") {
        baseIndex += mainCount;
      }

      // 支援單一 subSecret 或未來擴充的多密室陣列 subSecrets
      if (lvlData.subSecret && Array.isArray(lvlData.subSecret.mapStrings)) {
        let subCount = countStarCoinsInMapStrings(lvlData.subSecret.mapStrings);
        totalCoins += subCount;
      }
      if (Array.isArray(lvlData.subSecrets)) {
        for (let s = 0; s < lvlData.subSecrets.length; s++) {
          let subItem = lvlData.subSecrets[s];
          let subId = subItem.id || `sub_${s + 1}`;
          if (roomKey !== "main" && roomKey !== subId) {
            baseIndex += countStarCoinsInMapStrings(subItem.mapStrings);
          }
          totalCoins += countStarCoinsInMapStrings(subItem.mapStrings);
        }
      }
    }
  }

  return { baseIndex, totalCoins };
}

// 重置本局尚未結算的星星金幣暫存（在新開始關卡或死亡重來時自動對齊）
function resetRunStarCoinCache(stageKey) {
  if (!stageKey) stageKey = getCurrentStarCoinStageKey();
  runCollectedStarCoinIndices[stageKey] = {};
}

function syncStarCoinsFromLevelMap() {
  if (typeof levelMap === "undefined" || !Array.isArray(levelMap) || levelMap.length === 0) return;
  let stageKey = getCurrentStarCoinStageKey();
  let roomKey = getCurrentStarCoinRoomKey();

  // 若切換到不同大關（例如從 1-1 進到 2-1），重置上一關未通關的本局暫存
  if (_lastScannedStageKey && _lastScannedStageKey !== stageKey) {
    resetRunStarCoinCache(stageKey);
  }

  if (_lastScannedLevelMapRef === levelMap && _lastScannedStageKey === stageKey && _lastScannedRoomKey === roomKey) {
    return;
  }

  _lastScannedLevelMapRef = levelMap;
  _lastScannedStageKey = stageKey;
  _lastScannedRoomKey = roomKey;
  levelStarCoins = [];

  for (let r = 0; r < levelMap.length; r++) {
    let rowStr = levelMap[r];
    if (!rowStr) continue;
    for (let c = 0; c < rowStr.length; c++) {
      if (rowStr[c] === 'Z') {
        levelStarCoins.push({
          x: c * TILE_SIZE,
          y: r * TILE_SIZE,
          w: TILE_SIZE * 2,
          h: TILE_SIZE * 2,
          col: c,
          row: r,
          index: 0,
          collectedThisRun: false,
          wasPreviouslyCollected: false,
          collectTimer: 0,
          spinPhase: c * 0.4,
          particles: []
        });
      }
    }
  }

  levelStarCoins.sort((a, b) => a.col - b.col || a.row - b.row);

  let layoutInfo = getStageStarCoinLayoutInfo();
  let requiredLen = Math.max(layoutInfo.totalCoins, layoutInfo.baseIndex + levelStarCoins.length);

  if (!Array.isArray(collectedStarCoins[stageKey])) {
    collectedStarCoins[stageKey] = new Array(requiredLen).fill(false);
  } else {
    while (collectedStarCoins[stageKey].length < requiredLen) {
      collectedStarCoins[stageKey].push(false);
    }
  }

  if (!runCollectedStarCoinIndices[stageKey]) {
    runCollectedStarCoinIndices[stageKey] = {};
  }

  levelStarCoins.forEach((sc, localIdx) => {
    let globalIdx = layoutInfo.baseIndex + localIdx;
    sc.index = globalIdx;
    sc.wasPreviouslyCollected = Boolean(collectedStarCoins[stageKey][globalIdx]);
    // 同步本局稍早在其他房間（主地圖 <-> 密室）已經吃掉的進度
    sc.collectedThisRun = Boolean(runCollectedStarCoinIndices[stageKey][globalIdx]);
  });
}

function drawFivePointStar(cx, cy, outerR, innerR) {
  beginShape();
  for (let i = 0; i < 10; i++) {
    let angle = -HALF_PI + (i * PI) / 5;
    let rad = (i % 2 === 0) ? outerR : innerR;
    vertex(cx + cos(angle) * rad, cy + sin(angle) * rad);
  }
  endShape(CLOSE);
}

function drawStarCoinGraphic(cx, cy, radius, spinScaleX, isBlueMode) {
  // 新的星火碎片圖（收集過的用藍色版）；照樣左右轉
  if (typeof itemArt !== "undefined" && itemArt.starcoin && itemArt.starcoin.ok) {
    push(); translate(cx, cy); scale(max(0.14, abs(spinScaleX)), 1);
    drawItemArt(isBlueMode && itemArt.starcoin_blue.ok ? "starcoin_blue" : "starcoin", 0, 0, radius * 2.15);
    pop();
    return;
  }
  push();
  translate(cx, cy);
  scale(max(0.14, abs(spinScaleX)), 1);

  let rimDark   = isBlueMode ? color(29, 78, 216)   : color(180, 110, 10);
  let rimLight  = isBlueMode ? color(96, 165, 250)  : color(255, 225, 90);
  let faceOuter = isBlueMode ? color(37, 99, 235)   : color(245, 175, 25);
  let faceInner = isBlueMode ? color(147, 197, 253) : color(255, 238, 120);
  let starFill  = isBlueMode ? color(239, 246, 255) : color(255, 252, 210);
  let starEdge  = isBlueMode ? color(30, 64, 175)   : color(195, 125, 15);

  noStroke();
  fill(rimDark);
  ellipse(0, 2, radius * 2, radius * 2);
  fill(faceOuter);
  ellipse(0, 0, radius * 1.94, radius * 1.94);

  noFill();
  stroke(rimLight);
  strokeWeight(max(1.2, radius * 0.08));
  ellipse(0, 0, radius * 1.72, radius * 1.72);

  fill(faceInner);
  stroke(rimDark);
  strokeWeight(max(1, radius * 0.05));
  ellipse(0, 0, radius * 1.38, radius * 1.38);

  fill(starFill);
  stroke(starEdge);
  strokeWeight(max(0.8, radius * 0.04));
  drawFivePointStar(0, 0, radius * 0.48, radius * 0.21);

  pop();
}

function updateAndDrawStarCoins() {
  syncStarCoinsFromLevelMap();
  if (levelStarCoins.length === 0) return;

  let dt = 1 / 60;
  let stageKey = getCurrentStarCoinStageKey();

  let canCheckPlayer = (
    typeof characterX === "number" &&
    typeof characterY === "number" &&
    !hideCharacter &&
    gameState === "PLAYING"
  );
  let isBig = (typeof powerLevel !== "undefined" && powerLevel >= 2);
  let hbW = isBig ? BIG_HITBOX_W : BASE_HITBOX_W;
  let hbH = (typeof prevHitboxH === "number" && prevHitboxH > 0) ? prevHitboxH : (isBig ? BIG_HITBOX_H : BASE_HITBOX_H);
  let pLeft = characterX - hbW / 2;
  let pRight = characterX + hbW / 2;
  let pTop = characterY - hbH / 2;
  let pBottom = characterY + hbH / 2;

  for (let i = 0; i < levelStarCoins.length; i++) {
    let sc = levelStarCoins[i];

    // 1. 玩家觸碰偵測（同步寫入本局跨區暫存，待正式過關進城堡才鎖定永久紀錄）
    if (!sc.collectedThisRun && canCheckPlayer) {
      let overlap =
        pRight > sc.x + 4 &&
        pLeft < sc.x + sc.w - 4 &&
        pBottom > sc.y + 4 &&
        pTop < sc.y + sc.h - 4;

      if (overlap) {
        sc.collectedThisRun = true;
        sc.collectTimer = 0.25;
        if (!runCollectedStarCoinIndices[stageKey]) runCollectedStarCoinIndices[stageKey] = {};
        runCollectedStarCoinIndices[stageKey][sc.index] = true;

        playSFX("starCoin");
        score += 4000;
        floatingTexts.push({
          text: "+4000",
          x: sc.x + sc.w / 2 - 24,
          y: sc.y,
          vy: -1.6,
          life: 75,
          isOneUp: true
        });

        let cx = sc.x + sc.w / 2;
        let cy = sc.y + sc.h / 2;
        for (let p = 0; p < 12; p++) {
          let ang = (TWO_PI / 12) * p + random(-0.22, 0.22);
          let spd = random(1.8, 4.2);
          sc.particles.push({
            x: cx + cos(ang) * random(6, 18),
            y: cy + sin(ang) * random(6, 18),
            vx: cos(ang) * spd,
            vy: sin(ang) * spd - 0.7,
            size: random(3.5, 6.5),
            life: random(0.28, 0.45),
            maxLife: 0.45
          });
        }
      }
    }

    // 2. 更新並繪製粒子特效
    for (let p = sc.particles.length - 1; p >= 0; p--) {
      let pt = sc.particles[p];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.vy += 0.08;
      pt.life -= dt;
      if (pt.life <= 0) {
        sc.particles.splice(p, 1);
      } else {
        push();
        noStroke();
        let alpha = map(pt.life, 0, pt.maxLife, 0, 255);
        if (sc.wasPreviouslyCollected) {
          fill(147, 197, 253, alpha);
        } else {
          fill(255, 232, 95, alpha);
        }
        drawFivePointStar(pt.x, pt.y, pt.size, pt.size * 0.42);
        pop();
      }
    }

    // 3. 繪製大金幣本體
    if (!sc.collectedThisRun) {
      sc.spinPhase += 0.045;
      let bobY = sin(frameCount * 0.06 + sc.index) * 3.5;
      let cx = sc.x + sc.w / 2;
      let cy = sc.y + sc.h / 2 + bobY;
      drawStarCoinGraphic(cx, cy, 34, cos(sc.spinPhase), sc.wasPreviouslyCollected);
    } else if (sc.collectTimer > 0) {
      sc.collectTimer = max(0, sc.collectTimer - dt);
      let progress = 1 - sc.collectTimer / 0.25;
      sc.spinPhase += 0.045 * 4;
      let liftY = -28 * sin(progress * HALF_PI);
      let cx = sc.x + sc.w / 2;
      let cy = sc.y + sc.h / 2 + liftY;

      push();
      drawingContext.globalAlpha = 1 - progress * 0.85;
      drawStarCoinGraphic(cx, cy, 34 * (1 + progress * 0.12), cos(sc.spinPhase), sc.wasPreviouslyCollected);
      pop();
    }
  }
}

// 過關進城堡時呼叫：正式把本局（主地圖＋所有密室）吃到的星星大金幣寫入永久紀錄
function commitStageStarCoins() {
  let stageKey = getCurrentStarCoinStageKey();
  let runMap = runCollectedStarCoinIndices[stageKey] || {};
  let layoutInfo = getStageStarCoinLayoutInfo();
  let requiredLen = Math.max(layoutInfo.totalCoins, levelStarCoins.length);

  if (!Array.isArray(collectedStarCoins[stageKey])) {
    collectedStarCoins[stageKey] = new Array(requiredLen).fill(false);
  } else {
    while (collectedStarCoins[stageKey].length < requiredLen) {
      collectedStarCoins[stageKey].push(false);
    }
  }

  for (let idxStr of Object.keys(runMap)) {
    let idx = Number(idxStr);
    if (runMap[idx]) {
      collectedStarCoins[stageKey][idx] = true;
    }
  }
  for (let i = 0; i < levelStarCoins.length; i++) {
    if (levelStarCoins[i].collectedThisRun) {
      collectedStarCoins[stageKey][levelStarCoins[i].index] = true;
    }
  }
  resetRunStarCoinCache(stageKey);
}
