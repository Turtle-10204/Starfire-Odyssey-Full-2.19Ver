// =====================================================================
// level_backdrops.js — 關卡的三層背景圖（遠景／中景／近景，Gemini 繪）
// ---------------------------------------------------------------------
// 12/9：先把系統做好，等總製作人整理好資源包再放圖。圖還沒放的關卡照舊用原本的背景（純色、程式畫的沙漠等）。
// 12/9 下午：資源包到齊，12 組圖都已放好（1920×1080；原圖的去白、清雜點等處理見 HANDOFF 12/9）。
//   記憶體：只留「這一關會用到」的組（通常一組，1-2、2-1 兩組），換關就把其他組的畫布放掉（每層約 8MB）。
// 12/9 晚：進關黑畫面時先把圖讀好才開始（preloadLevelBackdrops），不會玩到一半背景突然蹦出來。
//
// 放圖的方法：
//   1. 圖放到 backdrops/<代號>/far.jpg、mid.webp、near.webp（代號見下面 LEVEL_BACKDROPS，例如 backdrops/1-1/）
//      副檔名不同的話改設定裡的 far/mid/near 檔名即可。
//   2. 把代號加進 LEVEL_BACKDROPS_READY（例如 ["1-1", "1-2"]）。沒列進去的關卡不會去讀圖，console 不會有 404。
//
// 每一關的設定：
//   base    還沒讀到圖、或圖下面露出來時的底色
//   fit     "ground"（預設）：中景、近景對齊關卡地面；"screen"：三層都貼齊整個畫面（地面高低不一的關卡用，例如 1-3 浮島）
// 每一層的設定（都可以不寫，用預設值；某一層不寫就不畫那一層）：
//   file    檔名
//   scroll  視差：鏡頭往右 100px，這一層往左移多少（遠景 0.05、中景 0.3、近景 0.6）
//   ground  中景、近景：圖裡「地面」在哪個高度（從上往下的比例，預設 0.86）：這條線會對齊關卡的地面，
//           所以不管鏡頭框到多少地底，背景都站在地面上（遠景固定貼畫面頂端，不用設）
//   y       再往上下微調，圖高的比例（負的往上）
//   anchor  遠景專用：[圖裡的高度, 畫面上的高度]，把圖裡某一條線放到畫面某個高度（都是比例；畫面高度以「頂端到地面」算）
//           例如 1-1 [0.6, 0.42]：遠景 60% 高的星火村放在畫面頂到地面的 42% 處，剛好在中景山丘上方
//   haze    加霧：[程度 0～1, 霧的顏色 "#rrggbb"]（例如近景 [0.22, "#cde1eb"]，讓角色和磚塊比較清楚）
//   sat     彩度（1＝原圖，0.8＝降一點）
//   bright  亮度（1＝原圖，0.85＝暗一點）
// 大小：圖等比縮放，讓「角色站在地面時」圖的上緣在畫面頂端、地面線對齊關卡地面（每關算一次，跳高時不再跟著縮放）；
//   鏡頭往上移時各層往下移得比地面少（LEVEL_BACKDROP_VSCROLL：遠景 0.2、中景 0.7、近景 0.85），遠景上面露出來用最上面一排的顏色補；
//   遠景至少跟畫面一樣高。左右用「翻轉接原圖」的方式無限拼接（邊緣一定對得上）。
//   圖的下緣以下（例如掉落坑看下去）用這張圖最底下一排的平均顏色補滿。
// 調色在讀圖時做一次（存成離屏畫布），之後每幀只是貼圖，不影響效能。
//
// 掛載：sketch.js 的 applySkyBackground() 開頭呼叫 drawLevelBackdrop()（畫了就不畫原本的背景色）；
//   world2_atmosphere.js 的 drawWorld2AtmosphereAndLandmarks() 在這關有背景圖時直接 return（程式畫的沙漠讓位給背景圖）。
// =====================================================================

const LEVEL_BACKDROPS_READY = ["1-1", "1-2", "airship", "1-3", "1-4", "2-1", "2-1s", "2-2", "2-3", "2-4", "2-5"];   // 已經放好圖的代號
const LEVEL_BACKDROP_FOLDER = "backdrops";

