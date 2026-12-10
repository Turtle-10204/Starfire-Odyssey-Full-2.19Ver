# AI_TEAM_RULES --- Starfire Odyssey

## 合作模式

採用「平常專業分工、重大更新共同審查」的混合制。使用者是遊戲總製作人與最終決策者。

**寫程式的人與審程式的人分開**：主程式由 Claude 撰寫，由 ChatGPT 獨立審查；Claude 不審查自己寫的程式。

## 目前共同事實來源

1.  GitHub 倉庫 `Starfire-Odyssey-Full-2.11Ver` 的 **`main`** 是唯一程式碼基準。2.1 單檔版倉庫僅供歷史對照，不再修改。
2.  **最新基準 commit 以 GitHub `main` 的實際最新 commit 為準**，並記在 `HANDOFF.md` 最新一筆交接紀錄。本文件刻意不寫死代號（寫死會在下一次上傳後過期）。開工與交付時都要寫明自己用的基準；只改文件的 commit 不影響程式基準，但仍要寫明。
3.  `README.md` 描述技術架構與檔案結構；`PROJECT_CONTEXT.md` 描述版本與需求；`GAME_DESIGN.md` 描述遊戲規格；`LEVEL_DESIGN.md` 描述關卡；`BUG_TRACKER.md` 記錄問題；`CHANGELOG.md` 記錄已完成變更；`HANDOFF.md`（正本在 HackMD）記錄交接與檔案鎖。
4.  文件內容與程式碼不一致時，以 `main` 的最新程式碼為準，並回報文件需要更新。

## 程式架構速覽

-   傳統 `<script>` 載入、共用全域作用域，沒有 ES Modules。
-   載入順序（定義於 `index.html`）：`world_maps.js` → `config.js` → `state.js` → `assets.js` → `character_sprites.js` → `audio.js` → `maps_world1.js` → `maps_test.js` → `level_tiles.js` → `entities.js` → `miniboss_knight.js` → `mimic_cactus.js` → `bomb_beetle.js` → `sandstorm.js` → `prologue_script.js` → `prologue.js` → `prologue_music.js` → `dialog_voice.js` → `level_music.js` → `level_backdrops.js` → `mine_lights.js` → `airship_level.js` → `enemy_art.js` → `scene_art.js` → `player.js` → `boss_castle.js` → `world2_miner.js` → `world2_sandworm.js` → `world2_atmosphere.js` → `ui_hud.js` → `ui_modals.js` → `ui_screens.js` → `ui_startup.js` → `worldmap_art.js` → `ui_worldmap.js` → `input.js` → `save_system.js` → `level_flow.js` → **`sketch.js`（永遠最後）**。
-   函式可跨檔案互相呼叫（執行期才解析）；順序只影響檔案最上層 `let`/`const` 的初始化。
-   **地圖高度不再固定 15 列**：有垂直鏡頭（`cameraY`、`updateCameraPosition`），地圖可到 40 列以上。任何畫在固定 y 座標的東西（例如背景）都要考慮這點。
-   **假牆圖層**：地圖可附帶 `secretWallMap`（`X`），由 `loadLevelMap` 抽到獨立圖層。
-   **關卡資料來源有兩種**：一般關卡由建關程式碼產生；用編輯器設計過的關卡由檔案開頭的 `EDITOR_OVERRIDE` 區塊接管（目前是 2-1 主關卡與 2-1 秘室）。被接管的關卡，舊建關程式碼不再執行。

### 模組歸屬

