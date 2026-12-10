// =====================================================================
// entities.js — 敵人、道具、金幣、浮動文字的生成/更新/繪製。
// =====================================================================

function checkOneWayPlatformLandingForEnemy(en, prevBottom) {
  if (typeof oneWayPlatforms === "undefined" || !Array.isArray(oneWayPlatforms)) return false;
  let currBottom = en.y + en.h / 2;
  let halfW = en.w / 2 - 2;
  for (let plat of oneWayPlatforms) {
    if (en.x + halfW > plat.x && en.x - halfW < plat.x + plat.w) {
      if (prevBottom <= plat.y + 6 && currBottom >= plat.y) {
        en.y = plat.y - en.h / 2;
        en.vy = 0;
        return true;
      }
    }
  }
  return false;
}

// 連續擊倒獎勵表：第 1~7 隻依序給予 200 ~ 8000 分，第 8 隻起（含之後每一隻）直接獎勵 1UP（無 10000 分）
const COMBO_SCORE_STEPS = [200, 400, 800, 1000, 2000, 4000, 8000];
let airStompCombo = 0; // 空中連續踩踏擊倒數（雙腳落地時歸零；踢龜殼不算）
let starKillCombo = 0; // 無敵星星期間連續撞飛擊倒數（星星結束或新吃星星時歸零）

function awardComboKill(comboCount, x, y, sfxName = "kick") {
  if (comboCount <= COMBO_SCORE_STEPS.length) {
    let pts = COMBO_SCORE_STEPS[comboCount - 1];
    score += pts;
    if (sfxName) playSFX(sfxName);
    floatingTexts.push({
      text: "+" + pts,
      x: x,
      y: y - 20,
      vy: -1.5,
      life: 48
    });
  } else {
    triggerOneUp(x, y);
  }
}

// 命數上限 99；金幣每 100 枚換 1 命（總製作人 12/6）
const LIVES_MAX = 99;
const COINS_PER_LIFE = 100;
function addLives(n) {
  lives = min(LIVES_MAX, lives + n);
}

function triggerOneUp(x, y) {
  addLives(1);
  playSFX("1up");
  floatingTexts.push({
    text: "1UP",
    x: x - 18,
    y: y - 20,
    vy: -1.8,
    life: 95,
    isOneUp: true
  });
}

function addCoinAndScore(cx, cy) {
  score += 100;
  coinCount++;
  playSFX("coin");
  coins.push({
    x: cx,
    y: cy,
    vy: -8,
    life: 20
  });
  if (coinCount >= COINS_PER_LIFE) {
    coinCount -= COINS_PER_LIFE;
    triggerOneUp(characterX, characterY - 30);
  }
}

function spawnLevelEnemies(lvl) {
  enemies = [];
  airStompCombo = 0;
  starKillCombo = 0;
  const createEnemy = (type, col, row) => {
    let h = type === "goomba" ? 30 : 38;
    return {
      type: type,
      x: col * TILE_SIZE + 20,
      y: row * TILE_SIZE - h / 2 - 12,
      baseY: row * TILE_SIZE - h / 2 - 24,
      w: 30,
      h: h,
      vx: -1.4,
      vy: 0,
      shellMoving: false,
      shellKillCombo: 0,
      dead: false,
      flyPhase: random(TWO_PI),
      stunTimer: 0,
      isChronoStun: false,
      knockbackX: 0
    };
  };

  let wNum = (typeof currentWorld !== "undefined") ? currentWorld : 1;
  let stageKey = wNum + "-" + lvl;

  // 優先讀取 LEVEL_ENEMIES 中對應關卡（例如 "1-1"、"2-1"）的編輯器匯出敵人陣列
  if (typeof LEVEL_ENEMIES !== "undefined" && Array.isArray(LEVEL_ENEMIES[stageKey])) {
    for (let item of LEVEL_ENEMIES[stageKey]) {
      let c = (item.col !== undefined) ? item.col : item.x;
      let r = (item.row !== undefined) ? item.row : item.y;
      if (item.type && c !== undefined && r !== undefined) {
        enemies.push(createEnemy(item.type, c, r));
      }
    }
    return;
  }

  // 若該關卡尚未設定 LEVEL_ENEMIES，則退回內建預設配置
  if (lvl === 1) {
    enemies.push(createEnemy("goomba", 22, 13));
    enemies.push(createEnemy("goomba", 42, 13));
    enemies.push(createEnemy("koopa", 56, 13));
    enemies.push(createEnemy("goomba", 82, 13));
    enemies.push(createEnemy("goomba", 85, 13));
    enemies.push(createEnemy("koopa", 118, 13));
    enemies.push(createEnemy("goomba", 142, 13));
  } else if (lvl === 2) {
    enemies.push(createEnemy("goomba", 18, 13));
    enemies.push(createEnemy("koopa", 36, 13));
    enemies.push(createEnemy("goomba", 62, 13));
    enemies.push(createEnemy("goomba", 92, 13));
    enemies.push(createEnemy("koopa", 125, 13));
  } else if (lvl === 3) {
    enemies.push(createEnemy("parakoopa", 32, 8));
    enemies.push(createEnemy("goomba", 56, 8));
    enemies.push(createEnemy("parakoopa", 72, 7));
    enemies.push(createEnemy("parakoopa", 112, 7));
    enemies.push(createEnemy("koopa", 155, 13));
  } else if (lvl === 4) {
    enemies.push(createEnemy("goomba", 33, 13));
    enemies.push(createEnemy("koopa", 64, 13));
    enemies.push(createEnemy("goomba", 142, 13));
  }
}

// 遊戲目前支援的敵人種類（shell 是踩龜後變成的狀態）。
// 編輯器可以先放之後才會實作的新敵人（例如 skeleton），遊戲遇到不認得的種類會直接移除，
// 避免變成「看不見但會碰撞」的敵人。新增敵人時記得把名稱加進這個清單。
const SUPPORTED_ENEMY_TYPES = ["goomba", "koopa", "parakoopa", "shell", "skeleton", "lavajumper", "obsidianknight", "mimiccactus", "bombbeetle"];
let warnedUnsupportedEnemyTypes = {};

function isSupportedEnemyType(type) {
  return SUPPORTED_ENEMY_TYPES.includes(type);
}

