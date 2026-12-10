// =====================================================================
// ui_worldmap.js — 大地圖：節點資料、繪製、游標移動、進入關卡。
// =====================================================================

// World Map 大地圖選關與多世界架構
let currentWorld = 1;          // 1 = 草原世界, 2 = 沙漠世界

let selectedMapNode = "1-1";   // 改用字串 ID（如 "1-1", "2-0", "2-SHOP", "2-1"）

let mapAvatarX = 0;

let mapAvatarY = 0;

let showMapItemDrawer = false;

let clearedLevels = [false, false, false, false, false]; // 保留相容性

// 1-4 通關前往 World 2 的過場動畫狀態
let worldTransition = {
  active: false,
  phase: "NONE",   // "WHITE_FLAG" -> "EXTEND_ROAD" -> "WALK_EDGE" -> "EXPAND_W2"
  dir: 1,          // 1 = 往右去 World 2, -1 = 往左回 World 1
  timer: 0,
  flagProgress: 0,
  roadProgress: 0,
  spotlightR: 9999
};

// 全關卡節點資料庫（漸進解鎖＋雙終點分支）
// 全關卡節點資料庫（支援上下左右道路連線＋雙世界往返）
let mapNodesData = {
  // === World 1 ===
  "1-1": { id: "1-1", world: 1, label: "1-1", title: "草原起點",   type: "stage",  unlocked: true,  cleared: false, nextNormal: ["1-2"], neighbors: { right: "1-2" } },
  "1-2": { id: "1-2", world: 1, label: "1-2", title: "地下洞穴",   type: "stage",  unlocked: false, cleared: false, nextNormal: ["1-5"], neighbors: { left: "1-1", right: "1-5" } },
  // 騎士飛船（12/7）：1-2 通關後從天而降，停在 1-2 → 1-3 的吊橋上；關卡在 airship_level.js
  "1-5": { id: "1-5", world: 1, label: "飛船", title: "黑曜石騎士的飛船", type: "airship", unlocked: false, cleared: false, nextNormal: ["1-3"], neighbors: { left: "1-2", right: "1-3" } },
  "1-3": { id: "1-3", world: 1, label: "1-3", title: "黃昏浮島",   type: "stage",  unlocked: false, cleared: false, nextNormal: ["1-4"], neighbors: { left: "1-5", right: "1-4" } },
  "1-4": { id: "1-4", world: 1, label: "1-4", title: "星蝕先鋒要塞", type: "castle", unlocked: false, cleared: false, nextNormal: ["WORLD2_INTRO"], neighbors: { left: "1-3", right: "TO_W2" } },

  // === World 2 沙漠大關（2-4 隱藏礦坑未解鎖前隱藏路線，Boss 房顯示為 2-4；解鎖後長出路線並把 Boss 改名為 2-5） ===
  "2-0":    { id: "2-0",    world: 2, label: "岔路",   title: "沙漠綠洲岔路", type: "junction", unlocked: true,  cleared: true, neighbors: { left: "TO_W1", up: "2-SHOP", right: "2-1", down: "2-1" } },
  "2-SHOP": { id: "2-SHOP", world: 2, label: "補給屋", title: "旅商帳篷", type: "shop",     unlocked: true,  cleared: false, isOpen: true, neighbors: { left: "2-0", down: "2-0" } },
  "2-1":    { id: "2-1",    world: 2, label: "2-1",    title: "黃沙綠洲",     type: "stage",    unlocked: true,  cleared: false, nextNormal: ["2-2"], nextSecret: ["2-4"], neighbors: { left: "2-0", up: "2-4", down: "2-2", right: "2-2" } },
  "2-2":    { id: "2-2",    world: 2, label: "2-2",    title: "無盡流沙海",   type: "stage",    unlocked: false, cleared: false, nextNormal: ["2-3"], neighbors: { left: "2-1", up: "2-1", right: "2-3" } },
  "2-3":    { id: "2-3",    world: 2, label: "2-3",    title: "太陽神殿",     type: "stage",    unlocked: false, cleared: false, nextNormal: ["2-5"], neighbors: { left: "2-2", up: "2-5", right: "2-5" } },
  "2-4":    { id: "2-4",    world: 2, label: "2-4",    title: "幽暗古礦坑",   type: "stage",    unlocked: false, cleared: false, nextNormal: ["2-5"], neighbors: { left: "2-1", down: "2-1", right: "2-5" } },
  "2-5":    { id: "2-5",    world: 2, label: "2-4",    title: "沙暴巨蟲巢穴", type: "castle",   unlocked: false, cleared: false, neighbors: { left: "2-3", down: "2-3" } },
  // 測試地圖（maps_test.js）：獨立節點，不和任何節點連接、不算進存檔的已通關數；只能用點擊進入
  "2-9":    { id: "2-9",    world: 2, label: "2-test", title: "測試關卡",     type: "test",     unlocked: true,  cleared: false, neighbors: {} }
};

