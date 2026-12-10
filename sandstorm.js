// =====================================================================
// sandstorm.js — 沙暴系統（第 6 步設計提案第 4 節，12/7 總製作人與 GPT 確認）
// ---------------------------------------------------------------------
// 哪些關卡有：世界 2 關卡設定（WORLD2_LEVEL_CONFIGS）的 hasSandstorm 為 true。
//   風向：設定的 sandstormWind（"left"／"right"，或 -1／1），沒寫就往左（逆著前進方向）。
//   2-1 地下秘室、2-4 補給屋、礦坑（主題 dark_mine）裡不會有沙暴。
// 循環：平靜 8 秒 → 預警 1.5 秒（畫面邊緣開始飄沙、出現風向箭頭）→ 沙暴 5 秒 → 回到平靜。
//   計時只在 PLAYING 時前進（暫停、死亡動畫、過場不算）。
// 風：沙暴期間每幀把主角往風的方向推約 0.6px（前後 0.4 秒漸強漸弱），跳躍的弧線也會被吹偏；
//   逆風走會變慢但走得動；前面是牆就不推。火球、刺針（含擬態仙人掌的刺針）也會被吹偏一點。
// 視野：畫面蓋上一層沙色霧，主角附近比較清楚、外圍比較濁，加上大量橫向飛沙。
// 效能：飛沙粒子上限 220，手機版減半。
//
// 掛載點：sketch.js（每幀 updateSandstorm／applySandstormWind，畫完世界後 drawSandstormOverlay）
// =====================================================================

const SANDSTORM_CALM_MS = 8000;
const SANDSTORM_WARN_MS = 1500;
const SANDSTORM_STORM_MS = 5000;
const SANDSTORM_WIND = 0.6;              // 每幀推主角幾 px
const SANDSTORM_PROJECTILE_WIND = 0.3;   // 每幀吹偏火球、刺針幾 px
const SANDSTORM_RAMP_MS = 400;           // 風漸強、漸弱的時間
const SANDSTORM_MAX_PARTICLES = 220;

let sandstorm = { mapRef: null, phase: "calm", t: 0, dir: -1, particles: [] };

function getCurrentLevelConfig() {
  if (currentWorld !== 2 || typeof WORLD2_LEVEL_CONFIGS === "undefined") return null;
  return WORLD2_LEVEL_CONFIGS[currentLevel] || null;
}

function isSandstormLevel() {
  let cfg = getCurrentLevelConfig();
  if (!cfg || !cfg.hasSandstorm) return false;
  if (typeof is2_1SubSecret !== "undefined" && is2_1SubSecret) return false;   // 密室
  if (window.isInMinerSupplyRoom) return false;                                 // 補給屋
  if (cfg.theme === "dark_mine") return false;                                  // 礦坑
  if (typeof sandwormBoss !== "undefined" && sandwormBoss && sandwormBoss.doorLocked) return false;   // 12/9 晚：2-5 Boss 房關門後沒有沙暴（開場、戰鬥看得清楚）
  return true;
}

function getSandstormDir() {
  let cfg = getCurrentLevelConfig(), w = cfg ? cfg.sandstormWind : undefined;
  if (w === "right" || w === 1) return 1;
  return -1;
}

// 換地圖（進關、進出密室、重生）時從平靜重新開始
function resetSandstormIfMapChanged() {
  if (sandstorm.mapRef === levelMap) return;
  sandstorm = { mapRef: levelMap, phase: "calm", t: 0, dir: getSandstormDir(), particles: [] };
}

// 每幀呼叫（sketch.js）
function updateSandstorm() {
  resetSandstormIfMapChanged();
  if (!isSandstormLevel() || gameState !== "PLAYING") return;
  sandstorm.t += deltaTime;
  let len = { calm: SANDSTORM_CALM_MS, warn: SANDSTORM_WARN_MS, storm: SANDSTORM_STORM_MS }[sandstorm.phase];
  if (sandstorm.t >= len) {
    sandstorm.t -= len;
    sandstorm.phase = { calm: "warn", warn: "storm", storm: "calm" }[sandstorm.phase];
  }
}

// 風的強度 0～1（只有沙暴期間有風，前後漸強漸弱）
function getSandstormStrength() {
  if (!isSandstormLevel() || sandstorm.phase !== "storm") return 0;
  let t = sandstorm.t;
  return constrain(Math.min(t, SANDSTORM_STORM_MS - t) / SANDSTORM_RAMP_MS, 0, 1);
}

// 視覺強度 0～1：預警期間慢慢起沙，沙暴期間全開
function getSandstormVisual() {
  if (!isSandstormLevel()) return 0;
  if (sandstorm.phase === "warn") return 0.35 * (sandstorm.t / SANDSTORM_WARN_MS);
  if (sandstorm.phase === "storm") return 0.35 + 0.65 * getSandstormStrength();
  return 0;
}