// 先完整移除所有尚未支援的敵人，再進行任何更新或碰撞（包含龜殼滑行時對整個 enemies 陣列的內層掃描）
function pruneUnsupportedEnemies() {
  for (let i = enemies.length - 1; i >= 0; i--) {
    let type = enemies[i].type;
    // 黑曜石騎士的實作在 miniboss_knight.js；更新或繪圖函式任一個不存在時視同不支援，整隻移除（不留看不見但會碰撞的騎士）
    let knightMissing = (type === "obsidianknight" && (typeof updateObsidianKnight !== "function" || typeof drawObsidianKnight !== "function"));
    if (isSupportedEnemyType(type) && !knightMissing) continue;
    if (!warnedUnsupportedEnemyTypes[type]) {
      warnedUnsupportedEnemyTypes[type] = true;
      console.warn(knightMissing
        ? `[敵人] 找不到 miniboss_knight.js，此關卡中的黑曜石騎士先不出現。`
        : `[敵人] 遊戲尚未支援「${type}」，此關卡中的這種敵人先不出現。`);
    }
    enemies.splice(i, 1);
  }
}

// =====================================================================
// 第 5b 步：骷髏守衛 skeleton、熔岩跳跳怪 lavajumper（總製作人 12/4 規格）
//   骷髏守衛：地面巡邏。被踩、仙人掌（飛針／蹲下護罩）、龜殼、時光震波踹擊 → 散成骨頭堆，
//            幾秒後自己組回來；骨頭堆碰到不會受傷。火球與一般攻擊無效。只有星耀護符能打倒。
//   熔岩跳跳怪：藏在岩漿裡定時跳起再落回，不能踩（踩到會受傷）。火球、飛針、龜殼都無效。
//            只有星耀護符能打倒。時光領域緩速、時光震波定身照常（原本功能）。
// =====================================================================
const SKELETON_REASSEMBLE_MS = 4000;    // 散成骨頭堆後多久組回來
const SKELETON_SHAKE_MS = 1000;         // 組回來前抖動提醒的時間
const LAVA_JUMPER_WAIT_MS = 2200;       // 落回岩漿後等待多久再跳
const LAVA_JUMPER_WARN_MS = 600;        // 起跳前冒泡提醒的時間
const LAVA_JUMPER_JUMP_TILES = 4.5;     // 跳躍高度（格）
const LAVA_JUMPER_GRAVITY = 0.45;

// 攻擊來源對各敵人的效果："kill" 擊倒、"scatter" 散成骨頭堆、"immune" 無效
//   來源：stomp 踩、fireball 火球、attack 一般攻擊、needle 仙人掌飛針、thorn 仙人掌蹲下護罩、
//         shell 龜殼、star 星耀護符、chronoKick 時光領域內踹擊
// 骷髏守衛會被打散的來源（白名單）：未列入的來源一律無效，避免日後新增攻擊時意外打散骷髏
const SKELETON_SCATTER_SOURCES = ["stomp", "needle", "thorn", "shell", "chronoKick"];

function getEnemyHitResponse(en, source) {
  // 黑曜石騎士：所有攻擊判定都無效（被踩與星耀護符由 miniboss_knight.js 自己處理）
  if (en.type === "obsidianknight") return "immune";
  if (source === "star") return "kill";
  if (en.type === "skeleton") {
    if (en.scattered) return "immune";
    return SKELETON_SCATTER_SOURCES.includes(source) ? "scatter" : "immune";
  }
  if (en.type === "lavajumper") return "immune";
  if (en.type === "mimiccactus") return MIMIC_HIT_SOURCES.includes(source) ? "kill" : "immune";
  if (en.type === "bombbeetle") return BOMB_HIT_SOURCES.includes(source) ? "kill" : "immune";      // 炸彈甲蟲：打中就原地爆炸（bomb_beetle.js）   // 擬態仙人掌：火球、飛針、星星（mimic_cactus.js）
  return "kill";
}

// 可以被火球追蹤、被各種攻擊判定掃到的敵人（骨頭堆、潛在岩漿裡的跳跳怪、對該攻擊無效的敵人都不算）
function isEnemyHittableBy(en, source) {
  if (en.dead) return false;
  if (en.type === "lavajumper" && en.lavaState === "wait") return false;
  if (en.type === "mimiccactus" && isMimicHidden(en)) return false;   // 偽裝中的擬態仙人掌打不到
  return getEnemyHitResponse(en, source) !== "immune";
}

function scatterSkeleton(en, scoreAdd = 100) {
  en.scattered = true;
  en.reassembleTimer = SKELETON_REASSEMBLE_MS;
  en.stunTimer = 0;
  en.isChronoStun = false;
  en.knockbackX = 0;
  playSFX("brick");
  if (scoreAdd > 0) {
    score += scoreAdd;
    floatingTexts.push({ text: `+${scoreAdd}`, x: en.x, y: en.y - 20, vy: -1.5, life: 45 });
  }
}

// 依來源處理一次命中，回傳實際效果
function applyEnemyHit(en, source, killVy = -7) {
  let r = getEnemyHitResponse(en, source);
  if (r === "kill") { en.dead = true; en.vy = killVy; }
  else if (r === "scatter") scatterSkeleton(en, source === "stomp" ? 0 : 100);
  return r;
}

function initLavaJumper(en) {
  // 所有生成路徑都用 y = row * TILE_SIZE - h / 2 - 12，反推放置格的上緣當作岩漿表面
  en.surfaceY = en.y + en.h / 2 + 12;
  en.w = 30;
  en.h = 30;
  en.vx = 0;
  en.vy = 0;
  en.y = en.surfaceY + en.h / 2 + 6;   // 藏在岩漿裡
  en.lavaState = "wait";
  en.lavaTimer = LAVA_JUMPER_WAIT_MS * 0.4 + random(0, 1500); // 錯開多隻同時起跳
}

