// =====================================================================
// ui_hud.js — 遊戲內 HUD、角色頭像、道具圖示。
// =====================================================================

function drawColorfulWorldLogo(worldStr, x, y, size = 38) {
  const palette = ["#FF3B30", "#FF9500", "#FFCC00", "#34C759", "#32ADE6", "#AF52DE"];
  push();
  textFont("Arial Black, Impact, sans-serif");
  textStyle(BOLD);
  textSize(size);
  textAlign(LEFT, CENTER);

  let curX = x;
  for (let i = 0; i < worldStr.length; i++) {
    let ch = worldStr[i];
    if (ch === ' ') {
      curX += size * 0.35;
      continue;
    }
    stroke(0);
    strokeWeight(size * 0.22);
    fill(0);
    text(ch, curX + 2, y + 3);
    fill(palette[i % palette.length]);
    text(ch, curX, y);
    noStroke();
    curX += textWidth(ch) + 2;
  }
  pop();
}

// ---------------------------------------------------------------------
// 新數字字型（ui_art/digits.png，總製作人 12/6 提供）：0～9、-、+ 共 12 格同寬
// 目前用在：大地圖關卡編號（1-1 這類）、4000 分以上的得分跳字。存檔畫面、HUD 分數維持原本的文字。
// ---------------------------------------------------------------------
const LOGO_DIGIT_CHARS = "0123456789-+";
const LOGO_DIGIT_GAP = -3;   // 以 96px 原圖計：字與字之間稍微重疊，跟設計圖一樣緊靠
let logoDigitBounds = null;  // 每格實際有畫的左右範圍（第一次用到時從圖片算出來）
function logoDigitsAvailable(str) {
  if (typeof logoDigitsReady === "undefined" || !logoDigitsReady || !logoDigitsImg || logoDigitsImg.width <= 0) return false;
  for (let ch of String(str)) if (LOGO_DIGIT_CHARS.indexOf(ch) < 0) return false;
  return true;
}
function getLogoDigitBounds() {
  if (logoDigitBounds) return logoDigitBounds;
  let img = logoDigitsImg, cw = img.width / LOGO_DIGIT_CHARS.length;
  img.loadPixels();
  logoDigitBounds = [];
  for (let k = 0; k < LOGO_DIGIT_CHARS.length; k++) {
    let x0 = cw, x1 = 0;
    for (let x = 0; x < cw; x++) {
      for (let y = 0; y < img.height; y += 2) {
        let px = floor(k * cw + x), i = 4 * (y * img.width + px) + 3;   // 載入的圖片像素密度是 1
        if (img.pixels[i] > 0) { x0 = min(x0, x); x1 = max(x1, x); break; }
      }
    }
    if (x1 < x0) { x0 = 0; x1 = cw - 1; }
    logoDigitBounds.push({ sx: k * cw + x0, sw: x1 - x0 + 1 });
  }
  return logoDigitBounds;
}
function measureLogoDigits(str, h) {
  let b = getLogoDigitBounds(), s = h / logoDigitsImg.height, w = 0, n = 0;
  for (let ch of String(str)) { w += b[LOGO_DIGIT_CHARS.indexOf(ch)].sw; n++; }
  return (w + LOGO_DIGIT_GAP * max(0, n - 1)) * s;
}
// 畫一串數字；align = "center"（cx 是中心）或 "left"（cx 是左緣）；cy 是垂直中心。不支援的字元回傳 false，由呼叫端用原本的文字畫
function drawLogoDigits(str, cx, cy, h, align = "center", dim = false) {
  if (!logoDigitsAvailable(str)) return false;
  let b = getLogoDigitBounds(), s = h / logoDigitsImg.height;
  let x = (align === "center") ? cx - measureLogoDigits(str, h) / 2 : cx;
  push();
  imageMode(CORNER);
  if (dim) tint(150, 150, 160, 230);
  for (let ch of String(str)) {
    let g = b[LOGO_DIGIT_CHARS.indexOf(ch)];
    image(logoDigitsImg, x, cy - h / 2, g.sw * s, h, g.sx, 0, g.sw, logoDigitsImg.height);
    x += (g.sw + LOGO_DIGIT_GAP) * s;
  }
  pop();
  return true;
}

