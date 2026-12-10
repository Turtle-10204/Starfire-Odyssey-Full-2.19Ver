// =====================================================================
// airship_level.js — 黑曜石騎士飛船關（總製作人 12/7 設計流程）
// ---------------------------------------------------------------------
// 大地圖：1-2 第一次通關回到大地圖時，騎士駕駛的飛船從天而降，停在 1-2 → 1-3 的吊橋上擋住去路。
//   飛船是一個節點（內部編號 1-5，關卡資料 MAP_1_5／LEVEL_ENEMIES["1-5"]），角色往前走到飛船就自動進關。
// 關卡：飛船甲板上的「準備室」（星火匣、中繼旗）→ 黑曜石騎士房（'J' 門，騎士的招式與獎勵沿用 miniboss_knight.js）。
// 打倒騎士、拿到星火大碎片後：飛船爆炸 → 劇情對話→ 畫面變白 → 回大地圖，角色從飛船跳下、走向 1-3。
//   之後飛船殘骸掛在吊橋下面當地標，還能再進去重打（獎勵照騎士的規則：每次進關只給一次）。
//
// 掛載點：
//   level_flow.js  startLevel()：世界 1 第 5 關 → loadAirshipLevel()
//   sketch.js      applySkyBackground()：drawAirshipSky()；draw()：AIRSHIP_FINALE 狀態畫 drawAirshipFinale()；
//                  1-2 第一次通關：startMapAirshipDescent()
//   level_tiles.js drawMap()：飛船關的 'G' 畫甲板與船身、'B' 畫木箱
//   entities.js    updateEnemies()：updateAirshipLevel()（偵測騎士打倒、獎勵拿完 → 開始結尾）
//   input.js       結尾對話按任意鍵／點一下前進；飛船降落時大地圖不能操作
//   ui_worldmap.js 節點資料、道路、大地圖演出（降落、跳下飛船、白畫面淡出）
//   worldmap_art.js wmAirship()：大地圖上的飛船（降落中、停在橋上、殘骸）
// =====================================================================

const AIRSHIP_LEVEL_NUM = 5;            // 世界 1 第 5 關（大地圖上在 1-2 與 1-3 之間）
const AIRSHIP_NODE_ID = "1-5";
const AIRSHIP_DESCENT_MS = 2200;        // 大地圖：飛船降落演出
const AIRSHIP_HOP_MS = 650;             // 大地圖：角色從飛船跳下
const AIRSHIP_WHITE_FADE_MS = 700;      // 大地圖：白畫面淡出
const AIRSHIP_FINALE_BOOM_MS = 2600;    // 關卡：飛船爆炸
const AIRSHIP_FINALE_WHITE_MS = 900;    // 關卡：畫面變白
const AIRSHIP_DONE_DELAY_MS = 1200;     // 騎士打倒且獎勵拿完後，等這麼久才開始爆炸

// 劇情對話（總製作人 12/7 提供）；{name} 會換成目前角色的名字；講完畫面變白、角色跳下飛船
const AIRSHIP_FINALE_LINES = [
  { who: "{name}", text: "他們就這麼喜歡玩自爆嗎？！" },
  { who: "{name}", text: "這裡不能待了，必須趕緊走" },
  { who: "{name}", text: "自從他們來到這裡就變成這樣了..." },
  { who: "星火核心", text: "*星火核心共鳴聲*" },
  { who: "{name}", text: "嗯？" },
  { who: "{name}", text: "原來你有自我意識嗎？" },
  { who: "{name}", text: "放心吧，我一定會完成我的使命的" }
];