| 檔案 | 負責內容 |
|---|---|
| `config.js` | 常數：影格數、碰撞盒、`TILE_SIZE`、道具圖鑑文字 |
| `state.js` | 核心共用狀態（主角物理、遊戲流程、實體陣列、計時器） |
| `assets.js` / `audio.js` | 素材載入與材質／音效與 BGM |
| `maps_world1.js` / `world_maps.js` | 世界 1 地圖、`loadLevelMap`、`LEVEL_PLATFORMS` 等／世界 2 地圖生成器與編輯器接管區塊 |
| `level_tiles.js` | 碰撞、磚塊、水管、旗桿、移動平台、假牆、星幣、地圖繪製 |
| `entities.js` | 敵人、道具、金幣、浮動文字 |
| `miniboss_knight.js` | 黑曜石騎士（小魔王）、小魔王房門 `J`、尖刺與震波、星火大碎片獎勵、騎士血條 |
| `mimic_cactus.js` | 擬態仙人掌 `mimiccactus`：偽裝／冒出／現身／縮回狀態、追蹤刺針 `mimicNeedles`、本體與刺針畫法；接觸與命中規則掛在 `entities.js` |
| `bomb_beetle.js` | 炸彈甲蟲 `bombbeetle`：巡邏／預警／衝刺狀態、玩家光照判定 `isPointLitByPlayer`、爆炸 `explodeBombBeetle`（範圍 `getBombBlastTiles`、炸磚塊）、爆炸清單 `bombBlasts`（留給礦坑光源）、畫面震動、暗幕上的紅色警示；接觸與命中規則掛在 `entities.js` |
| `sandstorm.js` | 沙暴系統：`isSandstormLevel`（讀 `WORLD2_LEVEL_CONFIGS` 的 `hasSandstorm`、`sandstormWind`）、循環計時 `updateSandstorm`、風 `applySandstormWind`、畫面 `drawSandstormOverlay` |
| `prologue_script.js` | 序章劇本 `PROLOGUE_SCRIPT`（每段的 CG 編號與台詞）、可操作段落提示 `PROLOGUE_PLAY_TEXT`、名牌顏色 |
| `prologue_music.js` | 序章配樂：曲譜 `PROLOGUE_TRACKS`、階段對應 `PROLOGUE_MUSIC_FOR_STAGE`、Web Audio 排程、音樂檔換檔（`prologue/music/<名稱>.mp3`） |
| `level_backdrops.js` | 關卡三層背景圖：設定 `LEVEL_BACKDROPS`、已放圖清單 `LEVEL_BACKDROPS_READY`、`drawLevelBackdrop()`（由 `applySkyBackground()` 呼叫）、`isLevelBackdropActive()` |
| `level_music.js` | 關卡配樂：曲譜 `LEVEL_TRACKS`、選曲 `getLevelMusicName()`、Web Audio 排程（共用 `prologue_music.js` 的發聲函式）、音樂檔清單 `LEVEL_MUSIC_FILES` |
| `dialog_voice.js` | 對話說話聲：角色聲音表 `DIALOG_VOICES`、名字對應 `getDialogVoiceKey()`、對話框每幀呼叫 `dialogVoiceTick()` |
| `prologue.js` | 序章狀態機：階段切換 `goPrologueStage`、跳過 `skipPrologue`、結束 `finishPrologue`（清回新遊戲預設、寫入存檔、進 1-1）、佔位文字與佔位地圖 `MAP_PROLOGUE_HOME`／`MAP_PROLOGUE_FOREST`、追兵、對話、畫面 |
| `mine_lights.js` | 2-4 礦坑光源：`collectMineLights`（畫面內、最多 20 個、一幀算一次）、`cutMineExtraLights`（暗幕挖光）、`glowMineExtraLights`（暖色光暈）；由 `world2_miner.js` 呼叫 |
| `airship_level.js` | 騎士飛船關（內部 1-5）：`MAP_1_5`、`LEVEL_ENEMIES["1-5"]`、甲板與木箱畫法、結尾演出（`AIRSHIP_FINALE` 狀態、暫定對話 `AIRSHIP_FINALE_LINES`）、大地圖飛船降落／跳下飛船／白畫面淡出 |
| `maps_test.js` | 總製作人的測試地圖（大地圖第二大關正下方的獨立節點「2-test」，內部編號 2-9）；更新時只要替換檔案裡的 `MAP_2_test` 與 `LEVEL_ENEMIES["2-test"]` |
| `enemy_art.js` | 原創敵人外觀（星蝕軍團）：蝕影小妖、晶殼甲蟲／飛翼晶甲蟲、晶殼、星海先鋒將領（履帶）、星蝕火球；精靈圖換圖接口 `registerEnemySprite` |
| `worldmap_art.js` | 大地圖美術：背景、地標、道路、節點石台畫在低解析度畫布再放大（像素風）；世界 2 是捲軸地圖，節點座標 `WM_W2_POS`（地圖座標）、鏡頭 `wmCamX`／`wmUpdateCamera()`。`ui_worldmap.js` 畫道路文字主角時要扣掉 `wmCamX`，`input.js` 點擊要加回 `wmCamX`。沒載入時退回原本畫法 |
| `scene_art.js` | 原創場景外觀：星火匣／熄滅的星火匣、星岩磚（含洞窟版）、星脈導管（相鄰格自動拼成寬管）、星火幣、星核開關；需要 `enemy_art.js` 的像素格工具，沒載入時 `level_tiles.js`／`entities.js` 自動用舊畫法 |
| `ui_art/`（圖片資料夾） | 標題 logo 與數字字型。`assets.js` 載入；`ui_startup.js` 的 `drawCenteredGameLogo`、`ui_hud.js` 的 `drawLogoDigits`（大地圖關卡編號、4000 分以上的得分跳字）使用；圖片沒載入時退回原本的文字。道具圖 `item_*.png`：`assets.js` 的 `itemArt` 載入，`ui_hud.js` 的 `drawPowerupIcon`（道具、HUD 道具欄、圖鑑、商店）、`level_tiles.js` 的 `drawStarCoinGraphic`（星火碎片）、`miniboss_knight.js` 的特大碎片使用；沒載入時退回原本的向量畫法 |
| `character_sprites.js` | 原創角色精靈圖（艾莉雅小 `aria_small`、艾莉雅覺醒 `aria_big`、萊昂 `leon`）：`loadCharacterSprites()` 載入、`measureCharacterSprites()` 量每格高度；`getCharacterSprite(組, 動作)` 回傳圖片與格數（缺的動作走 `fallback` 代替），`getCharacterScale()` 讓同一角色所有動作共用一個倍率（以站立圖為準）。`sketch.js` 畫主角、`ui_hud.js` 頭像、`ui_worldmap.js` 地圖主角使用；沒載入時退回舊的 `action/` 圖 |
| `characters/`（圖片資料夾） | 三組角色的動作橫條圖，每張一個動作、每格同寬、底部對齊；站立圖統一約 160px 高 |
| `player.js` | 受傷／死亡、蹬牆跳、時光倒流、火球、仙人掌飛針 |
| `boss_castle.js` | 1-4 魔王城 |
| `world2_miner.js` / `world2_sandworm.js` / `world2_atmosphere.js` | 2-4 礦坑／2-5 巨蟲與救援過場／世界 2 背景 |
| `ui_hud.js` `ui_modals.js` `ui_screens.js` `ui_worldmap.js` | HUD／彈窗／全螢幕畫面／大地圖。`ui_modals.js` 另有 ESC 確認視窗（`menuConfirm`，開著時 `sketch.js` 的 `draw()` 只畫定格畫面、遊戲停住）與圖鑑（`showCollectionBook`）；`ui_worldmap.js` 的大地圖走路：`mapWalk`、`findMapRoute()`（道路連接見 `getWorldMapRoadPairs()`，新增道路時兩邊都要改）、`mapWalkEnterPending`（走到才進關） |
| `ui_startup.js` | 啟動流程：開場故事與 logo、標題演示、存檔選擇畫面 |
| `input.js` | 鍵盤、觸控、虛擬按鍵、手機按鍵編輯器、點擊分派 |
| `save_system.js` | 3 槽存檔：讀寫、自動存檔、存檔摘要 |
| `level_flow.js` | `startLevel`、`enterSubSecret`、檢查點、退出關卡還原 |
| `sketch.js` | `setup()`、`draw()` 主迴圈、`updatePlayerPhysicsAndInput()`、鏡頭、天空顏色 |

