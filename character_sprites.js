// =====================================================================
// character_sprites.js — 原創角色精靈圖（總製作人 12/6 提供，Gemini 生成，Claude 切格／去背／統一比例）
//   艾莉雅（小）：一般狀態（powerLevel 1）
//   艾莉雅（大）：覺醒版（powerLevel 2、3）
//   萊昂：按 C 切換的第二位角色（大小隻共用同一組圖，只是顯示高度不同）
//
// 圖檔在 characters/<角色>/<動作>.png：每張是橫向影格條，每格同寬同高、腳底對齊格子底部。
// 每個角色的所有動作都已經用同一個比例輸出（站立時頭頂到腳底 160px），
// 所以遊戲裡整個角色只用一個縮放倍率：顯示高度 ÷ 站立圖高度。這樣切換動作時角色不會忽大忽小。
//
// 12/6 起三組角色的動作都齊了（fallback 機制保留：以後新增角色缺圖時可以先代替）。
// 圖片載入失敗時，整組退回原本的舊精靈圖（sketch.js 的原本畫法）。
// =====================================================================

// 12/6：各格先對齊身體位置，再用光流補出中間格（大約兩倍格數；動作差太多的兩格不補）
const CHARACTER_SPRITE_SETS = {
  aria_small: {
    name: "艾莉雅（小）", dir: "characters/aria_small/",
    frames: { stand: 8, walk: 9, attack: 7, jump: 7, falling: 3, jumpMove: 11, squat: 7, squatMove: 10, dead: 11 },
    stride: { walk: 118, squatMove: 50 }, fireFrame: 4,   // 12/7 走路換成新圖（9 格原圖；補幀手會有殘影所以不補）
    fallback: {}
  },
  aria_big: {
    name: "艾莉雅（覺醒）", dir: "characters/aria_big/",
    frames: { stand: 8, walk: 8, attack: 7, jump: 7, falling: 3, jumpMove: 11, squat: 7, squatMove: 12, dead: 11 },
    stride: { walk: 112, squatMove: 46 }, fireFrame: 4,   // 12/7 走路換成新圖（8 格原圖，手會擺；步伐大、補幀會破圖所以不補）
    fallback: {}
  },
  leon: {
    name: "萊昂", dir: "characters/leon/",
    frames: { stand: 8, walk: 9, attack: 7, jump: 7, falling: 3, squat: 7, squatMove: 12, jumpMove: 11, dead: 11 },
    stride: { walk: 100, squatMove: 60 }, fireFrame: 4,   // 12/7 走路換成新圖（9 格原圖）
    fallback: {}
  }
};
// 走路動畫的播放速度（1 = 腳步完全跟移動距離同步；總製作人 12/7 覺得太快，0.7 → 0.5，數字越小越慢）
const CHARACTER_WALK_ANIM_RATE = 0.5;
// 走路依移動距離換格用的累計值（sketch.js 使用）
let charWalkPhase = 0, charWalkLastX = 0;
// 用代替動作時，蹲姿要壓扁多少（讓「蹲下」看起來還是比站著矮）
const CHARACTER_CROUCH_SQUASH = 0.72;
// 舊精靈圖的影格數：新圖格數不同時，用來換算播放速度，讓一輪動作的總時間跟原本一樣
const LEGACY_FRAME_COUNTS = {
  stand: 7, walk: 8, jump: 10, jumpMove: 23, falling: 3, attack: 12, squat: 5, squatMove: 12, dead: 12
};

let characterSprites = {};   // characterSprites[setId][action] = { img, frames, metric }

function loadCharacterSprites() {
  for (let id in CHARACTER_SPRITE_SETS) {
    let set = CHARACTER_SPRITE_SETS[id];
    characterSprites[id] = {};
    for (let act in set.frames) {
      let entry = { img: null, frames: set.frames[act], metric: null, ok: false };
      entry.img = loadImage(set.dir + act + ".png", () => { entry.ok = true; }, () => console.error("找不到角色圖片 " + set.dir + act + ".png"));
      characterSprites[id][act] = entry;
    }
  }
}