function drawPlayerHeadBadge(cx, cy, radius = 20) {
  push();
  translate(cx, cy);
  stroke(0);
  strokeWeight(3);
  fill("#FFFFFF");
  ellipse(0, 0, radius * 2, radius * 2);

  // 頭像：目前角色的站立圖（艾莉雅小／覺醒版／萊昂）；新圖沒載入時用舊圖
  let hs = (typeof getCharacterSprite === "function") ? getCharacterSprite(getActiveCharacterSetId(powerLevel >= 2), "stand") : null;
  let badgeImg = hs ? hs.img : standSpriteSheet;
  if (badgeImg && badgeImg.width > 0) {
    let fw = badgeImg.width / (hs ? hs.frames : STAND_FRAME_COUNT);
    let fh = badgeImg.height;
    let metric = hs ? hs.metric : (spriteMetrics["stand"] || { contentHeight: fh, minY: 0 });
    let cropY = metric.minY;
    let cropH = metric.contentHeight * 0.58;
    let aspect = fw / cropH;
    let drawH = radius * 1.65;
    let drawW = drawH * aspect;
    imageMode(CENTER);
    image(badgeImg, 0, 1, drawW, drawH, 0, cropY, fw, cropH);
  }
  pop();
}

// 電腦版底部提示膠囊：顯示多久後淡出（毫秒）
const HUD_BOTTOM_BAR_SHOW_MS = 6000, HUD_BOTTOM_BAR_FADE_MS = 800;
let hudBottomBarState = { key: "", t0: 0 };