function updateLavaJumper(en, timeScale, isMovementLocked) {
  if (en.surfaceY === undefined) initLavaJumper(en);
  if (isMovementLocked) return;   // 時光震波定身：停在原地（空中也會停住）
  let dt = deltaTime * timeScale;
  if (en.lavaState === "wait") {
    en.lavaTimer -= dt;
    if (en.lavaTimer <= 0) {
      en.lavaState = "air";
      // 讓身體中心升到岩漿表面上方 LAVA_JUMPER_JUMP_TILES 格（含起跳前藏在岩漿下的距離，並補償逐幀積分誤差）
      let g = LAVA_JUMPER_GRAVITY;
      let dist = LAVA_JUMPER_JUMP_TILES * TILE_SIZE + en.h / 2 + 6;
      en.vy = -(g / 2 + sqrt(g * g / 4 + 2 * g * dist));
      playSFX("fireball");
    }
    return;
  }
  // 空中：上升再落回（不受地形阻擋）
  en.vy += LAVA_JUMPER_GRAVITY * timeScale;
  en.y += en.vy * timeScale;
  let hiddenY = en.surfaceY + en.h / 2 + 6;
  if (en.vy > 0 && en.y >= hiddenY) {
    en.y = hiddenY;
    en.vy = 0;
    en.lavaState = "wait";
    en.lavaTimer = LAVA_JUMPER_WAIT_MS;
  }
}

