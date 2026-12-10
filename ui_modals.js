// =====================================================================
// ui_modals.js — 彈窗：道具圖鑑、設定、離開確認、沙漠補給屋。
// =====================================================================

// 沙漠補給屋彈窗狀態
let showShopModal = false;

let shopItems = []; // 存放 [3階道具A, 3階道具B, "1up"]

// 首次獲得道具圖鑑說明系統
let seenPowerups = {};

let activeGuideData = null;

let guideOpenTime = 0;

function triggerFirstTimeItemGuide(type) {
  if (!showItemGuides) return false;
  if (!POWERUP_GUIDE_DB[type]) return false;
  if (!seenPowerups[type]) {
    seenPowerups[type] = true;
    activeGuideData = { type: type, ...POWERUP_GUIDE_DB[type] };
    guideOpenTime = millis();
    gameState = "ITEM_GUIDE";
    return true;
  }
  return false;
}

// =====================================================================
// 首次獲得道具圖鑑說明彈窗 (Item Guide Modal) - 自動依文字行數撐高外框
// =====================================================================
function drawItemGuideModal() {
  push();
  fill(0, 0, 0, 180);
  noStroke();
  rect(0, 0, width, height);

  let boxW = min(520, width * 0.90);
  let textAreaW = boxW - 128;
  let fontSize = constrain(boxW * 0.031, 13, 15.5);
  let lineH = fontSize * 1.48;

  textFont("sans-serif");
  textStyle(BOLD);
  textSize(fontSize);

  // 1. 先依實際文字寬度計算每段說明會折成幾行，動態決定彈窗總高度
  let wrappedParagraphs = [];
  let totalLines = 0;
  for (let rawLine of activeGuideData.desc) {
    let lines = [];
    let cur = "";
    for (let ch of rawLine) {
      if (textWidth(cur + ch) > textAreaW && cur.length > 0) {
        lines.push(cur);
        cur = ch;
      } else {
        cur += ch;
      }
    }
    if (cur.length > 0) lines.push(cur);
    wrappedParagraphs.push(lines);
    totalLines += lines.length;
  }

  let contentH = totalLines * lineH + (wrappedParagraphs.length - 1) * 6;
  let boxH = max(230, min(height * 0.88, 118 + contentH));
  let bx = width / 2 - boxW / 2;
  let by = height / 2 - boxH / 2;

  // 深胡桃木咖啡色底板
  stroke("#8D5524");
  strokeWeight(6);
  fill("#3B2414");
  rect(bx, by, boxW, boxH, 18);

  stroke("#D4A373");
  strokeWeight(2.5);
  noFill();
  rect(bx + 8, by + 8, boxW - 16, boxH - 16, 12);

  // 頂部標題橫幅
  noStroke();
  fill(activeGuideData.color);
  rect(bx + 20, by + 18, boxW - 40, 38, 10);

  fill("#FFFFFF");
  textSize(min(19, boxW * 0.041));
  textAlign(CENTER, CENTER);
  text(`NEW ITEM! ${activeGuideData.title}`, width / 2, by + 37);

  // 左側深木展示框（垂直置中於文字區）
  let bodyTop = by + 68;
  let bodyBottom = by + boxH - 38;
  let bodyMidY = (bodyTop + bodyBottom) / 2;
  fill("#26160C");
  rect(bx + 22, bodyMidY - 45, 74, 90, 12);
  drawPowerupIcon(activeGuideData.type, bx + 59, bodyMidY + 4, 1.75);

  // 右側逐行繪製說明文字（絕對不重疊、不超框）
  fill("#FFF8E7");
  textSize(fontSize);
  textAlign(LEFT, TOP);
  let curY = bodyTop + max(0, (bodyBottom - bodyTop - contentH) / 2);
  for (let paraLines of wrappedParagraphs) {
    for (let ln of paraLines) {
      text(ln, bx + 108, curY);
      curY += lineH;
    }
    curY += 6;
  }

  fill("#FFD166");
  textSize(13);
  textAlign(CENTER, BOTTOM);
  text("點擊畫面或按任意鍵繼續冒險 ▼", width / 2, by + boxH - 13);
  pop();
}

function getExitMapConfirmRects() {
  let boxW = min(440, width * 0.88);
  let boxH = min(220, height * 0.82);
  let bx = width / 2 - boxW / 2;
  let by = height / 2 - boxH / 2;
  let compact = (boxH < 195);
  let btnW = (boxW - 68) / 2;
  let btnH = compact ? 36 : 42;
  let btnY = by + boxH - btnH - (compact ? 14 : 22);
  return {
    boxW, boxH, bx, by, compact,
    confirmBtn: { x: bx + 24, y: btnY, w: btnW, h: btnH },
    cancelBtn:  { x: bx + 44 + btnW, y: btnY, w: btnW, h: btnH }
  };
}