const LEVEL_BACKDROPS = {
  // 世界 1
  "1-1": { base: "#6b8cff",
           far: { file: "far.jpg", anchor: [0.6, 0.42] },                          // 12/9 檢查：星火村要從中景山丘後露出來
           mid: { file: "mid.webp", haze: [0.12, "#cde1eb"], sat: 0.9 },
           near: { file: "near.webp", haze: [0.22, "#cde1eb"], sat: 0.8 } },          // 12/9 檢查：近景加霧降彩度
  "1-2": { base: "#0a0a12",
           far: { file: "far.jpg" }, mid: { file: "mid.webp" },
           near: { file: "near.webp" } },                                           // 近景洞口的半透明青色、上緣直線：已處理（scripts 見 HANDOFF 12/9）
  "airship": { base: "#3a4250",
           far: { file: "far.jpg" },
           mid: { file: "mid.webp", haze: [0.3, "#6e7a8a"], sat: 0.45 },             // 12/9 檢查：中景的藍天調成陰天灰藍
           near: { file: "near.webp", haze: [0.15, "#78829a"], sat: 0.85, y: 0.06 } }, // 近景下移，底部金欄杆藏到地面磚後面
  "1-3": { base: "#ff9a76", fit: "screen",                                          // 浮島高低不一：貼齊畫面，不對齊地面
           far: { file: "far.jpg" }, mid: { file: "mid.webp" } },                    // 12/9 檢查：近景先不用（連續的地面條會被當成能站的平台）
  "1-4": { base: "#1a0505",
           far: { file: "far.jpg" },                                                 // 12/9：Gemini 第一版的火山天空，從中景大廳的窗戶看出去
           mid: { file: "mid.webp", bright: 0.72, haze: [0.18, "#1a0a14"] },         // 重畫版的室內大廳（窗戶白色放圖前去成透明）；壓暗，跟灰色石磚地面分得開
           near: { file: "near.webp", bright: 0.85 } },                              // 重畫版的斷柱、火盆、鐵鍊
  // 世界 2
  "2-1": { base: "#F6BD60",
           far: { file: "far.jpg", haze: [0.15, "#e6eef4"] },
           mid: { file: "mid.webp", haze: [0.3, "#e6eef4"], sat: 0.8 },              // 12/9 檢查：沙丘跟沙地平台同色，加淡藍白霧讓平台分得開
           near: { file: "near.webp" } },
  "2-1s": { base: "#2B190E", far: { file: "far.jpg", bright: 0.8 }, mid: { file: "mid.webp", bright: 0.6, sat: 0.75, haze: [0.2, "#2B190E"] }, near: { file: "near.webp", bright: 0.5, sat: 0.7 } },   // 2-1 地下秘室：調暗，讓沙磚與真金幣跳出來
  "2-2": { base: "#F6BD60", far: { file: "far.jpg", haze: [0.1, "#e6dcc8"] }, mid: { file: "mid.webp", haze: [0.3, "#e6dcc8"], sat: 0.8 }, near: { file: "near.webp", haze: [0.15, "#e6dcc8"] } },   // 沙塵霧：讓金幣與沙磚跳出來
  "2-3": { base: "#2B190E", far: { file: "far.jpg", bright: 0.45, sat: 0.8 }, mid: { file: "mid.webp", bright: 0.5, sat: 0.75, haze: [0.2, "#2B190E"] }, near: { file: "near.webp", bright: 0.5, sat: 0.75 } },   // 神殿調暗，沙磚才分得出來；近景已去掉懸空石台與盆栽仙人掌
  "2-4": { base: "#05050C", far: { file: "far.jpg" }, mid: { file: "mid.webp" }, near: { file: "near.webp", bright: 0.7, sat: 0.8 } },   // 礦車壓暗一點，免得看起來像平台
  "2-5": { base: "#2B190E", far: { file: "far.jpg" }, mid: { file: "mid.webp", bright: 0.72, sat: 0.85, haze: [0.2, "#4a2420"] }, near: { file: "near.webp", bright: 0.75, sat: 0.85 } }   // 骨骸壓暗，沙磚柱才分得出來
};
const LEVEL_BACKDROP_DEFAULT_SCROLL = { far: 0.05, mid: 0.3, near: 0.6 };
const LEVEL_BACKDROP_DEFAULT_GROUND = 0.86;
const LEVEL_BACKDROP_VSCROLL = { far: 0.2, mid: 0.7, near: 0.85 };   // 鏡頭從「站在地面」往上移 100px，各層往下移多少（遠的移少一點；站在地面時地面線照樣對齊）

// 「角色站在地面上」時，關卡地面在螢幕上的高度（用來決定背景圖的大小，跳高時不會變）
// 照 sketch.js updateCameraPosition() 的規則估：角色在畫面 60% 高、鏡頭不超過地圖底部
function getLevelBackdropRestGroundY(z) {
  let viewH = height / z, groundPx = getLevelBackdropGroundRow() * TILE_SIZE;
  let bottomCam = levelMap.length * TILE_SIZE - viewH;
  let camRef = Math.min(groundPx - viewH * 0.6, Math.max(bottomCam, 0));
  camRef = Math.max(camRef, Math.min(0, bottomCam));
  return (groundPx - camRef) * z;
}