function updateEnemies(playerW, playerH, viewWorldW = width) {
  // 玩家雙腳落地時，空中連續踩踏連擊歸零
  if (isOnGround || gameState !== "PLAYING") {
    airStompCombo = 0;
  }
  // 無敵星星結束時，星星連擊歸零
  if (starTimer <= 0) {
    starKillCombo = 0;
  }

  pruneUnsupportedEnemies(); // 必須在主迴圈之前：避免龜殼內層掃描碰到尚未移除的未知敵人
  if (typeof updateMiniBossFx === "function") updateMiniBossFx(playerW, playerH);   // 騎士的尖刺、震波、特大金幣
  if (typeof updateAirshipLevel === "function") updateAirshipLevel();               // 騎士飛船關：打倒騎士後的結尾
  if (typeof updateMimicNeedles === "function") updateMimicNeedles(playerW, playerH); // 擬態仙人掌的追蹤刺針
  bombPlayerW = playerW; bombPlayerH = playerH;                                     // 炸彈甲蟲爆炸範圍判定用的主角碰撞盒

  for (let i = enemies.length - 1; i >= 0; i--) {
    let en = enemies[i];

    // 黑曜石騎士（小魔王）：移動、招式、接觸判定都在 miniboss_knight.js
    if (en.type === "obsidianknight") {
      if (typeof updateObsidianKnight !== "function" || updateObsidianKnight(en, playerW, playerH, viewWorldW)) enemies.splice(i, 1);
      continue;
    }

    // 炸彈甲蟲被火球、飛針、星星打中（en.dead）→ 原地爆炸後移除（bomb_beetle.js）
    if (en.type === "bombbeetle" && en.dead) {
      if (!en.exploded) explodeBombBeetle(en, "hit");
      enemies.splice(i, 1);
      continue;
    }

    if (en.dead) {
      en.vy += gravity * 0.6;
      en.y += en.vy;
      if (en.y > levelMap.length * TILE_SIZE + 100) {
        enemies.splice(i, 1);
      }
      continue;
    }

    if (abs(en.x - characterX) > viewWorldW * 1.15) continue;

    let inChrono = (chronoFieldActive && dist(en.x, en.y, characterX, characterY) < 260);
    let timeScale = inChrono ? 0.25 : 1.0;

    // 處理暈眩倒數與被撞退滑行
    let isStunned = false;
    if (en.stunTimer && en.stunTimer > 0) {
      en.stunTimer -= deltaTime;
      if (en.stunTimer <= 0) {
        en.stunTimer = 0;
        en.isChronoStun = false;
      }
      isStunned = (en.stunTimer > 0);
    } else {
      en.isChronoStun = false;
    }

    // 所有暈眩狀態（含時間震波）均停在原地，且空中敵人會受重力掉落地面
    let isMovementLocked = isStunned;

    if (en.knockbackX && abs(en.knockbackX) > 0.1) {
      en.x += en.knockbackX;
      if (checkCollision(en.x, en.y - 2, en.w, en.h - 4)) {
        en.x -= en.knockbackX;
        en.knockbackX = 0;
      } else {
        en.knockbackX *= 0.84;
      }
    } else {
      en.knockbackX = 0;
    }

    if (en.type === "bombbeetle") {
      if (updateBombBeetle(en, timeScale, isMovementLocked)) { enemies.splice(i, 1); continue; }   // 炸彈甲蟲：撞牆爆炸就移除
    } else if (en.type === "mimiccactus") {
      updateMimicCactus(en, timeScale, isMovementLocked);   // 擬態仙人掌：不移動（mimic_cactus.js）
    } else if (en.type === "lavajumper") {
      updateLavaJumper(en, timeScale, isMovementLocked);
    } else if (en.type === "skeleton" && en.scattered) {
      // 骨頭堆：不做水平移動（保留 vx，組回後依原方向繼續巡邏），倒數組回。
      // 垂直落地與一般地面敵人完全相同（同樣兩段重力步驟、不受時光領域縮放），只有組回計時受時光領域縮放
      en.reassembleTimer -= deltaTime * timeScale;
      let prevBottom = en.y + en.h / 2;
      en.vy += gravity * 0.6;
      en.y += en.vy;
      if (en.vy >= 0 && checkOneWayPlatformLandingForEnemy(en, prevBottom)) {
        // 落在單向平台上
      } else if (checkCollision(en.x, en.y, en.w, en.h) && en.vy >= 0) {
        let guard = 0;
        while (checkCollision(en.x, en.y, en.w, en.h) && guard < 60) { en.y -= 1; guard++; }
        en.vy = 0;
      }
      en.vy += gravity * 0.6;
      en.y += en.vy;
      if (checkCollision(en.x, en.y, en.w, en.h) && en.vy >= 0) {
        let guard = 0;
        while (checkCollision(en.x, en.y, en.w, en.h) && guard < 60) { en.y -= 1; guard++; }
        en.vy = 0;
      }
      if (en.reassembleTimer <= 0) {
        // 主角還站在骨頭堆裡就延後組回（持續抖動），避免一組回就讓主角受傷
        let overlapPlayer = gameState === "PLAYING" &&
          abs(characterX - en.x) < (playerW + en.w - 6) / 2 &&
          abs(characterY - en.y) < (playerH + en.h - 6) / 2;
        if (overlapPlayer) {
          en.reassembleTimer = 1;
        } else {
          en.scattered = false;
          en.reassembleTimer = 0;
          playSFX("stomp");
        }
      }
    } else if (en.type === "parakoopa") {
      if (!isMovementLocked) {
        en.x += en.vx * 0.8 * timeScale;
        if (checkCollision(en.x, en.y, en.w, en.h)) {
          en.x -= en.vx * 0.8 * timeScale;
          en.vx *= -1;
        }

        if (!en.flyDir) en.flyDir = -1;
        let nextY = en.y + en.flyDir * 1.6 * timeScale;
        if (abs(nextY - en.baseY) > 48 || checkCollision(en.x, nextY, en.w, en.h)) {
          en.flyDir *= -1;
        } else {
          en.y = nextY;
        }
      } else {
        // 暈眩時受重力落到地面或單向平台上
        let prevBottom = en.y + en.h / 2;
        en.vy += gravity * 0.6;
        en.y += en.vy;
        if (en.vy >= 0 && checkOneWayPlatformLandingForEnemy(en, prevBottom)) {
          // 已站在單向平台上
        } else if (checkCollision(en.x, en.y, en.w, en.h) && en.vy >= 0) {
          let guard = 0;
          while (checkCollision(en.x, en.y, en.w, en.h) && guard < 60) {
            en.y -= 1;
            guard++;
          }
          en.vy = 0;
        }
      }
    } else {
      if (!isMovementLocked) {
        en.x += en.vx * timeScale;
        if (checkCollision(en.x, en.y - 2, en.w, en.h - 4)) {
          en.x -= en.vx * timeScale;
          en.vx *= -1;
          let nudgeDir = en.vx >= 0 ? 1 : -1;
          let safety = 0;
          while (checkCollision(en.x, en.y - 2, en.w, en.h - 4) && safety < 20) {
            en.x += nudgeDir * 2;
            safety++;
          }
          if (en.type === "shell" && en.shellMoving) {
            playSFX("stomp");
          }
        }
      }

      let prevBottom = en.y + en.h / 2;
      en.vy += gravity * 0.6;
      en.y += en.vy;
      if (en.vy >= 0 && checkOneWayPlatformLandingForEnemy(en, prevBottom)) {
        // 已站在單向平台上
      } else if (checkCollision(en.x, en.y, en.w, en.h)) {
        if (en.vy >= 0) {
          let guard = 0;
          while (checkCollision(en.x, en.y, en.w, en.h) && guard < 60) {
            en.y -= 1;
            guard++;
          }
          en.vy = 0;
        }
      }

      en.vy += gravity * 0.6;
      en.y += en.vy;
      if (checkCollision(en.x, en.y, en.w, en.h)) {
        if (en.vy >= 0) {
          let guard = 0;
          while (checkCollision(en.x, en.y, en.w, en.h) && guard < 60) {
            en.y -= 1;
            guard++;
          }
          en.vy = 0;
        }
      }
    }

    // 龜殼滑行撞擊敵人：依該龜殼本次滑行擊倒數給予 200 -> 400 -> 800 -> 1000 -> 2000 -> 4000 -> 8000 -> 1UP
    // 滑行的晶殼撞到黑曜石騎士的盾：盾上爆火花、晶殼被彈飛消失
    if (en.type === "shell" && en.shellMoving && typeof knightBlocksProjectile === "function" && knightBlocksProjectile(en.x, en.y, en.w / 2, en.h / 2)) {
      en.shellMoving = false;
      en.dead = true;
      en.vy = -6;
      en.vx = 0;
    }
    if (en.type === "shell" && en.shellMoving) {
      for (let j = enemies.length - 1; j >= 0; j--) {
        if (i === j) continue;
        let other = enemies[j];
        if (isEnemyHittableBy(other, "shell") && abs(en.x - other.x) < (en.w + other.w) / 2 && abs(en.y - other.y) < (en.h + other.h) / 2) {
          if (applyEnemyHit(other, "shell") === "kill") {
            en.shellKillCombo = (en.shellKillCombo || 0) + 1;
            awardComboKill(en.shellKillCombo, other.x, other.y, "kick");
          }
        }
      }
    }

    if (en.y > levelMap.length * TILE_SIZE + 100) {
      enemies.splice(i, 1);
      continue;
    }

    // 潛在岩漿裡的跳跳怪不會碰到；骨頭堆碰到不會受傷（只有星耀護符能撞飛）
    if (en.type === "lavajumper" && en.lavaState === "wait") continue;
    if (en.type === "skeleton" && en.scattered && starTimer <= 0) continue;
    if (en.type === "mimiccactus" && isMimicHarmless(en)) continue;   // 擬態仙人掌偽裝中、冒出／縮回途中碰到不會受傷

    let hurtW = (en.type === "parakoopa") ? 18 : (en.w - 6);
    let hurtH = (en.type === "parakoopa") ? 22 : (en.h - 6);

    if (gameState === "PLAYING" &&
        abs(characterX - en.x) < (playerW + hurtW) / 2 &&
        abs(characterY - en.y) < (playerH + hurtH) / 2) {

      let midX = (characterX + en.x) / 2;
      let midY = (characterY + en.y) / 2;
      let midC = floor(midX / TILE_SIZE);
      let midR = floor(midY / TILE_SIZE);
      if (midR >= 0 && midR < levelMap.length && midC >= 0 && midC < levelMap[0].length) {
        let midTile = levelMap[midR][midC];
        if (midTile !== ' ' && midTile !== 'I' && midTile !== 'A' && midTile !== 'L' && midTile !== 'F' && midTile !== '|' && midTile !== 'C' && midTile !== 'O') {
          continue;
        }
      }

      // 無敵星星狀態撞飛敵人：依連續擊倒數量給予 200 -> 400 -> ... -> 8000 -> 1UP
      if (starTimer > 0) {
        en.dead = true;
        en.vy = -8;
        starKillCombo++;
        awardComboKill(starKillCombo, en.x, en.y, "kick");
        continue;
      }

      // 炸彈甲蟲：撞到玩家或被踩都是原地爆炸（範圍內的玩家受傷）
      if (en.type === "bombbeetle") {
        explodeBombBeetle(en, "contact");
        enemies.splice(i, 1);
        if (gameState !== "PLAYING") return;
        continue;
      }

      let playerBottom = characterY + playerH / 2;
      let isStomp = (velocityY > 0 && playerBottom <= en.y + en.h * 0.45) ||
                    (playerBottom <= en.y + 6 && characterY < en.y);
      if (en.type === "lavajumper") isStomp = false;   // 熔岩跳跳怪不能踩

      if (isStomp && en.type === "mimiccactus") {
        // 踩擬態仙人掌：玩家受傷並往上彈（12/7 總製作人與 GPT 確認）
        velocityY = -11;
        isOnGround = false;
        isGliding = false;
        isActionLocked = false;
        isShortJump = false;
        takeDamage();
        return;
      }

      if (isStomp && en.type === "skeleton") {
        // 踩骷髏守衛：彈起，骷髏散成骨頭堆（計入空中連踩分數）
        velocityY = -14;
        isOnGround = false;
        isGliding = false;
        isActionLocked = false;
        isShortJump = false;
        featherFlapsLeft = 2;
        scatterSkeleton(en, 0);
        airStompCombo++;
        awardComboKill(airStompCombo, en.x, en.y, "stomp");
      } else if (isStomp) {
        // 已取消踩怪後人物閃爍（不再設 invincibleTimer = 250），時間領域內亦保持正常踩踏
        velocityY = -14;
        isOnGround = false;
        isGliding = false;
        isActionLocked = false;
        isShortJump = false;
        featherFlapsLeft = 2;

        if (en.type === "goomba") {
          en.dead = true;
          en.vy = -3;
          airStompCombo++;
          awardComboKill(airStompCombo, en.x, en.y, "stomp");
        } else if (en.type === "parakoopa") {
          en.type = "koopa";
          en.vy = 0;
          airStompCombo++;
          awardComboKill(airStompCombo, en.x, en.y, "stomp");
        } else if (en.type === "koopa") {
          en.type = "shell";
          en.y += (en.h - 26) / 2;
          en.h = 26;
          en.vx = 0;
          en.shellMoving = false;
          en.shellKillCombo = 0;
          airStompCombo++;
          awardComboKill(airStompCombo, en.x, en.y, "stomp");
        } else if (en.type === "shell") {
          if (!en.shellMoving) {
            en.shellMoving = true;
            en.shellKillCombo = 0;
            en.vx = (characterX < en.x ? 8 : -8);
            playSFX("kick");
          } else {
            // 踩停滑行中的龜殼：納入 200 -> 400 -> 800 -> ... -> 8000 -> 1UP 連擊算分
            en.shellMoving = false;
            en.shellKillCombo = 0;
            en.vx = 0;
            airStompCombo++;
            awardComboKill(airStompCombo, en.x, en.y, "stomp");
          }
        }
      } else if (powerLevel === 3 && powerType === "cactus" && isCrouching && en.type === "skeleton") {
        // 仙人掌護罩撞骷髏：散成骨頭堆（優先於時光擊飛：時之沙漏定身後換成砂岩棘晶時，仍依骷髏規格散開）
        let pushDir = (en.x >= characterX) ? 1 : -1;
        knockbackVX = -pushDir * 6.5;
        scatterSkeleton(en, 250);
        floatingTexts.push({ text: "THORN!", x: en.x - 20, y: en.y - 40, vy: -1.5, life: 50 });
        continue;
      } else if (powerLevel === 3 && powerType === "cactus" && isCrouching && (en.type === "lavajumper" || en.type === "mimiccactus")) {
        // 仙人掌護罩擋住熔岩跳跳怪、擬態仙人掌：主角不受傷、往後彈開；跳跳怪完全不受影響（定身中也保持定身、照常倒數）
        let pushDir = (en.x >= characterX) ? 1 : -1;
        knockbackVX = -pushDir * 6.5;
        if (invincibleTimer <= 0) playSFX("stomp");   // 持續接觸時不每幀重播音效
        invincibleTimer = max(invincibleTimer, 300);
        continue;
      } else if (inChrono && en.isChronoStun && en.stunTimer > 0 && getEnemyHitResponse(en, "chronoKick") !== "kill") {
        // 只有星耀護符能打倒的敵人：骷髏散成骨頭堆，熔岩跳跳怪踹不動（定身期間碰到不受傷）
        if (en.type === "skeleton") scatterSkeleton(en, 250);
        continue;
      } else if (inChrono && en.isChronoStun && en.stunTimer > 0) {
        // 開啟時間領域＋時間震波狀態內：正面/側面碰觸可直接踹飛秒殺
        en.dead = true;
        en.vy = -8;
        en.isChronoStun = false;
        score += 250;
        playSFX("kick");
        floatingTexts.push({ text: "CHRONO! +250", x: en.x, y: en.y - 20, vy: -1.5, life: 45 });
        continue;
      } else if (!inChrono && en.isChronoStun && en.stunTimer > 0 && (en.type === "lavajumper" || en.type === "mimiccactus")) {
        continue;
      } else if (!inChrono && en.isChronoStun && en.stunTimer > 0) {
        // 關閉時間領域後：改為非致命「擊飛」，並朝被撞方向繼續前進
        let pushDir = (en.x >= characterX) ? 1 : -1;
        en.isChronoStun = false;
        en.stunTimer = 0;
        en.knockbackX = pushDir * 10.5;
        en.vy = -5.0;
        if (en.vx !== 0) {
          en.vx = abs(en.vx) * pushDir;
        } else {
          en.vx = 1.4 * pushDir;
        }
        knockbackVX = -pushDir * 6.5;
        invincibleTimer = max(invincibleTimer, 250);
        playSFX("kick");
        floatingTexts.push({ text: "KNOCKBACK!", x: en.x - 32, y: en.y - 25, vy: -1.4, life: 45 });
        continue;
      } else if (en.type === "shell" && !en.shellMoving) {
        // 側面踢出靜止龜殼：不算擊倒，不加分，重置該龜殼連擊數
        let isSpeedBoost = (powerType === "speed" && currentSprintBonus > 0.2);
        en.shellMoving = true;
        en.shellKillCombo = 0;
        en.vx = (characterX < en.x ? 1 : -1) * (isSpeedBoost ? 16 : 8);
        playSFX("kick");
        if (isSpeedBoost) {
          floatingTexts.push({ text: "2X SHELL SPEED!", x: en.x - 45, y: en.y - 25, vy: -1.4, life: 50 });
        }
      } else if (en.type === "shell" && en.shellMoving && powerType === "speed" && currentSprintBonus > 0.2) {
        let dir = (en.vx !== 0) ? Math.sign(en.vx) : (characterX < en.x ? 1 : -1);
        en.vx = dir * 16;
        en.stunTimer = 0;
        playSFX("kick");
        floatingTexts.push({ text: "2X SHELL SPEED!", x: en.x - 45, y: en.y - 25, vy: -1.4, life: 50 });
      } else if (powerLevel === 3 && powerType === "cactus" && isCrouching) {
        let pushDir = (en.x >= characterX) ? 1 : -1;
        en.dead = true;
        en.vy = -8;
        knockbackVX = -pushDir * 6.5;
        score += 250;
        playSFX("kick");
        floatingTexts.push({ text: "THORN! +250", x: en.x - 20, y: en.y - 25, vy: -1.5, life: 50 });
        continue;
      } else if (en.type !== "shell" && en.type !== "lavajumper" && en.type !== "mimiccactus" && powerType === "speed" && currentSprintBonus >= 0.9) {
        // 加速菇滿速閾值撞擊：撞退並暈眩怪物 3 秒，雙方均向後反彈！
        let pushDir = (en.x >= characterX) ? 1 : -1;
        en.stunTimer = 3000;
        en.knockbackX = pushDir * 9.5;
        en.vy = -4.5;
        knockbackVX = -pushDir * 7.5;
        currentSprintBonus = 0.25;
        score += 150;
        playSFX("kick");
        floatingTexts.push({ text: "STUN! +150", x: en.x - 24, y: en.y - 28, vy: -1.4, life: 50 });
      } else if (isMovementLocked) {
        // 一般暈眩期間碰撞完全不會受傷
        continue;
      } else {
        takeDamage();
        return;
      }
    }
  }
}