function drawExitMapConfirmModal() {
  let r = getExitMapConfirmRects();
  let headerH = r.compact ? 30 : 36;
  push();
  fill(0, 0, 0, 180);
  noStroke();
  rect(0, 0, width, height);

  stroke("#8D5524");
  strokeWeight(6);
  fill("#3B2414");
  rect(r.bx, r.by, r.boxW, r.boxH, 18);

  stroke("#D4A373");
  strokeWeight(2.5);
  noFill();
  rect(r.bx + 8, r.by + 8, r.boxW - 16, r.boxH - 16, 12);

  noStroke();
  fill("#A44A3F");
  rect(r.bx + 20, r.by + 14, r.boxW - 40, headerH, 10);

  fill("#FFF8E7");
  textFont("sans-serif");
  textStyle(BOLD);
  textSize(min(r.compact ? 16 : 18, r.boxW * 0.042));
  textAlign(CENTER, CENTER);
  text("🪧 冒險提示告示牌", width / 2, r.by + 14 + headerH / 2);

  fill("#FFF8E7");
  textSize(min(r.compact ? 14 : 16, r.boxW * 0.036));
  textAlign(CENTER, CENTER);
  text("返回地圖將重置為進入關卡前的狀態，\n請問是否確認返回地圖？", width / 2, r.by + r.boxH * 0.49);

  stroke("#540B0E");
  strokeWeight(2.5);
  fill("#E63946");
  rect(r.confirmBtn.x, r.confirmBtn.y, r.confirmBtn.w, r.confirmBtn.h, 10);

  stroke("#1B4332");
  fill("#2EC4B6");
  rect(r.cancelBtn.x, r.cancelBtn.y, r.cancelBtn.w, r.cancelBtn.h, 10);

  noStroke();
  fill("#FFFFFF");
  textSize(min(r.compact ? 14 : 16, r.boxW * 0.036));
  text("✔ 確認返回", r.confirmBtn.x + r.confirmBtn.w / 2, r.confirmBtn.y + r.confirmBtn.h / 2);
  text("✖ 繼續冒險", r.cancelBtn.x + r.cancelBtn.w / 2, r.cancelBtn.y + r.cancelBtn.h / 2);
  pop();
}

function handleExitMapConfirmClick(px, py) {
  let r = getExitMapConfirmRects();
  const inRect = (b) => (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h);
  if (inRect(r.confirmBtn)) {
    showExitMapConfirmModal = false;
    exitToWorldMapRestoreEntry();
  } else if (inRect(r.cancelBtn) || !inRect({ x: r.bx, y: r.by, w: r.boxW, h: r.boxH })) {
    showExitMapConfirmModal = false;
    playSFX("mapMove");
  }
}

// =====================================================================
// 畫面視角縮放與裝置操作設定視窗 (Settings Modal) - 支援手機橫螢幕自適應高度
// =====================================================================
function getSettingsModalRects() {
  let isMobileMode = (controlMode === "MOBILE");
  let panelW = min(440, width * 0.90);
  let panelH = min(isMobileMode ? 434 : 384, height * 0.94);   // 12/9 晚：多一列「角色」
  let px = width / 2 - panelW / 2;
  let py = height / 2 - panelH / 2;

  let topStart = py + panelH * (isMobileMode ? 0.19 : 0.22);
  let totalSteps = isMobileMode ? 6 : 5;
  let rowGap = (py + panelH - 12 - min(36, panelH * 0.09) - topStart) / totalSteps;   // 12/9 晚：最後一列按鈕整顆留在框內（之前會壓到框線）
  let btnH = min(36, rowGap * 0.80);
  let halfW = (panelW - 84) / 2;

  let rects = {
    panelW, panelH, px, py, btnH, isMobileMode,
    zoomOut:   { x: px + 36, y: topStart, w: 54, h: btnH },
    zoomIn:    { x: px + panelW - 90, y: topStart, w: 54, h: btnH },
    autoFit:   { x: px + 36, y: topStart + rowGap * 1, w: panelW - 72, h: btnH * 0.92 },
    guideBtn:  { x: px + 36, y: topStart + rowGap * 2, w: panelW - 72, h: btnH * 0.95 },
    charBtn:   { x: px + 36, y: topStart + rowGap * 3, w: panelW - 72, h: btnH * 0.95 },
    modePc:    { x: px + 36, y: topStart + rowGap * 4, w: halfW, h: btnH },
    modeMob:   { x: px + 48 + halfW, y: topStart + rowGap * 4, w: halfW, h: btnH }
  };

  if (isMobileMode) {
    rects.editMobBtn = { x: px + 36, y: topStart + rowGap * 5, w: panelW - 72, h: btnH * 0.95 };
    rects.muteBtn    = { x: px + 36, y: topStart + rowGap * 6 - btnH * 0.1, w: halfW, h: btnH };
    rects.closeBtn   = { x: px + 48 + halfW, y: topStart + rowGap * 6 - btnH * 0.1, w: halfW, h: btnH };
  } else {
    rects.editMobBtn = null;
    rects.muteBtn    = { x: px + 36, y: topStart + rowGap * 5 - btnH * 0.1, w: halfW, h: btnH };
    rects.closeBtn   = { x: px + 48 + halfW, y: topStart + rowGap * 5 - btnH * 0.1, w: halfW, h: btnH };
  }

  // 關卡、大地圖中：最後一列改成三顆（音效／回主選單／完成），手機玩家從這裡回主選單
  if (gameState === "PLAYING" || gameState === "WORLD_MAP") {
    let row = rects.muteBtn, thirdW = (panelW - 72 - 24) / 3;
    rects.muteBtn  = { x: px + 36, y: row.y, w: thirdW, h: btnH };
    rects.menuBtn  = { x: px + 48 + thirdW, y: row.y, w: thirdW, h: btnH };
    rects.closeBtn = { x: px + 60 + thirdW * 2, y: row.y, w: thirdW, h: btnH };
  } else rects.menuBtn = null;

  return rects;
}