// 飛船甲板：左邊準備室（星火匣、星火幣、中繼旗 'R'），'J' 兩欄之間是騎士所在的船艙
//   12/7 實機回饋後改版：船艙加屋頂（第 1 列）、門 14 格高；船艙內 40 格寬、地板全平（原本兩排木箱會讓暴怒後的騎士卡在底下）
//   船艙內上下有 14 格空間（騎士跳躍最高約 11 格＋身高 2 格，碰不到屋頂）
const MAP_1_5 = [
  "GG                                                              GGG",
  "GG                    GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG",
  "GG                    J                                        JGGG",
  "GG                    J                                        JGGG",
  "GG                    J                                        JGGG",
  "GG                    J                                        JGGG",
  "GG                    J                                        JGGG",
  "GG                    J                                        JGGG",
  "GG                    J                                        JGGG",
  "GG                    J                                        JGGG",
  "GG                    J                                        JGGG",
  "GG                    J                                        JGGG",
  "GG     BMB         R  J                                        JGGG",
  "GG                 R  J                                        JGGG",
  "GG           OOOO  R  J                                        JGGG",
  "GG                 R  J                                        JGGG",
  "GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG",
  "GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG"
];
LEVEL_ENEMIES["1-5"] = [
  { "type": "obsidianknight", "col": 48, "row": 15 }
];

function isAirshipLevel() {
  return typeof currentWorld !== "undefined" && currentWorld === 1 && currentLevel === AIRSHIP_LEVEL_NUM;
}

function loadAirshipLevel() {
  is1_2Intro = false;
  airshipFinale = null;
  airshipDoneAt = null;
  airshipFacadeA = 1;
  loadLevelMap(MAP_1_5);
  spawnLevelEnemies(AIRSHIP_LEVEL_NUM);
}

// ---------------------------------------------------------------------
// 關卡畫面：天空（往後飄的雲表示飛船在飛）、甲板、木箱
// ---------------------------------------------------------------------
function drawAirshipSky() {
  background("#7DB6F5");
  push();
  resetMatrix();
  noStroke();
  // 天空漸層（上深下淺）
  for (let i = 0; i < 8; i++) {
    let t = i / 7;
    fill(lerp(70, 190, t), lerp(120, 225, t), lerp(215, 255, t));
    rect(0, height * i / 8, width, height / 8 + 1);
  }
  // 太陽
  fill(255, 245, 200, 90); circle(width * 0.82, height * 0.18, 150);
  fill(255, 250, 225); circle(width * 0.82, height * 0.18, 70);
  // 三層雲：越近越大越快，往左飄（飛船往右飛）
  let t = millis() * 0.001;
  const layers = [[0.25, 18, 0.32, 150], [0.55, 40, 0.5, 190], [0.85, 85, 0.78, 235]];
  for (let [sz, spd, yf, a] of layers) {
    fill(255, 255, 255, a);
    let span = width + 400;
    for (let k = 0; k < 5; k++) {
      let x = ((k * 397 + 120 - t * spd * (0.6 + sz)) % span + span) % span - 200;
      let y = height * (yf - 0.1) + ((k * 53) % 70) - 35;
      let w = 120 + sz * 160;
      ellipse(x, y, w, w * 0.32);
      ellipse(x + w * 0.25, y - w * 0.08, w * 0.6, w * 0.3);
      ellipse(x - w * 0.22, y + w * 0.03, w * 0.5, w * 0.22);
    }
  }
  // 速度線
  stroke(255, 255, 255, 70); strokeWeight(2);
  for (let k = 0; k < 6; k++) {
    let y = height * (0.15 + k * 0.12), x = ((k * 211 - t * 420) % (width + 200) + width + 200) % (width + 200) - 100;
    line(x, y, x + 60, y);
  }
  pop();
}