// 關卡地面在第幾列：每一行從最底下往上數連續的實心格，取中位數（掉落坑不算）。換地圖時重算一次
let levelBackdropGroundCache = { map: null, row: 0 };
function getLevelBackdropGroundRow() {
  if (typeof levelMap === "undefined" || !levelMap || !levelMap.length) return 0;
  if (levelBackdropGroundCache.map === levelMap) return levelBackdropGroundCache.row;
  let rows = levelMap.length, cols = levelMap[0].length, tops = [];
  for (let c = 0; c < cols; c += 2) {
    let r = rows - 1;
    if (levelMap[r][c] === "." || levelMap[r][c] === " ") continue;
    while (r > 0 && levelMap[r - 1][c] !== "." && levelMap[r - 1][c] !== " ") r--;
    tops.push(r);   // 牆、柱子只佔少數，取中位數就不會被影響
  }
  tops.sort((a, b) => a - b);
  let row = tops.length ? tops[Math.floor(tops.length / 2)] : rows - 2;
  levelBackdropGroundCache = { map: levelMap, row };
  return row;
}

let levelBackdropImages = {};   // "<代號>/<層>" → { state: "loading" | "ok" | "failed", canvas, w, h }
let levelBackdropLastKey = null;
let levelBackdropKeepSig = null;

// 這一關（整關，含關內會切換的場景）會用到哪些背景組
// 1-2 洞外用 1-1、洞內用 1-2；2-1 有秘室 2-1s：進關時兩組一起讀好，關內切換才不會突然蹦出來
function getLevelBackdropKeysForLevel() {
  if (typeof isPrologueMapLevel === "function" && isPrologueMapLevel()) return [];
  let w = (typeof currentWorld !== "undefined") ? currentWorld : 1, keys = [];
  if (w === 1) {
    if (typeof isAirshipLevel === "function" && isAirshipLevel()) keys = ["airship"];
    else if (currentLevel === 2) keys = ["1-1", "1-2"];
    else keys = ["1-" + currentLevel];
  } else if (w === 2) {
    if (currentLevel === 9) keys = ["2-1"];
    else if (currentLevel === 1) keys = ["2-1", "2-1s"];
    else keys = ["2-" + currentLevel];
  }
  return keys.filter(k => LEVEL_BACKDROPS[k] && LEVEL_BACKDROPS_READY.indexOf(k) >= 0);
}

// 換關時把「這一關用不到」的背景組放掉（全部留著的話 12 組 × 3 層會吃掉好幾百 MB，手機會撐不住）
// 12/9 晚：改成保留整關會用到的組（見上），例如 2-4 進補給站時不放掉 2-4 的圖，回到礦坑才不用重讀；
//   這一關完全沒有背景圖（例如序章地圖）時全部放掉
function releaseOtherLevelBackdrops(key) {
  let keep = getLevelBackdropKeysForLevel();
  if (key && keep.indexOf(key) < 0) keep.push(key);
  let sig = keep.join(",");
  if (sig === levelBackdropKeepSig && key === levelBackdropLastKey) return;
  levelBackdropKeepSig = sig; levelBackdropLastKey = key || null;
  for (let id in levelBackdropImages) if (keep.indexOf(id.split("/")[0]) < 0) delete levelBackdropImages[id];
}

// 進關黑畫面（LEVEL_INTRO）時呼叫：先把整關的背景圖讀好；全部讀完（或讀失敗）回傳 true
function preloadLevelBackdrops() {
  releaseOtherLevelBackdrops(getLevelBackdropKey());
  let done = true;
  for (let k of getLevelBackdropKeysForLevel())
    for (let layer of ["far", "mid", "near"]) {
      if (!LEVEL_BACKDROPS[k][layer]) continue;
      getLevelBackdropLayer(k, layer);
      if (levelBackdropImages[k + "/" + layer].state === "loading") done = false;
    }
  return done;
}