function drawSettingsModal() {
  let r = getSettingsModalRects();
  let curZoom = getEffectiveViewZoom();
  let compact = (r.panelH < 320);

  push();
  fill(0, 0, 0, 175);
  noStroke();
  rect(0, 0, width, height);

  stroke("#FFD166");
  strokeWeight(4);
  fill("#1D2D44");
  rect(r.px, r.py, r.panelW, r.panelH, 18);

  noStroke();
  fill("#FFD166");
  textFont("sans-serif");
  textStyle(BOLD);
  textSize(compact ? 16 : 20);
  textAlign(CENTER, TOP);
  text("⚙ 遊戲畫面與操作設定", width / 2, r.py + (compact ? 8 : 14));

  fill("#CBD5E1");
  textSize(compact ? 11 : 13);
  text("調整鏡頭視角大小（可完整顯示手機橫向畫面）", width / 2, r.py + (compact ? 29 : 42));

  fill("#32ADE6");
  rect(r.zoomOut.x, r.zoomOut.y, r.zoomOut.w, r.zoomOut.h, 10);
  rect(r.zoomIn.x, r.zoomIn.y, r.zoomIn.w, r.zoomIn.h, 10);

  fill("#FFFFFF");
  textSize(compact ? 17 : 22);
  textAlign(CENTER, CENTER);
  text("－", r.zoomOut.x + r.zoomOut.w / 2, r.zoomOut.y + r.zoomOut.h / 2);
  text("＋", r.zoomIn.x + r.zoomIn.w / 2, r.zoomIn.y + r.zoomIn.h / 2);

  textSize(compact ? 14 : 17);
  text(`視角倍率：${Math.round(curZoom * 100)}%`, width / 2, r.zoomOut.y + r.zoomOut.h / 2);

  fill(autoFitMobileZoom && controlMode === "MOBILE" ? "#34C759" : "#334155");
  rect(r.autoFit.x, r.autoFit.y, r.autoFit.w, r.autoFit.h, 8);
  fill("#FFFFFF");
  textSize(min(13, r.panelW * 0.031));
  text("自動完整顯示 15 格高度（手機推薦）", r.autoFit.x + r.autoFit.w / 2, r.autoFit.y + r.autoFit.h / 2);

  fill(showItemGuides ? "#2A9D8F" : "#475569");
  rect(r.guideBtn.x, r.guideBtn.y, r.guideBtn.w, r.guideBtn.h, 8);
  fill("#FFFFFF");
  textSize(min(13, r.panelW * 0.030));
  text(showItemGuides ? "📖 新手道具提示：ON（首次獲得跳圖鑑）" : "📖 新手道具提示：OFF（不彈窗）", r.guideBtn.x + r.guideBtn.w / 2, r.guideBtn.y + r.guideBtn.h / 2);

  // 角色（12/9 晚：只能在關卡外換，關卡裡的 C 鍵拿掉了）
  let charOk = canSwitchCharacterNow();
  fill(!unlockedNewChar ? "#334155" : charOk ? (activeCharacterId === 1 ? "#7C3AED" : "#E76F51") : "#475569");
  rect(r.charBtn.x, r.charBtn.y, r.charBtn.w, r.charBtn.h, 8);
  fill(unlockedNewChar && charOk ? "#FFFFFF" : "#94A3B8");
  textSize(min(13, r.panelW * 0.030));
  let charName = activeCharacterId === 1 ? "星跡學者・萊昂" : "星火使者・艾莉亞";
  text(!unlockedNewChar ? "👤 角色：艾莉亞（擊敗沙暴巨蟲後可換萊昂）"
       : charOk ? `👤 角色：${charName}（點一下切換）`
       : `👤 角色：${charName}（關卡中不能換，請回大地圖）`,
       r.charBtn.x + r.charBtn.w / 2, r.charBtn.y + r.charBtn.h / 2);

  fill(controlMode === "PC" ? "#32ADE6" : "#334155");
  rect(r.modePc.x, r.modePc.y, r.modePc.w, r.modePc.h, 8);
  fill(controlMode === "MOBILE" ? "#34C759" : "#334155");
  rect(r.modeMob.x, r.modeMob.y, r.modeMob.w, r.modeMob.h, 8);

  fill("#FFFFFF");
  textSize(compact ? 12.5 : 14);
  text("💻 電腦鍵盤", r.modePc.x + r.modePc.w / 2, r.modePc.y + r.modePc.h / 2);
  text("📱 手機觸控", r.modeMob.x + r.modeMob.w / 2, r.modeMob.y + r.modeMob.h / 2);

  if (r.isMobileMode && r.editMobBtn) {
    fill("#F59E0B");
    rect(r.editMobBtn.x, r.editMobBtn.y, r.editMobBtn.w, r.editMobBtn.h, 8);
    fill("#1D2D44");
    textSize(min(13.5, r.panelW * 0.032));
    text("🎛 手機按鍵配置（自訂位置／大小／透明度）", r.editMobBtn.x + r.editMobBtn.w / 2, r.editMobBtn.y + r.editMobBtn.h / 2);
  }

  fill(audioMuted ? "#E63946" : "#475569");
  rect(r.muteBtn.x, r.muteBtn.y, r.muteBtn.w, r.muteBtn.h, 8);
  fill("#FFD166");
  rect(r.closeBtn.x, r.closeBtn.y, r.closeBtn.w, r.closeBtn.h, 8);

  fill("#FFFFFF");
  textSize(compact ? 12.5 : 14);
  text(audioMuted ? "🔇 音效：靜音" : "🔊 音效：開啟", r.muteBtn.x + r.muteBtn.w / 2, r.muteBtn.y + r.muteBtn.h / 2);
  fill("#1D2D44");
  text(r.menuBtn ? "✔ 完成" : "✔ 完成設定", r.closeBtn.x + r.closeBtn.w / 2, r.closeBtn.y + r.closeBtn.h / 2);
  if (r.menuBtn) {
    fill("#7C3AED"); rect(r.menuBtn.x, r.menuBtn.y, r.menuBtn.w, r.menuBtn.h, 8);
    fill("#FFFFFF"); text("🏠 回主選單", r.menuBtn.x + r.menuBtn.w / 2, r.menuBtn.y + r.menuBtn.h / 2);
  }
  pop();
}

// 現在能不能換角色：只在關卡外（大地圖、標題、選存檔、通關畫面）
function canSwitchCharacterNow() {
  return ["WORLD_MAP", "TITLE_DEMO", "DEVICE_SELECT", "SAVE_SELECT", "ALL_CLEAR"].indexOf(gameState) >= 0;
}