function getWorldMapNodes() {
  let yBase = height * 0.52;
  if (currentWorld === 1) {
    return [
      { ...mapNodesData["1-1"], x: width * 0.20, y: yBase + 35 },
      { ...mapNodesData["1-2"], x: width * 0.38, y: yBase - 35 },
      { ...mapNodesData["1-5"], x: width * 0.47, y: yBase - 5 },   // 飛船：剛好在 1-2 → 1-3 吊橋的正中間
      { ...mapNodesData["1-3"], x: width * 0.56, y: yBase + 25 },
      { ...mapNodesData["1-4"], x: width * 0.74, y: yBase - 30 }
    ];
  } else if (typeof wmW2NodePos === "function") {
    // 新大地圖美術：世界 2 是比畫面寬的捲軸地圖（座標是地圖座標，畫的時候扣掉鏡頭 wmCamX）
    return ["2-0", "2-SHOP", "2-1", "2-2", "2-3", "2-4", "2-5", "2-9"].map(id => ({ ...mapNodesData[id], ...wmW2NodePos(id) }));
  } else {
    // World 2 沙漠大地圖座標（岔路口往右上進補給屋、往右下進 2-1，2-1 分支 2-2->2-3 與 2-4 匯聚到 2-5）
    return [
      { ...mapNodesData["2-0"],    x: width * 0.14, y: yBase + 10 },
      { ...mapNodesData["2-SHOP"], x: width * 0.26, y: yBase - 85 },
      { ...mapNodesData["2-1"],    x: width * 0.32, y: yBase + 45 },
      { ...mapNodesData["2-2"],    x: width * 0.50, y: yBase + 85 },
      { ...mapNodesData["2-3"],    x: width * 0.68, y: yBase + 85 },
      { ...mapNodesData["2-4"],    x: width * 0.56, y: yBase - 35 },
      { ...mapNodesData["2-5"],    x: width * 0.85, y: yBase + 15 },
      { ...mapNodesData["2-9"],    x: width * 0.50, y: height * 0.86 }
    ];
  }
}

