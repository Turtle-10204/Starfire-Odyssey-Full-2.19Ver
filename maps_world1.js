// =====================================================================
// maps_world1.js — 世界 1 的關卡地圖字串與 loadLevelMap。（世界 2 地圖在 world_maps.js）
// =====================================================================

let LEVEL_ENEMIES = {};
const MAP_1_1 = [
  "                                                                                                                                                                      Z                                             ",
  "                                                                                                                                                                    OO  OO                                          ",
  "                                                                                                                Z                                                  O      O                OOOO                     ",
  "                                                                                                       OOOOOOOOO                                                  OGGGGGGGGO OOOO    OO   O    O                    ",
  "                                                                                                       BBBBBBBBBB*                                               OGG      GGO    OOOO  OOO      O                   ",
  "                                                                                               OOOOO                                                            OGG        GG    BBBB  BBB       |                  ",
  "                                                                                               BBBBB                                                           OGG          GG                   F                  ",
  "           ???                                                                                                                                                OGG    ??M?    GG                  F                  ",
  "                                                      ??       OOOO                       OOOO            OOO    BB                                          OGGG            GGG                 F                  ",
  "          OOOOO           OO                                  OP   O                      BBBB           O   O                                   OOO         GGG              GGG                F        CCC       ",
  "          BBMBB           PP                   OO            OPP    O    ?M?  PP                        O     O                                 O   O    OO  GG    ????????    GG                F       CCCCC      ",
  "                    OO    PP    OO            OOOO   BBBB   OPPP    PO        PP       PP               P     P  BBBB                          OP   PO   ??  G                  G                F       CCCCC      ",
  "                    PP    PP    PP           OPOOPO        OPPPP    PPO       PP       PP               P     P                               OPP   PPO     O                                    F       CCCCC      ",
  "                    PP    PP    PP           PPOOPP       OPPPPP    PPPO      PP       PP               P     P                               PPP   PPP     O    G         G                     S       CCCCC      ",
  "GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG   GGGGG  GGGGGGGGGGGGGGG====GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG     GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG   GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG  ",
  "GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG   GGGGG  G           GG     GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG     GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG   GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG  ",
  "GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG   GGGGG  G       Z   GG    GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG     GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG   GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG  ",
  "GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG   GGGGG     OOOOO    G    GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG     GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG   GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG  ",
  "GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG   GGGGG     BBBBBBB      GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG     GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG   GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG  ",
  "GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG   GGGGG                 GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG     GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG   GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG  ",
  "GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG   GGGGG  G             GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG     GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG   GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG  ",
  "GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG   GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG     GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG   GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG  "
];
LEVEL_ENEMIES["1-1"] = [
  {
    "type": "goomba",
    "col": 24,
    "row": 13
  },
  {
    "type": "goomba",
    "col": 30,
    "row": 13
  },
  {
    "type": "goomba",
    "col": 53,
    "row": 20
  },
  {
    "type": "goomba",
    "col": 58,
    "row": 20
  },
  {
    "type": "koopa",
    "col": 81,
    "row": 13
  },
  {
    "type": "goomba",
    "col": 84,
    "row": 13
  },
  {
    "type": "goomba",
    "col": 94,
    "row": 13
  },
  {
    "type": "goomba",
    "col": 96,
    "row": 13
  },
  {
    "type": "goomba",
    "col": 98,
    "row": 13
  },
  {
    "type": "goomba",
    "col": 100,
    "row": 13
  },
  {
    "type": "koopa",
    "col": 103,
    "row": 13
  },
  {
    "type": "goomba",
    "col": 118,
    "row": 13
  },
  {
    "type": "goomba",
    "col": 121,
    "row": 13
  },
  {
    "type": "goomba",
    "col": 125,
    "row": 13
  },
  {
    "type": "goomba",
    "col": 128,
    "row": 13
  },
  {
    "type": "goomba",
    "col": 131,
    "row": 13
  },
  {
    "type": "goomba",
    "col": 134,
    "row": 13
  },
  {
    "type": "goomba",
    "col": 137,
    "row": 13
  },
  {
    "type": "goomba",
    "col": 140,
    "row": 13
  },
  {
    "type": "goomba",
    "col": 164,
    "row": 13
  },
  {
    "type": "goomba",
    "col": 168,
    "row": 13
  }
];