// 甲板（最上面一層是木板＋欄杆柱，下面是船身）
function drawAirshipDeckTile(tileX, tileY, row, col) {
  let above = (row > 0 && levelMap[row - 1]) ? levelMap[row - 1][col] : ' ';
  let isTop = !(above === 'G' || above === 'B');
  let T = TILE_SIZE;
  push(); noStroke();
  if (isTop) {
    fill("#8A5A34"); rect(tileX, tileY, T, T);
    fill("#B9824F"); rect(tileX, tileY, T, 10);                 // 甲板木板
    fill("#6E4325"); rect(tileX, tileY + 10, T, 3);
    fill("#D9A46B"); rect(tileX, tileY, T, 2);
    fill("#6E4325"); rect(tileX + ((col * 17) % 30) + 4, tileY + 2, 2, 7);   // 木板接縫
    fill("#5C3A22"); rect(tileX, tileY + 13, T, T - 13);         // 船身
    fill("#7A4B2A"); rect(tileX, tileY + 22, T, 4);
    fill("#C9A227"); circle(tileX + 10, tileY + 30, 4); circle(tileX + 30, tileY + 30, 4);   // 鉚釘
  } else {
    fill("#4A2E1B"); rect(tileX, tileY, T, T);
    fill("#5C3A22"); rect(tileX, tileY + 4, T, 12);
    fill("#3A2414"); rect(tileX, tileY + T - 4, T, 4);
    fill("#C9A227"); circle(tileX + 20, tileY + 10, 4);
  }
  pop();
}

// ---------------------------------------------------------------------
// 船艙：裡面的木牆（畫在敵人與主角後面）、外牆（主角在船艙外時蓋住整個船艙，看不到裡面的騎士）
// ---------------------------------------------------------------------
let airshipFacadeA = 1;
const AIRSHIP_PORTHOLE_R = 36;   // 船艙舷窗半徑（12/9 晚挖空後放大一點，看得到外面的天空）

function getAirshipCabin() {
  let rooms = (typeof getMiniBossRooms === "function") ? getMiniBossRooms() : [];
  return rooms.length ? rooms[0] : null;
}

// sketch.js 畫世界一開始呼叫（世界座標）
function drawAirshipCabinBack() {
  if (!isAirshipLevel()) return;
  let rm = getAirshipCabin(); if (!rm) return;
  // 右邊那扇門打完會打開，門那一欄後面也要是木牆（12/8 總製作人實機：原本露出天空像破圖）；舷窗、吊燈不畫出牆外
  let T = TILE_SIZE, x0 = rm.innerLeft * T, x1 = (rm.right + 1) * T, y0 = rm.top * T, y1 = (rm.bottom + 1) * T;
  // 12/9 晚：舷窗挖空，直接看到後面的飛船背景圖（窗外的天空、雲會跟著鏡頭視差移動）；
  //   之前是畫一個藍色圓＋一朵每秒跳回原位的小雲，看起來像時間在倒轉
  let wy = y0 + (y1 - y0) * 0.35, wins = [];
  for (let x = x0 + 160; x < x1; x += 320) wins.push(x + 160);
  push(); noStroke();
  drawingContext.save();
  drawingContext.beginPath(); drawingContext.rect(x0, y0, x1 - x0, y1 - y0);
  for (let wx of wins) { drawingContext.moveTo(wx + AIRSHIP_PORTHOLE_R, wy); drawingContext.arc(wx, wy, AIRSHIP_PORTHOLE_R, 0, Math.PI * 2, true); }   // 舷窗的洞
  drawingContext.clip("evenodd");
  fill("#3B2516"); rect(x0, y0, x1 - x0, y1 - y0);
  for (let y = y0; y < y1; y += 20) { fill((y / 20) % 2 ? "#432A19" : "#3B2516"); rect(x0, y, x1 - x0, 20); fill("#2A1A0F"); rect(x0, y + 18, x1 - x0, 2); }
  for (let x = x0 + 160; x < x1; x += 320) { fill("#2A1A0F"); rect(x - 8, y0, 16, y1 - y0); }   // 柱子
  for (let wx of wins) { fill("#C9A227"); circle(wx, wy, AIRSHIP_PORTHOLE_R * 2 + 14); }   // 舷窗的金框（洞的部分不會畫到）
  for (let x = x0 + 80; x < x1; x += 320) {   // 吊燈
    stroke("#2A1A0F"); strokeWeight(2); line(x, y0, x, y0 + 50); noStroke();
    fill(255, 200, 90, 60 + 20 * sin(millis() * 0.004 + x)); circle(x, y0 + 60, 54);
    fill("#FFD166"); rect(x - 7, y0 + 50, 14, 18, 3);
  }
  drawingContext.restore();
  drawingContext.save();
  drawingContext.beginPath(); drawingContext.rect(x0, y0, x1 - x0, y1 - y0); drawingContext.clip();
  for (let wx of wins) {   // 玻璃反光（很淡，看得出是窗戶）
    let d = AIRSHIP_PORTHOLE_R * 2; fill(255, 255, 255, 55); arc(wx, wy, d, d, PI * 1.1, PI * 1.5);
    noFill(); stroke(120, 80, 20, 160); strokeWeight(2); circle(wx, wy, d); noStroke();
  }
  drawingContext.restore();
  pop();
}