function drawEnemies() {
  if (typeof drawMiniBossFx === "function") drawMiniBossFx();
  if (typeof drawMimicNeedles === "function") drawMimicNeedles();   // 擬態仙人掌的追蹤刺針
  if (typeof drawBombFx === "function") drawBombFx();               // 炸彈甲蟲的爆炸火光與碎片
  for (let en of enemies) {
    let isKnight = (en.type === "obsidianknight");
    let isStunned = (en.stunTimer && en.stunTimer > 0 && !en.dead && !isKnight);

    push();
    translate(en.x, en.y);
    if (en.dead && !isKnight) scale(1, -1);

    // 暈眩時怪物身體微微左右搖晃
    if (isStunned) {
      rotate(sin(frameCount * 0.45) * 0.14);
    }

    if (isKnight) {
      if (typeof drawObsidianKnight === "function") drawObsidianKnight(en);
    } else if (en.type === "skeleton") {
      drawSkeletonGuard(en);
    } else if (en.type === "lavajumper") {
      drawLavaJumper(en);
    } else if (en.type === "mimiccactus") {
      drawMimicCactus(en);
    } else if (en.type === "bombbeetle") {
      drawBombBeetle(en);
    } else if (en.type === "goomba" && typeof drawShadeImp === "function") {
      drawShadeImp(en, isStunned);                    // 原創化第三部分：蝕影小妖（enemy_art.js）
    } else if ((en.type === "koopa" || en.type === "parakoopa") && typeof drawCrystalBeetle === "function") {
      drawCrystalBeetle(en, isStunned);               // 晶殼甲蟲／飛翼晶甲蟲
    } else if (en.type === "shell" && typeof drawCrystalShell === "function") {
      drawCrystalShell(en);                           // 晶殼
    } else if (en.type === "goomba") {
      // 以下是原本的畫法：只有 enemy_art.js 沒載入時才會用到
      noStroke();
      fill("#8D5524");
      arc(0, 2, 30, 28, PI, TWO_PI);
      fill("#F1C27D");
      rect(-8, 2, 16, 10, 3);
      fill(255);
      ellipse(-5, -4, 6, 8);
      ellipse(5, -4, 6, 8);
      fill(0);
      ellipse(-4, -4, 3, 5);
      ellipse(4, -4, 3, 5);
      let footShift = isStunned ? 0 : sin(frameCount * 0.25) * 3;
      fill("#3D1E16");
      ellipse(-7 + footShift, 13, 10, 6);
      ellipse(7 - footShift, 13, 10, 6);
    } else if (en.type === "koopa" || en.type === "parakoopa") {
      let dir = en.vx >= 0 ? 1 : -1;
      scale(dir, 1);
      noStroke();
      fill(en.type === "parakoopa" ? "#E63946" : "#2EC4B6");
      arc(-2, 3, 28, 32, PI, TWO_PI);
      stroke(255);
      strokeWeight(1.5);
      arc(-2, 3, 28, 32, PI, TWO_PI);
      noStroke();
      fill("#FFD166");
      ellipse(10, -9, 14, 16);
      fill(255);
      ellipse(12, -11, 5, 7);
      fill(0);
      ellipse(13, -11, 2.5, 4);
      fill("#F4A261");
      let walkShift = isStunned ? 0 : sin(frameCount * 0.25) * 3;
      ellipse(-6 + walkShift, 15, 10, 7);
      ellipse(6 - walkShift, 15, 10, 7);

      if (en.type === "parakoopa") {
        fill(255);
        stroke("#ADB5BD");
        strokeWeight(1.5);
        let flap = isStunned ? 0 : sin(frameCount * 0.35) * 6;
        ellipse(-8, -9 + flap, 14, 22);
      }
    } else if (en.type === "shell") {
      noStroke();
      fill("#2EC4B6");
      arc(0, 6, 28, 24, PI, TWO_PI);
      fill(255);
      rect(-14, 6, 28, 5, 2);
    }
    pop();

    // 暈眩 3 秒期間：在怪物頭頂畫出 3 顆環繞旋轉的「眼冒金星」特效！
    if (isStunned) {
      push();
      translate(en.x, en.y - en.h / 2 - 12);
      noFill();
      stroke(255, 215, 0, 120);
      strokeWeight(1.5);
      ellipse(0, 0, 32, 10);

      for (let s = 0; s < 3; s++) {
        let ang = frameCount * 0.16 + s * (TWO_PI / 3);
        let sx = cos(ang) * 16;
        let sy = sin(ang) * 5;
        push();
        translate(sx, sy);
        rotate(frameCount * 0.1);
        noStroke();
        fill("#FFD700");
        beginShape();
        for (let p = 0; p < 10; p++) {
          let r = (p % 2 === 0) ? 5.5 : 2.3;
          let a = -HALF_PI + p * PI / 5;
          vertex(cos(a) * r, sin(a) * r);
        }
        endShape(CLOSE);
        pop();
      }
      pop();
    }
  }
}