function handleSettingsModalClick(px, py) {
  let r = getSettingsModalRects();
  const inRect = (b) => (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h);
  if (inRect(r.zoomOut)) {
    autoFitMobileZoom = false;
    viewZoom = constrain(round((getEffectiveViewZoom() - 0.1) * 100) / 100, 0.45, 1.35);
    playSFX("mapMove");
  } else if (inRect(r.zoomIn)) {
    autoFitMobileZoom = false;
    viewZoom = constrain(round((getEffectiveViewZoom() + 0.1) * 100) / 100, 0.45, 1.35);
    playSFX("mapMove");
  } else if (inRect(r.autoFit)) {
    autoFitMobileZoom = true;
    viewZoom = constrain(height / (15 * TILE_SIZE), 0.45, 1.35);
    playSFX("powerup");
  } else if (inRect(r.guideBtn)) {
    showItemGuides = !showItemGuides;
    playSFX("mapMove");
  } else if (inRect(r.charBtn)) {
    if (unlockedNewChar && canSwitchCharacterNow()) {
      activeCharacterId = (activeCharacterId === 0) ? 1 : 0;
      playSFX("powerup");
      let slot = (typeof saveSystemState !== "undefined") ? saveSystemState.currentSlot : null;   // 換完馬上存檔
      if (slot && typeof canWriteSaveSlot === "function" && canWriteSaveSlot(slot) && !saveSystemState.disabledReason) saveGameToSlot(slot, "switch_character");
    } else playSFX("mapMove");
  } else if (inRect(r.modePc)) {
    controlMode = "PC";
    autoFitMobileZoom = false;
    viewZoom = 1.0;
    playSFX("mapMove");
  } else if (inRect(r.modeMob)) {
    controlMode = "MOBILE";
    autoFitMobileZoom = true;
    playSFX("mapMove");
  } else if (r.isMobileMode && r.editMobBtn && inRect(r.editMobBtn)) {
    if (typeof enterMobileControlsEditor === "function") {
      enterMobileControlsEditor();
    }
    playSFX("mapMove");
  } else if (r.menuBtn && inRect(r.menuBtn)) {
    showSettingsModal = false;
    openMenuConfirm("toMenu");
  } else if (inRect(r.muteBtn)) {
    audioMuted = !audioMuted;
    if (!audioMuted) playSFX("coin");
  } else if (inRect(r.closeBtn) || !inRect({ x: r.px, y: r.py, w: r.panelW, h: r.panelH })) {
    showSettingsModal = false;
    playSFX("mapMove");
  }
}

// =====================================================================
// 沙漠補給屋系統（兩個不重複 3 階道具 ＋ 中間新增 1UP 蘑菇，出門即打烊）
// =====================================================================
function openDesertShop() {
  if (!mapNodesData["2-SHOP"].isOpen) {
    playSFX("stomp");
    return;
  }
  // 隨機抽出 2 個不重複的 3 階道具（含沙漠新菇種）
  let tier3Pool = ["fire", "feather", "speed", "cactus", "chrono"];
  let idx1 = floor(random(tier3Pool.length));
  let item1 = tier3Pool.splice(idx1, 1)[0];
  let idx2 = floor(random(tier3Pool.length));
  let item2 = tier3Pool[idx2];

  // 左：3階道具A、中：1UP蘑菇、右：3階道具B
  shopItems = [item1, "1up", item2];
  showShopModal = true;
  playSFX("powerup");
}

function drawDesertShopModal() {
  push();
  fill(0, 0, 0, 180);
  noStroke();
  rect(0, 0, width, height);

  let boxW = min(520, width * 0.90);
  let boxH = min(290, height * 0.88);
  let bx = width / 2 - boxW / 2;
  let by = height / 2 - boxH / 2;
  let compact = (boxH < 265);

  stroke("#E63946");
  strokeWeight(6);
  fill("#FFF8E7");
  rect(bx, by, boxW, boxH, 20);

  let headerH = compact ? 32 : 40;
  noStroke();
  fill("#E63946");
  rect(bx + 18, by + 12, boxW - 36, headerH, 12);

  fill("#FFFFFF");
  textFont("sans-serif");
  textStyle(BOLD);
  textSize(min(compact ? 16 : 20, boxW * 0.041));
  textAlign(CENTER, CENTER);
  text("⛺ 沙漠綠洲補給屋（免費選領 1 項）", width / 2, by + 12 + headerH / 2);

  fill("#582F0E");
  textSize(compact ? 11.5 : 13);
  text("領取後帳篷將會打烊，通過任意關卡後再次營業！", width / 2, by + headerH + (compact ? 24 : 32));

  let slotW = (boxW - 72) / 3;
  let slotY = by + headerH + (compact ? 38 : 55);
  let slotH = max(84, boxH - (headerH + (compact ? 68 : 95)));

  const itemLabels = {
    fire: "星火聖焰",
    feather: "星翼披風",
    speed: "疾風星屑",
    cactus: "砂岩棘晶",
    chrono: "時之沙漏",
    "1up": "生命星露 1UP"
  };

  for (let i = 0; i < 3; i++) {
    let sx = bx + 20 + i * (slotW + 16);
    let type = shopItems[i];
    let iconY = slotY + slotH * 0.40;
    let iconScale = compact ? 1.05 : 1.3;

    stroke(type === "1up" ? "#38B000" : "#D4A373");
    strokeWeight(3);
    fill("#26160C");
    rect(sx, slotY, slotW, slotH, 14);

    if (type === "1up" && !(typeof itemArt !== "undefined" && itemArt["1up"] && itemArt["1up"].ok)) {   // 生命星露的圖沒載入時，畫原本的綠色蘑菇
      push();
      translate(sx + slotW / 2, iconY);
      scale(iconScale);
      noStroke();
      fill("#FFE4B5");
      rect(-8, 0, 16, 14, 3);
      fill("#38B000");
      arc(0, 2, 32, 28, PI, TWO_PI);
      fill(255);
      ellipse(-7, -5, 6, 6);
      ellipse(7, -5, 6, 6);
      ellipse(0, -9, 7, 7);
      pop();
    } else {
      drawPowerupIcon(type, sx + slotW / 2, iconY, iconScale);
    }

    noStroke();
    fill("#FFD166");
    textSize(min(13, slotW * 0.11));
    textAlign(CENTER, CENTER);
    text(itemLabels[type] || type, sx + slotW / 2, slotY + slotH * 0.80);
  }

  fill("#7F4F24");
  textSize(compact ? 11.5 : 13);
  textAlign(CENTER, BOTTOM);
  text("點擊上方任一補給品領取（或點擊視窗外直接離開）", width / 2, by + boxH - 10);
  pop();
}