// 現在這一關用哪一組背景（沒有就回傳 null）
function getLevelBackdropKey() {
  if (typeof isPrologueMapLevel === "function" && isPrologueMapLevel()) return null;
  let w = (typeof currentWorld !== "undefined") ? currentWorld : 1;
  let key = null;
  if (w === 1) {
    if (typeof isAirshipLevel === "function" && isAirshipLevel()) key = "airship";
    else if (currentLevel === 2 && typeof is1_2Intro !== "undefined" && is1_2Intro) key = "1-1";   // 1-2 洞穴外用 1-1 的背景
    else key = "1-" + currentLevel;
  } else if (w === 2) {
    if (currentLevel === 9) key = "2-1";
    else if (currentLevel === 1 && typeof is2_1SubSecret !== "undefined" && is2_1SubSecret) key = "2-1s";
    else if (currentLevel === 4 && window.isInMinerSupplyRoom) return null;   // 2-4 補給站：照舊
    else key = "2-" + currentLevel;
  }
  if (!key || !LEVEL_BACKDROPS[key] || LEVEL_BACKDROPS_READY.indexOf(key) < 0) return null;
  return key;
}

// 讀圖＋調色（只做一次）
function getLevelBackdropLayer(key, layer) {
  let cfg = LEVEL_BACKDROPS[key] && LEVEL_BACKDROPS[key][layer];
  if (!cfg) return null;
  let id = key + "/" + layer, st = levelBackdropImages[id];
  if (st) return st.state === "ok" ? st : null;
  levelBackdropImages[id] = st = { state: "loading" };
  let img = new Image();
  img.onload = () => {
    try {
      st.canvas = buildLevelBackdropCanvas(img, cfg); st.w = img.naturalWidth; st.h = img.naturalHeight;
      st.bottom = getLevelBackdropBottomColor(st.canvas);
      st.top = getLevelBackdropBottomColor(st.canvas, 1);   // 遠景往下移時，上面露出來的地方用最上面一排的顏色補
      st.state = "ok";
    }
    catch (e) { st.state = "failed"; }
  };
  img.onerror = () => { st.state = "failed"; };
  img.src = `${LEVEL_BACKDROP_FOLDER}/${key}/${cfg.file}`;
  return null;
}

// 最底下一排的平均顏色（不透明的部分）；row 有給就取那一排（例如 1 = 最上面）
// 12/9 晚：先把那一排複製到一張小的「常讀」畫布再讀，背景畫布本身不讀（避免 Chrome 的 willReadFrequently 警告，也不拖慢背景繪製）
let levelBackdropSampleCanvas = null;
function getLevelBackdropBottomColor(c, row) {
  try {
    if (!levelBackdropSampleCanvas) levelBackdropSampleCanvas = document.createElement("canvas");
    let sc = levelBackdropSampleCanvas;
    if (sc.width !== c.width) { sc.width = c.width; sc.height = 1; }
    let sg = sc.getContext("2d", { willReadFrequently: true });
    sg.clearRect(0, 0, sc.width, 1);
    sg.drawImage(c, 0, row !== undefined ? row : c.height - 2, c.width, 1, 0, 0, c.width, 1);
    let d = sg.getImageData(0, 0, c.width, 1).data, r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 4 * 8) if (d[i + 3] > 200) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
    return n ? `rgb(${Math.round(r / n)},${Math.round(g / n)},${Math.round(b / n)})` : null;
  } catch (e) { return null; }
}

function buildLevelBackdropCanvas(img, cfg) {
  let c = document.createElement("canvas");
  c.width = img.naturalWidth; c.height = img.naturalHeight;
  let g = c.getContext("2d");
  let f = [];
  if (cfg.sat !== undefined && cfg.sat !== 1) f.push(`saturate(${cfg.sat})`);
  if (cfg.bright !== undefined && cfg.bright !== 1) f.push(`brightness(${cfg.bright})`);
  if (f.length) g.filter = f.join(" ");
  g.drawImage(img, 0, 0);
  g.filter = "none";
  if (cfg.haze && cfg.haze[0] > 0) {   // 霧：只蓋在有畫的地方（保留透明）
    g.globalCompositeOperation = "source-atop";
    g.globalAlpha = cfg.haze[0];
    g.fillStyle = cfg.haze[1] || "#ffffff";
    g.fillRect(0, 0, c.width, c.height);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }
  return c;
}