// ---------------------------------------------------------------------
// 第 5b 步新敵人造型（原創；暫定程式繪製，第 7 步美術可替換）
// 座標原點在敵人中心，寬約 30、高約 38
// ---------------------------------------------------------------------
function drawSkeletonGuard(en) {
  let face = (en.vx >= 0) ? 1 : -1;
  noStroke();
  if (en.scattered && !en.dead) {
    // 骨頭堆：散落的骨頭＋頭盔骷髏；組回前抖動
    let shaking = en.reassembleTimer < SKELETON_SHAKE_MS;
    if (shaking) translate(random(-1.6, 1.6), random(-1, 0.5));
    let gy = en.h / 2;   // 地面
    fill("#E8E2CF");
    push(); translate(-9, gy - 4); rotate(0.5); rect(-8, -2, 16, 4, 2); circle(-8, 0, 6); circle(8, 0, 6); pop();
    push(); translate(8, gy - 3); rotate(-0.35); rect(-7, -2, 14, 4, 2); circle(-7, 0, 5); circle(7, 0, 5); pop();
    push(); translate(1, gy - 6); rotate(0.15); rect(-6, -1.5, 12, 3, 1.5); pop();
    // 頭骨
    fill("#F2EDE0");
    ellipse(-2, gy - 11, 14, 12);
    fill("#2B2B36");
    circle(-5, gy - 12, 3.5); circle(1, gy - 12, 3.5);
    // 生鏽頭盔
    fill("#7A5C3E");
    arc(-2, gy - 13, 16, 12, PI, TWO_PI);
    fill(shaking && frameCount % 10 < 5 ? "#66E3FF" : "#3D2B1F");
    rect(-3, gy - 20, 2, 4);
    return;
  }
  scale(face, 1);
  let step = sin(frameCount * 0.25) * 3;
  // 腿骨
  stroke("#E8E2CF"); strokeWeight(3); strokeCap(ROUND);
  line(-4, 8, -5 - step, 18); line(4, 8, 5 + step, 18);
  // 脊椎與肋骨
  line(0, -4, 0, 9);
  strokeWeight(2);
  for (let k = 0; k < 3; k++) line(-6 + k, -2 + k * 3, 6 - k, -2 + k * 3);
  // 手臂與長矛（後手）
  stroke("#8B6B4A"); strokeWeight(2.2);
  line(-9, 12, 9, -22);
  stroke("#E8E2CF"); strokeWeight(2.5);
  line(0, -2, 6, 6);
  noStroke();
  fill("#B8C2CC");
  triangle(9, -22, 7, -16, 12, -18);
  // 頭骨
  fill("#F2EDE0");
  ellipse(1, -12, 16, 15);
  rect(-3, -6, 9, 4, 1);
  fill("#2B2B36");
  circle(-1, -13, 4.5); circle(5, -13, 4.5);
  fill("#66E3FF");   // 幽藍眼火
  circle(-1, -13, 1.8); circle(5, -13, 1.8);
  // 生鏽頭盔＋護鼻
  fill("#7A5C3E");
  arc(1, -15, 18, 14, PI, TWO_PI);
  rect(-8, -16, 18, 3, 1);
  fill("#5A4330");
  rect(0, -16, 2, 7);
  // 前手小圓盾
  fill("#9C6B30");
  ellipse(-7, 2, 12, 16);
  fill("#C9A227");
  ellipse(-7, 2, 5, 6);
}