// =====================================================================
// ESC 確認視窗（總製作人 12/7）
//   遊戲中（關卡、大地圖）按 ESC → 詢問是否回到主選單（手機在設定視窗裡有「回主選單」按鈕）
//   主選單（標題畫面、裝置選擇）按 ESC → 詢問是否退出遊戲；瀏覽器不允許時改顯示「請直接關閉分頁」
//   視窗開著時遊戲畫面停住（畫面定格在打開那一刻）
// =====================================================================
let menuConfirm = null;          // { kind: "toMenu" | "quit", sel: 0(確定)/1(取消), snapshot }
let quitBlockedScreen = false;   // 瀏覽器擋下關閉分頁時顯示的畫面

function openMenuConfirm(kind) {
  // 定格畫面在下一幀拍（先把設定視窗等關掉的畫面畫好再拍）
  menuConfirm = { kind, sel: 1, snapshot: null, needSnap: true };   // 預設選「取消」，避免手滑
  playSFX("mapMove");
}
function closeMenuConfirm() { menuConfirm = null; playSFX("mapMove"); }

function getMenuConfirmRects() {
  let w = min(440, width * 0.88), h = min(200, height * 0.6);
  let x = width / 2 - w / 2, y = height / 2 - h / 2;
  let bw = (w - 72) / 2, bh = min(46, h * 0.26);
  return { x, y, w, h, yes: { x: x + 24, y: y + h - bh - 20, w: bw, h: bh }, no: { x: x + 48 + bw, y: y + h - bh - 20, w: bw, h: bh } };
}

// 由 sketch.js 的 draw() 在每一幀最後呼叫
function drawMenuConfirmOverlay() {
  if (quitBlockedScreen) {
    push(); resetMatrix(); background(8, 10, 20); noStroke(); fill("#FFD166"); textFont("sans-serif"); textStyle(BOLD); textAlign(CENTER, CENTER);
    textSize(min(26, width * 0.05)); text("感謝遊玩《星火奧德賽》", width / 2, height / 2 - 40);
    fill("#E2E8F0"); textStyle(NORMAL); textSize(min(16, width * 0.034));
    text("瀏覽器不允許網頁自己關閉分頁，請直接關閉這個分頁。", width / 2, height / 2 + 4);
    fill("#94A3B8"); textSize(min(14, width * 0.03)); text("按任意鍵或點一下畫面回到遊戲", width / 2, height / 2 + 40);
    pop(); return;
  }
  if (!menuConfirm) return;
  let r = getMenuConfirmRects();
  push(); resetMatrix();
  if (menuConfirm.snapshot) { imageMode(CORNER); image(menuConfirm.snapshot, 0, 0, width, height); }
  noStroke(); fill(0, 0, 0, 165); rect(0, 0, width, height);
  stroke("#FFD166"); strokeWeight(4); fill("#1D2D44"); rect(r.x, r.y, r.w, r.h, 16);
  noStroke(); fill("#FFD166"); textFont("sans-serif"); textStyle(BOLD); textAlign(CENTER, CENTER);
  let quit = menuConfirm.kind === "quit";
  textSize(min(22, r.w * 0.055)); text(quit ? "要退出遊戲嗎？" : "要回到主選單嗎？", width / 2, r.y + r.h * 0.24);
  fill("#CBD5E1"); textStyle(NORMAL); textSize(min(14, r.w * 0.034));
  let note = quit ? "會關閉遊戲分頁" : (gameState === "PLAYING" ? "這一關的進度不會保留（大地圖上的進度已存檔）" : "目前進度會先存檔");
  text(note, width / 2, r.y + r.h * 0.45);
  for (let k = 0; k < 2; k++) {
    let b = k === 0 ? r.yes : r.no, on = menuConfirm.sel === k;
    stroke(on ? "#FFFFFF" : "#475569"); strokeWeight(on ? 3 : 1.5);
    fill(k === 0 ? (on ? "#E63946" : "#7F1D1D") : (on ? "#32ADE6" : "#1E3A5F")); rect(b.x, b.y, b.w, b.h, 10);
    noStroke(); fill("#FFFFFF"); textStyle(BOLD); textSize(min(16, b.h * 0.4));
    text(k === 0 ? (quit ? "退出遊戲" : "回主選單") : "取消", b.x + b.w / 2, b.y + b.h / 2);
  }
  pop();
}

function confirmMenuAction() {
  let kind = menuConfirm ? menuConfirm.kind : null;
  menuConfirm = null;
  if (kind === "toMenu") returnToMainMenu();
  else if (kind === "quit") tryQuitGame();
}