// sketch.js 畫完主角、浮動文字之前呼叫（世界座標）
function drawAirshipCabinFacade() {
  if (!isAirshipLevel()) return;
  let rm = getAirshipCabin(); if (!rm) return;
  let T = TILE_SIZE, x0 = rm.innerLeft * T, x1 = (rm.innerRight + 1) * T, y0 = rm.top * T, y1 = (rm.bottom + 1) * T;
  // 主角身體一進到船艙就淡出；走出船艙（打完要離開時）再淡入
  let inside = characterX + 10 > x0 && characterX - 10 < x1 && characterY > y0 && characterY < y1;
  airshipFacadeA = lerp(airshipFacadeA, inside ? 0 : 1, 0.18);
  if (airshipFacadeA < 0.02) return;
  let A = 255 * airshipFacadeA;
  push(); noStroke();
  fill(140, 92, 52, A); rect(x0, y0, x1 - x0, y1 - y0);
  for (let y = y0; y < y1; y += 24) { fill(120, 78, 44, A); rect(x0, y + 21, x1 - x0, 3); }
  for (let x = x0; x < x1; x += 200) { fill(92, 58, 34, A); rect(x, y0, 10, y1 - y0); }
  fill(201, 162, 39, A); rect(x0, y0, x1 - x0, 8); rect(x0, y1 - 10, x1 - x0, 10);   // 金色飾邊
  for (let x = x0 + 100; x < x1 - 40; x += 200) {   // 外牆的圓窗（暗的，看不到裡面）
    let wy = y0 + (y1 - y0) * 0.35;
    fill(201, 162, 39, A); circle(x, wy, 50);
    fill(30, 22, 36, A); circle(x, wy, 38);
    fill(255, 255, 255, 50 * airshipFacadeA); arc(x, wy, 38, 38, PI * 1.1, PI * 1.5);
  }
  // 騎士的紋章
  let cx = (x0 + x1) / 2, cy = y0 + (y1 - y0) * 0.62;
  fill(28, 20, 36, A); beginShape(); vertex(cx - 34, cy - 40); vertex(cx + 34, cy - 40); vertex(cx + 30, cy + 10); vertex(cx, cy + 42); vertex(cx - 30, cy + 10); endShape(CLOSE);
  fill(124, 92, 191, A); rect(cx - 4, cy - 30, 8, 52); rect(cx - 20, cy - 12, 40, 8);
  pop();
}

function drawAirshipCrateTile(tileX, tileY) {
  let T = TILE_SIZE;
  push();
  stroke("#3E2614"); strokeWeight(2);
  fill("#B07A42"); rect(tileX + 1, tileY + 1, T - 2, T - 2, 3);
  stroke("#7A4B2A"); strokeWeight(3);
  line(tileX + 5, tileY + 5, tileX + T - 5, tileY + T - 5);
  line(tileX + T - 5, tileY + 5, tileX + 5, tileY + T - 5);
  noStroke(); fill(255, 230, 180, 70); rect(tileX + 3, tileY + 3, T - 6, 3);
  pop();
}