### 高風險共用區（修改後必須經 ChatGPT 審查，且必須實機測試）

-   `state.js`、`config.js`：全專案共用，改名或改初始值會牽動所有模組。
-   `sketch.js` 的 `draw()`、`updatePlayerPhysicsAndInput()`、`updateCameraPosition()`：狀態機、物理、鏡頭。
-   `level_tiles.js` 的 `checkCollision()`、`drawMap()`、`checkFlagpole()`。
-   `level_flow.js` 的 `startLevel()`、`enterSubSecret()`、檢查點相關函式。
-   `input.js` 的 `handlePointerTap()` 與 `keyPressed()`：UI 點擊與按鍵分派。
-   `world_maps.js`、`maps_world1.js` 的 `EDITOR_OVERRIDE` 區塊：只能由編輯器產生，不手改。
-   `index.html`：載入順序。

## 職責分工

### Claude --- 主程式設計員

-   依使用者批准的需求撰寫程式，負責主要實作與跨模組整合。
-   開工前直接從 GitHub `main` 讀取最新程式碼（倉庫公開，Claude 可讀不可寫），並標明基準 commit。
-   交付內容：完整的替換檔案（優先）或完整函式、修改說明、可能影響、測試步驟，以及 HANDOFF 交接摘要。
-   可以在雲端環境用無頭瀏覽器做自動化測試，但這**不能取代**實機與手機測試，會明確標示測了什麼、沒測什麼。
-   不審查自己寫的程式；收到 ChatGPT 的審查意見後修正或說明理由。
-   Claude 無法上傳 GitHub，也無法讀取 HackMD 的即時內容。