// 由 applySkyBackground() 呼叫：畫了回傳 true（原本的背景色就不畫）
function drawLevelBackdrop() {
  let key = getLevelBackdropKey();
  releaseOtherLevelBackdrops(key);   // 沒有背景的場景也要呼叫：把上一關留下的畫布放掉
  if (!key) return false;
  let B = LEVEL_BACKDROPS[key];
  let far = getLevelBackdropLayer(key, "far"), mid = getLevelBackdropLayer(key, "mid"), near = getLevelBackdropLayer(key, "near");
  if (!far && !mid && !near) return false;   // 圖還在讀（或這一關三層都沒設定）：先用原本的背景
  background(B.base || "#000000");
  let z = (typeof getEffectiveViewZoom === "function") ? getEffectiveViewZoom() : 1;
  let camPx = (typeof cameraX !== "undefined" ? cameraX : 0) * z;
  let groundY = (B.fit === "screen") ? height * LEVEL_BACKDROP_DEFAULT_GROUND   // 貼齊畫面：當作地面在畫面 86% 高的地方
              : (getLevelBackdropGroundRow() * TILE_SIZE - (typeof cameraY !== "undefined" ? cameraY : 0)) * z;   // 地面在螢幕上的高度
  // 12/9 修正：圖的大小改用「站在地面時的鏡頭」算一次，跳高、鏡頭往上時只移動不縮放（之前跟著 groundY 縮放，跳起來背景會忽大忽小）
  let groundYRef = (B.fit === "screen") ? groundY : getLevelBackdropRestGroundY(z);
  let hRef = constrain(groundYRef / LEVEL_BACKDROP_DEFAULT_GROUND, height * 0.6, height * 1.6);
  let ctx = drawingContext;
  for (let layer of ["far", "mid", "near"]) {
    let L = layer === "far" ? far : layer === "mid" ? mid : near;
    let cfg = B[layer];
    if (!L || !cfg) continue;
    let scroll = cfg.scroll !== undefined ? cfg.scroll : LEVEL_BACKDROP_DEFAULT_SCROLL[layer];
    let gf = cfg.ground !== undefined ? cfg.ground : LEVEL_BACKDROP_DEFAULT_GROUND;
    let h = hRef;   // 三層同樣大小：站在地面時上緣在畫面頂、地面線對齊關卡地面
    if (layer === "far") h = Math.max(h, width * L.h / L.w);   // 遠景至少跟畫面一樣寬（不然寬螢幕會同時看到兩份翻轉的遠景）
    let w = h * L.w / L.h;
    let y;
    if (layer === "far") {   // 遠景：上緣貼畫面頂（只能往上移），或照 anchor 對位
      let hb = groundYRef;   // 站在地面時「頂端到地面」的高度
      y = cfg.anchor ? cfg.anchor[1] * hb - cfg.anchor[0] * h : 0;
      y = Math.min(y + (cfg.y || 0) * h, 0);
      y += (groundY - groundYRef) * LEVEL_BACKDROP_VSCROLL.far;   // 鏡頭上下移動時遠景只跟著移一點點（很遠）
    } else y = groundYRef + (groundY - groundYRef) * LEVEL_BACKDROP_VSCROLL[layer] - gf * h + (cfg.y || 0) * h;
    let off = camPx * scroll;
    let k0 = Math.floor(off / w), x0 = k0 * w - off;
    ctx.save();
    // 12/9 晚（總製作人截圖：接縫有一條藍線）：有顯示卡的瀏覽器縮放圖片時，圖的最邊緣一欄會變半透明，
    //   後面的底色（1-1 是藍色 #6b8cff）就從接縫透出來。每張左右各多畫 1px，讓相鄰兩張重疊蓋住那一欄。
    for (let k = k0, x = x0; x < width + 1; k++, x += w) {
      if (Math.abs(k) % 2 === 1) { ctx.save(); ctx.translate(x + w + 1, y); ctx.scale(-1, 1); ctx.drawImage(L.canvas, 0, 0, w + 2, h); ctx.restore(); }   // 奇數張翻轉，接縫一定對得上
      else ctx.drawImage(L.canvas, x - 1, y, w + 2, h);
    }
    if (L.top && y > 0) { ctx.fillStyle = L.top; ctx.fillRect(0, 0, width, y + 1); }   // 圖的上緣以上補色（遠景往下移時）
    if (L.bottom && y + h < height) { ctx.fillStyle = L.bottom; ctx.fillRect(0, y + h - 1, width, height - (y + h) + 1); }   // 圖的下緣以下補色
    ctx.restore();
  }
  let dim = (typeof getSandwormBackdropDim === "function") ? getSandwormBackdropDim() : 0;   // 12/9 深夜：2-5 Boss 戰時背景壓暗
  if (dim > 0) { ctx.save(); ctx.fillStyle = `rgba(18, 6, 6, ${dim})`; ctx.fillRect(0, 0, width, height); ctx.restore(); }
  return true;
}

// 這一關有沒有在用背景圖（給 world2_atmosphere.js 判斷要不要讓位）
function isLevelBackdropActive() {
  let key = getLevelBackdropKey();
  if (!key) return false;
  return !!(getLevelBackdropLayer(key, "far") || getLevelBackdropLayer(key, "mid") || getLevelBackdropLayer(key, "near"));
}