// 回傳 true 代表這次按鍵已由確認視窗處理
function handleMenuConfirmKey() {
  if (quitBlockedScreen) { quitBlockedScreen = false; return true; }
  if (!menuConfirm) return false;
  if (keyCode === LEFT_ARROW || keyCode === RIGHT_ARROW || key === 'a' || key === 'A' || key === 'd' || key === 'D') { menuConfirm.sel = 1 - menuConfirm.sel; playSFX("mapMove"); }
  else if (keyCode === ENTER || keyCode === 32) { if (menuConfirm.sel === 0) confirmMenuAction(); else closeMenuConfirm(); }
  else if (keyCode === ESCAPE) closeMenuConfirm();
  return true;
}
function handleMenuConfirmClick(px, py) {
  if (quitBlockedScreen) { quitBlockedScreen = false; return true; }
  if (!menuConfirm) return false;
  let r = getMenuConfirmRects();
  const inR = (b) => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h;
  if (inR(r.yes)) confirmMenuAction();
  else if (inR(r.no) || !inR(r)) closeMenuConfirm();
  return true;
}

function returnToMainMenu() {
  // 大地圖上的進度先存一次（關卡中途的進度本來就不存，跟回大地圖一樣）
  try {
    if (typeof saveSystemState !== "undefined" && saveSystemState.sessionStarted && gameState === "WORLD_MAP" &&
        typeof canWriteSaveSlot === "function" && canWriteSaveSlot(saveSystemState.currentSlot) &&
        !(typeof worldTransition !== "undefined" && worldTransition.active)) {
      saveGameToSlot(saveSystemState.currentSlot, "to_main_menu");
    }
  } catch (e) { console.error("回主選單前存檔失敗", e); }
  showSettingsModal = false; showExitMapConfirmModal = false; showMapItemDrawer = false; showShopModal = false;
  activeGuideData = null;
  if (typeof showCollectionBook !== "undefined") showCollectionBook = false;
  playSFX("powerup");
  startTitleDemo();
}

function tryQuitGame() {
  try { window.close(); } catch (e) { }
  // 網頁不是用程式開的分頁時，瀏覽器會忽略 window.close()：改顯示提示畫面
  setTimeout(() => { if (!window.closed) quitBlockedScreen = true; }, 300);
}

// =====================================================================
// 圖鑑（總製作人 12/7）：大地圖右上「📖 圖鑑」按鈕或 C 鍵打開
//   分頁：世界 1、世界 2（每關收集到幾個星火碎片）、道具圖鑑（沒取得的只留名稱，說明欄是大大的「？」）
//   ←／→ 換頁，ESC 或 C 關閉
// =====================================================================
let showCollectionBook = false;
let collectionBookPage = 0;
const COLLECTION_STAGES = ["1-1", "1-2", "1-5", "1-3", "1-4", "2-1", "2-2", "2-3", "2-4", "2-5"];
const COLLECTION_TABS = [{ label: "🌿 世界 1", world: 1 }, { label: "🏜 世界 2", world: 2 }, { label: "📖 道具圖鑑", items: true }];
const COLLECTION_ITEMS = ["mushroom", "fire", "feather", "speed", "cactus", "chrono", "star"];

// 打開時先翻到目前所在的世界
function openCollectionBook() { showCollectionBook = true; collectionBookPage = (currentWorld === 2) ? 1 : 0; playSFX("mapMove"); }
function closeCollectionBook() { showCollectionBook = false; playSFX("mapMove"); }

// 一關（主地圖＋密室）總共有幾個星火碎片：數地圖上的 'Z'；存檔裡的陣列比較長時以存檔為準
function getStageStarCoinTotal(stageId) {
  let parts = stageId.split("-"), w = int(parts[0]), l = int(parts[1]), total = 0;
  const cnt = (m) => (typeof countStarCoinsInMapStrings === "function" && Array.isArray(m)) ? countStarCoinsInMapStrings(m) : 0;
  try {
    if (w === 1) {
      let maps = { 1: ["MAP_1_1", "SECRET_1_1"], 2: ["MAP_1_2", "SECRET_1_2"], 3: ["MAP_1_3", "SECRET_1_3"], 4: ["MAP_1_4", "SECRET_1_4"] }[l] || [];
      for (let name of maps) { let m = (typeof window !== "undefined") ? window[name] : undefined; if (m === undefined) { try { m = eval(name); } catch (e) { m = null; } } total += cnt(m); }
    } else if (w === 2 && typeof buildWorld2Level === "function") {
      let d = buildWorld2Level(l);
      if (d) {
        total += cnt(d.mapStrings);
        if (d.subSecret) total += cnt(d.subSecret.mapStrings);
        if (Array.isArray(d.subSecrets)) for (let s of d.subSecrets) total += cnt(s.mapStrings);
      }
    }
  } catch (e) { console.error("計算星火碎片總數失敗", stageId, e); }
  let saved = (typeof collectedStarCoins === "object" && collectedStarCoins) ? collectedStarCoins[stageId] : null;
  if (Array.isArray(saved)) total = max(total, saved.length);
  return total;
}
function getStageStarCoinGot(stageId) {
  let saved = (typeof collectedStarCoins === "object" && collectedStarCoins) ? collectedStarCoins[stageId] : null;
  return Array.isArray(saved) ? saved.filter(Boolean).length : 0;
}

function getCollectionBookRects() {
  let w = min(780, width * 0.94), h = min(540, height * 0.92);
  let x = width / 2 - w / 2, y = height / 2 - h / 2;
  let tabW = min(170, (w - 120) / 3), tabH = min(38, h * 0.08);
  let tabs = COLLECTION_TABS.map((t, k) => ({ x: x + 24 + k * (tabW + 10), y: y + 16, w: tabW, h: tabH }));
  return { x, y, w, h, tabs,
    close: { x: x + w - 24 - 44, y: y + 14, w: 44, h: tabH + 4 },
    body: { x: x + 24, y: y + 24 + tabH + 12, w: w - 48, h: h - (24 + tabH + 12) - 20 } };
}

