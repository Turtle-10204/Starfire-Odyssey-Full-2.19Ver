// =====================================================================
// assets.js — 圖片素材載入、精靈圖量測、像素材質包產生。
// =====================================================================

let walkSpriteSheet; 

let standSpriteSheet; 

let jumpSpriteSheet; 

let jumpMoveSpriteSheet; 

let fallingSpriteSheet; 

let attackSpriteSheet;  

let squatSpriteSheet;      

let squatMoveSpriteSheet;  

let deadSpriteSheet;

let muzzleFlashImg;     

let hitEffectImg;       
let gameLogoImg = null, gameLogoReady = false;       // ui_art/logo.png
let logoDigitsImg = null, logoDigitsReady = false;   // ui_art/digits.png：0～9、-、+ 共 12 格同寬
// 道具圖（總製作人 12/6 提供）：ui_art/item_*.png，128×128；載入失敗時用原本的向量畫法
//   starcoin 星火碎片（大金幣）、starcoin_blue 已收集過的藍色版、mushroom 星火餘燼、fire 星火聖焰、feather 星翼披風、speed 疾風星屑
//   12/8 新增（Gemini 繪、Claude 切圖）：cactus 砂岩棘晶、chrono 時之沙漏、star 星耀護符（無敵星星）、1up 生命星露（補給屋）
const ITEM_ART_KEYS = ["starcoin", "starcoin_blue", "mushroom", "fire", "feather", "speed", "cactus", "chrono", "star", "1up"];
let itemArt = {};

let spriteMetrics = {};

// 離線生成高質感像素材質包
let textures = {};

function preload() { 
  walkSpriteSheet = loadImage("action/walk/ALL3.png"); 
  standSpriteSheet = loadImage("action/stand/ALL1.png"); 
  jumpSpriteSheet = loadImage("action/jump/ALL2.png"); 
  jumpMoveSpriteSheet = loadImage("action/jumpforward/ALL4.png"); 
  fallingSpriteSheet = loadImage("action/falling/ALL5.png"); 
  
  squatSpriteSheet = loadImage("action/squat_down/squat_down.png", () => {}, () => console.error("找不到蹲下圖片")); 
  squatMoveSpriteSheet = loadImage("action/squat_down_move/squat_down_move.png", () => {}, () => console.error("找不到蹲下走路圖片")); 
  deadSpriteSheet = loadImage("action/dead/momi_dead.png", () => {}, () => console.error("找不到死亡動畫圖片"));

  attackSpriteSheet = loadImage("action/attackA/ALL5.png", () => {}, () => console.error("找不到攻擊圖片")); 
  if (typeof loadCharacterSprites === "function") loadCharacterSprites();   // 原創角色精靈圖（character_sprites.js）
  muzzleFlashImg = loadImage("action/special_effects/muzzle_flash.png", () => {}, () => console.error("找不到槍口特效")); 
  hitEffectImg = loadImage("action/special_effects/hit_effect.png", () => {}, () => console.error("找不到擊中特效")); 
  // 新 logo 與數字字型（總製作人 12/6 提供，Claude 重新去背）；載入失敗時自動用原本的文字畫法
  gameLogoImg = loadImage("ui_art/logo.png", () => { gameLogoReady = true; }, () => console.error("找不到 logo 圖片 ui_art/logo.png"));
  logoDigitsImg = loadImage("ui_art/digits.png", () => { logoDigitsReady = true; }, () => console.error("找不到數字圖片 ui_art/digits.png"));
  for (let k of ITEM_ART_KEYS) {
    let e = itemArt[k] = { img: null, ok: false };
    e.img = loadImage("ui_art/item_" + k + ".png", () => { e.ok = true; }, () => console.error("找不到道具圖 ui_art/item_" + k + ".png"));
  }
} 