### ChatGPT --- 規格整理、QA 顧問，兼程式碼審查員

-   原有工作不變：整理需求、驗收條件、測試案例、遊戲平衡，比較方案並指出衝突。
-   **新增：審查 Claude 交付的程式**。對照基準版本檢查差異：邏輯錯誤、邊界條件、跨檔案影響、回歸風險、是否有超出任務範圍的修改。
-   高風險共用區的修改為**必審**；審查結果分「必須修正」「建議修正」「可接受」三級，附上檔案與函式位置。
-   不宣稱已完成未實際執行的瀏覽器或裝置測試。

### Gemini --- 問題發現與測試

-   主動找 Bug、測試邊界情況、探索新功能可能造成的問題，並回報給使用者整理進 `BUG_TRACKER.md`。
-   回報時附上重現步驟、預期結果與實際結果。
-   現階段不負責主程式實作；若使用者另外指派修改，需依「單一修改者」規則登記檔案鎖。

### DeepSeek --- 技術輔助

-   提供替代方案、演算法與邏輯分析、複雜度與副作用比較。
-   未讀取程式碼前，不可把推論說成已確認的程式事實。

### 使用者 --- 遊戲總製作人

-   決定需求優先順序、採納方案與批准修改。
-   **在 Antigravity 套用程式、本機測試、上傳 GitHub**。
-   負責實際遊玩與裝置測試，回報結果；對正式版本作最終確認。
-   用地圖編輯器設計關卡（見「關卡設計原則」）。

## Antigravity 套用與上傳規則

1.  **原樣套用**：Claude 交付的程式請原樣貼上。Antigravity 內建的 AI 助手如果建議或自動修改了任何地方，要在 HANDOFF 註明「套用時有調整」與調整內容，否則 ChatGPT 審查的版本會和實際上傳的版本對不上。
2.  **上傳前本機測試**：用 Antigravity 或 VS Code Live 開啟遊戲，至少跑過該任務的驗收項目與回歸測試最低清單。
3.  **commit 訊息寫真正的說明**：例如「修正 2-1 背景高度（Claude，GPT 已審）」。不要使用 GitHub 自動產生的訊息。
4.  **一個任務盡量一次上傳**；如果分成多筆 commit，要在 HANDOFF 寫清楚涵蓋哪幾個代號。
5.  **上傳後回報 commit 代號**，記進 HANDOFF，下一個任務以它為基準。
6.  **ChatGPT 審查尚未完成就上傳時**（例如急修），要在 HANDOFF 標「未審」，事後補審。