// ---------------------------------------------------------------------
// 結尾：騎士打倒且星火大碎片拿完 → 飛船爆炸 → 對話 → 變白 → 回大地圖
// ---------------------------------------------------------------------
let airshipFinale = null;     // { t0, snap, phase: "BOOM"|"TALK"|"WHITE", line, phaseT0, booms: [] }
let airshipDoneAt = null;

function updateAirshipLevel() {
  if (!isAirshipLevel() || gameState !== "PLAYING" || airshipFinale) return;
  let k = (typeof enemies !== "undefined") ? enemies.find(e => e.type === "obsidianknight") : null;
  let rewardsLeft = (typeof knightRewards !== "undefined") ? knightRewards.length : 0;
  let beaten = !k || k.defeated;   // 騎士打倒 0.9 秒後會從 enemies 移除，所以「找不到騎士」也算打倒
  if (!beaten || rewardsLeft > 0) { airshipDoneAt = null; return; }
  if (airshipDoneAt === null) airshipDoneAt = millis();
  if (millis() - airshipDoneAt >= AIRSHIP_DONE_DELAY_MS) startAirshipFinale();
}

function startAirshipFinale() {
  // 定格畫面在下一幀 drawAirshipFinale() 一開始才抓（這時畫布上是完整的上一幀；在 updateEnemies 裡抓會少了地板和角色）
  airshipFinale = { t0: millis(), phaseT0: millis(), phase: "BOOM", line: 0, snap: null, needSnap: true, booms: [], nextBoom: 0 };
  gameState = "AIRSHIP_FINALE";
  playSFX("bump");
}

function getAirshipCharacterName() {
  return (typeof activeCharacterId !== "undefined" && activeCharacterId === 1) ? "萊昂" : "艾莉亞";
}

// 由 sketch.js 的 draw() 在 AIRSHIP_FINALE 狀態時呼叫
function drawAirshipFinale() {
  let F = airshipFinale;
  if (!F) { gameState = "PLAYING"; return; }
  if (F.needSnap) { F.needSnap = false; try { F.snap = get(); } catch (err) { F.snap = null; } }
  let now = millis(), e = now - F.phaseT0;
  push(); resetMatrix();
  // 定格畫面（爆炸期間越晃越大）
  let shake = 0;
  if (F.phase === "BOOM") shake = 2 + 10 * min(1, e / AIRSHIP_FINALE_BOOM_MS);
  else if (F.phase === "TALK") shake = 1.5;
  let sx = (Math.random() - 0.5) * shake * 2, sy = (Math.random() - 0.5) * shake * 2;
  if (F.snap) { imageMode(CORNER); image(F.snap, sx, sy, width, height); } else background(40);

  // 爆炸：每 120～220ms 冒一團火球
  if (F.phase !== "WHITE" && now >= F.nextBoom) {
    F.booms.push({ x: Math.random() * width, y: height * (0.35 + Math.random() * 0.6), t0: now, r: 40 + Math.random() * 70 });
    F.nextBoom = now + (F.phase === "BOOM" ? 120 + Math.random() * 100 : 380 + Math.random() * 300);
    if (F.phase === "BOOM" && Math.random() < 0.35) playSFX("bump");
  }
  noStroke();
  for (let b of F.booms) {
    let p = (now - b.t0) / 650;
    if (p > 1) continue;
    let r = b.r * (0.4 + p * 0.9);
    fill(80, 70, 70, 140 * (1 - p)); circle(b.x + sx, b.y + sy - p * 30, r * 1.3);     // 煙
    fill(255, 120, 30, 230 * (1 - p)); circle(b.x + sx, b.y + sy, r);
    fill(255, 220, 90, 255 * (1 - p)); circle(b.x + sx, b.y + sy, r * 0.55);
    fill(255, 255, 230, 255 * (1 - p)); circle(b.x + sx, b.y + sy, r * 0.22);
  }
  F.booms = F.booms.filter(b => now - b.t0 < 650);
  // 爆炸閃光
  if (F.phase === "BOOM") { fill(255, 240, 200, 60 * Math.max(0, Math.sin(now * 0.03))); rect(0, 0, width, height); }

  if (F.phase === "BOOM" && e >= AIRSHIP_FINALE_BOOM_MS) { F.phase = "TALK"; F.phaseT0 = now; F.line = 0; }
  if (F.phase === "TALK") drawAirshipDialog(F);
  if (F.phase === "WHITE") {
    let p = min(1, e / AIRSHIP_FINALE_WHITE_MS);
    fill(255, 255, 255, 255 * p); rect(0, 0, width, height);
    if (p >= 1) { pop(); finishAirshipFinale(); return; }
  }
  pop();
}