function drawLavaJumper(en) {
  if (en.surfaceY === undefined) return;   // 尚未初始化（下一幀就會初始化）
  let surfaceLocal = en.surfaceY - en.y;   // 岩漿表面在本地座標的 Y
  if (en.lavaState === "wait" && !en.dead) {
    // 潛伏：起跳前在岩漿表面冒泡發光提醒
    if (en.lavaTimer < LAVA_JUMPER_WARN_MS) {
      let t = 1 - en.lavaTimer / LAVA_JUMPER_WARN_MS;
      noStroke();
      fill(255, 140, 40, 90 + 120 * t);
      ellipse(0, surfaceLocal, 26 + 10 * t, 8 + 4 * t);
      fill(255, 220, 120, 200);
      for (let k = 0; k < 3; k++) {
        let bx = sin(frameCount * 0.3 + k * 2.1) * 9;
        let by = surfaceLocal - ((frameCount * 1.5 + k * 9) % 16);
        circle(bx, by, 3 + t * 2);
      }
    }
    return;
  }
  // 只畫在岩漿表面以上（剛起跳與落回時身體半截沒入岩漿）
  drawingContext.save();
  drawingContext.beginPath();
  drawingContext.rect(-60, -400, 120, surfaceLocal + 400);
  drawingContext.clip();
  // 上升時頭朝上、下落時頭朝下
  rotate(en.vy <= 0 ? 0 : PI);
  noStroke();
  // 尾焰
  for (let k = 0; k < 4; k++) {
    fill(255, 120 + k * 30, 30, 160 - k * 35);
    ellipse(sin(frameCount * 0.5 + k) * 2, 12 + k * 6, 14 - k * 3, 10 - k * 2);
  }
  // 黑曜岩外殼（菱形身體）
  fill("#2A1B1F");
  beginShape();
  vertex(0, -17); vertex(13, -2); vertex(9, 12); vertex(-9, 12); vertex(-13, -2);
  endShape(CLOSE);
  // 熔岩裂紋
  stroke("#FF7A1A"); strokeWeight(2);
  line(-6, -4, 0, 2); line(0, 2, 5, -6); line(0, 2, 1, 10);
  noStroke();
  // 側鰭
  fill("#5C2E1F");
  triangle(-13, -2, -19, 6, -9, 6);
  triangle(13, -2, 19, 6, 9, 6);
  // 發光眼睛
  fill("#FFE066");
  ellipse(-5, -7, 5, 4); ellipse(5, -7, 5, 4);
  fill("#B3261E");
  circle(-5, -7, 2); circle(5, -7, 2);
  drawingContext.restore();
}

function spawnPowerupFromBlock(tileChar, spawnX, spawnY) {
  playSFX("powerup");
  let spawnedType = "mushroom";

  if (tileChar === '*') {
    spawnedType = "star";
  } else if (powerLevel >= 2) {
    let pool = (currentWorld >= 2)
      ? ["fire", "feather", "speed", "cactus", "chrono"]
      : ["fire", "feather", "speed"];
    spawnedType = pool[nextPowerCycle % pool.length];
    nextPowerCycle++;
  }

  // 確保生成高度貼齊方塊正上方，不會飛進上一排磚塊
  let blockRow = floor((spawnY + TILE_SIZE / 2) / TILE_SIZE);
  let safeSpawnY = blockRow * TILE_SIZE - 16.5;

  items.push({
    type: spawnedType,
    x: spawnX,
    y: safeSpawnY,
    vx: 2.2,
    vy: spawnedType === "star" ? -3.2 : -1.5,
    size: 32,
    spawnDelay: 0
  });
}