function drawNSMBHUD() {
  if (typeof isPrologueActive === "function" && isPrologueActive()) return;   // 序章不顯示血條、分數、計時、按鈕（prologue.js）
  push();
  textFont("Arial Black, sans-serif");
  textStyle(BOLD);

  let compact = (height < 460);
  let badgeR = compact ? 16 : 21;
  let hudFontSize = compact ? 18 : 24;

  // --- 左上角：角色頭像 × 命數 & 金幣圖示 × 金幣數 ---
  drawPlayerHeadBadge(36, compact ? 28 : 42, badgeR);

  stroke(0);
  strokeWeight(4);
  fill("#FFFFFF");
  textSize(hudFontSize);
  textAlign(LEFT, CENTER);
  text(`× ${lives}`, 60, compact ? 29 : 44);

  push();
  translate(36, compact ? 62 : 84);
  stroke(0);
  strokeWeight(2.5);
  fill("#FFD166");
  ellipse(0, 0, compact ? 17 : 22, compact ? 22 : 28);
  noStroke();
  fill("#FFF3B0");
  rect(-2, -6, 4, 12, 2);
  pop();

  stroke(0);
  strokeWeight(4);
  fill("#FFD166");
  textSize(hudFontSize);
  textAlign(LEFT, CENTER);
  text(`× ${nf(coinCount, 2)}`, 60, compact ? 63 : 85);

  // --- 正上方中央：備用道具箱 (按 B 或直接點擊空投) ---
  let boxSize = compact ? 46 : 58;
  let boxX = width / 2 - boxSize / 2;
  let boxY = compact ? 10 : 18;

  fill(15, 25, 45, 210);
  stroke(reservedItem ? "#FFD166" : "#FFFFFF");
  strokeWeight(3);
  rect(boxX, boxY, boxSize, boxSize, 10);
  noStroke();

  if (reservedItem) {
    drawPowerupIcon(reservedItem, width / 2, boxY + boxSize / 2 - 2, compact ? 0.9 : 1.15);
    stroke(0);
    strokeWeight(2.5);
    fill("#FFD166");
    textSize(10);
    textAlign(CENTER, BOTTOM);
    text(controlMode === "MOBILE" ? "TAP" : "[B]", width / 2, boxY + boxSize - 1);
  } else {
    fill(200);
    textSize(10);
    textAlign(CENTER, CENTER);
    text(controlMode === "MOBILE" ? "ITEM" : "ITEM\n[B]", width / 2, boxY + boxSize / 2);
  }

  // --- 2-4 專屬：備用道具箱右邊的「獨立火把道具框 [E]」 ---
if (currentWorld === 2 && currentLevel === 4) {
  let tBoxX = boxX + boxSize + 12;
  fill(15, 25, 45, 210);
  stroke(torchCount > 0 ? "#FF9E00" : "#6C757D");
  strokeWeight(3);
  rect(tBoxX, boxY, boxSize, boxSize, 10);
  noStroke();

  push();
  translate(tBoxX + boxSize / 2, boxY + boxSize / 2 - 4);
  fill("#8D5524");
  rect(-2.5, -2, 5, 14, 2);
  fill(torchCount > 0 ? "#FF5400" : "#6C757D");
  ellipse(0, -6, 10, 14);
  if (torchCount > 0) {
    fill("#FFD166");
    ellipse(0, -5, 5, 8);
  }
  pop();

  stroke(0);
  strokeWeight(2.5);
  fill("#FFD166");
  textSize(10);
  textAlign(CENTER, BOTTOM);
  text(`${torchCount} [E]`, tBoxX + boxSize / 2, boxY + boxSize - 1);
}

  // --- 右上角：8位數分數 + 時鐘倒數 + 快捷觸控圖示按鈕 ---
  stroke(0);
  strokeWeight(4);
  fill("#FFFFFF");
  textSize(compact ? 19 : 24);
  textAlign(RIGHT, CENTER);
  text(nf(score, 8), width - 20, compact ? 24 : 34);

  let timerTextX = width - 20;
  let timerY = compact ? 48 : 66;
  stroke(0);
  strokeWeight(4);
  fill(levelTimer <= 60 ? "#FF3B30" : "#FFD166");
  textSize(compact ? 18 : 22);
  text(nf(levelTimer, 3), timerTextX, timerY);

  push();
  translate(timerTextX - (compact ? 52 : 64), timerY - 1);
  stroke(0);
  strokeWeight(2.5);
  fill("#FFD166");
  ellipse(0, 0, compact ? 16 : 20, compact ? 16 : 20);
  line(0, 0, 0, -4);
  line(0, 0, 4, 0);
  pop();

  // 右上角可點擊小按鈕：[⚙ 設定] / [🗺 地圖]
  let btnY = compact ? 66 : 92;
  let pillH = 26;
  noStroke();
  fill(0, 0, 0, 165);
  rect(width - 166, btnY, 70, pillH, 13);
  rect(width - 90,  btnY, 70, pillH, 13);

  fill(255);
  textFont("sans-serif");
  textSize(12);
  textAlign(CENTER, CENTER);
  text("⚙ 設定", width - 131, btnY + pillH / 2);
  text("🗺 地圖", width - 55, btnY + pillH / 2);

  // === 右上角按鈕群組正下方：星星大金幣收集狀態列（主地圖＋所有密室共用同步） ===
  const stageKey = (typeof getCurrentStarCoinStageKey === "function")
    ? getCurrentStarCoinStageKey()
    : `${currentWorld}-${currentLevel}`;
  const savedList = Array.isArray(collectedStarCoins?.[stageKey]) ? collectedStarCoins[stageKey] : [];
  const runMap = (typeof runCollectedStarCoinIndices !== "undefined" && runCollectedStarCoinIndices?.[stageKey])
    ? runCollectedStarCoinIndices[stageKey]
    : {};
  const layoutInfo = (typeof getStageStarCoinLayoutInfo === "function")
    ? getStageStarCoinLayoutInfo()
    : { baseIndex: 0, totalCoins: 0 };

  const totalStarCoins = Math.max(
    layoutInfo.totalCoins || 0,
    savedList.length,
    Array.isArray(levelStarCoins) ? (layoutInfo.baseIndex + levelStarCoins.length) : 0
  );

  if (totalStarCoins > 0) {
    // 對齊右上角按鈕群組的右邊界與寬度
    const groupRightX = width - 16;
    const rowY = btnY + pillH + 22; // 緊貼在 ⚙ 設定 / 🗺 地圖 正下方
    const slotGap = 32;
    const coinRadius = 12;

    for (let i = 0; i < totalStarCoins; i++) {
      // 由左到右排列在右上角按鈕群組下方
      const slotX = groupRightX - (totalStarCoins - 1 - i) * slotGap - coinRadius - 4;
      const activeLocalCoin = Array.isArray(levelStarCoins)
        ? levelStarCoins.find(sc => sc.index === i)
        : null;
      const isCollected = Boolean(savedList[i] || runMap[i] || activeLocalCoin?.collectedThisRun);

      if (isCollected) {
        // 已吃到（包含歷史通關紀錄、本局主地圖吃到，或本局密室吃到）：即時亮起
        if (typeof drawStarCoinGraphic === "function") {
          drawStarCoinGraphic(slotX, rowY, coinRadius, 1.0, false);
        }
      } else {
        // 未吃到：虛線外框＋中空中心
        push();
        noFill();
        stroke(255, 255, 255, 165);
        strokeWeight(1.8);
        drawingContext.setLineDash([4, 3]);
        ellipse(slotX, rowY, coinRadius * 2, coinRadius * 2);
        drawingContext.setLineDash([]);

        // 內層微弱虛線環呼應兩層結構
        stroke(255, 255, 255, 85);
        strokeWeight(1.1);
        ellipse(slotX, rowY, coinRadius * 1.25, coinRadius * 1.25);
        pop();
      }
    }
  }

  // 電腦版底部提示膠囊
  if (controlMode === "PC") {
    let stageLabel = is1_2Intro ? "1-2 ENTRANCE" : `${currentWorld}-${currentLevel}`;
    if (typeof isAirshipLevel === "function" && isAirshipLevel()) stageLabel = "KNIGHT AIRSHIP";   // 騎士飛船關
    if (typeof TEST_STAGE_LEVEL_NUM !== "undefined" && currentWorld === 2 && currentLevel === TEST_STAGE_LEVEL_NUM) stageLabel = "2-test";   // 測試地圖（maps_test.js）
    let powerShort = "NORMAL";
    if (powerLevel === 2) powerShort = "EMBER";
    if (powerLevel === 3) {
      let pNames = {
        fire: "STARFLAME",
        feather: "STARWING CAPE",
        speed: "GALE DASH [Ctrl]",
        cactus: "SPINE CRYSTAL [↓]",
        chrono: "HOURGLASS [Ctrl]"
      };
      powerShort = pNames[powerType] || "EMBER";
    }
    if (starTimer > 0) powerShort += ` ★${(starTimer / 1000).toFixed(1)}s`;

    // 12/8：改成深色半透明、寬度貼合文字；進關卡或狀態改變後顯示 6 秒，之後淡出（畫面更乾淨，錄影時不會有一條亮條）
    let barKey = stageLabel + "|" + powerShort.replace(/ ★.*$/, "");
    if (barKey !== hudBottomBarState.key) { hudBottomBarState.key = barKey; hudBottomBarState.t0 = millis(); }
    let shown = millis() - hudBottomBarState.t0;
    let barAlpha = shown < HUD_BOTTOM_BAR_SHOW_MS ? 1 : Math.max(0, 1 - (shown - HUD_BOTTOM_BAR_SHOW_MS) / HUD_BOTTOM_BAR_FADE_MS);
    if (starTimer > 0) barAlpha = 1;   // 無敵星星倒數時一直顯示
    if (barAlpha > 0) {
      let msg = `${stageLabel.startsWith("KNIGHT") ? "" : "WORLD "}${stageLabel}  |  ${powerShort}  |  Ctrl：切換衝刺 / 時光領域  |  [M] 大地圖  [O] 設定`;
      textStyle(NORMAL);
      textSize(13);
      let bw = textWidth(msg) + 24;
      stroke(255, 209, 102, 70 * barAlpha); strokeWeight(1);
      fill(10, 14, 30, 150 * barAlpha);
      rect(18, height - 38, bw, 26, 13);
      noStroke();
      fill(226, 232, 240, 220 * barAlpha);
      textAlign(LEFT, CENTER);
      text(msg, 30, height - 25);
    }
  }

  pop();
}