function drawWorldMap() {
  // 存檔：第一次進大地圖時讀檔；之後狀態有變動就自動存（見 save_system.js）
  if (typeof saveSystemWorldMapFrame === "function") saveSystemWorldMapFrame();

  // === 1. 繪製世界背景 ===
  // 新大地圖美術（worldmap_art.js）：背景、地標、道路、節點石台一起畫在像素畫布上；沒載入就用原本的畫法
  let useMapArt = (typeof drawWorldMapArt === "function");
  if (useMapArt) {
    // 鏡頭跟著主角橫向捲動（世界 2）；剛進世界 2 或過場中直接對準，不慢慢滑
    let camTargetX = mapAvatarX;
    if (mapAvatarX === 0 && mapAvatarY === 0) { let tn = getWorldMapNodes().find(q => q.id === selectedMapNode); if (tn) camTargetX = tn.x; }
    wmUpdateCamera(currentWorld, camTargetX, worldTransition.active || (mapAvatarX === 0 && mapAvatarY === 0));
    let artNodes = getWorldMapNodes(), artById = {};
    for (let q of artNodes) artById[q.id] = q;
    let P = wmPX(), roads = [];
    // 道路通了才上色：起點那關已通關、終點那關已解鎖（12/7：例如走 2-4 打通 2-5 時，2-3 → 2-5 仍是灰色）
    const R = (a, b, style) => roads.push({ a, b, unlocked: isMapRoadOpen(a, b), style: style || "path" });
    if (currentWorld === 1) {
      R("1-1", "1-2"); R("1-2", "1-5", "bridge"); R("1-5", "1-3", "bridge"); R("1-3", "1-4", "bridge");   // 吊橋中間停著騎士的飛船
      let showW2 = worldTransition.active ? (worldTransition.phase !== "WHITE_FLAG") : mapNodesData["1-4"].cleared;
      if (showW2) {
        let c4 = artById["1-4"];
        roads.push({ a: "1-4", bp: { bx: (width + 40) / P, by: c4.y / P }, unlocked: true, style: "path",
          prog: (worldTransition.active && worldTransition.phase === "EXTEND_ROAD") ? worldTransition.roadProgress : 1 });
      }
    } else {
      let j0 = artById["2-0"];
      roads.push({ ap: { bx: -40 / P, by: j0.y / P }, b: "2-0", unlocked: true, style: "path" });
      roads.push({ a: "2-0", b: "2-SHOP", unlocked: true, style: "path" });
      roads.push({ a: "2-0", b: "2-1", unlocked: true, style: "path" });
      R("2-1", "2-2"); R("2-2", "2-3"); R("2-3", "2-5");
      if (mapNodesData["2-4"].unlocked) { R("2-1", "2-4"); R("2-4", "2-5"); }
    }
    drawWorldMapArt(currentWorld, artById, roads);
  } else if (currentWorld === 1) {
    background("#5CC8FF");
    noStroke();
    fill(255, 255, 255, 190);
    ellipse(width * 0.18, height * 0.16, 130, 52);
    ellipse(width * 0.72, height * 0.14, 150, 56);

    fill("#70E000");
    ellipse(width * 0.25, height * 0.78, width * 0.75, height * 0.75);
    fill("#55C200");
    ellipse(width * 0.78, height * 0.80, width * 0.72, height * 0.78);
    fill("#38B000");
    rect(0, height * 0.68, width, height * 0.32);
  } else {
    // World 2 沙漠主題背景（金黃沙丘＋金字塔＋綠洲）
    background("#F4A261");
    noStroke();
    // 烈日
    fill("#FFF3B0");
    ellipse(width * 0.82, height * 0.16, 75, 75);

    // 遠景金字塔
    fill("#E76F51");
    triangle(width * 0.42, height * 0.42, width * 0.54, height * 0.18, width * 0.66, height * 0.42);
    fill("#D65A31");
    triangle(width * 0.54, height * 0.18, width * 0.66, height * 0.42, width * 0.58, height * 0.42);

    // 沙漠沙丘地形
    fill("#E9C46A");
    ellipse(width * 0.25, height * 0.75, width * 0.85, height * 0.80);
    fill("#F4D58D");
    ellipse(width * 0.75, height * 0.78, width * 0.85, height * 0.80);
    rect(0, height * 0.65, width, height * 0.35);

    // 岔路口旁的綠洲水池
    fill("#2EC4B6");
    ellipse(width * 0.12, height * 0.68, 95, 36);
  }

  let nodes = getWorldMapNodes();
  let nodeById = {};
  for (let n of nodes) nodeById[n.id] = n;
  let mapCamX = (useMapArt && currentWorld === 2) ? wmCamX : 0;
  push(); translate(-mapCamX, 0);   // 道路、節點文字、主角、聚光燈用地圖座標；頂部 UI 不跟著捲動

  // === 2. 繪製道路連線（未解鎖路線呈暗灰色） ===
  const drawRoadSegment = (a, b, isUnlocked) => {
    if (!a || !b || useMapArt) return;   // 新美術已經把道路畫好了
    stroke(isUnlocked ? "#C9963B" : "#6C757D");
    strokeWeight(16);
    line(a.x, a.y, b.x, b.y);
    stroke(isUnlocked ? "#F4D58D" : "#ADB5BD");
    strokeWeight(10);
    line(a.x, a.y, b.x, b.y);
  };

  if (currentWorld === 1) {
    drawRoadSegment(nodeById["1-1"], nodeById["1-2"], nodeById["1-2"].unlocked);
    drawRoadSegment(nodeById["1-2"], nodeById["1-3"], nodeById["1-3"].unlocked);
    drawRoadSegment(nodeById["1-3"], nodeById["1-4"], nodeById["1-4"].unlocked);

    // 1-4 通關後，右側通往 World 2 沙漠的道路（過場期間嚴格依階段顯示）
    let showW2Road = worldTransition.active
      ? (worldTransition.phase !== "WHITE_FLAG")
      : nodeById["1-4"].cleared;

    if (showW2Road && !useMapArt) {
      let c4 = nodeById["1-4"];
      let prog = (worldTransition.active && worldTransition.phase === "EXTEND_ROAD")
        ? worldTransition.roadProgress
        : 1;
      let endX = lerp(c4.x, width + 40, prog);
      stroke("#C9963B");
      strokeWeight(16);
      line(c4.x, c4.y, endX, c4.y);
      stroke("#F4D58D");
      strokeWeight(10);
      line(c4.x, c4.y, endX, c4.y);
    }
  } else {
    // 2-0 岔路口往左延伸返回 World 1 草原的道路
    let j0 = nodeById["2-0"];
    if (!useMapArt) {
      stroke("#C9963B");
      strokeWeight(16);
      line(-40, j0.y, j0.x, j0.y);
      stroke("#F4D58D");
      strokeWeight(10);
      line(-40, j0.y, j0.x, j0.y);
    }

    drawRoadSegment(nodeById["2-0"], nodeById["2-SHOP"], true);
    drawRoadSegment(nodeById["2-0"], nodeById["2-1"],    true);
    drawRoadSegment(nodeById["2-1"], nodeById["2-2"],    nodeById["2-2"].unlocked);
    drawRoadSegment(nodeById["2-2"], nodeById["2-3"],    nodeById["2-3"].unlocked);
    drawRoadSegment(nodeById["2-3"], nodeById["2-5"],    nodeById["2-5"].unlocked);
    // 隱藏路線 2-1 -> 2-4 -> 2-5（僅在 2-4 解鎖後才長出來，且把 Boss 關從 2-4 改名為 2-5！）
    if (mapNodesData["2-4"].unlocked) {
      mapNodesData["2-5"].label = "2-5";
      mapNodesData["2-5"].neighbors.left = "2-4";
      drawRoadSegment(nodeById["2-1"], nodeById["2-4"], true);
      drawRoadSegment(nodeById["2-4"], nodeById["2-5"], true);
    } else {
      mapNodesData["2-5"].label = "2-4";
      mapNodesData["2-5"].neighbors.left = "2-3";
    }
    
  }
  noStroke();

  // === 3. 繪製所有關卡與建築節點 ===
  for (let n of nodes) {
    let isSelected = (selectedMapNode === n.id);
    let isLocked = !n.unlocked;
    if (n.type === "airship" && (isLocked || (typeof getMapAirshipDescentProgress === "function" && getMapAirshipDescentProgress() < 1))) continue;   // 飛船還沒降落

    // 新美術：要塞、帳篷、節點石台都畫在像素畫布上了，這裡只補 1-4 的白旗（全解析度）
    if (useMapArt && n.id === "1-4" && (n.cleared || worldTransition.active)) {
      let fp = worldTransition.active ? worldTransition.flagProgress : 1;
      let topY = n.y - 33 * wmPX(), poleH = 38 * fp;
      push(); stroke("#FFFFFF"); strokeWeight(3); line(n.x, topY, n.x, topY - poleH);
      if (fp > 0.4) { noStroke(); fill("#FFFFFF"); triangle(n.x, topY - poleH, n.x + 26, topY - poleH + 8, n.x, topY - poleH + 16); }
      pop();
    }
    // 魔王城堡建築
    if (n.type === "castle" && !useMapArt) {
      push();
      translate(n.x, n.y - 34);
      stroke(0);
      strokeWeight(3);
      fill(isLocked ? "#6C757D" : (currentWorld === 2 ? "#D97706" : "#6C757D"));
      rect(-32, -26, 64, 48, 4);
      fill(isLocked ? "#495057" : (currentWorld === 2 ? "#B45309" : "#495057"));
      rect(-24, -44, 48, 22);
      fill(isLocked ? "#8D99AE" : "#E63946");
      triangle(-28, -44, 0, -68, 28, -44);
      fill("#1A0505");
      arc(0, 22, 24, 30, PI, TWO_PI);

      // 1-4 通關動畫：城堡頂端升起白旗！
      if (n.id === "1-4" && (n.cleared || worldTransition.active)) {
        let fp = worldTransition.active ? worldTransition.flagProgress : 1;
        let poleH = 38 * fp;
        stroke("#FFFFFF");
        strokeWeight(3);
        line(0, -68, 0, -68 - poleH);
        if (fp > 0.4) {
          noStroke();
          fill("#FFFFFF");
          triangle(0, -68 - poleH, 26, -60 - poleH, 0, -52 - poleH);
        }
      }
      pop();
    }

    // 沙漠補給屋帳篷建築
    if (n.type === "shop" && !useMapArt) {
      push();
      translate(n.x, n.y - 26);
      stroke(0);
      strokeWeight(3);
      fill(n.isOpen ? "#FFF3B0" : "#6C757D");
      rect(-22, -6, 44, 24, 4);
      fill(n.isOpen ? "#E63946" : "#495057");
      arc(0, -4, 58, 42, PI, TWO_PI);
      if (n.isOpen) {
        noStroke();
        fill("#FFFFFF");
        ellipse(-12, -13, 9, 9);
        ellipse(12, -13, 9, 9);
        ellipse(0, -18, 10, 10);
      } else {
        // 關門掛牌
        fill("#2B2D42");
        rect(-18, -2, 36, 14, 3);
        noStroke();
        fill("#FFD166");
        textSize(9);
        textAlign(CENTER, CENTER);
        text("CLOSED", 0, 5);
      }
      pop();
    }

    // 節點圓盤（未解鎖為灰色、已過關綠色、可挑戰紅色、岔路金色）
    push();
    translate(n.x, n.y);
    stroke(0);
    strokeWeight(4);
    if (useMapArt) { /* 石台已畫好 */ }
    else if (isLocked) {
      fill("#6C757D"); // 未解鎖灰色
    } else if (n.type === "junction") {
      fill("#FFD166");
    } else if (n.type === "shop") {
      fill(n.isOpen ? "#32ADE6" : "#6C757D");
    } else {
      fill(n.cleared ? "#38B000" : "#E63946");
    }
    if (!useMapArt) {
      ellipse(0, 0, isSelected ? 46 : 38, isSelected ? 32 : 26);
      noStroke();
      fill(255, 255, 255, isLocked ? 60 : 160);
      ellipse(-5, -4, 14, 7);
    }

    // 節點文字（未解鎖顯示暗灰字）
    stroke(0);
    strokeWeight(4);
    fill(isLocked ? "#ADB5BD" : "#FFFFFF");
    textFont("Arial Black, sans-serif");
    textSize(16);
    textAlign(CENTER, TOP);
    // 關卡編號（1-1 這類）改用新數字字型；岔路、補給屋、2-test 等文字照舊
    // 手機等矮畫面：2-test 的文字改放在節點右邊，避免跟 2-2 疊在一起
    let sideLabel = useMapArt && n.type === "test" && height < 520;
    if (sideLabel) { textAlign(LEFT, CENTER); textSize(13); text(n.label, 22, 0); }
    else {
      let labelY = useMapArt ? 14 : 22;
      let usedDigits = /^\d+-\d+$/.test(n.label) && typeof drawLogoDigits === "function" && drawLogoDigits(n.label, 0, labelY + 11, 22, "center", isLocked);
      if (!usedDigits) text(n.label, 0, labelY);
    }
    pop();
  }

  // === 4. 更新角色位置與 1-4 -> World 2 過場動畫狀態機 ===
  let targetNode = nodeById[selectedMapNode] || nodes[0];
  if (mapAvatarX === 0 && mapAvatarY === 0) {
    snapMapAvatarTo(targetNode);   // 剛進大地圖或讀檔：直接站在選中的關卡上
  }

  if (worldTransition.active) {
    let elapsed = millis() - worldTransition.timer;
    if (worldTransition.phase === "WHITE_FLAG") {
      mapAvatarX = targetNode.x;
      mapAvatarY = targetNode.y;
      worldTransition.flagProgress = constrain(elapsed / 900, 0, 1);
      if (elapsed > 1000) {
        worldTransition.phase = "EXTEND_ROAD";
        worldTransition.timer = millis();
      }
    } else if (worldTransition.phase === "EXTEND_ROAD") {
      worldTransition.roadProgress = constrain(elapsed / 900, 0, 1);
      if (elapsed > 1000) {
        worldTransition.phase = "WALK_EDGE";
        worldTransition.timer = millis();
        worldTransition.spotlightR = max(width, height) * 0.75;
      }
    } else if (worldTransition.phase === "WALK_EDGE") {
      // 依 dir 往右(1)或往左(-1)走到螢幕邊緣，同時聚光燈縮緊
      mapAvatarX += 4.2 * (worldTransition.dir || 1);
      worldTransition.spotlightR = max(55, worldTransition.spotlightR - 14);

      if (worldTransition.dir === -1 && mapAvatarX < -30) {
        // 往左走回 World 1，停在 1-4
        currentWorld = 1;
        selectedMapNode = "1-4";
        let w1Nodes = getWorldMapNodes();
        let n14 = w1Nodes.find(n => n.id === "1-4");
        mapAvatarX = n14 ? n14.x : width * 0.74;
        mapAvatarY = n14 ? n14.y : height * 0.5;
        worldTransition.phase = "EXPAND_W2";
        worldTransition.spotlightR = 45;
        worldTransition.timer = millis();
      } else if (worldTransition.dir !== -1 && mapAvatarX > width + 30) {
        // 往右走進 World 2，停在 2-0
        currentWorld = 2;
        selectedMapNode = "2-0";
        let w2Nodes = getWorldMapNodes();
        mapAvatarX = w2Nodes[0].x;
        mapAvatarY = w2Nodes[0].y;
        worldTransition.phase = "EXPAND_W2";
        worldTransition.spotlightR = 45;
        worldTransition.timer = millis();
      }
    } else if (worldTransition.phase === "EXPAND_W2") {
      // 圓圈以角色為中心擴大，直到照出整個新地圖
      worldTransition.spotlightR += 18;
      if (worldTransition.spotlightR > max(width, height) * 1.2) {
        worldTransition.active = false;
        worldTransition.phase = "NONE";
      }
    }
  } else {
    // 沿著道路一步一步走到選中的關卡（原本是直接滑過去）
    updateMapWalk(nodes, nodeById, targetNode);
  }
  updateMapAvatarMotion();   // 走路動畫、轉向、腳後粉塵（過場走到畫面邊緣時也會用到）
  if (typeof getMapAirshipDescentProgress === "function") getMapAirshipDescentProgress();   // 推進飛船降落（結束時自動清掉）

  // 繪製大地圖角色
  // 大地圖角色：站著時用站立圖（上下彈跳），走路時用走路圖（依走過的距離換格、面向移動方向）；新圖沒載入時用舊圖
  drawMapDust();
  let setId = (typeof getActiveCharacterSetId === "function") ? getActiveCharacterSetId(powerLevel >= 2) : null;
  let ms = (typeof getCharacterSprite === "function") ? getCharacterSprite(setId, "stand") : null;
  let walking = mapAvatarMotion.moving && ms;
  let ws = walking ? getCharacterSprite(setId, "walk") : null;
  let mapImg = ms ? ms.img : standSpriteSheet;
  if (mapImg && mapImg.width > 0) {
    let metric = ms ? ms.metric : (spriteMetrics["stand"] || { contentHeight: mapImg.height, frameBottomPaddings: [0] });
    let targetRealH = 76;
    let s = targetRealH / metric.contentHeight;   // 同一個角色的所有動作共用這個倍率
    let img = mapImg, frames = ms ? ms.frames : STAND_FRAME_COUNT, frame = 0, bounce = abs(sin(frameCount * 0.12)) * 5, m = metric;
    if (ws && ws.img && ws.img.width > 0) {
      img = ws.img; frames = ws.frames; m = ws.metric || metric; bounce = 0;
      let stride = (typeof getCharacterStride === "function") ? getCharacterStride(setId, ws.action, s) : 0;
      let rate = (typeof CHARACTER_WALK_ANIM_RATE !== "undefined") ? CHARACTER_WALK_ANIM_RATE : 1;
      frame = stride > 0 ? floor(mapAvatarMotion.dist / (stride / frames) * rate) % frames : floor(frameCount / 6) % frames;
    }
    let fw = img.width / frames, fh = img.height;
    let bottomPad = ((m.frameBottomPaddings && m.frameBottomPaddings[frame]) || (m.frameBottomPaddings && m.frameBottomPaddings[0]) || 0) * s;
    let hop = (typeof getMapAvatarHopOffset === "function") ? getMapAvatarHopOffset() : 0;   // 從飛船跳下（airship_level.js）
    if (hop !== 0) bounce = 0;
    let drawY = mapAvatarY - (fh * s) / 2 + bottomPad - bounce + hop;
    push(); translate(mapAvatarX, drawY); scale(mapAvatarMotion.facing, 1);
    image(img, 0, 0, fw * s, fh * s, frame * fw, 0, fw, fh);
    pop();
  }

  // === 5. 圓形聚光燈黑幕遮罩（僅在 WALK_EDGE 與 EXPAND_W2 階段顯示） ===
  if (worldTransition.active && (worldTransition.phase === "WALK_EDGE" || worldTransition.phase === "EXPAND_W2")) {
    push();
    let ctx = drawingContext;
    ctx.save();
    ctx.fillStyle = "rgba(0, 0, 0, 0.96)";
    ctx.beginPath();
    ctx.rect(mapCamX, 0, width, height);
    ctx.arc(mapAvatarX, mapAvatarY - 25, worldTransition.spotlightR, 0, Math.PI * 2, true);
    ctx.fill();
    ctx.restore();
    pop();
  }

  pop();
  // 世界 2 捲軸：畫面外還有地圖時，左右邊緣顯示提示箭頭
  if (mapCamX > 2 || (useMapArt && currentWorld === 2 && mapCamX < wmWorldWidth(2) - width - 2)) {
    push(); noStroke(); let ay = height * 0.55, pulse = 4 * Math.sin(frameCount * 0.12);
    fill(255, 250, 230, 210); stroke(80, 40, 20); strokeWeight(3);
    if (mapCamX > 2) triangle(14 - pulse, ay, 34 - pulse, ay - 16, 34 - pulse, ay + 16);
    if (mapCamX < wmWorldWidth(2) - width - 2) triangle(width - 14 + pulse, ay, width - 34 + pulse, ay - 16, width - 34 + pulse, ay + 16);
    pop();
  }
  // === 6. 大地圖頂部與底部 UI ===
  let logoTitle = targetNode.id === "2-0" ? "World 2" : (targetNode.id === "2-SHOP" ? "World 2 Shop" : (targetNode.type === "airship" ? "Knight Airship" : `World ${targetNode.label}`));
  drawColorfulWorldLogo(logoTitle, 30, 44, min(38, width * 0.05));

  drawPlayerHeadBadge(50, 102, 20);
  stroke(0);
  strokeWeight(5);
  fill("#FFFFFF");
  textFont("Arial Black, sans-serif");
  textSize(24);
  textAlign(LEFT, CENTER);
  text(`× ${lives}`, 80, 104);

  stroke(0);
  strokeWeight(5);
  fill(targetNode.unlocked ? "#FFD166" : "#ADB5BD");
  textSize(min(24, width * 0.035));
  textAlign(RIGHT, CENTER);
  text(targetNode.unlocked ? targetNode.title : "🔒 尚未解鎖", width - 30, 44);

  // 右上角：視角與設定按鈕
  stroke(0);
  strokeWeight(3);
  fill(20, 30, 50, 210);
  rect(width - 156, 74, 126, 34, 17);
  noStroke();
  fill("#FFD166");
  textSize(14);
  textAlign(CENTER, CENTER);
  text("⚙ 視角與設定", width - 93, 91);
  // 右上角：圖鑑按鈕（設定按鈕下面）
  stroke(0); strokeWeight(3); fill(20, 30, 50, 210);
  rect(width - 156, 116, 126, 34, 17);
  noStroke(); fill("#FFD166"); textSize(14); textAlign(CENTER, CENTER);
  text(controlMode === "MOBILE" ? "📖 圖鑑" : "📖 圖鑑 [C]", width - 93, 133);

  // 右下角 Items 備用道具按鈕
  let itemBtnW = 135;
  let itemBtnH = 44;
  let itemBtnX = width - itemBtnW - 24;
  let itemBtnY = height - itemBtnH - 20;
  stroke(0);
  strokeWeight(3.5);
  fill(20, 30, 50, 210);
  rect(itemBtnX, itemBtnY, itemBtnW, itemBtnH, 22);
  noStroke();
  fill("#FFFFFF");
  textFont("Arial Black, sans-serif");
  textSize(16);
  textAlign(CENTER, CENTER);
  text("Items [I]", itemBtnX + itemBtnW / 2, itemBtnY + itemBtnH / 2);

  // 底部操作提示 / 手機按鈕
  if (controlMode === "MOBILE") {
    let pad = getMobileMapPadRects();
    stroke(0);
    strokeWeight(3);
    textFont("Arial Black, sans-serif");
    textAlign(CENTER, CENTER);

    for (let k of ["up", "down", "left", "right"]) {
      let b = pad[k];
      fill("#1F2E46");
      rect(b.x, b.y, b.w, b.h, 12);
      noStroke();
      fill("#FFFFFF");
      textSize(18);
      text(b.label, b.x + b.w / 2, b.y + b.h / 2);
      stroke(0);
    }

    fill("#34C759");
    rect(pad.go.x, pad.go.y, pad.go.w, pad.go.h, 14);
    noStroke();
    fill("#FFFFFF");
    textSize(20);
    text("GO!", pad.go.x + pad.go.w / 2, pad.go.y + pad.go.h / 2);
  } else {
    stroke(0);
    strokeWeight(4);
    fill("#FFFFFF");
    textSize(16);
    textAlign(LEFT, CENTER);
    text("← → ↑ ↓ 選擇路線  ｜  Enter / 空白鍵 / 點擊進入", 30, height - 42);
  }

  // 備用道具箱彈窗
  if (showMapItemDrawer) {
    fill(0, 0, 0, 170);
    rect(0, 0, width, height);
    let panelW = min(360, width * 0.85);
    let panelH = 210;
    stroke("#FFD166");
    strokeWeight(4);
    fill("#1D2D44");
    rect(width / 2 - panelW / 2, height / 2 - panelH / 2, panelW, panelH, 18);
    noStroke();
    fill("#FFD166");
    textSize(22);
    textAlign(CENTER, TOP);
    text("備用道具箱 (ITEM STOCK)", width / 2, height / 2 - panelH / 2 + 20);
    if (reservedItem) {
      drawPowerupIcon(reservedItem, width / 2, height / 2 + 5, 1.6);
      fill(255);
      textSize(15);
      text(controlMode === "MOBILE" ? "進入關卡後點擊上方道具框即可空投！" : "進入關卡後按 [B] 鍵即可呼叫空投！", width / 2, height / 2 + 50);
    } else {
      fill(190);
      textSize(16);
      text("目前備用道具箱是空的", width / 2, height / 2 + 10);
    }
    fill("#8D99AE");
    textSize(13);
    text("點擊視窗或按 [I] 關閉", width / 2, height / 2 + panelH / 2 - 28);
  }

  // 沙漠補給屋彈窗
  if (showShopModal) {
    drawDesertShopModal();
  }
}