function drawAirshipDialog(F) {
  let L = AIRSHIP_FINALE_LINES[F.line] || AIRSHIP_FINALE_LINES[AIRSHIP_FINALE_LINES.length - 1];
  let bw = min(760, width * 0.9), bh = min(140, height * 0.26);
  let bx = width / 2 - bw / 2, by = height - bh - 24;
  fill(0, 0, 0, 90); rect(0, 0, width, height);
  stroke("#FFD166"); strokeWeight(4); fill(20, 28, 48, 235); rect(bx, by, bw, bh, 14);
  noStroke(); textFont("sans-serif"); textAlign(LEFT, TOP);
  fill("#FFD166"); textStyle(BOLD); textSize(min(20, bw * 0.03));
  text(L.who.replace("{name}", getAirshipCharacterName()), bx + 24, by + 16);
  fill("#F1F5F9"); textStyle(NORMAL); textSize(min(22, bw * 0.032));
  // 12/8：改成逐字出現（跟序章、騎士對話一樣），搭配角色說話聲（dialog_voice.js）
  let full = L.text.replace("{name}", getAirshipCharacterName());
  let n = getAirshipDialogShownChars(full);
  text(full.slice(0, n), bx + 24, by + 52, bw - 48, bh - 60);
  if (typeof dialogVoiceTick === "function") dialogVoiceTick(L.who.replace("{name}", getAirshipCharacterName()), "airship:" + F.line, n, full);
  let blink = (millis() % 900) < 500;
  if (blink) { fill("#FFD166"); textAlign(RIGHT, BOTTOM); textSize(14); text(controlMode === "MOBILE" ? "點一下繼續 ▼" : "按任意鍵繼續 ▼", bx + bw - 18, by + bh - 10); }
  // 字跑完後至少停 0.4 秒才能跳過，太久沒按也會自己往下（字跑完再等 2.5 秒，最少 4 秒）
  if (millis() - F.phaseT0 > Math.max(4000, full.length * AIRSHIP_TYPE_MS + 2500)) advanceAirshipDialog();
}

const AIRSHIP_TYPE_MS = 40;   // 結尾對話逐字出現：每個字幾毫秒
function getAirshipDialogShownChars(full) {
  return constrain(Math.floor((millis() - airshipFinale.phaseT0) / AIRSHIP_TYPE_MS), 0, full.length);
}
function advanceAirshipDialog() {
  let F = airshipFinale;
  if (!F) return;
  if (F.phase === "BOOM") { if (millis() - F.phaseT0 > 800) { F.phase = "TALK"; F.phaseT0 = millis(); F.line = 0; } return; }
  if (F.phase === "TALK") {   // 字還在跑：按一下先顯示整句
    let L = AIRSHIP_FINALE_LINES[F.line], full = L ? L.text.replace("{name}", getAirshipCharacterName()) : "";
    let typedAt = full.length * AIRSHIP_TYPE_MS;
    if (millis() - F.phaseT0 < typedAt) { F.phaseT0 = millis() - typedAt; return; }
    if (millis() - F.phaseT0 < typedAt + 400) return;
  }
  if (F.phase !== "TALK") return;
  F.line++;
  F.phaseT0 = millis();
  playSFX("mapMove");
  if (F.line >= AIRSHIP_FINALE_LINES.length) { F.phase = "WHITE"; F.phaseT0 = millis(); }
}