function updateAndDrawItems(playerW, playerH) {
  for (let i = items.length - 1; i >= 0; i--) {
    let it = items[i];

    if (it.spawnDelay && it.spawnDelay > 0) {
      it.spawnDelay -= deltaTime;
      if (floor(it.spawnDelay / 100) % 2 === 0) {
        drawPowerupIcon(it.type, it.x, it.y, 1.0);
      }
      continue;
    }

    if (it.type !== "fire") {
      it.x += it.vx;
      if (checkCollision(it.x, it.y, it.size, it.size)) {
        it.x -= it.vx;
        it.vx *= -1;
      }
    }

    it.vy += gravity * 0.6;
    it.y += it.vy;
    if (checkCollision(it.x, it.y, it.size, it.size)) {
      if (it.vy > 0) {
        let bottomRow = floor((it.y + it.size / 2) / TILE_SIZE);
        it.y = bottomRow * TILE_SIZE - it.size / 2 - 0.1;
        it.vy = (it.type === "star") ? -10 : 0;
      }
    }

    drawPowerupIcon(it.type, it.x, it.y, 1.0);

    if (abs(characterX - it.x) < (playerW + it.size) / 2 &&
        abs(characterY - it.y) < (playerH + it.size) / 2) {
      score += 1000;
      items.splice(i, 1);

      if (it.type === "star") {
        starTimer = 8000;
        starKillCombo = 0;
        playSFX("powerup");
        floatingTexts.push({ text: "STAR POWER!", x: characterX - 45, y: characterY - 55, vy: -1.5, life: 70 });
        triggerFirstTimeItemGuide("star");
        continue;
      }

      if (it.type === "mushroom") {
        if (powerLevel === 1) {
          transformFromBig = false;
          transformToBig = true;
          powerLevel = 2;
          powerType = "mushroom";
          playSFX("powerup");
          if (!triggerFirstTimeItemGuide("mushroom")) {
            gameState = "TRANSFORM_FREEZE";
            transformTimer = 500;
            transformIsDamage = false;
          }
        } else {
          reservedItem = "mushroom";
          playSFX("coin");
          floatingTexts.push({ text: "ITEM STORED!", x: characterX - 40, y: characterY - 55, vy: -1.5, life: 60 });
        }
      } else {
        if (powerLevel === 1 || powerLevel === 2) {
          transformFromBig = (powerLevel >= 2);
          transformToBig = true;
          powerLevel = 3;
          powerType = it.type;
          playSFX("powerup");
          if (!triggerFirstTimeItemGuide(it.type)) {
            gameState = "TRANSFORM_FREEZE";
            transformTimer = 500;
            transformIsDamage = false;
          }
        } else {
          if (powerType !== it.type) {
            reservedItem = powerType;
            powerType = it.type;
            playSFX("powerup");
            floatingTexts.push({ text: "POWER SWAP!", x: characterX - 40, y: characterY - 55, vy: -1.5, life: 60 });
            triggerFirstTimeItemGuide(it.type);
          } else {
            reservedItem = it.type;
            playSFX("coin");
            floatingTexts.push({ text: "ITEM STORED!", x: characterX - 40, y: characterY - 55, vy: -1.5, life: 60 });
          }
        }
      }
      continue;
    }

    if (it.y > levelMap.length * TILE_SIZE + 100) {
      items.splice(i, 1);
    }
  }
}

function updateAndDrawFloatingTexts() {
  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    let ft = floatingTexts[i];
    ft.y += ft.vy;
    ft.life--;

    push();
    if (ft.isOneUp) {
      fill("#4CD137");
      stroke(0);
      strokeWeight(5);
      textSize(30);
      textStyle(BOLD);
    } else {
      fill("#FFD700");
      stroke(0);
      strokeWeight(4);
      textSize(24);
      textStyle(NORMAL);
    }
    textAlign(LEFT, CENTER);
    // 4000 分以上的得分跳字（+4000、+8000 等）改用新數字字型；其他文字照舊
    let m = /^\+(\d+)$/.exec(ft.text);
    let usedDigits = m && Number(m[1]) >= 4000 && typeof drawLogoDigits === "function" &&
      drawLogoDigits(ft.text, ft.x, ft.y, ft.isOneUp ? 34 : 30, "left");
    if (!usedDigits) text(ft.text, ft.x, ft.y);
    pop();

    if (ft.life <= 0) {
      floatingTexts.splice(i, 1);
    }
  }
}

function updateAndDrawCoins() {
  for (let i = coins.length - 1; i >= 0; i--) {
    let c = coins[i];
    c.y += c.vy; 
    c.vy += 0.6; 
    c.life--;

    if (typeof sceneArtReady === "function" && sceneArtReady()) {
      drawStarCoin(c.x, c.y, frameCount * 0.05);   // 星火幣（scene_art.js）
    } else {
      fill("#FFD700");
      stroke("#B8860B");
      strokeWeight(2);
      ellipse(c.x, c.y, 16, 22);
      noStroke();
    }

    if (c.life <= 0) {
      coins.splice(i, 1);
    }
  }
}

function checkCollectOpenCoins(cx_w, cy_h) {
  let startCol = floor((characterX - cx_w / 2) / TILE_SIZE);
  let endCol   = floor((characterX + cx_w / 2) / TILE_SIZE);
  let startRow = floor((characterY - cy_h / 2) / TILE_SIZE);
  let endRow   = floor((characterY + cy_h / 2) / TILE_SIZE);

  for (let r = startRow; r <= endRow; r++) {
    for (let c = startCol; c <= endCol; c++) {
      if (r >= 0 && r < levelMap.length && c >= 0 && c < levelMap[0].length) {
        if (levelMap[r][c] === 'O') {
          levelMap[r][c] = ' ';
          addCoinAndScore(c * TILE_SIZE + TILE_SIZE / 2, r * TILE_SIZE + TILE_SIZE / 2);
        }
      }
    }
  }
}