function drawCollectionBook() {
  let r = getCollectionBookRects();
  push();
  noStroke(); fill(0, 0, 0, 180); rect(0, 0, width, height);
  stroke("#FFD166"); strokeWeight(4); fill("#1D2D44"); rect(r.x, r.y, r.w, r.h, 18);
  textFont("sans-serif"); textAlign(CENTER, CENTER);
  for (let k = 0; k < r.tabs.length; k++) {
    let t = r.tabs[k], on = collectionBookPage === k;
    stroke(on ? "#FFD166" : "#475569"); strokeWeight(on ? 3 : 1.5); fill(on ? "#32527B" : "#22324A"); rect(t.x, t.y, t.w, t.h, 10);
    noStroke(); fill(on ? "#FFD166" : "#CBD5E1"); textStyle(BOLD); textSize(min(16, t.h * 0.42, t.w * 0.12));
    text(COLLECTION_TABS[k].label, t.x + t.w / 2, t.y + t.h / 2);
  }
  fill("#E63946"); rect(r.close.x, r.close.y, r.close.w, r.close.h, 10);
  fill("#FFFFFF"); textSize(20); text("✕", r.close.x + r.close.w / 2, r.close.y + r.close.h / 2);
  let tab = COLLECTION_TABS[collectionBookPage] || COLLECTION_TABS[0];
  if (tab.items) drawCollectionItemPage(r.body); else drawCollectionStarPage(r.body, tab.world);
  noStroke(); fill("#94A3B8"); textStyle(NORMAL); textSize(12); textAlign(CENTER, BOTTOM);
  text(controlMode === "MOBILE" ? "點分頁切換，點 ✕ 或外面關閉" : "←／→ 換頁　ESC 或 C 關閉", width / 2, r.y + r.h - 4);
  pop();
}

function drawCollectionStarPage(b, world) {
  let rows = COLLECTION_STAGES.filter(id => id.startsWith(world + "-")).map(id => ({ id, node: mapNodesData[id], got: getStageStarCoinGot(id), total: getStageStarCoinTotal(id) }));
  let sumGot = rows.reduce((s, q) => s + q.got, 0), sumTotal = rows.reduce((s, q) => s + q.total, 0);
  textAlign(LEFT, CENTER); textStyle(BOLD); fill("#FFD166"); textSize(min(17, b.w * 0.03));
  text(`世界 ${world}　收集 ${sumGot} / ${sumTotal}`, b.x + 6, b.y + 12);
  // 一個世界只有 4～5 關：一欄排下來，每列高一點
  let cols = 1, perCol = rows.length;
  let rowH = min(64, (b.h - 34) / max(perCol, 4)), colW = b.w;
  for (let i = 0; i < rows.length; i++) {
    let q = rows[i], cx = b.x + Math.floor(i / perCol) * colW, cy = b.y + 30 + (i % perCol) * rowH;
    let locked = !q.node || !q.node.unlocked;
    noStroke(); fill(i % 2 ? "#22324A" : "#273A55"); rect(cx + 2, cy + 2, colW - 8, rowH - 4, 8);
    // 關卡編號與名稱（2-5 是城堡，地圖上顯示為 2-4 魔王關，這裡照地圖的標籤）
    let label = q.node ? q.node.label : q.id;
    fill(locked ? "#64748B" : "#FFFFFF"); textStyle(BOLD); textSize(min(15, rowH * 0.34)); textAlign(LEFT, CENTER);
    text(label, cx + 12, cy + rowH / 2);
    textStyle(NORMAL); fill(locked ? "#64748B" : "#CBD5E1"); textSize(min(13, rowH * 0.3));
    text(locked ? "尚未解鎖" : (q.node.title || ""), cx + 12 + min(70, colW * 0.13), cy + rowH / 2);
    // 星火碎片格子：收集到的畫彩色，沒收集的畫暗色剪影
    let size = min(36, rowH * 0.62), gap = size + 6, sx = cx + colW - 14 - q.total * gap;
    for (let k = 0; k < q.total; k++) {
      let has = Array.isArray(collectedStarCoins[q.id]) && collectedStarCoins[q.id][k];
      let px = sx + k * gap + size / 2, py = cy + rowH / 2;
      if (typeof itemArt !== "undefined" && itemArt.starcoin && itemArt.starcoin.ok) {
        push(); if (!has) tint(40, 50, 70, 200); drawItemArt("starcoin", px, py, size); pop();
      } else { fill(has ? "#FFD166" : "#334155"); circle(px, py, size * 0.8); }
    }
    // 有騎士的關卡：星火大碎片一格（拿過就以炫彩顯示，總製作人 12/7）
    let hasKnight = typeof LEVEL_ENEMIES !== "undefined" && Array.isArray(LEVEL_ENEMIES[q.id]) && LEVEL_ENEMIES[q.id].some(e => e.type === "obsidianknight");
    if (hasKnight) {
      let big = size * 1.3, kx = sx - (q.total > 0 ? 10 : 0) - big / 2 - 4, ky = cy + rowH / 2;
      let got = typeof knightShardsGot === "object" && knightShardsGot[q.id];
      drawCollectionKnightShard(kx, ky, big, got);
    } else if (q.total === 0) { fill("#64748B"); textAlign(RIGHT, CENTER); textSize(12); text("沒有星火碎片", cx + colW - 14, cy + rowH / 2); }
  }
}