const MAP_1_2_INTRO = [
  "                              ",
  "                              ",
  "                              ",
  "                              ",
  "                              ",
  "                              ",
  "                              ",
  "                              ",
  "                    PP        ",
  "                    PP        ",
  "                    PP        ",
  "                  HHPP        ",
  "                  HHPP        ",
  "GGGGGGGGGGGGGGGGGGGGGGGGGGGGGG",
  "GGGGGGGGGGGGGGGGGGGGGGGGGGGGGG"
];

const MAP_1_2 = [
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                          SSSSSS                                                    ",
  "                                                                                                                                                                                                                    ",
  "                  Z                                                                                                                                         Z                                                       ",
  "                    OOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOO  OOOOOOOOOOOOOOOOOO                                    ",
  "BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB                                    ",
  "BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                        OO                          ",
  "                                                                                                                                                                                        II                          ",
  "                                                                                                                         OOOO                                                                    |                  ",
  "                                                                                                                        OP  OO                                                         OOO       F                  ",
  "               OOO                                                                                                     OPP   O       GGG                 =======                       III       F                  ",
  "                        OOOO                                                                                          OPPP   O      G   G                                                        F                  ",
  "           OO           B?MB                                    ?*?                                                  OPPPP   OO    G     G                                            OOOO       F                  ",
  "           BB       OOO      OOO                                                                                    OPPPPP    O   G       G          ????       ????                  IIII       F        CCC       ",
  "                    BBB      BBB                            ???     ???                                            OPPPPPP    O   G       GG               ?M?                                   F       CCCCC      ",
  "         P    P                                    P   P                    P   P                                 OPPPPPPP    O  G         G                                         OOOOO       F       CCCCC      ",
  "         P    P                                   PP   PP                  PP   PP                               OPPPPPPPP    OO     Z                                               IIIII       F       CCCCC      ",
  "         P    P                                  PPP   PPP                PPP   PPP                             OPPPPPPPPP     OO                   P               P                            S       CCCCC      ",
  "GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG   GGGGGGGGGGGGGGGGGGGGGG   GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG   GGGGGGGGGGGGGGGGGGGG   GGGGGGGGGGGGGGGGG   GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG",
  "GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG   GGGGGGGGGGGGGGGGGGGGGG   GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG   GGGGGGGGGGGGGGGGGGGG   GGGGGGGGGGGGGGGGG   GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG"
];
LEVEL_ENEMIES["1-2"] = [
  {
    "type": "koopa",
    "col": 25,
    "row": 25
  },
  {
    "type": "koopa",
    "col": 37,
    "row": 25
  },
  {
    "type": "koopa",
    "col": 18,
    "row": 25
  },
  {
    "type": "goomba",
    "col": 60,
    "row": 25
  },
  {
    "type": "goomba",
    "col": 71,
    "row": 25
  },
  {
    "type": "goomba",
    "col": 85,
    "row": 25
  },
  {
    "type": "goomba",
    "col": 89,
    "row": 25
  },
  {
    "type": "goomba",
    "col": 92,
    "row": 25
  },
  {
    "type": "goomba",
    "col": 94,
    "row": 25
  },
  {
    "type": "goomba",
    "col": 96,
    "row": 25
  },
  {
    "type": "goomba",
    "col": 98,
    "row": 25
  },
  {
    "type": "goomba",
    "col": 100,
    "row": 25
  },
  {
    "type": "koopa",
    "col": 103,
    "row": 25
  },
  {
    "type": "koopa",
    "col": 151,
    "row": 25
  },
  {
    "type": "koopa",
    "col": 156,
    "row": 25
  },
  {
    "type": "koopa",
    "col": 162,
    "row": 25
  }
];