// 每幀呼叫（sketch.js，主角移動之前）：推主角、吹偏飛行物
function applySandstormWind(playerW, playerH) {
  let s = getSandstormStrength();
  if (s <= 0 || gameState !== "PLAYING") return;
  let dx = sandstorm.dir * SANDSTORM_WIND * s;
  if (!checkCollision(characterX + dx, characterY, playerW, playerH)) characterX += dx;   // 前面是牆就不推
  let pdx = sandstorm.dir * SANDSTORM_PROJECTILE_WIND * s;
  if (typeof playerFireballs !== "undefined") for (let fb of playerFireballs) fb.x += pdx;
  if (typeof cactusNeedles !== "undefined") for (let nd of cactusNeedles) nd.x += pdx;
  if (typeof mimicNeedles !== "undefined") for (let nd of mimicNeedles) nd.x += pdx;
}

// ---------------------------------------------------------------------
// 畫面（螢幕座標）：沙霧、飛沙、風向箭頭
// ---------------------------------------------------------------------
function drawSandstormOverlay() {
  let v = getSandstormVisual();
  let P = sandstorm.particles;
  if (v <= 0 && P.length === 0) return;
  let z = (typeof getEffectiveViewZoom === "function") ? getEffectiveViewZoom() : 1;
  let px = (characterX - cameraX) * z, py = (characterY - cameraY) * z;
  let dir = sandstorm.dir;
  push(); resetMatrix(); noStroke();

  // 沙霧：主角附近清楚、外圍濁
  if (v > 0) {
    let ctx = drawingContext;
    let r0 = Math.min(width, height) * 0.16, r1 = Math.max(width, height) * 0.62;
    let g = ctx.createRadialGradient(px, py, r0, px, py, r1);
    g.addColorStop(0, `rgba(222, 184, 120, ${0.10 * v})`);
    g.addColorStop(0.55, `rgba(214, 170, 100, ${0.42 * v})`);
    g.addColorStop(1, `rgba(196, 150, 84, ${0.72 * v})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  }

  // 飛沙粒子：預警時只從畫面邊緣（上風處）飄進來，沙暴時滿畫面
  let mobile = (typeof controlMode !== "undefined" && controlMode === "MOBILE");
  let cap = Math.floor(SANDSTORM_MAX_PARTICLES * (mobile ? 0.5 : 1));
  let want = Math.floor(cap * v);
  let spawnPerFrame = Math.min(12, want - P.length);
  for (let i = 0; i < spawnPerFrame; i++) {
    let warnOnly = sandstorm.phase === "warn";
    let x = (dir < 0) ? width + Math.random() * (warnOnly ? 40 : width * 0.3) : -Math.random() * (warnOnly ? 40 : width * 0.3);
    if (!warnOnly && Math.random() < 0.6) x = Math.random() * width;
    P.push({ x, y: Math.random() * height, sp: 6 + Math.random() * 10, len: 8 + Math.random() * 26, a: 120 + Math.random() * 120, wob: Math.random() * 6.28, dark: Math.random() < 0.45 });
  }
  for (let i = P.length - 1; i >= 0; i--) {
    let q = P[i];
    q.x += dir * q.sp * (0.4 + 0.6 * Math.max(v, 0.3));
    q.y += Math.sin(frameCount * 0.05 + q.wob) * 0.6;
    let fade = (v > 0) ? 1 : 0.9;
    q.a *= fade;
    if (q.x < -60 || q.x > width + 60 || q.a < 8) { P.splice(i, 1); continue; }
    // 亮沙、暗沙混著畫（背景本來就是沙色，只用亮色會看不清楚）
    if (q.dark) { stroke(150, 100, 45, q.a * 0.8); strokeWeight(2.5); } else { stroke(255, 246, 220, q.a); strokeWeight(2); }
    line(q.x, q.y, q.x - dir * q.len, q.y);
  }
  noStroke();

  // 風向箭頭：預警時在上風處的畫面邊緣閃，沙暴時小小的留在上方
  if (sandstorm.phase === "warn" || sandstorm.phase === "storm") {
    let blink = sandstorm.phase === "warn" ? ((millis() % 400) < 260) : true;
    if (blink) {
      let big = sandstorm.phase === "warn";
      let ax = (dir < 0) ? width - (big ? 110 : 70) : (big ? 110 : 70), ay = big ? height * 0.42 : 150;
      let s = big ? 1 : 0.55;
      fill(255, 236, 190, 230); stroke(120, 80, 30, 230); strokeWeight(3 * s);
      beginShape();
      vertex(ax + dir * 40 * s, ay);
      vertex(ax, ay - 26 * s); vertex(ax, ay - 12 * s); vertex(ax - dir * 40 * s, ay - 12 * s);
      vertex(ax - dir * 40 * s, ay + 12 * s); vertex(ax, ay + 12 * s); vertex(ax, ay + 26 * s);
      endShape(CLOSE);
      noStroke(); fill(255, 236, 190, 230); textAlign(CENTER, TOP); textStyle(BOLD); textSize(big ? 18 : 12);
      text(big ? "沙暴來襲！" : "沙暴", ax, ay + 32 * s);
    }
  }
  pop();
}