// 由 input.js 呼叫：結尾演出期間吃掉所有按鍵／點擊。回傳 true 代表已處理
function handleAirshipFinaleInput() {
  if (gameState !== "AIRSHIP_FINALE") return false;
  advanceAirshipDialog();
  return true;
}

function finishAirshipFinale() {
  airshipFinale = null;
  airshipDoneAt = null;
  if (typeof resetAllCheckpoints === "function") resetAllCheckpoints();
  if (typeof commitStageStarCoins === "function") commitStageStarCoins();
  let node = mapNodesData[AIRSHIP_NODE_ID];
  if (node) {
    node.cleared = true;
    for (let nextId of (node.nextNormal || [])) if (mapNodesData[nextId]) mapNodesData[nextId].unlocked = true;
  }
  if (mapNodesData["2-SHOP"]) mapNodesData["2-SHOP"].isOpen = true;
  currentWorld = 1;
  gameState = "WORLD_MAP";
  // 角色從飛船跳下（站在飛船的位置），落地後自己走向 1-3
  let n = getWorldMapNodes().find(q => q.id === AIRSHIP_NODE_ID);
  if (n && typeof snapMapAvatarTo === "function") snapMapAvatarTo(n);
  selectedMapNode = "1-3";
  mapAirshipFx.hopT0 = millis();
  mapAirshipFx.whiteT0 = millis();
  if (typeof saveSystemOnLevelCleared === "function") saveSystemOnLevelCleared(AIRSHIP_NODE_ID);
}

// ---------------------------------------------------------------------
// 大地圖演出
// ---------------------------------------------------------------------
let mapAirshipFx = { descentT0: null, hopT0: null, whiteT0: null };

// 1-2 第一次通關回到大地圖時呼叫（sketch.js）
function startMapAirshipDescent() {
  mapAirshipFx.descentT0 = millis();
  playSFX("bump");
}
// 飛船降落進度 0～1（沒有在降落時回傳 1）
function getMapAirshipDescentProgress() {
  if (mapAirshipFx.descentT0 === null) return 1;
  let p = (millis() - mapAirshipFx.descentT0) / AIRSHIP_DESCENT_MS;
  if (p >= 1) { mapAirshipFx.descentT0 = null; return 1; }
  return p;
}
// 降落、跳下飛船期間不能操作大地圖
function isMapAirshipCutsceneActive() {
  return mapAirshipFx.descentT0 !== null || (mapAirshipFx.hopT0 !== null && millis() - mapAirshipFx.hopT0 < AIRSHIP_HOP_MS);
}
// 角色跳下飛船的高度偏移（往上是負的）；沒有在跳時回傳 0
function getMapAvatarHopOffset() {
  if (mapAirshipFx.hopT0 === null) return 0;
  let p = (millis() - mapAirshipFx.hopT0) / AIRSHIP_HOP_MS;
  if (p >= 1) { mapAirshipFx.hopT0 = null; return 0; }
  let s = (typeof wmPX === "function") ? wmPX() : 3;
  return -(1 - p) * 10 * s - Math.sin(p * Math.PI) * 6 * s;   // 從甲板（高 10 格像素）跳下，中間往上一點
}
// 大地圖最上層：回到大地圖時白畫面淡出
function drawMapAirshipOverlay() {
  if (mapAirshipFx.whiteT0 === null) return;
  let p = (millis() - mapAirshipFx.whiteT0) / AIRSHIP_WHITE_FADE_MS;
  if (p >= 1) { mapAirshipFx.whiteT0 = null; return; }
  push(); resetMatrix(); noStroke(); fill(255, 255, 255, 255 * (1 - p)); rect(0, 0, width, height); pop();
}