// 騎士的星火大碎片：拿過的畫成炫彩（顏色循環、彩虹光圈、閃光），沒拿過的畫暗色剪影
function drawCollectionKnightShard(x, y, size, got) {
  push();
  if (got) {
    colorMode(HSB, 360, 100, 100, 255);
    let h0 = (millis() * 0.12) % 360;
    noFill(); strokeWeight(3);
    for (let k = 0; k < 12; k++) { stroke((h0 + k * 30) % 360, 80, 100, 200); arc(x, y, size * 1.05, size * 1.05, k * PI / 6, (k + 1) * PI / 6); }
    noStroke();
    if (typeof itemArt !== "undefined" && itemArt.starcoin && itemArt.starcoin.ok) { tint(h0, 45, 100); drawItemArt("starcoin", x, y, size * 0.9); noTint(); }
    else { fill(h0, 70, 100); circle(x, y, size * 0.8); }
    fill(0, 0, 100, 200 * Math.max(0, Math.sin(millis() * 0.006))); let r = size * 0.18;   // 閃光
    quad(x + size * 0.28, y - size * 0.28 - r, x + size * 0.28 + r * 0.3, y - size * 0.28, x + size * 0.28, y - size * 0.28 + r, x + size * 0.28 - r * 0.3, y - size * 0.28);
  } else {
    noStroke(); fill(30, 40, 60); circle(x, y, size * 0.95);
    if (typeof itemArt !== "undefined" && itemArt.starcoin && itemArt.starcoin.ok) { tint(40, 50, 70, 200); drawItemArt("starcoin", x, y, size * 0.9); noTint(); }
  }
  pop();
}

function drawCollectionItemPage(b) {
  let cols = b.w > 560 ? 2 : 1, perCol = Math.ceil(COLLECTION_ITEMS.length / cols);
  let rowH = min(96, b.h / perCol), colW = b.w / cols;
  for (let i = 0; i < COLLECTION_ITEMS.length; i++) {
    let type = COLLECTION_ITEMS[i], db = POWERUP_GUIDE_DB[type]; if (!db) continue;
    let seen = typeof seenPowerups === "object" && seenPowerups[type];
    let cx = b.x + Math.floor(i / perCol) * colW, cy = b.y + (i % perCol) * rowH;
    noStroke(); fill(i % 2 ? "#22324A" : "#273A55"); rect(cx + 2, cy + 2, colW - 8, rowH - 4, 8);
    let icon = min(rowH * 0.6, 54);
    // 沒取得：有新圖的畫成暗色剪影；沒有圖時（程式畫的圖示沒辦法變暗）改畫暗色圓形
    let hasArt = typeof itemArt !== "undefined" && itemArt[type] && itemArt[type].ok;
    if (seen || hasArt) { push(); if (!seen) tint(25, 32, 48, 235); drawPowerupIcon(type, cx + 14 + icon / 2, cy + rowH / 2, icon / 40); pop(); }
    else { fill(20, 28, 42); circle(cx + 14 + icon / 2, cy + rowH / 2, icon * 0.78); }
    let tx = cx + 24 + icon, tw = colW - (tx - cx) - 14;
    // 標題一行放得下為止（太長就縮小字）
    textAlign(LEFT, TOP); textStyle(BOLD);
    let ts = min(15, rowH * 0.18); textSize(ts);
    while (ts > 10 && textWidth(db.title) > tw) { ts -= 0.5; textSize(ts); }
    fill(seen ? (db.color || "#FFD166") : "#94A3B8"); text(db.title, tx, cy + 8);
    if (!seen) {   // 沒取得：說明欄只放一個大大的「？」
      fill("#64748B"); textStyle(BOLD); textAlign(CENTER, CENTER); textSize(min(44, rowH * 0.5));
      text("？", tx + tw / 2, cy + 8 + ts + (rowH - 8 - ts) / 2);
      continue;
    }
    // 說明：中文沒有空格，自己一個字一個字換行；放不下的行省略
    textAlign(LEFT, TOP); textStyle(NORMAL); fill(seen ? "#E2E8F0" : "#64748B");
    let ds = min(12, rowH * 0.13); textSize(ds);
    let lineH = ds * 1.35, y = cy + 8 + ts + 6, maxY = cy + rowH - 6;
    for (let para of (db.desc || [])) {
      for (let line of wrapTextByWidth(para.replace(/^•\s*/, ""), tw)) {
        if (y + lineH > maxY) break;
        text(line, tx, y); y += lineH;
      }
    }
  }
}

// 依目前字型大小把一段文字切成每行不超過 maxW 的多行（中文逐字、英文單字盡量不拆）
function wrapTextByWidth(str, maxW) {
  let lines = [], cur = "";
  let tokens = str.match(/[A-Za-z0-9\[\]\(\)\-_'.,:!?%/+]+|\s+|./g) || [];
  for (let t of tokens) {
    if (textWidth(cur + t) <= maxW || cur === "") { cur += t; continue; }
    lines.push(cur.trimEnd()); cur = t.trimStart();
  }
  if (cur) lines.push(cur);
  return lines;
}

// 回傳 true 代表按鍵已處理（圖鑑開著時吃掉所有按鍵）
function handleCollectionBookKey() {
  if (!showCollectionBook) return false;
  if (keyCode === ESCAPE || key === 'c' || key === 'C') closeCollectionBook();
  else if (keyCode === LEFT_ARROW || key === 'a' || key === 'A') { collectionBookPage = max(0, collectionBookPage - 1); playSFX("mapMove"); }
  else if (keyCode === RIGHT_ARROW || key === 'd' || key === 'D') { collectionBookPage = min(COLLECTION_TABS.length - 1, collectionBookPage + 1); playSFX("mapMove"); }
  return true;
}
function handleCollectionBookClick(px, py) {
  if (!showCollectionBook) return false;
  let r = getCollectionBookRects();
  const inR = (b) => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h;
  let hit = r.tabs.findIndex(t => inR(t));
  if (hit >= 0) { collectionBookPage = hit; playSFX("mapMove"); }
  else if (inR(r.close) || !inR(r)) closeCollectionBook();
  return true;
}