const MAP_1_3 = [
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                              OOOO                                                                                                                                                  ",
  "                                                             O    O                                                                                                                                                 ",
  "                                                        OOOOO                                                                                                                                                       ",
  "                       Z                OOO             BBBBB      OO                                                                         O                                                                     ",
  "                                        ???                       BBOO               BBBBBBBBBB=====BBBB                                       O                                                                    ",
  "                       ==                         BBB              BBO    OOOOO    BBB                                                         O                                                                    ",
  "                                                BBB                 BB    BBBBO   BB                                                            O                                                                   ",
  "                                                                              O                                                                 O                                                                   ",
  "                                      BBBBBBB                                 O                =====                                            O                                                                   ",
  "                            =====                                             O                                                                 Z                                                                   ",
  "                                                                            O O O                                                                                                                                   ",
  "                                                                             OOO                                                                 O                                                                  ",
  "                                                                              O                B?MB                                              O                                                                  ",
  "                                                                                                                                                 O                                                                  ",
  "                            =====                                                                                                                O                                      OOOOO                       ",
  "                                                                                                                                                 O                                      BBBBB                       ",
  "                                                                                             =========                                        S  O                               OOOOO           |                  ",
  "                           OO                                                                                                                 SS O                               BBBBB           F                  ",
  "                          O                                                                                                                   SSS                          OOOOO                 F                  ",
  "                          O BBBBB                                            SSS                                                              SSSS                         BBBBB                 F                  ",
  "                          O                                              SSSSS SSSSS                                                          SSSSS                                              F                  ",
  "       OOOO        OOO    O                                            SSS         SSS       =========                                        SSSSSS                                             F        CCC       ",
  "       BM?B       O   O   O                                          SSS             SSS                                                      SSSSSSS                OOOOOOOO                    F       CCCCC      ",
  "                 O    BBBBB                                           G       Z       G                                                       SSSSSSSS               ???????M                    F       CCCCC      ",
  "                O                                                     G    OOO  OOO   G                                                       SSSSSSSSS                                          F       CCCCC      ",
  "               O                                                      G   OO      OO  G      =========                                        SSSSSSSSSS                                         S       CCCCC      ",
  "GGGGGGGGGGGGGGGGGGGGG                                                 G  OO        OO G                                                       GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG",
  "GGGGGGGGGGGGGGGGGGGG                                                    OO          OO                                                         GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG",
  "GGGGGGGGGGGGGGGGGGG                                                     O B        B O                                                          GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG",
  "GGGGGGGGGGGGGGGGGGG                                                GGGGGGGGGGGGGGGGGGGGGG    =========                                          GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG",
  "GGGGGGGGGGGGGGGGGG                                                 GGGGGGGGGGGGGGGGGGGGGG                                                        GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG",
  "GGGGGGGGGGGGGGGGGG                                                 GGGGGGGGGGGGGGGGGGGGGG                                                        GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG",
  "GGGGGGGGGGGGGGGGGG                                                 GGGGGGGGGGGGGGGGGGGGGG                                                        GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG",
  "GGGGGGGGGGGGGGGGGG                                                 GGGGGGGGGGGGGGGGGGGGGG                                                        GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG"
];
LEVEL_ENEMIES["1-3"] = [
  {
    "type": "parakoopa",
    "col": 35,
    "row": 17
  },
  {
    "type": "parakoopa",
    "col": 35,
    "row": 12
  },
  {
    "type": "goomba",
    "col": 75,
    "row": 34
  },
  {
    "type": "goomba",
    "col": 82,
    "row": 34
  },
  {
    "type": "parakoopa",
    "col": 75,
    "row": 7
  },
  {
    "type": "parakoopa",
    "col": 46,
    "row": 12
  },
  {
    "type": "parakoopa",
    "col": 46,
    "row": 17
  },
  {
    "type": "parakoopa",
    "col": 52,
    "row": 17
  },
  {
    "type": "parakoopa",
    "col": 59,
    "row": 17
  },
  {
    "type": "parakoopa",
    "col": 66,
    "row": 17
  },
  {
    "type": "parakoopa",
    "col": 71,
    "row": 17
  },
  {
    "type": "parakoopa",
    "col": 120,
    "row": 6
  },
  {
    "type": "parakoopa",
    "col": 143,
    "row": 6
  },
  {
    "type": "goomba",
    "col": 164,
    "row": 31
  },
  {
    "type": "koopa",
    "col": 177,
    "row": 31
  }
];
let LEVEL_PLATFORMS = {};
LEVEL_PLATFORMS["1-3"] = [
  {
    "x": 4440,
    "y": 400,
    "w": 120,
    "h": 16,
    "minX": 4240,
    "maxX": 4680,
    "speed": 2,
    "dx": 0
  },
  {
    "x": 5040,
    "y": 400,
    "w": 120,
    "h": 16,
    "minX": 4840,
    "maxX": 5440,
    "speed": 2,
    "dx": 0
  }
];