// ---------------------------------------------------------------------
// 大地圖走路（總製作人 12/7）：選了關卡後，角色沿著道路走過去，不再直接滑到點上
//   路線：用道路的連接關係找最短路（BFS），每段走直線（道路本來就是直線）
//   還在走的時候按進入：走到後才進關
// ---------------------------------------------------------------------
const MAP_WALK_SPEED = 6.8;            // 每幀走幾 px（以 720 高的畫面為準，會依畫面高度縮放；12/7 總製作人要求 3.4 → 6.8，快兩倍）
let mapWalk = null;                    // { pts: [{x,y,id}], idx, targetId }
let mapAvatarAtId = null;              // 角色現在站在（或最後經過）哪個節點
let mapWalkEnterPending = false;       // 走路中按了進入，走到後才進關
let mapAvatarMotion = { moving: false, dist: 0, facing: 1, lastX: null, lastY: null, dustAcc: 0 };
let mapDust = [];

// 道路是否已打通：起點已通關（岔路口不用）且終點已解鎖。畫道路的顏色和角色找路都用這個規則
function isMapRoadOpen(a, b) {
  let na = mapNodesData[a], nb = mapNodesData[b];
  if (!na || !nb || !na.unlocked || !nb.unlocked) return false;
  return !!(na.cleared || na.type === "junction");
}