## 修改規則

1.  **單一修改者**：
    -   **現階段：全專案同一時間只有一位修改者**，預設為 Claude，其他 AI 審查或提出建議。
    -   放寬為多人同時修改，需使用者明確宣布，且必須符合「預防撞檔」的條件。
2.  **先讀後改**：先讀本文件組與目標檔案的最新程式碼，再提出修改。
3.  **不猜測程式結構**：未看到程式碼前，不可捏造函式、變數、行號或檔案內容。
4.  **保留架構**：未經批准，不改成 ES Modules、打包工具，也不合併或重新切分檔案。
5.  **最小修改**：優先小範圍、可回退的修改，不順手重構無關功能。
6.  **新增全域變數與檔案**：只供單一模組使用的變數放在該模組檔案開頭；跨模組共用的放 `state.js`；常數放 `config.js`。新增檔案時，必須同步更新 `index.html` 的載入順序與 `README.md` 的檔案結構，並確認 `sketch.js` 仍在最後。
7.  **改名前先全專案搜尋**：全域函式與變數是跨檔案共用的。重新命名、刪除或改變參數前，先搜尋所有檔案中的使用處。
8.  **碰撞、狀態機與鏡頭需追蹤呼叫點**：修改 `checkCollision()`、`draw()`、`gameState`、鏡頭或輸入分派前，先搜尋所有相關呼叫與依賴。新增或改名 `gameState` 時，要檢查 `draw()` 內所有 `if (gameState === ...)`、`keyPressed`、`handlePointerTap`。
9.  **關卡識別要分世界**：不可只用 `currentLevel === 4` 判斷世界 1 魔王城或世界 2 礦坑，需同時檢查 `currentWorld`。
10. **不可假設地圖高度**：不可再寫死 15 列或 y=520 之類的座標；需要地面位置時，從 `levelMap` 計算。
11. **版本控制**：直接在 `main` 工作，上傳前一定先本機測試（見 Antigravity 規則）。出問題時用 GitHub 的 revert 回到上一個 commit。
12. **不冒稱測試**：靜態檢查、推理、無頭瀏覽器自動化測試、本機瀏覽器測試與真實手機測試要分開標示。
13. **使用者批准**：重大設計變更、數值調整或架構遷移，先提出方案等待使用者批准。

## 協作交接與撞檔處理

AI 之間無法直接溝通，使用者是唯一的傳遞者。統一用 `HANDOFF.md`（正本在 HackMD）。

### 交接流程

1.  **派工前**：使用者在 `HANDOFF.md` 的「檔案鎖」登記修改者與檔案。
2.  **交付時**：修改者除了「每次交付格式」之外，必須附上「交接摘要」（格式在 `HANDOFF.md`），由使用者貼進交接紀錄。
3.  **審查時**：ChatGPT 只看使用者給的差異或最新檔案，不憑記憶或舊版本回覆。
4.  **上傳後**：使用者清除檔案鎖，記下 commit 代號，並在該筆交接紀錄填上實測結果。

### 資料提供方式

-   **Claude** 可以自行從 GitHub 讀取 `main`，使用者只需提供 HANDOFF 最新內容與任務說明（HackMD 的即時內容 Claude 讀不到，請貼上或匯出 `.md`）。
-   **ChatGPT、Gemini、DeepSeek** 依使用者貼出的內容工作：`HANDOFF.md`、目標檔案或目標函式的目前完整內容。
-   收到的內容不完整，或不確定是否為最新版時，必須先說明，不得補寫或猜測。