const MAP_1_4 = [
  "GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG",
  "GZ                                                                                                                                    GG                                                                           G",
  "G                                                                                                                                     GG                                                                           G",
  "G==                                                                                                                                   GG                                                                           G",
  "G                                                                                                                                     GG                                                                           G",
  "G   =                                                                                                                                 GG                                                                           G",
  "G                                                                                                                                     GG                                                                           G",
  "G     =                                                                                                                               GG===GGGGG                                                                   G",
  "G                                                                                                                                     GG   GGGGG                                                                   G",
  "G                                                                                                                                     GG   GGGGGGG                                                                 G",
  "G       =                                                                                                                             GG===GGGGGGG                                                                 G",
  "G                                              BBBBB?????????BBBBB                                                                    GG   GGGGGGGGG                                                               G",
  "G                                                                                              S      S     S                         GG   GGGGGGGGG                                                               G",
  "G         =     OOO                                                                                                                   GG===GGGGGGGGGGG                                                             G",
  "G                     ?               S                                    S                                          P               GG   GOOOOOGGGGG                                                             G",
  "G                                     GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG           P                             PP               GG   GOOOOOOOGGGGG                                                           G",
  "G         B?MB                        GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG           P                            PPP               GG   GOZ OOOOOOGGG                                                           G",
  "G                                     GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG           GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG               GG===GO  OOOOOOGGGGG                                     A                   G",
  "G                        S                GGGGGGGGGGGGGGGGGGGGGGGGGGGGGG          ===   GGGGGGGGGGGGGGGGGGGGGGGGGGGGGG                     GOOOOOOOOOOOOO                                      S                   G",
  "G                       SS            OOOOOOOOOOOOOOOOOOZ OOOOOOOOOOOOOOOOOO             GGGGGGGGGGGGGGGGGGGGGGGGGGGG                      GOOOOOOOOOOOOO              DDDDDDDDDDDDDDDDDDDDDDDDD     CCCCCCCC      G",
  "G                      SSS                                                   ==           GGGGGGGGGGGGGGGGGGGGGGGGGG                       GOOOOOOOOOOOOO              G                       G     C      C      G",
  "GGGGGGGGGGGGGGGGGGGGGGGGGGLLLLLLLLLLLLGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGLLLLLLLLLLLLLLGGGGGGGGGGGGGGGGGGGGGGGGGGLLLLLLLLLLLLLLLLGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGLLLLLLLLLLLLLLLLLLLLLLLGGGGGGGGGGGGGGGGGGGGG",
  "GGGGGGGGGGGGGGGGGGGGGGGGGGLLLLLLLLLLLLGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGLLLLLLLLLLLLLLGGGGGGGGGGGGGGGGGGGGGGGGGGLLLLLLLLLLLLLLLLLGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGLLLLLLLLLLLLLLLLLLLLLLLGGGGGGGGGGGGGGGGGGGGG"
];

