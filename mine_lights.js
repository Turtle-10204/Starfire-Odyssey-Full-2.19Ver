// =====================================================================
// mine_lights.js — 2-4 礦坑光源（第 6 步設計提案第 5 節，12/7 總製作人與 GPT 確認）
// ---------------------------------------------------------------------
// 沿用 world2_miner.js 的礦工頭燈與火把作法（在暗幕上用 destination-out 挖光、再用 lighter 疊暖色光暈），新增：
//   岩漿：每段相連的岩漿表面（同一列、左右相連的 'L'，上面不是岩漿）合成「一個」膠囊形光，
//         左右各多照約 2.5 格、上方約 2.5 格，帶輕微閃爍；同一段只畫一次，不會一格一格疊得太亮。
//   火球（星火聖焰）：跟著火球移動，半徑約 1.5 格。
//   爆炸（炸彈甲蟲等，bomb_beetle.js 的 bombBlasts）：半徑約 4 格，0.6 秒內淡出。
//   不算光源：炸彈甲蟲本身（巡邏時不發光，衝刺時的紅光只是警示效果）。
// 效能：畫面外的光源不畫；同一幀最多 MINE_LIGHT_MAX 個（離主角近的優先）。
//
// 掛載點：world2_miner.js 的 drawMinerLampAndTorches()：挖光時呼叫 cutMineExtraLights(dctx)、
//   疊光暈時呼叫 glowMineExtraLights(ctx)（兩個 context 都已經換成世界座標）
// =====================================================================

const MINE_LAVA_LIGHT_R = 2.5;        // 格
const MINE_FIREBALL_LIGHT_R = 1.5;
const MINE_BLAST_LIGHT_R = 4;
const MINE_BLAST_LIGHT_MS = 600;
const MINE_LIGHT_MAX = 20;

// 這一幀畫面內的光源（離主角近的優先，最多 MINE_LIGHT_MAX 個）；挖光、光暈共用，一幀只算一次
let mineLightsCache = { frame: -1, lights: [] };
function collectMineLights() {
  if (mineLightsCache.frame === frameCount) return mineLightsCache.lights;
  let lights = buildMineLights();
  mineLightsCache = { frame: frameCount, lights };
  return lights;
}
function buildMineLights() {
  let T = TILE_SIZE, z = getEffectiveViewZoom();
  let viewL = cameraX - 3 * T, viewR = cameraX + width / z + 3 * T;
  let lights = [];

  // 岩漿：同一列相連的表面合成一段
  let c0 = Math.max(0, Math.floor(viewL / T)), c1 = Math.min(levelMap[0].length - 1, Math.ceil(viewR / T));
  for (let r = 0; r < levelMap.length; r++) {
    let row = levelMap[r], above = r > 0 ? levelMap[r - 1] : null;
    let start = -1;
    for (let c = c0; c <= c1 + 1; c++) {
      let surf = c <= c1 && row[c] === 'L' && !(above && above[c] === 'L');
      if (surf && start < 0) start = c;
      if (!surf && start >= 0) {
        lights.push({ kind: "lava", x0: start * T, x1: c * T, y: r * T + 8, cx: (start + c) * T / 2, cy: r * T });
        start = -1;
      }
    }
  }
  // 火球
  if (typeof playerFireballs !== "undefined") {
    for (let fb of playerFireballs) if (fb.x > viewL && fb.x < viewR) lights.push({ kind: "fireball", cx: fb.x, cy: fb.y });
  }
  // 爆炸
  if (typeof bombBlasts !== "undefined") {
    let now = millis();
    for (let b of bombBlasts) {
      let p = (now - b.t0) / MINE_BLAST_LIGHT_MS;
      if (p >= 0 && p < 1 && b.x > viewL && b.x < viewR) lights.push({ kind: "blast", cx: b.x, cy: b.y, fade: 1 - p });
    }
  }
  if (lights.length > MINE_LIGHT_MAX) {
    lights.sort((a, b) => dist(a.cx, a.cy, characterX, characterY) - dist(b.cx, b.cy, characterX, characterY));
    lights.length = MINE_LIGHT_MAX;
  }
  return lights;
}

function mineLavaFlicker(L) { return 1 + Math.sin(frameCount * 0.12 + L.x0 * 0.01) * 0.04 + Math.sin(frameCount * 0.31 + L.x0 * 0.03) * 0.03; }

function mineRadial(ctx, x, y, r, stops) {
  let g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
  for (let [o, c] of stops) g.addColorStop(o, c);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}

// 膠囊形（岩漿）：用模糊濾鏡讓邊緣柔和，一段只畫一次
function mineCapsule(ctx, L, R, style) {
  ctx.save();
  ctx.filter = `blur(${Math.round(R * 0.3)}px)`;
  ctx.fillStyle = style;
  let x = L.x0 - R * 0.6, w = (L.x1 - L.x0) + R * 1.2, y = L.y - R * 1.15, h = R * 1.45;   // 上方約 2.5 格照得亮
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, R * 0.5); else ctx.rect(x, y, w, h);
  ctx.fill();
  ctx.restore();
}

// 在暗幕上挖光（destination-out，世界座標）
function cutMineExtraLights(dctx) {
  let T = TILE_SIZE;
  for (let L of collectMineLights()) {
    if (L.kind === "lava") {
      let R = MINE_LAVA_LIGHT_R * T * mineLavaFlicker(L);
      mineCapsule(dctx, L, R, "rgba(0,0,0,0.92)");
    } else if (L.kind === "fireball") {
      mineRadial(dctx, L.cx, L.cy, MINE_FIREBALL_LIGHT_R * T, [[0, "rgba(0,0,0,0.95)"], [0.55, "rgba(0,0,0,0.6)"], [1, "rgba(0,0,0,0)"]]);
    } else if (L.kind === "blast") {
      let a = L.fade;
      mineRadial(dctx, L.cx, L.cy, MINE_BLAST_LIGHT_R * T * (0.75 + 0.25 * a), [[0, `rgba(0,0,0,${a})`], [0.65, `rgba(0,0,0,${0.9 * a})`], [1, "rgba(0,0,0,0)"]]);
    }
  }
}

// 疊暖色光暈（lighter，世界座標）
function glowMineExtraLights(ctx) {
  let T = TILE_SIZE;
  for (let L of collectMineLights()) {
    if (L.kind === "lava") {
      let R = MINE_LAVA_LIGHT_R * T * mineLavaFlicker(L);
      mineCapsule(ctx, L, R * 0.9, "rgba(255, 90, 20, 0.24)");
    } else if (L.kind === "fireball") {
      mineRadial(ctx, L.cx, L.cy, MINE_FIREBALL_LIGHT_R * T, [[0, "rgba(255, 190, 80, 0.38)"], [0.6, "rgba(255, 140, 40, 0.12)"], [1, "rgba(255, 120, 20, 0)"]]);
    } else if (L.kind === "blast") {
      let a = L.fade;
      mineRadial(ctx, L.cx, L.cy, MINE_BLAST_LIGHT_R * T, [[0, `rgba(255, 200, 90, ${0.6 * a})`], [0.6, `rgba(255, 130, 40, ${0.28 * a})`], [1, "rgba(255, 100, 20, 0)"]]);
    }
  }
}