function measureSpriteMetrics(img, frameCount) {
  if (!img || img.width === 0) {
    return { contentHeight: 100, minY: 0, frameBottomPaddings: new Array(frameCount).fill(0), frameHeight: 100 };
  }
  img.loadPixels();
  let fw = floor(img.width / frameCount);
  let fh = img.height;
  let frameBottomPaddings = [];
  let maxContentHeight = 0;
  let globalMinY = fh;

  for (let f = 0; f < frameCount; f++) {
    let minY = fh;
    let maxY = 0;
    let startX = f * fw;
    let endX = startX + fw;

    for (let y = 0; y < fh; y++) {
      for (let x = startX; x < endX; x++) {
        let idx = (y * img.width + x) * 4;
        let alpha = img.pixels[idx + 3];
        if (alpha > 20) {
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (minY > maxY) {
      minY = 0;
      maxY = fh - 1;
    }
    if (minY < globalMinY) globalMinY = minY;
    let ch = maxY - minY + 1;
    if (ch > maxContentHeight) maxContentHeight = ch;
    frameBottomPaddings.push((fh - 1) - maxY);
  }

  return {
    contentHeight: maxContentHeight,
    minY: globalMinY,
    frameBottomPaddings: frameBottomPaddings,
    frameHeight: fh
  };
}

// --- 離線生成高品質像素材質包（完整保留原版細節） ---
function buildTexturePack() {
  let gDay = createGraphics(TILE_SIZE, TILE_SIZE);
  gDay.noStroke();
  gDay.fill("#C85A32");
  gDay.rect(0, 0, TILE_SIZE, TILE_SIZE);
  gDay.fill("#9E3F1E");
  gDay.rect(6, 16, 10, 8, 2);
  gDay.rect(24, 26, 10, 8, 2);
  gDay.fill("#38B000");
  gDay.rect(0, 0, TILE_SIZE, 10);
  gDay.fill("#70E000");
  gDay.rect(0, 0, TILE_SIZE, 4);
  gDay.fill("#38B000");
  gDay.triangle(4, 10, 10, 16, 16, 10);
  gDay.triangle(22, 10, 28, 17, 34, 10);
  textures["G_DAY"] = gDay;

  let gUnder = createGraphics(TILE_SIZE, TILE_SIZE);
  gUnder.noStroke();
  gUnder.fill("#1D4E89");
  gUnder.rect(0, 0, TILE_SIZE, TILE_SIZE);
  gUnder.fill("#3A86FF");
  gUnder.rect(2, 2, TILE_SIZE - 4, 4);
  gUnder.fill("#0B2545");
  gUnder.rect(0, TILE_SIZE - 4, TILE_SIZE, 4);
  gUnder.rect(19, 0, 2, 20);
  gUnder.rect(0, 19, TILE_SIZE, 2);
  textures["G_UNDER"] = gUnder;

  let gSky = createGraphics(TILE_SIZE, TILE_SIZE);
  gSky.noStroke();
  gSky.fill("#6D597A");
  gSky.rect(0, 0, TILE_SIZE, TILE_SIZE);
  gSky.fill("#B56576");
  gSky.rect(0, 0, TILE_SIZE, 8);
  gSky.fill("#355070");
  gSky.rect(0, TILE_SIZE - 5, TILE_SIZE, 5);
  textures["G_SKY"] = gSky;

  let gCastle = createGraphics(TILE_SIZE, TILE_SIZE);
  gCastle.noStroke();
  gCastle.fill("#495057");
  gCastle.rect(0, 0, TILE_SIZE, TILE_SIZE);
  gCastle.fill("#6C757D");
  gCastle.rect(2, 2, 17, 16);
  gCastle.rect(21, 2, 17, 16);
  gCastle.rect(10, 21, 18, 17);
  gCastle.fill("#212529");
  gCastle.rect(0, 19, TILE_SIZE, 2);
  gCastle.rect(19, 0, 2, 20);
  gCastle.rect(8, 20, 2, 20);
  textures["G_CASTLE"] = gCastle;

  let brick = createGraphics(TILE_SIZE, TILE_SIZE);
  brick.noStroke();
  brick.fill("#B5432A");
  brick.rect(0, 0, TILE_SIZE, TILE_SIZE);
  brick.fill("#E07A5F");
  brick.rect(1, 1, 18, 3);
  brick.rect(21, 1, 18, 3);
  brick.rect(1, 21, 8, 3);
  brick.rect(11, 21, 18, 3);
  brick.rect(31, 21, 8, 3);
  brick.fill("#3D1E16");
  brick.rect(0, 18, TILE_SIZE, 2);
  brick.rect(0, 38, TILE_SIZE, 2);
  brick.rect(19, 0, 2, 18);
  brick.rect(9, 20, 2, 18);
  brick.rect(29, 20, 2, 18);
  textures["BRICK"] = brick;

  let qBox = createGraphics(TILE_SIZE, TILE_SIZE);
  qBox.noStroke();
  qBox.fill("#F4A261");
  qBox.rect(0, 0, TILE_SIZE, TILE_SIZE, 4);
  qBox.fill("#FFD166");
  qBox.rect(3, 3, TILE_SIZE - 6, TILE_SIZE - 6, 3);
  qBox.fill("#9C6644");
  qBox.rect(5, 5, 3, 3);
  qBox.rect(TILE_SIZE - 8, 5, 3, 3);
  qBox.rect(5, TILE_SIZE - 8, 3, 3);
  qBox.rect(TILE_SIZE - 8, TILE_SIZE - 8, 3, 3);
  qBox.textAlign(CENTER, CENTER);
  qBox.textSize(24);
  qBox.textStyle(BOLD);
  qBox.fill("#7F4F24");
  qBox.text("?", TILE_SIZE / 2 + 2, TILE_SIZE / 2 + 2);
  qBox.fill("#FFF3B0");
  qBox.text("?", TILE_SIZE / 2, TILE_SIZE / 2);
  textures["QBOX"] = qBox;

  let emptyBox = createGraphics(TILE_SIZE, TILE_SIZE);
  emptyBox.noStroke();
  emptyBox.fill("#582F0E");
  emptyBox.rect(0, 0, TILE_SIZE, TILE_SIZE, 4);
  emptyBox.fill("#7F4F24");
  emptyBox.rect(3, 3, TILE_SIZE - 6, TILE_SIZE - 6, 3);
  emptyBox.fill("#432818");
  emptyBox.rect(6, 6, 3, 3);
  emptyBox.rect(TILE_SIZE - 9, 6, 3, 3);
  emptyBox.rect(6, TILE_SIZE - 9, 3, 3);
  emptyBox.rect(TILE_SIZE - 9, TILE_SIZE - 9, 3, 3);
  textures["EMPTY"] = emptyBox;

  let pipe = createGraphics(TILE_SIZE, TILE_SIZE);
  pipe.noStroke();
  pipe.fill("#1B7F3A");
  pipe.rect(2, 0, TILE_SIZE - 4, TILE_SIZE);
  pipe.fill("#2EC4B6");
  pipe.rect(5, 0, 5, TILE_SIZE);
  pipe.fill("#80ED99");
  pipe.rect(12, 0, 10, TILE_SIZE);
  pipe.fill("#134E27");
  pipe.rect(TILE_SIZE - 8, 0, 6, TILE_SIZE);
  textures["PIPE"] = pipe;

  let pipeTop = createGraphics(TILE_SIZE, TILE_SIZE);
  pipeTop.noStroke();
  pipeTop.fill("#1B7F3A");
  pipeTop.rect(2, 16, TILE_SIZE - 4, TILE_SIZE - 16);
  pipeTop.fill("#80ED99");
  pipeTop.rect(12, 16, 10, TILE_SIZE - 16);
  pipeTop.fill("#134E27");
  pipeTop.rect(TILE_SIZE - 8, 16, 6, TILE_SIZE - 16);
  pipeTop.fill("#0D3B1E");
  pipeTop.rect(0, 0, TILE_SIZE, 18, 3);
  pipeTop.fill("#2EC4B6");
  pipeTop.rect(2, 2, TILE_SIZE - 4, 14, 2);
  pipeTop.fill("#80ED99");
  pipeTop.rect(6, 2, 12, 14);
  pipeTop.fill("#134E27");
  pipeTop.rect(TILE_SIZE - 7, 2, 5, 14);
  pipeTop.fill("#0D3B1E");
  pipeTop.rect(2, 18, TILE_SIZE - 4, 3);
  textures["PIPE_TOP"] = pipeTop;

  let pipeH = createGraphics(TILE_SIZE, TILE_SIZE);
  pipeH.noStroke();
  pipeH.fill("#1B7F3A");
  pipeH.rect(0, 2, TILE_SIZE, TILE_SIZE - 4);
  pipeH.fill("#2EC4B6");
  pipeH.rect(0, 5, TILE_SIZE, 5);
  pipeH.fill("#80ED99");
  pipeH.rect(0, 12, TILE_SIZE, 10);
  pipeH.fill("#134E27");
  pipeH.rect(0, TILE_SIZE - 8, TILE_SIZE, 6);
  pipeH.fill("#0D3B1E");
  pipeH.rect(0, 0, 10, TILE_SIZE);
  pipeH.fill("#80ED99");
  pipeH.rect(2, 10, 6, 12);
  textures["PIPE_H"] = pipeH;

  let stair = createGraphics(TILE_SIZE, TILE_SIZE);
  stair.noStroke();
  stair.fill("#9C6644");
  stair.rect(0, 0, TILE_SIZE, TILE_SIZE);
  stair.fill("#DDB892");
  stair.triangle(0, 0, TILE_SIZE, 0, 0, TILE_SIZE);
  stair.fill("#7F5539");
  stair.triangle(TILE_SIZE, 0, TILE_SIZE, TILE_SIZE, 0, TILE_SIZE);
  stair.fill("#B08968");
  stair.rect(6, 6, TILE_SIZE - 12, TILE_SIZE - 12);
  textures["STAIR"] = stair;

  // 1. 城堡紅磚牆材質 (CASTLE_WALL)
  let cWall = createGraphics(TILE_SIZE, TILE_SIZE);
  cWall.noStroke();
  cWall.fill("#9B2226");
  cWall.rect(0, 0, TILE_SIZE, TILE_SIZE);
  cWall.fill("#CA6702");
  cWall.rect(1, 1, 18, 8);
  cWall.rect(21, 1, 18, 8);
  cWall.rect(1, 21, 18, 8);
  cWall.rect(21, 21, 18, 8);
  cWall.fill("#540B0E");
  cWall.rect(0, 18, TILE_SIZE, 2);
  cWall.rect(0, 38, TILE_SIZE, 2);
  cWall.rect(19, 0, 2, 18);
  cWall.rect(9, 20, 2, 18);
  cWall.rect(29, 20, 2, 18);
  textures["CASTLE_WALL"] = cWall;

  // 2. 城堡頂部城垛材質 (CASTLE_TOP)
  let cTop = createGraphics(TILE_SIZE, TILE_SIZE);
  cTop.noStroke();
  cTop.fill("#9B2226");
  cTop.rect(0, 14, TILE_SIZE, TILE_SIZE - 14);
  cTop.fill("#CA6702");
  cTop.rect(2, 0, 14, 16, 2);
  cTop.rect(24, 0, 14, 16, 2);
  cTop.fill("#540B0E");
  cTop.rect(0, 14, TILE_SIZE, 3);
  cTop.rect(0, 38, TILE_SIZE, 2);
  textures["CASTLE_TOP"] = cTop;

  // 3. 城堡黑拱門材質 (CASTLE_DOOR)
  let cDoor = createGraphics(TILE_SIZE, TILE_SIZE);
  cDoor.noStroke();
  cDoor.fill("#9B2226");
  cDoor.rect(0, 0, TILE_SIZE, TILE_SIZE);
  cDoor.fill("#CA6702");
  cDoor.rect(2, 2, TILE_SIZE - 4, TILE_SIZE - 2, 18, 18, 0, 0);
  cDoor.fill("#140B0B");
  cDoor.rect(6, 8, TILE_SIZE - 12, TILE_SIZE - 8, 14, 14, 0, 0);
  textures["CASTLE_DOOR"] = cDoor;

  // 4. 世界 2 砂岩城堡牆面材質 (CASTLE_SAND_WALL)
  let csWall = createGraphics(TILE_SIZE, TILE_SIZE);
  csWall.noStroke();
  csWall.fill("#B08968");
  csWall.rect(0, 0, TILE_SIZE, TILE_SIZE);
  csWall.fill("#DDB892");
  csWall.rect(1, 1, 18, 8);
  csWall.rect(21, 1, 18, 8);
  csWall.rect(1, 21, 18, 8);
  csWall.rect(21, 21, 18, 8);
  csWall.fill("#7F5539");
  csWall.rect(0, 18, TILE_SIZE, 2);
  csWall.rect(0, 38, TILE_SIZE, 2);
  csWall.rect(19, 0, 2, 18);
  csWall.rect(9, 20, 2, 18);
  csWall.rect(29, 20, 2, 18);
  textures["CASTLE_SAND_WALL"] = csWall;

  // 5. 世界 2 砂岩城堡頂部城垛材質 (CASTLE_SAND_TOP)
  let csTop = createGraphics(TILE_SIZE, TILE_SIZE);
  csTop.noStroke();
  csTop.fill("#B08968");
  csTop.rect(0, 14, TILE_SIZE, TILE_SIZE - 14);
  csTop.fill("#DDB892");
  csTop.rect(2, 0, 14, 16, 2);
  csTop.rect(24, 0, 14, 16, 2);
  csTop.fill("#7F5539");
  csTop.rect(0, 14, TILE_SIZE, 3);
  csTop.rect(0, 38, TILE_SIZE, 2);
  textures["CASTLE_SAND_TOP"] = csTop;

  // 6. 世界 2 砂岩城堡拱門材質 (CASTLE_SAND_DOOR)
  let csDoor = createGraphics(TILE_SIZE, TILE_SIZE);
  csDoor.noStroke();
  csDoor.fill("#B08968");
  csDoor.rect(0, 0, TILE_SIZE, TILE_SIZE);
  csDoor.fill("#DDB892");
  csDoor.rect(2, 2, TILE_SIZE - 4, TILE_SIZE - 2, 18, 18, 0, 0);
  csDoor.fill("#2B190E");
  csDoor.rect(6, 8, TILE_SIZE - 12, TILE_SIZE - 8, 14, 14, 0, 0);
  textures["CASTLE_SAND_DOOR"] = csDoor;

  // 7. 特殊通關：深板岩偏黑城堡牆面材質 (CASTLE_SLATE_WALL)
  let cslWall = createGraphics(TILE_SIZE, TILE_SIZE);
  cslWall.noStroke();
  cslWall.fill("#1E2229");
  cslWall.rect(0, 0, TILE_SIZE, TILE_SIZE);
  cslWall.fill("#343A46");
  cslWall.rect(1, 1, 18, 8);
  cslWall.rect(21, 1, 18, 8);
  cslWall.rect(1, 21, 18, 8);
  cslWall.rect(21, 21, 18, 8);
  cslWall.fill("#282D37");
  cslWall.rect(3, 10, 14, 6);
  cslWall.rect(23, 10, 14, 6);
  cslWall.rect(11, 30, 16, 6);
  cslWall.fill("#0D0F12");
  cslWall.rect(0, 18, TILE_SIZE, 2);
  cslWall.rect(0, 38, TILE_SIZE, 2);
  cslWall.rect(19, 0, 2, 18);
  cslWall.rect(9, 20, 2, 18);
  cslWall.rect(29, 20, 2, 18);
  textures["CASTLE_SLATE_WALL"] = cslWall;

  // 8. 特殊通關：深板岩偏黑城堡頂部城垛材質 (CASTLE_SLATE_TOP)
  let cslTop = createGraphics(TILE_SIZE, TILE_SIZE);
  cslTop.noStroke();
  cslTop.fill("#1E2229");
  cslTop.rect(0, 14, TILE_SIZE, TILE_SIZE - 14);
  cslTop.fill("#343A46");
  cslTop.rect(2, 0, 14, 16, 2);
  cslTop.rect(24, 0, 14, 16, 2);
  cslTop.fill("#495057");
  cslTop.rect(3, 1, 12, 3, 1);
  cslTop.rect(25, 1, 12, 3, 1);
  cslTop.fill("#0D0F12");
  cslTop.rect(0, 14, TILE_SIZE, 3);
  cslTop.rect(0, 38, TILE_SIZE, 2);
  textures["CASTLE_SLATE_TOP"] = cslTop;

  // 9. 特殊通關：深板岩偏黑城堡拱門材質 (CASTLE_SLATE_DOOR)
  let cslDoor = createGraphics(TILE_SIZE, TILE_SIZE);
  cslDoor.noStroke();
  cslDoor.fill("#1E2229");
  cslDoor.rect(0, 0, TILE_SIZE, TILE_SIZE);
  cslDoor.fill("#343A46");
  cslDoor.rect(2, 2, TILE_SIZE - 4, TILE_SIZE - 2, 18, 18, 0, 0);
  cslDoor.fill("#090A0D");
  cslDoor.rect(6, 8, TILE_SIZE - 12, TILE_SIZE - 8, 14, 14, 0, 0);
  textures["CASTLE_SLATE_DOOR"] = cslDoor;
}