let levelMap = [];

let flagCol = -1; 

let nextPowerCycle = 0;

function loadLevelMap(sourceMap, secretOverlayMap = null) {
  flagDropY = 0;
  // 時之沙漏的回溯點是上一張地圖的座標，換地圖（進出密室、補給站）後不能沿用，否則會被傳到新地圖的同一座標（例如直接碰到終點旗）
  if (typeof safePositionHistory !== "undefined") safePositionHistory = [];
  levelMap = [];
  secretWallMap = [];
  flagCol = -1;
  bridgeTiles = [];
  for (let r = 0; r < sourceMap.length; r++) {
    let rowArr = sourceMap[r].split('');
    let overlayStr = (Array.isArray(secretOverlayMap) && typeof secretOverlayMap[r] === "string") ? secretOverlayMap[r] : "";
    let secretRow = Array(rowArr.length).fill(' ');

    for (let c = 0; c < rowArr.length; c++) {
      // 支援雙圖層傳入前景假牆字串
      if (overlayStr[c] === 'X') {
        secretRow[c] = 'X';
      }
      // 同時相容單層地圖直接寫 'X'：自動抽離到前景假牆圖層，底層維持可通行空白
      if (rowArr[c] === 'X') {
        secretRow[c] = 'X';
        rowArr[c] = ' ';
      }
      if (rowArr[c] === '|' || rowArr[c] === 'F' || (typeof currentWorld !== "undefined" && currentWorld === 2 && rowArr[c] === 'H')) {
        flagCol = c;
      }
      if (rowArr[c] === 'D') {
        bridgeTiles.push({ r: r, c: c });
      }
    }
    levelMap.push(rowArr);
    secretWallMap.push(secretRow);
  }
  bridgeTiles.sort((a, b) => b.c - a.c);
}

const SECRET_1_1 = [
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                    XXXXXX                                          ",
  "                                                                                                                                                                   XXXXXXXX                                         ",
  "                                                                                                                                                                  XXXXXXXXXX                                        ",
  "                                                                                                                                                                 XXXXXXXXXXXX                                       ",
  "                                                                                                                                                                 XXXXXXXXXXXX                                       ",
  "                                                                                                                                                                XXXXXXXXXXXXXX                                      ",
  "                                                                                                                                                               XXXXXXXXXXXXXXXX                                     ",
  "                                                                                                                                                              XXXXXXXXXXXXXXXXXX                                    ",
  "                                                                                                                                                             XXXXXXXXXXXXXXXXXXXX                                   ",
  "                                                                                                                                                             XXXXXXXXXXXXXXXXXXXX                                   ",
  "                                               XX               XXXX                                                                                                                                                ",
  "                                               XX XXXXXXXXXXX  XXXXX                                                                                                                                                ",
  "                                               XX XXXXXXXXXXX  XXXX                                                                                                                                                 ",
  "                                               XXXXXXXXXXXXXX XXXX                                                                                                                                                  ",
  "                                               XXXXXXXXXXXXXXXXXX                                                                                                                                                   ",
  "                                               XXXXXXXXXXXXXXXXX                                                                                                                                                    ",
  "                                               XX XXXXXXXXXXXXX                                                                                                                                                     ",
  "                                                                                                                                                                                                                    "
];

const SECRET_1_2 = [
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                          XXXXXX                                                    ",
  "                                                                                                                                                          XXXXXX                                                    ",
  "                                                                                                                                                          XXXXXX                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                     XXX                                                                            ",
  "                                                                                                                                    XXXXX                                                                           ",
  "                                                                                                                                   XXXXXXX                                                                          ",
  "                                                                                                                                   XXXXXXX                                                                          ",
  "                                                                                                                                  XXXXXXXXX                                                                         ",
  "                                                                                                                                 XXXXXXXXXXX                                                                        ",
  "                                                                                                                                 XXXXXXXXXXX                                                                        ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    "
];