function getWorldMapRoadPairs(world) {
  if (world === 1) return [["1-1", "1-2"], ["1-2", "1-5"], ["1-5", "1-3"], ["1-3", "1-4"]];
  return [["2-0", "2-SHOP"], ["2-0", "2-1"], ["2-1", "2-2"], ["2-2", "2-3"], ["2-3", "2-5"], ["2-1", "2-4"], ["2-4", "2-5"]];
}
// 兩個節點之間沿道路的節點序列（不含起點）
//   1. 只走已打通的路
//   2. 走不通（例如舊存檔）：沿已解鎖的路走，但還沒打倒的騎士飛船會擋路——走到飛船就停（路線在飛船截斷），
//      也不能從還沒打倒的飛船直接往後面的關卡走
//   3. 沒有接任何道路的節點（2-test）：直接走直線
//   都走不到就回傳 null（不移動）
function findMapRoute(fromId, toId, world) {
  if (fromId === toId) return [];
  const bfs = (edgeOk) => {
    let adj = {};
    for (let [a, b] of getWorldMapRoadPairs(world)) {
      if (!edgeOk(a, b)) continue;
      (adj[a] = adj[a] || []).push(b); (adj[b] = adj[b] || []).push(a);
    }
    let prev = {}, queue = [fromId], seen = { [fromId]: true };
    while (queue.length) {
      let c = queue.shift(); if (c === toId) break;
      for (let n of (adj[c] || [])) if (!seen[n]) { seen[n] = true; prev[n] = c; queue.push(n); }
    }
    if (!seen[toId]) return null;
    let route = [], c = toId; while (c !== fromId) { route.unshift(c); c = prev[c]; }
    return route;
  };
  let r = bfs((a, b) => isMapRoadOpen(a, b));   // 只走已打通的路
  if (r) return r;
  const blockedAirship = (id) => mapNodesData[id] && mapNodesData[id].type === "airship" && !mapNodesData[id].cleared;
  r = bfs((a, b) => mapNodesData[a] && mapNodesData[b] && mapNodesData[a].unlocked && mapNodesData[b].unlocked);
  if (r && blockedAirship(fromId) && r.length && (mapNodesData[fromId].nextNormal || []).includes(r[0])) r = null;   // 不能穿過還沒打倒的飛船往前走
  if (r) {
    let cut = r.findIndex(id => blockedAirship(id));
    return cut >= 0 ? r.slice(0, cut + 1) : r;
  }
  let hasRoad = getWorldMapRoadPairs(world).some(([a, b]) => a === toId || b === toId);
  return hasRoad ? null : [toId];
}
function mapWalkIsMoving() { return !!(mapWalk && mapWalk.idx < mapWalk.pts.length); }
function snapMapAvatarTo(node) {
  mapAvatarX = node.x; mapAvatarY = node.y; mapAvatarAtId = node.id; mapWalk = null; mapWalkEnterPending = false;
  mapAvatarMotion.lastX = node.x; mapAvatarMotion.lastY = node.y;
}
function updateMapWalk(nodes, nodeById, targetNode) {
  if (!mapAvatarAtId || !nodeById[mapAvatarAtId]) {   // 剛進大地圖、換世界、讀檔：直接站在選中的關卡上
    snapMapAvatarTo(targetNode); return;
  }
  if (typeof isMapAirshipCutsceneActive === "function" && isMapAirshipCutsceneActive()) return;   // 飛船降落、角色跳下飛船中
  // 選中的關卡變了：重新規劃路線（走到一半改目標時，從前後兩個節點中選比較近的那條）
  if (!mapWalk || mapWalk.targetId !== targetNode.id) {
    if (mapAvatarAtId === targetNode.id && !mapWalkIsMoving() && dist(mapAvatarX, mapAvatarY, targetNode.x, targetNode.y) < 1) { mapWalk = { pts: [], idx: 0, targetId: targetNode.id }; }
    else {
      let starts = [mapAvatarAtId];
      if (mapWalkIsMoving()) { let nx = mapWalk.pts[mapWalk.idx]; if (nx && nx.id && starts.indexOf(nx.id) < 0) starts.push(nx.id); }
      let best = null;
      for (let sId of starts) {
        let sNode = nodeById[sId]; if (!sNode) continue;
        let ids = findMapRoute(sId, targetNode.id, currentWorld);
        if (!ids) continue;
        let route = ids.map(id => nodeById[id]).filter(Boolean);
        let pts = (dist(mapAvatarX, mapAvatarY, sNode.x, sNode.y) > 1 ? [sNode] : []).concat(route);
        let len = 0, px = mapAvatarX, py = mapAvatarY;
        for (let p of pts) { len += dist(px, py, p.x, p.y); px = p.x; py = p.y; }
        if (!best || len < best.len) best = { pts, len };
      }
      if (!best) {   // 走不到（被還沒打倒的飛船擋住等）：游標退回角色所在的節點
        selectedMapNode = mapAvatarAtId; mapWalk = { pts: [], idx: 0, targetId: mapAvatarAtId }; mapWalkEnterPending = false;
        playSFX("stomp");
        return;
      }
      let last = best.pts.length ? best.pts[best.pts.length - 1] : null;
      if (last && last.id !== targetNode.id) {   // 路線在騎士飛船截斷：改成選飛船（走到就進關）
        selectedMapNode = last.id; targetNode = nodeById[last.id];
      }
      mapWalk = { pts: best.pts.map(p => ({ x: p.x, y: p.y, id: p.id })), idx: 0, targetId: targetNode.id };
      mapWalkEnterPending = false;   // 改選別的關卡：取消「走到就進關」
    }
  }
  // 往下一個點前進
  let step = MAP_WALK_SPEED * max(0.6, height / 720);
  while (step > 0 && mapWalkIsMoving()) {
    let p = mapWalk.pts[mapWalk.idx];
    let node = nodeById[p.id]; if (node) { p.x = node.x; p.y = node.y; }   // 畫面大小改變時跟著節點走
    let d = dist(mapAvatarX, mapAvatarY, p.x, p.y);
    if (d <= step) { mapAvatarX = p.x; mapAvatarY = p.y; step -= d; mapAvatarAtId = p.id; mapWalk.idx++; }
    else { mapAvatarX += (p.x - mapAvatarX) / d * step; mapAvatarY += (p.y - mapAvatarY) / d * step; step = 0; }
  }
  if (!mapWalkIsMoving()) {
    let arrivedNow = mapWalk && mapWalk.pts.length > 0 && !mapWalk.arrived;
    if (mapWalk) mapWalk.arrived = true;
    mapAvatarX = targetNode.x; mapAvatarY = targetNode.y; mapAvatarAtId = targetNode.id;
    // 走到還沒打倒的騎士飛船：自動進關（總製作人 12/7：往前走就會進入關卡）
    let autoEnter = arrivedNow && targetNode.type === "airship" && !targetNode.cleared;
    if (mapWalkEnterPending || autoEnter) { mapWalkEnterPending = false; enterSelectedMapNode(); }
  }
}
// 依角色這一幀的位移：判斷是否在走、累計走過的距離（走路圖換格用）、面向、腳後粉塵
function updateMapAvatarMotion() {
  let mo = mapAvatarMotion;
  if (mo.lastX === null) { mo.lastX = mapAvatarX; mo.lastY = mapAvatarY; }
  let dx = mapAvatarX - mo.lastX, dy = mapAvatarY - mo.lastY, d = Math.sqrt(dx * dx + dy * dy);
  if (d > 60) d = 0;                    // 換世界、讀檔等瞬間移動不算
  mo.moving = d > 0.3;
  if (mo.moving) {
    mo.dist += d;
    if (Math.abs(dx) > 0.2) mo.facing = dx > 0 ? 1 : -1;
    mo.dustAcc += d;
    while (mo.dustAcc > 9) {             // 大約每走 9px 在腳後冒一團粉塵
      mo.dustAcc -= 9;
      mapDust.push({ x: mapAvatarX - mo.facing * (6 + Math.random() * 6), y: mapAvatarY - 2 + Math.random() * 3,
                     vx: -mo.facing * (0.25 + Math.random() * 0.35), vy: -(0.25 + Math.random() * 0.3), life: 1, r: 5 + Math.random() * 4,
                     sand: currentWorld === 2 });
    }
  } else { mo.dustAcc = 0; }
  mo.lastX = mapAvatarX; mo.lastY = mapAvatarY;
  for (let p of mapDust) { p.x += p.vx; p.y += p.vy; p.vy *= 0.96; p.life -= 0.035; p.r += 0.12; }
  mapDust = mapDust.filter(p => p.life > 0);
  if (mapDust.length > 60) mapDust.splice(0, mapDust.length - 60);
}
function drawMapDust() {
  if (!mapDust.length) return;
  push(); noStroke(); rectMode(CENTER);
  for (let p of mapDust) {
    let a = 215 * p.life;
    if (p.sand) fill(232, 200, 140, a); else fill(214, 196, 168, a);   // 世界 2 是沙色、世界 1 是灰土色
    let r = Math.round(p.r / 2) * 2;                                     // 像素風：方塊粉塵
    rect(Math.round(p.x), Math.round(p.y), r, r);
    fill(255, 255, 255, a * 0.35); rect(Math.round(p.x) - 1, Math.round(p.y) - 1, r * 0.4, r * 0.4);
  }
  pop();
}