// setup() 裡呼叫：量每張圖每格的內容高度與底部留白（沿用 assets.js 的 measureSpriteMetrics）
function measureCharacterSprites() {
  for (let id in characterSprites) {
    for (let act in characterSprites[id]) {
      let e = characterSprites[id][act];
      if (e.ok && e.img && e.img.width > 0) e.metric = measureSpriteMetrics(e.img, e.frames);
    }
  }
}

function isCharacterSetReady(id) {
  let s = characterSprites[id];
  return !!(s && s.stand && s.stand.ok && s.stand.metric);
}

// 目前要用哪一組：萊昂；艾莉雅依大小隻
function getActiveCharacterSetId(big) {
  if (typeof activeCharacterId !== "undefined" && activeCharacterId === 1) return "leon";
  // 序章（家園、森林）：還沒覺醒 → 黑髮村姑裝的圖，顯示大小照一般大小（powerLevel 2）
  if (typeof isProloguePlayableStage === "function" && isProloguePlayableStage()) return "aria_small";
  return big ? "aria_big" : "aria_small";
}

// 取得某個動作要畫的圖。回傳 null 代表這組圖不能用（呼叫端退回舊畫法）
//   { img, frames, metric, squash, standMetric, action }
function getCharacterSprite(setId, action) {
  if (!isCharacterSetReady(setId)) return null;
  let s = characterSprites[setId], set = CHARACTER_SPRITE_SETS[setId];
  let act = action, squash = 1;
  if (!(s[act] && s[act].ok && s[act].metric)) {
    act = set.fallback[action] || "stand";
    if (action === "squat" || action === "squatMove") squash = CHARACTER_CROUCH_SQUASH;
    if (!(s[act] && s[act].ok && s[act].metric)) act = "stand";
  }
  let e = s[act];
  return { img: e.img, frames: e.frames, metric: e.metric, squash, standMetric: s.stand.metric, action: act };
}

// 整個角色共用的縮放倍率：顯示高度 ÷ 站立圖的內容高度
function getCharacterScale(sprite, displayH) {
  return displayH / sprite.standMetric.contentHeight;
}

// 新圖格數跟舊圖不同 → 每格播放時間 × (舊格數 ÷ 新格數)，一輪動作的總時間不變
// stride：走一輪（兩步）腳實際前進的距離，以站立 160px 的圖為單位（從走路圖量腳的間距）
// fireFrame：攻擊動作中真正放出法術的那一格（艾莉雅覺醒＝火球爆開、艾莉雅小＝指尖閃光、萊昂＝法杖炫彩）
function getCharacterStride(setId, action, displayScale) {
  let set = CHARACTER_SPRITE_SETS[setId];
  if (!set || !set.stride || !set.stride[action]) return 0;
  return set.stride[action] * displayScale;
}
function getCharacterFireFrame(setId, frames) {
  let set = CHARACTER_SPRITE_SETS[setId];
  if (set && set.fireFrame !== undefined && set.fireFrame < frames) return set.fireFrame;
  return floor(frames * 0.5);
}

// 空中動作依垂直速度挑格（jumpStrength = -20，重力 0.8）
//   jump：第 0 格是起跳蹲姿，空中從第 1 格開始，上升到最高點時播到最後一格
//   jumpMove：第 0 格起跑、最後一格落地，空中用中間各格（上升 → 最高點 → 下落）
function getCharacterAirFrame(action, frames, vy) {
  if (frames <= 2) return frames - 1;
  if (action === "jumpMove" && frames > 3) {
    let t = constrain((vy + 18) / 28, 0, 1);
    return 1 + round(t * (frames - 3));
  }
  if (action === "falling") {   // 下落：不循環（循環會像在抽搐），隨著越掉越快從第 1 格換到最後一格後停住
    return round(constrain(vy / 14, 0, 1) * (frames - 1));
  }
  let t = constrain(1 - (-vy) / 18, 0, 1);
  return 1 + round(t * (frames - 2));
}

function getCharacterFrameIntervalScale(action, frames) {
  let legacy = LEGACY_FRAME_COUNTS[action];
  return (legacy && frames > 0) ? legacy / frames : 1;
}