const SECRET_1_3 = [
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                              X                                                                                                                                     ",
  "                                                                          XXXXXXXXX                                                                                                                                 ",
  "                                                                        XXXXXXXXXXXXX                                                                                                                               ",
  "                                                                       XXXXXXXXXXXXXXX                                                                                                                              ",
  "                                                                       XXXXXXXXXXXXXXX                                                                                                                              ",
  "                                                                       XXXXXXXXXXXXXXX                                                                                                                              ",
  "                                                                       XXXXXXXXXXXXXXX                                                                                                                              ",
  "                                                                      XXXXXXXXXXXXXXXXX                                                                                                                             ",
  "                                                                      XXXXXXXXXXXXXXXXX                                                                                                                             ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    "
];


const SECRET_1_4 = [
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                            XXXXX                                                                   ",
  "                                                                                                                                            XXXXXXX                                                                 ",
  "                                                                                                                                            XXXXXXXXX                                                               ",
  "                                                                                                                                            XXXXXXXXX                                                               ",
  "                                      XXXX                              XXXX                                                                XXXXXXXXXXXXXX                                                          ",
  "                                      XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX                                                                XXXXXXXXXXXXXX                                                          ",
  "                                      XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX                                                                XXXXXXXXXXXXXX                                                          ",
  "                                                                                                                                                                                                                    ",
  "                                                                                                                                                                                                                    "
];
LEVEL_ENEMIES["1-4"] = [
  {
    "type": "goomba",
    "col": 50,
    "row": 14
  },
  {
    "type": "goomba",
    "col": 55,
    "row": 14
  },
  {
    "type": "koopa",
    "col": 60,
    "row": 14
  },
  {
    "type": "koopa",
    "col": 45,
    "row": 14
  },
  {
    "type": "parakoopa",
    "col": 82,
    "row": 12
  },
  {
    "type": "parakoopa",
    "col": 86,
    "row": 12
  },
  {
    "type": "goomba",
    "col": 95,
    "row": 16
  },
  {
    "type": "goomba",
    "col": 97,
    "row": 16
  },
  {
    "type": "goomba",
    "col": 99,
    "row": 16
  },
  {
    "type": "goomba",
    "col": 101,
    "row": 16
  },
  {
    "type": "goomba",
    "col": 103,
    "row": 16
  },
  {
    "type": "goomba",
    "col": 105,
    "row": 16
  },
  {
    "type": "goomba",
    "col": 107,
    "row": 16
  },
  {
    "type": "goomba",
    "col": 109,
    "row": 16
  },
  {
    "type": "goomba",
    "col": 137,
    "row": 16
  },
  {
    "type": "goomba",
    "col": 137,
    "row": 9
  }
];

LEVEL_PLATFORMS["1-4"] = [
  {
    "x": 1200,
    "y": 640,
    "w": 120,
    "h": 16,
    "minX": 1120,
    "maxX": 1360,
    "speed": 2,
    "dx": 0
  }
];


let LEVEL_FIREBARS = {};
LEVEL_FIREBARS["1-4"] = [
  {
    "cx": 3020,
    "cy": 580,
    "angle": 0,
    "speed": 0.032,
    "count": 10,
    "spacing": 20
  },
  {
    "cx": 1540,
    "cy": 580,
    "angle": 0,
    "speed": 0.032,
    "count": 10,
    "spacing": 20
  },
  {
    "cx": 3820,
    "cy": 500,
    "angle": 0,
    "speed": 0.032,
    "count": 9,
    "spacing": 20
  },
  
  {
    "cx": 4340,
    "cy": 500,
    "angle": 0,
    "speed": 0.032,
    "count": 9,
    "spacing": 20
  },
  {
    "cx": 4100,
    "cy": 500,
    "angle": 0,
    "speed": 0.032,
    "count": 9,
    "spacing": 20
  }
];
