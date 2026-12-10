// =====================================================================
// maps_test.js — 總製作人的測試地圖（2-test）
//   大地圖第二大關正下方的獨立節點「2-test」，不和任何節點連接，點擊就能進入測試。
//   內部關卡編號：第 2 大關第 9 關（2-9），避開所有正式關卡（1～5）的特殊處理。
//   下面的 MAP_2_test 與 LEVEL_ENEMIES["2-test"] 是總製作人提供的原始內容（未修改）。
//   之後要更新測試地圖，只要替換這兩段即可。
// =====================================================================

const MAP_2_test = [
  "                                                                                                                                                                                                                                                     ",
  "                                                                                                                                                                                                                                                     ",
  "                                    GGGG                                                                                                                                                                                                             ",
  "                                GGGGSSSSGGGG                                                                                                                                                                                                         ",
  "                               GGSSSSSSSSSSGG                                                                                                                                                                                                        ",
  "                             GGSSSSSSSSSSSSSSGG                                                                                                                                                                                                      ",
  "                         GGGGSSSSSSSSSSSSSSSSSSGGGG                                                                                                                                                                                                  ",
  "                       GGGSSSSSSSSSSSSSSSSSSSSSSSSGGG                                                                                                                                                                                                ",
  "                      GGGG                         GGG                                                                                                                                                                                               ",
  "                         J                         J                                                                                                                                                                                                 ",
  "                         J                         J                                                                                                                                                                                                 ",
  "                         J                         J                                                                                                                                                                                                 ",
  "                         J                         J                                                                                                                                                                                                 ",
  "                         J                         J                                                                                                                                                                                                 ",
  "                         J                         J                                                                                                                                                                                                 ",
  "                         J                         J                                                                                                                                                                                                 ",
  "                   R     J                         J                                            |                                                                                                                                                    ",
  "           GGG     R     G                         G                                            F                                                                                                                                                    ",
  "GGGGGGGLLLLGGGLLLGGGGG   GGGGGGGGGGGGGGGGGGGGGGGGGGG                                       =    F                                                                                                                                                    ",
  "GGGGGGGLLLLLGLLLLGGGGG   GGGGGGGGGGGGGGGGGGGGGGGGGGG                                            F                                                                                                                                                    ",
  "GGGGGGGLLLLLGLLLLGGGGG   GGGGGGGGGGGGGGGGGGGGGGGGGGG                                            F                                                                                                                                                    ",
  "GGGGGGGLLLLLGLLLLGGGGG   GGGGGGGGGGGGGGGGGGGGGGGGGGG                                      ==    F                                                                                                                                                    ",
  "GGGGGGGLLLLLGLLLLGGGGG   GGGGGGGGGGGGGGGGGGGGGGGGGGG                                            F                                                                                                                                                    ",
  "GGGGGGGLLLLLGLLLLGGGGG   GGGGGGGGGGGGGGGGGGGGGGGGGGG                                            F                                                                                                                                                    ",
  "GGGGGGGLLLLLGLLLLGGGGG   GGGGGGGGGGGGGGGGGGGGGGGGGGG                                     ====   F                                                                                                                                                    ",
  "GGGGGGGLLLLLGLLLLGGGGG   GGGGGGGGGGGGGGGGGGGGGGGGGGG   G                         G              S                                                                                                                                                    ",
  "GGGGGGGLLLLLGLLLLGGGGG   GGGGGGGGGGGGGGGGGGGGGGGGGGG   GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG",
  "GGGGGGGLLLLLGLLLLGGGGG   GGGGGGGGGGGGGGGGGGGGGGGGGGG   GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG"
];

LEVEL_ENEMIES["2-test"] = [
  {
    "type": "lavajumper",
    "col": 8,
    "row": 18
  },
  {
    "type": "lavajumper",
    "col": 15,
    "row": 18
  },
  {
    "type": "obsidianknight",
    "col": 46,
    "row": 17
  },
  {
    "type": "skeleton",
    "col": 62,
    "row": 25
  },
  {
    "type": "koopa",
    "col": 60,
    "row": 25
  },
  {
    "type": "mimiccactus",
    "col": 37,
    "row": 17
  },
  {
    "type": "bombbeetle",
    "col": 36,
    "row": 17
  }
];

// ---- 以下是接入遊戲用的設定（不用改）----
const TEST_STAGE_LEVEL_NUM = 9;
LEVEL_ENEMIES["2-" + TEST_STAGE_LEVEL_NUM] = LEVEL_ENEMIES["2-test"];
const __TEST_LEVEL_2_9 = {
  spawnCol: 2,
  spawnRow: 17,
  config: {
    id: "2-test",
    name: "測試關卡",
    totalRows: MAP_2_test.length,
    totalCols: MAP_2_test[0].length,
    checkpointCol: 19,
    spawnCol: 2,
    spawnRow: 17,
    isBossStage: false,
    theme: "oasis",
    timeLimit: 999
  },
  mapStrings: MAP_2_test,
  enemySpawns: LEVEL_ENEMIES["2-test"]   // 第二大關從這裡生成敵人（遊戲還沒做的種類會被自動略過）
};
if (typeof WORLD2_LEVEL_CONFIGS !== "undefined") WORLD2_LEVEL_CONFIGS[TEST_STAGE_LEVEL_NUM] = __TEST_LEVEL_2_9.config;