function enterSelectedMapNode() {
  // 還在走：走到之後才進關
  if (mapWalkIsMoving()) { mapWalkEnterPending = true; return; }
  let node = mapNodesData[selectedMapNode];
  if (!node || !node.unlocked) {
    playSFX("stomp");
    return;
  }
  if (node.type === "shop") {
    openDesertShop();
    return;
  }
  if (node.type === "junction") {
    selectedMapNode = "2-1";
    playSFX("mapMove");
    return;
  }
  // 每次從大地圖重新進入關卡，一律清空主關卡與秘室兩份中繼存檔點，以及秘密通關標記
  if (typeof resetAllCheckpoints === "function") {
    resetAllCheckpoints();
  } else {
    checkpointState.active = false;
  }
  isSecretClear = false;
  is2_1SubSecret = false;

  let parts = node.id.split("-");
  currentWorld = int(parts[0]);
  let lvlNum = int(parts[1]);
  startLevel(lvlNum, false, true);
}

// <--- 新增以下兩個共用函式：大地圖方向移動 + 手機十字鍵座標
function moveWorldMapCursor(moveDir) {
  let curNode = mapNodesData[selectedMapNode];
  if (!moveDir || !curNode || !curNode.neighbors) return;

  let targetId = curNode.neighbors[moveDir];
  if (targetId === "TO_W1") {
    worldTransition = {
      active: true,
      phase: "WALK_EDGE",
      dir: -1,
      timer: millis(),
      flagProgress: 1,
      roadProgress: 1,
      spotlightR: max(width, height) * 0.75
    };
    playSFX("mapMove");
  } else if (targetId === "TO_W2" && curNode.cleared) {
    worldTransition = {
      active: true,
      phase: "WALK_EDGE",
      dir: 1,
      timer: millis(),
      flagProgress: 1,
      roadProgress: 1,
      spotlightR: max(width, height) * 0.75
    };
    playSFX("mapMove");
  } else if (targetId && mapNodesData[targetId] && mapNodesData[targetId].unlocked) {
    selectedMapNode = targetId;
    playSFX("mapMove");
  } else if (targetId) {
    playSFX("stomp");
  }
}

function getMobileMapPadRects() {
  let s = 46;
  let cx = 86;
  let cy = height - 74;
  return {
    up:    { x: cx - s / 2, y: cy - s * 1.35, w: s, h: s, label: "▲", dir: "up" },
    down:  { x: cx - s / 2, y: cy + s * 0.35, w: s, h: s, label: "▼", dir: "down" },
    left:  { x: cx - s * 1.45, y: cy - s / 2, w: s, h: s, label: "◀", dir: "left" },
    right: { x: cx + s * 0.45, y: cy - s / 2, w: s, h: s, label: "▶", dir: "right" },
    go:    { x: cx + s * 1.85, y: cy - s * 0.55, w: 96, h: s * 1.1, label: "GO!" }
  };
}