// 道具圖：有載入就畫圖（中心 cx, cy，邊長 size），回傳是否畫了
function drawItemArt(key, cx, cy, size) {
  let e = (typeof itemArt !== "undefined") ? itemArt[key] : null;
  if (!e || !e.ok) return false;
  push(); imageMode(CENTER); image(e.img, cx, cy, size, size); pop();
  return true;
}

// 道具的小動畫：上下飄（不影響碰撞，只是畫的位置）、輕微呼吸；火系多一點閃爍
function getItemArtMotion(type) {
  let t = millis() * 0.001;
  let bob = sin(t * 3.2) * 1.6;
  let s = 1 + sin(t * 4.1) * 0.035;
  let sy = (type === "fire" || type === "mushroom") ? 1 + sin(t * 11) * 0.03 : 1;   // 火焰跳動
  return { bob, s, sy };
}

function drawPowerupIcon(type, mx, my, scaleFactor = 1.0) {
  if (typeof itemArt !== "undefined" && itemArt[type] && itemArt[type].ok) {
    let m = getItemArtMotion(type), size = 40 * scaleFactor;   // 圖四周有閃光留白，畫大一點才跟原本圖示一樣大
    push(); translate(mx, my + m.bob * scaleFactor); scale(m.s, m.s * m.sy);
    drawItemArt(type, 0, 0, size);
    pop();
    return;
  }
  push();
  translate(mx, my);
  scale(scaleFactor);
  noStroke();

  if (type === "mushroom") {
    fill("#FFE4B5");
    rect(-8, 0, 16, 14, 3);
    fill("#E63946");
    arc(0, 2, 32, 28, PI, TWO_PI);
    fill(255);
    ellipse(-7, -5, 6, 6);
    ellipse(7, -5, 6, 6);
    ellipse(0, -9, 7, 7);
  } else if (type === "fire") {
    fill("#2EC4B6");
    rect(-2, 2, 4, 14);
    ellipse(-7, 8, 10, 5);
    ellipse(7, 8, 10, 5);
    fill("#FF2A00");
    ellipse(0, -4, 26, 18);
    fill("#FF9E00");
    ellipse(0, -4, 18, 12);
    fill("#FFF3B0");
    ellipse(0, -4, 9, 6);
  } else if (type === "feather") {
    fill("#FFD166");
    stroke("#E09F3E");
    strokeWeight(1.5);
    ellipse(0, -2, 16, 28);
    noStroke();
    fill("#FFF3B0");
    rect(-1.5, -14, 3, 28);
  } else if (type === "speed") {
    fill("#FFE4B5");
    rect(-8, 0, 16, 14, 3);
    fill("#0096C7");
    arc(0, 2, 32, 28, PI, TWO_PI);
    fill("#FFD166");
    triangle(-2, -13, 5, -5, -1, -5);
    triangle(2, 1, -5, -7, 1, -7);
    } else if (type === "cactus") {
    fill("#FFE4B5");
    rect(-8, 0, 16, 14, 3);
    fill("#2D6A4F");
    arc(0, 2, 32, 28, PI, TWO_PI);
    fill("#FFD166");
    triangle(-10, -4, -15, -8, -8, -8);
    triangle(10, -4, 15, -8, 8, -8);
    triangle(0, -11, -3, -17, 3, -17);
  } else if (type === "chrono") {
    fill("#FFE4B5");
    rect(-8, 0, 16, 14, 3);
    fill("#D97706");
    arc(0, 2, 32, 28, PI, TWO_PI);
    fill("#FFF3B0");
    triangle(-5, -9, 5, -9, 0, -4);
    triangle(-5, 0, 5, 0, 0, -4);
  } else if (type === "star") {
    fill(frameCount % 6 < 3 ? "#FFD700" : "#FFF3B0");
    stroke("#E09F3E");
    strokeWeight(1.5);
    beginShape();
    for (let i = 0; i < 10; i++) {
      let r = (i % 2 === 0) ? 15 : 6;
      let a = -HALF_PI + i * PI / 5;
      vertex(cos(a) * r, sin(a) * r);
    }
    endShape(CLOSE);
    noStroke();
    fill(0);
    rect(-3, -3, 2, 5);
    rect(2, -3, 2, 5);
  }
  pop();
}