### 預防撞檔

-   任何修改都必須標明「基準 commit」。若基準與目前 GitHub 最新版不同，該修改視為過期，必須先重讀最新檔案再重做。
-   開工前先看「檔案鎖」；被鎖定的檔案只能審查，不能修改。
-   高風險共用區一律依序進行，不同時修改。

### 撞檔時怎麼處理

若兩份修改基於同一個基準改了同一個檔案：

1.  **不要擇一直接覆蓋，也不要兩份都上傳。**
2.  使用者把「基準版本」與「兩份修改」交給 ChatGPT，列出兩邊各改了什麼、是否衝突。
3.  由 Claude 依審查結果產出一份「整合版」。
4.  整合版經 ChatGPT 檢查、使用者實測，通過再上傳並更新 `HANDOFF.md` 與 `CHANGELOG.md`。

## 關卡設計原則

**使用者創造關卡，AI 負責讓關卡可靠地變成遊戲。**

1.  **設計權在使用者**：敵人、地形、金幣、平台的位置，由使用者決定。AI 不擅自新增、移動、刪除或「順手優化」。
2.  **以編輯器匯出的資料為主要依據**：使用者提供的地圖資料就是關卡設計的正本，AI 不依自己的想像重寫地圖。
3.  **AI 可以也應該提出警告，但不推翻設計**。發現問題時，先指出原因與證據，再列出選項，由使用者決定怎麼調整。警告分三級：
    -   **阻擋**：會造成無法通關、卡死、當機、必要道具拿不到、資料遺失。AI 必須明確指出，並建議在上線前處理。
    -   **警告**：難度、公平性、可玩性疑慮（例如缺口接近跳躍極限、敵人密度過高）。附上數字依據。
    -   **建議**：視覺、節奏、風格上的意見，使用者可忽略。
4.  **不改設計的技術修正可以做**（例如進入秘室時清除殘留平台這類 Bug），但必須在 HANDOFF 記錄，不得連帶改變關卡內容。
5.  **以實際遊玩結果驗收**：靜態檢查、驗證面板與推論都不能取代實機遊玩。使用者的遊玩回報優先於 AI 的推論。
6.  **地圖資料的正本只有一份**：用編輯器設計過的關卡，不再修改建關程式碼；要改就回到編輯器改，並在 HANDOFF 記錄版本。

## 重大更新審查流程

1.  使用者提出需求與驗收條件。
2.  Claude 讀最新程式碼，提出實作方案與影響的檔案、函式。
3.  ChatGPT 審查方案並整理 QA 案例；DeepSeek 視需要提供替代方案。
4.  使用者選定方案，並在 `HANDOFF.md` 登記檔案鎖。
5.  Claude 實作並交付（含交接摘要）。
6.  ChatGPT 審查差異；有「必須修正」的項目時退回 Claude 修正。
7.  使用者在 Antigravity 套用並本機測試；Gemini 協助找問題。
8.  通過後上傳，更新 `CHANGELOG.md`、`BUG_TRACKER.md` 與必要文件，在 `HANDOFF.md` 填上 commit 代號與實測結果、清除檔案鎖。

## 回歸測試最低清單

開始畫面 → 大地圖 → 1-1 → 吃蘑菇／火焰花 → 死亡與復活 → 通關 → 1-2 水管 → 2-1 主關卡與流沙秘室（含秘室內死亡重生）→ 2-4 補給屋與水管 → 2-5 Boss → 手機虛擬按鍵。依修改範圍再增加項目。

## 每次交付格式

-   基準 commit：
-   修改檔案：
-   修改函式／區段：
-   修改目的：
-   具體變更：
-   可能影響（含是否動到高風險共用區、是否影響載入順序）：
-   測試步驟：
-   已做的測試（靜態／自動化／本機／手機，分開寫）：
-   審查者與審查結果：
-   Antigravity 套用時是否有調整：
-   尚未解決／回退方式：
