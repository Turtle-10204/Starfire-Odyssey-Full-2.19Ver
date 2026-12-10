# HANDOFF（最新在最上面）

## 2026-12-09 晚 --- Claude --- 第二批之二補強：W12 進城堡順序的測試（GPT 審查）

-   本地分支：`batch2c`，接在 `9ac2d60` 後面。
-   測試（`sandworm_test.py`，15/15）：
    -   W12 原條件不變（救援階段順序、位置鎖定、ENDING、ALL_CLEAR、萊昂加入）。
    -   新增 W13：每一格（requestAnimationFrame）記錄 `gameState`、艾莉雅 x／`hideCharacter`、萊昂 x／`leonGone`、`castleTargetX`，不用固定等待時間推定。檢查：萊昂等艾莉雅走過（她在他右邊 30px 以上）才開始跟；艾莉雅到入口隱藏那一格萊昂還在她後面、還沒進去；格數先後：艾莉雅隱藏 ≤ 萊昂到入口 ≤ `leonGone` < ENDING；ENDING 前一格兩人都已進去。
    -   新增 W14：模擬很慢的電腦（艾莉雅進去已超過 1.5 秒、萊昂還在 400px 外）。
-   **測試揭露的問題與修正**（`sketch.js` 一處）：進 ENDING 原本只看「艾莉雅進去 1.5 秒」，萊昂是每格移動，W13 實測萊昂只比 ENDING 早 11 格進去；幀率低於約 9 fps 時萊昂會還沒進城堡就切到結尾。現在 2-5 救援的 WALK 階段要等 `rescueCutscene.leonGone` 才往下（其他關卡、沒有救援時不受影響）。修正前的程式 W14 失敗（萊昂還在外面就進 ENDING）。
-   實測：**尚未實機測試**。

## 2026-12-09 晚 --- Claude --- 第二批之二：救出萊昂、結尾

-   本地分支：`batch2b`，接在 `batch2` 的 `eb31a60`（GPT 已結案）後面。
-   **救出萊昂**（需求 2-(8)，`world2_sandworm.js`）：
    -   籠子往後移到右門和城堡（地圖上的 C）中間（`b.cageX`，在 `setupSandwormArena()` 算）。打倒前萊昂就關在籠子裡。
    -   打倒後走到籠子前 3.4 格 → `startRescueCutscene()`：`WALKUP`（自動往右走到籠子前 1.7 格，用 `getSandwormIntroInputOverride()` 回傳 right）→ `ATTACK`（`isAttacking = true` 播攻擊動作，0.42 秒時鎖壞掉）→ `OPEN`（籠門打開）→ `LEON_OUT`（萊昂走出來）→ `TALK`（`RESCUE_LINES` 四句，按鍵／點擊推進，沒按 3 秒自己往下）→ `WALK`（`unlockedNewChar = true`、`gameState = "WALK_TO_CASTLE"`，艾莉亞先走進城堡，萊昂等她走過後跟在後面 40px，接著進城堡）。
    -   `ATTACK`～`TALK` 期間主角位置鎖住（跟沙蟲開場同一套 `enforceSandwormIntroLock()`）。
    -   **`RESCUE_LINES` 是暫定台詞**，等總製作人寫正式的（只要改這個陣列）。
    -   之前救出後會自動換成萊昂（`activeCharacterId = 1`），現在不換，照需求 2-(10) 在設定裡換。
    -   萊昂用 `getCharacterSprite("leon", …)` 畫（`drawLeonNpc()`）。
-   **結尾**（需求 2-(9)）：新狀態 `ENDING`。2-5 通關後（原本直接 `ALL_CLEAR`）→ `startEnding()`：黑畫面慢慢亮起，`ENDING_SLIDES` 一張一張（任意鍵／點擊往下），最後到 `ALL_CLEAR`。目前只有兩句話（「之後會有什麼樣的冒險等待他們呢？」「Starfire Odyssey Demo版結束　請期待後續更新！」）；Gemini 的結尾圖到了以後在 `ENDING_SLIDES` 填 `img`。音樂用標題曲。
-   其他檔案：`sketch.js`（2-5 通關改呼叫 `startEnding()`、`draw()` 畫 `ENDING`）、`input.js`（結尾的按鍵、點擊）、`level_music.js`（`ENDING` 用標題曲）。
-   測試：`sandworm_test.py` 13/13，新增 W12（打倒 → 救出萊昂六個階段照順序、救援時位置不動、走進城堡 → 結尾 → 通關畫面、萊昂加入）。回歸：batch1 10、level_music 7、voice_items 7（第一次 6/7、V3 計時偶發，重跑兩次 7/7）、airship 34、prologue 33。
-   實測：**尚未實機測試**。

## 2026-12-09 晚 --- Claude --- 第二批之一修正：沙蟲開場時主角位置真正鎖住（GPT 審查）

-   本地分支：`batch2`，接在 `15d0bbf` 後面。只改 `world2_sandworm.js`、`sketch.js`（一行）。
-   問題（GPT）：`getSandwormIntroInputOverride()` 只關方向鍵，擊退、牆跳衝力、重力、衝刺殘留還是會讓主角移動。
-   修正：
    -   `captureSandwormIntroLock()`：開場開始那一刻存下主角位置；人在半空中就放到正下方的地面上（不會停在半空）。
    -   `enforceSandwormIntroLock()`：開場期間每格呼叫兩次（沙蟲更新時＝物理之前、`sketch.js` 物理更新完之後），把位置放回鎖定點，並清掉 `velocityY`、`knockbackVX`、`wallJumpLockTimer`／`wallJumpImpulseVX`、`dashToggleActive`／`mobileDashLocked`、`currentSprintBonus`。
    -   開場結束（`b.intro` 清掉）就不再鎖，操作恢復。只在 `sandwormBoss.intro` 存在且 `gameState === "PLAYING"` 時作用，不影響其他 Boss、序章、死亡、過場。
-   測試：`sandworm_test.py` 12/12。W9 改成每 100ms 記錄 `characterX`／`characterY`，整段開場（約 130 次）完全不動；新增 W10（進場時帶著往上的速度、擊退、牆跳衝力、衝刺：一開始就放到地面，整段不動；修正前的程式 W10 失敗，移動 68px、往下掉）、W11（開打後按右鍵會走、按空白鍵會跳）。回歸：airship 34、batch1 10、level_music 7、prologue 33。
-   實測：**尚未實機測試**。

## 2026-12-09 晚 --- Claude --- 第二批（之一）：2-5 沙暴巨蟲重做（新版地圖、新造型、開場動畫）

-   本地分支：`batch2`，接在 `batch1` 的 `59c8010` 後面。
-   **總製作人決定**：用新版 2-5 地圖、保留舊版五招（巨石雨、雙趟狂衝、鑽地突襲、飛撲沙浪、全場光束）、弱點照舊是尾巴（踩 4 下）。造型＝A 骨甲身體＋B 額頭的騎士盾與晶核（Gemini 畫第一版，Claude 切圖）。開場：騎士說到一半慘叫被吞。
-   **新版地圖會浮在空中的原因**：舊程式把地板寫死在第 12～13 格，新版 2-5 有 22 列。
-   `world2_sandworm.js`：
    -   `setupSandwormArena()`：Boss 房＝地圖上的 J 門（跟騎士房同一套 `getMiniBossRooms()`，取最右邊那間）；地面＝房間內各欄最底下實心段的頂端、取至少 15% 欄位都在的最高那一排（沙坑、柱子不影響）；天花板從房間中間往下找。沒有 J 門的舊地圖照舊用最後 58～10 欄，算出來的高度跟原本寫死的一樣（測試 W8）。所有 `12 * TILE_SIZE`、`13.5 * TILE_SIZE` 等改成相對地面。
    -   平常姿勢：盤在地上、尾巴埋在沙裡（之前尾巴往上翹，整條像從天花板垂下來）；在地上的招式身體不會翹到 1.6 格以上。
    -   鑽地突襲衝出 15 格（`vy = -√(2×0.65×15格)`，之前 -21 約 7 格）。
    -   全場光束：新增 `sandwormBeamLengthAtY()`，傷害用主角那一排檢查、畫面一排一排畫，每排停在那排第一個實心方塊（`=` 薄平台、`J` 門不擋）。之前只看頭部那一排。
    -   鏡頭：開打後 `getEffectiveViewZoom()` 縮到整間房（含兩扇門）都看得到、房間置中（`getSandwormArenaZoom`、`applySandwormArenaCamera`，sketch.js 各加一行）；打倒後慢慢恢復。1920×1080 時縮成 0.906。
    -   新造型：`sandworm/` 12 張 webp（頭的脖子切口已淡出），`loadSandwormSprites()` 在進 Boss 房時讀；頭依狀態換圖（蓄力／光束＝晶核發光、喘息＝過熱、狂衝／被踩／衝出＝張嘴）；盾依血量換裂開的盾（150→110→70→30）；喘息時尾巴發光；鑽地時沙面露出背鰭。圖還沒讀完時照舊畫原本的圓形。
    -   開場動畫：新狀態 `INTRO`（門升起 → 騎士走進來 → 兩句台詞，按鍵／點擊推進，沒按 2.5 秒自己往下 → 地面隆起 → 騎士慘叫 → 沙蟲衝出吞掉、盾飛到額頭「鏘」→ 轉向主角大吼＋Boss 名字 → 開打）。開場中主角不能動（sketch.js、input.js 各接一行，跟騎士開場同一套）、不判定碰撞、沒有音樂（level_music.js 一行）。
-   `miniboss_knight.js`：`findClosedDoorAt()` 加沙蟲的房間（門從地面升起、打倒後打開）。
-   `sandstorm.js`：Boss 房關門後沒有沙暴。
-   **還沒做**：救出萊昂的新劇情（等總製作人寫對話）、結尾動畫（等 Gemini 的圖）。打倒後照舊是原本的籠子＋浮動字。
-   測試：新增 `sandworm_test.py` 10/10（房間／地面／天花板／門、全螢幕鏡頭、盤在地上、五招都在房間裡且喘息時尾巴可踩、鑽地 15 格、光束被 S 方塊擋住／空地會被打到、踩 4 下打倒＋盾裂開＋門打開、舊地圖相容、開場動畫順序＋鎖操作＋音樂）。回歸：batch1 10、backdrop_real 12、camera_ceiling 6、level_music 7、voice_items 7、item_art 9、prologue 33、airship 34。
-   實測：**尚未實機測試**。

## 2026-12-09 晚 --- Claude --- 第一批補充：背景接縫藍線（GPT 第一批審查通過後）

-   本地分支：`batch1`，接在 `9d096c0`（第一批，GPT 靜態審查通過）後面。只改 `level_backdrops.js`。本包 commit 見交付說明（HANDOFF 寫在 commit 裡，記不到自己的 hash）。
-   問題（總製作人截圖）：背景左右翻轉拼接的地方有一條很淡的藍線。原因：有顯示卡的瀏覽器縮放圖片時，圖最邊緣一欄會變半透明，後面的底色（1-1 是 `#6b8cff`）從接縫透出來；中景接縫透出遠景，也是一條淡線。無頭瀏覽器是軟體繪圖，所以之前重現不出來。
-   修正：`drawLevelBackdrop()` 每張左右各多畫 1px（寬度 +2），相鄰兩張重疊蓋住那一欄。翻轉拼接照舊，畫面最多伸縮 2px，看不出來。
-   測試：`batch1_test.py` 10/10，新增 S1（把 1-1 遠景畫布邊緣各清掉 1 欄模擬顯示卡的情況，單獨畫背景到透明畫布，接縫沒有透明的縫；修正前的程式 S1 失敗，10 個縫）、K6（GPT 建議：大地圖換萊昂 → 自動存檔 → 讀檔仍是萊昂，換回艾莉亞再一次）。回歸：backdrop_real 12、camera_ceiling 6、level_music 7。
-   實測：**尚未實機測試**（請在有顯示卡的電腦看 1-1 的接縫）。

## 2026-12-09 晚 --- Claude --- 第一批：背景預載、鏡頭天花板、飛船舷窗、換角色改到設定、主控台訊息

-   **基準換成 2.18 倉庫**（Turtle-10204/Starfire-Odyssey-Full-2.18Ver，main = `727c7ba`）：等於 2.17 的 `level_music` 全部套用＋總製作人用編輯器改的新版 2-4、2-5 地圖。本地分支 `batch1`。
-   **主控台訊息**（總製作人截圖）：
    -   `level_backdrops.js`：取背景圖上下緣顏色改成先複製到一張小的「常讀」畫布再讀（`willReadFrequently` 警告消失，背景畫布本身不受影響）。
    -   `index.html`：加 `<link rel="icon" href="data:,">`，瀏覽器不再去要 `favicon.ico`（404）。
-   **需求 4：進關前背景圖先讀好**：
    -   `level_backdrops.js` 新增 `getLevelBackdropKeysForLevel()`（整關會用到的組：1-2 = 1-1＋1-2、2-1 = 2-1＋2-1s，其他一組）、`preloadLevelBackdrops()`。
    -   `ui_screens.js` `drawLevelIntro()`：黑畫面至少 1.5 秒照舊，背景還沒讀完就多等（顯示「載入中…」），最多 8 秒，讀不到照舊用原本的背景。
    -   記憶體規則跟著改：`releaseOtherLevelBackdrops()` 保留「這一關會用到的組」。**跟 GPT 上一輪的要求不同的地方**：2-4 進補給站（key 為 null）時保留 2-4 的圖，回礦坑不用重讀（不然會蹦一下）；整關都沒有背景圖的場景（序章地圖）照舊全部放掉。
-   **需求 1：鏡頭天花板**（`sketch.js`）：
    -   `updateCameraPosition()`：鏡頭最高到地圖頂端（`minCameraY = min(0, 地圖底對齊)`；之前沒天花板的地圖可以再往上 12 格）。角色還是可以跳到地圖上面（暫時出畫面）。
    -   新增 `levelHasSolidCeiling()`：原本固定的三種＋「地圖最上面一排有任何實心方塊」的地圖（用 `checkCollision` 判斷，每張地圖算一次）→ 角色不能超出地圖頂端。目前會變成有天花板的：1-4、飛船、2-2（頂端有 9 格）、2-3、2-4、新版 2-5。
-   **需求 7：飛船船艙舷窗**（`airship_level.js`）：舷窗用 `clip("evenodd")` 挖空，直接看到後面的飛船背景圖；半徑 23 → 36（`AIRSHIP_PORTHOLE_R`）；拿掉每秒跳回原位的小雲。
-   **需求 2-(10)：換角色**：拿掉 `input.js` 兩段 [C] 換角色；`ui_modals.js` 設定視窗多一列「角色」，只有 `canSwitchCharacterNow()`（大地圖、標題、選存檔、通關畫面）能換，換完存檔；還沒救出萊昂、或在關卡裡時按鈕變灰並寫原因。相關提示文字（通關畫面、操作說明表、萊昂加入的浮動字）一起改。設定視窗的列距改成最後一列整顆留在框內（之前會壓到框線）。
-   **需求 5（背景縫隙）**：在 1280×720、125% 縮放下都重現不出來，等總製作人截圖。（已在上面「第一批補充」修正）
-   測試：新增 `camera_ceiling_test.py` 6/6、`batch1_test.py` 8/8；`backdrop_real_test.py` 12/12（R3、R8 改成整關規則，加 R10 進關預載、R11 秘室；R9 因為鏡頭不再往上 12 格，門檻改成往上 100px）。回歸：level_music 7、voice_items 7、item_art 9、prologue 33、airship 34。
-   實測：**尚未實機測試**。
-   檔案鎖：`level_backdrops.js`、`sketch.js`（鏡頭）、`airship_level.js`、`ui_modals.js` 由 Claude 修改中。

## 2026-12-09 --- Claude --- 背景圖：跳高時背景忽大忽小（總製作人實機影片）

-   本地分支：`level_music`，接在 `b2660be`（畫布釋放修正）後面。只改 `level_backdrops.js`。
-   問題：圖的大小 = 「畫面頂到關卡地面」÷ 0.86，每幀依 `cameraY` 重算。跳高時鏡頭往上（1-1 可以往上 12 格），地面往下移，背景就跟著放大到 2 倍多，落地再縮回去。
-   修正：
    -   大小改用「角色站在地面時」的鏡頭算一次（`getLevelBackdropRestGroundY()`：照 `updateCameraPosition()` 估角色在畫面 60%、鏡頭不超過地圖底部），跳高時不縮放。
    -   鏡頭從站立位置往上移時，各層往下移得比地面少：`LEVEL_BACKDROP_VSCROLL` 遠景 0.2、中景 0.7、近景 0.85（站在地面時地面線照樣對齊）。
    -   遠景往下移時，上緣以上用遠景最上面一排的平均色補（`st.top`，跟原本的下緣補色同一個函式）。
    -   `fit: "screen"` 的關卡（1-3）不受影響。調色、視差（水平）、關卡代號、圖片都沒動。
-   測試：`backdrop_real_test.py` 加 R9，10/10：1-1 站立→跳到四種高度，中景大小都是 502px、站立時地面線誤差 4px、鏡頭越高中景移得比地面少。修正前的程式 R9 失敗（大小 486→1087）。回歸：level_music 7、voice_items 7、item_art 9、prologue 33、airship 34。12 個場景站立時的畫面跟修正前幾乎一樣。
-   實測：**尚未實機測試**。

## 2026-12-09 --- Claude --- 背景圖整合：GPT 審查後修正（沒背景的場景也放掉畫布）

-   本地分支：`level_music`，接在 `842e9fc`（背景圖整合）後面。
-   問題（GPT 審查）：`drawLevelBackdrop()` 在 `getLevelBackdropKey()` 回傳 null 時直接 return，上一關的離屏畫布（每層約 8MB）會一直留著。
-   修正（只改 `level_backdrops.js`）：
    -   `releaseOtherLevelBackdrops(key)`：key 是 null 時清空 `levelBackdropImages`、`levelBackdropLastKey` 歸零；有 key 時照舊，只留這一組。
    -   `drawLevelBackdrop()`：先呼叫 `releaseOtherLevelBackdrops(key)` 再判斷 key 是不是 null。
    -   繪製、視差、調色、地面對齊、關卡代號、圖片都沒動。
-   注意：`applySkyBackground()` 在序章地圖會先 return，不會呼叫 `drawLevelBackdrop()`；標題、大地圖也不呼叫。所以這些畫面會留著上一關的畫布，直到下一次進到有呼叫的場景才放掉。這次沒改（不在審查範圍）。
-   測試：`backdrop_real_test.py` 加 R8，9/9：2-4 讀到三層 → 進補給站（沒背景）後畫布數 0、LastKey 為 null → 回 2-4 重新讀到三層並畫出（是新的畫布）。用修正前的程式跑 R8 會失敗（補給站時還留 3 層）。回歸：level_music 7、voice_items 7、item_art 9、prologue 33、airship 34。
-   實測：**尚未實機測試**。

## 2026-12-09 --- Claude --- 關卡背景圖全部放進遊戲（12 組）

-   本地分支：`level_music`，接在 `150909b`（背景系統）後面；中間 `4e89dfd`～`b50424b` 是看圖時逐關調的設定，這包一起交。
-   **背景圖**：總製作人的「場景資源包」轉成 `backdrops/<代號>/far.jpg、mid.webp、near.webp`，共 11 個資料夾 32 張（1-3 沒有近景），統一縮到 1920×1080，合計約 6.3MB。
    -   `1-b` = 飛船（`airship`）；「備用資源包」的 3 張是沒選用的 1-4 版本，沒放。
    -   放圖前的處理（`build_backdrops.py`，附在交付包的「工具」裡，不在遊戲資料夾）：1-2 近景 alpha < 90 清掉＋上緣 80px 淡入；1-3 中景 JPG 去白底；1-4 中景窗戶去白；2-3 近景擦掉懸空石台＋火盆、盆栽仙人掌（像平台、像擬態仙人掌）。
-   `level_backdrops.js`：
    -   `LEVEL_BACKDROPS_READY` 填入全部 11 個代號。
    -   新增 `releaseOtherLevelBackdrops()`：換到另一組背景時，把其他組的畫布放掉（每層約 8MB，全部留著 12 組會吃掉幾百 MB，手機撐不住）。來回進出 2-1 秘室會重讀一次圖，約幾十毫秒。
    -   各關調色（逐關看圖決定）：2-1s 調暗、2-2 沙塵霧、2-3 神殿調暗、2-4 近景略暗、2-5 中近景壓暗；1-x 見下一則。
-   測試：新增 `backdrop_real_test.py` 8/8（用遊戲資料夾裡的真圖）：12 個場景代號與每層讀取、換關後只留一組畫布、沒有 404、2-4 補給站照舊、世界 2 沙漠讓位、效能（穩定後 58 幀，無頭瀏覽器軟體繪圖）。prologue 33、airship 34、level_music 7、voice_items 7、item_art 9。舊的 `backdrop_test.py` 的 B1 是「清單為空」的測試，已不適用，由新測試取代。
-   實測：**尚未實機測試**。實機請特別看：手機上換關時有沒有卡頓、1-3 浮島、2-4 礦坑燈光範圍裡的背景、2-5 中間翻轉出來的骷髏臉。
-   檔案鎖：`level_backdrops.js`、`backdrops/` 由 Claude 修改中。

## 2026-12-09 --- Claude --- 關卡三層背景系統（等資源包）

-   本地分支：`level_music`，接在 `7c8a406`（標題配樂＋短樂句）後面。`main` 仍是 `a142996`（10:08 確認）。
-   新檔 `level_backdrops.js`（`index.html` 放在 `level_music.js` 後面；README、AI_TEAM_RULES 已更新）；新資料夾 `backdrops/`（只有說明檔）。
-   **目前不換任何關卡的背景**：`LEVEL_BACKDROPS_READY` 是空的，遊戲畫面跟之前一樣。總製作人整理好資源包後，圖放進 `backdrops/<代號>/`、代號加進清單即可。
-   做法：
    -   三層都在螢幕座標畫，在所有地磚、敵人後面。視差預設遠景 0.05、中景 0.3、近景 0.6。左右用「翻轉接原圖」無限拼接。
    -   大小：三層同樣大小，圖高 = 畫面頂到關卡地面的距離 ÷ 0.86（中景、近景的地面線對齊關卡地面，鏡頭框到很多地底時圖跟著縮小，天空不會被切掉）。遠景至少跟畫面一樣寬（不然寬螢幕會同時看到兩份翻轉的遠景），上緣貼畫面頂；`anchor` 可以把遠景某條線對到畫面某高度。
    -   關卡地面列：每一行從最底下往上數連續實心格，取中位數（換地圖時算一次）。1-1 = 第 14 列。
    -   圖的下緣以下（掉落坑看下去）用那張圖最底下一排的平均色補滿。
    -   調色（haze 加霧、sat 彩度、bright 亮度）在讀圖時做一次存成離屏畫布，每幀只是貼圖。
    -   已先寫好 12/9 看圖時決定的設定：1-1 遠景 anchor [0.6, 0.42] 讓星火村露出來、中景近景加霧；飛船中景調成陰天灰藍、近景加霧並下移 6%；1-2 近景的洞口青色與上緣直線在放圖前用 Python 處理（alpha < 90 清掉、上緣 80px 淡出）。
-   12/9 11:40 補：新增每關設定 `fit: "screen"`（三層貼齊畫面，不對齊地面；給地面高低不一的關卡）；某一層沒設定就不畫。1-3 用 screen、先不用近景（Gemini 的近景是一條連續草地，會被當成能站的平台）；1-3 中景是 JPG 白底，放圖前用 Python 把白色去成透明。
-   12/9 12:15 補：1-4 改用 Gemini 重畫的室內版：中景大廳（窗戶的白色放圖前用 Python 去成透明；bright 0.72＋暗色霧）、近景斷柱火盆鐵鍊（bright 0.85）；遠景用第一版的火山天空，從窗戶看出去。重畫版的遠景（透視大廳）幾乎被中景擋住，先不用。
-   12/9 12:25 補：2-1 設定（中景加淡藍白霧＋降彩度、遠景輕霧：背景沙丘跟沙地平台同色，不加霧平台看不清楚）。
-   掛載：`sketch.js` 的 `applySkyBackground()` 加 1 行（畫了背景圖就不畫原本的背景色）；`world2_atmosphere.js` 的 `drawWorld2AtmosphereAndLandmarks()` 加 1 行（這關有背景圖時程式畫的沙漠讓位）。
-   測試：新增 `backdrop_test.py` 7/7（測試用圖在 smoke/backdrop_samples，用攔截請求提供，不放進遊戲資料夾）：空清單時完全不變也不要圖、三層讀到並畫出、地面線對齊、每關代號、世界 2 讓位、效能 58 幀。startup 76、prologue 33、airship 34、level_music 7、sandstorm 16、mine_lights 10；各關載入錯誤數同前。
-   實測：**尚未實機測試**。
-   檔案鎖：`level_backdrops.js`、`backdrops/`、`sketch.js`、`world2_atmosphere.js`、`index.html` 由 Claude 修改中。

## 2026-12-09 --- Claude --- 標題配樂＋過關／死掉／Game Over 短樂句

-   本地分支：`level_music`，接在 `9a26c3d`（關卡配樂 17 首）後面。`main` 仍是 `a142996`（10:08 確認）。
-   `level_music.js`：
    -   新曲 title（D 大調、112、琶音＋鈴聲）：標題畫面、選操作方式、存檔選擇、全破畫面播放。
    -   新增 `LEVEL_JINGLES`（只播一次）：clear 過關（C 大調號角，約 4 秒）、death 死掉（A 小調下行，約 3 秒）、gameover（A 小調慢板，約 8 秒）。`playLevelJingle(name)` 用獨立音量節點；播放期間 `getLevelMusicName()` 回傳 null，關卡配樂暫停，播完從頭開始。
    -   進入 GAME_OVER 時自動播 gameover。
-   `audio.js`：`playSFX("clear")`、`playSFX("death")` 開頭各加 1 行，改播新的短樂句（舊的 6 音版本留著當備用）。所以碰到旗子、打倒魔王、打倒騎士、死掉都會播新版。
-   `music/放音樂檔說明.md` 加上 title。
-   測試：`level_music_test.py` 7/7（M1 改 18 首、M2 存檔選擇放 title、新增 M6 短樂句）。startup 76、prologue 33、airship 34、knight 28、boss 26、voice_items 7；各關載入錯誤數同前。
-   實測：**尚未實機測試**。

## 2026-12-09 --- Claude --- 關卡配樂（17 首）

-   倉庫：`Starfire-Odyssey-Full-2.17Ver`，`main` = `a142996`（12/9 10:08 用 git ls-remote 確認；內容 = 補回礦坑光源＋prologue/music 說明檔）。
-   本地分支：`level_music` = `a142996` ＋ 道具與說話聲（`6689774` 套上去，總製作人還沒上傳）＋這次。
-   新檔 `level_music.js`（`index.html` 放在 `dialog_voice.js` 後面；README、AI_TEAM_RULES 已更新）：
    -   17 首：map1、map2、l11、l12、airship、knight、l13、l14、boss1、l21、secret、l22、l23、l24、l25、boss2、star。曲譜在 `LEVEL_TRACKS`（每步八分音符，跟序章同一套格式）。
    -   選曲 `getLevelMusicName()`：大地圖 → map1/map2；關卡中 → 無敵星星優先，再來騎士房（門關上）、1-4 走近魔王、2-5 巨蟲醒來、2-1 地下秘室、飛船，其餘照關卡；1-2 洞穴外用 l11。死掉、過關旗子、標題、存檔選擇、序章 → 不放。
    -   換曲淡入淡出（一般 0.8 秒；星星、騎士、魔王 0.25 秒；死掉 0.2 秒）。靜音照 `audioMuted`。
    -   引擎共用 `prologue_music.js` 的 `midiFreq`／`prologueTone`／`prologueKick`；新增選項 echo（洞穴回音）、bell、pluck、wind、drip、tabla（手鼓）、padWave。
    -   各曲音量用 OfflineAudioContext 量過響度後平衡。
    -   換檔：mp3 放 `music/<名稱>.mp3`，名稱加進 `LEVEL_MUSIC_FILES`（用清單，沒放檔案就不會去要，console 不會有 404）。說明在 `music/放音樂檔說明.md`。
-   掛載：`sketch.js` 的 `draw()` 在 `updatePrologueMusic()` 後面加 1 行 `updateLevelMusic()`；`audio.js` 的 `updateBGM()` 開頭加 1 行，`level_music.js` 在就直接 return（舊的單音版留著當備用）。
-   氣氛文件：Claude Doc「各關氣氛與背景圖需求（給 Gemini）」，每關的氣氛、配色、遠中近景與配樂對照。
-   測試：新增 `level_music_test.py` 6/6（17 首格式、每種情況選對曲子、開始播／死掉停／重來再播、靜音、沒有 404）。startup 76、prologue 33、airship 34、knight 28、voice_items 7、sandstorm 16；各關載入錯誤數跟之前一樣（2 個，原本就有）。
-   試聽：交付包「配樂試聽」資料夾，17 首各 20～45 秒，用遊戲裡同一套程式以 OfflineAudioContext 錄出來（聲音跟遊戲裡一樣，只有音量各自調到一樣大）。
-   實測：**尚未實機測試**。
-   檔案鎖：`level_music.js`、`music/`、`sketch.js`、`audio.js`、`index.html` 由 Claude 修改中。

## 2026-12-09 --- Claude --- 道具新圖、對話說話聲、劇情矛盾修正

-   倉庫：`Starfire-Odyssey-Full-2.17Ver`，`main` = `41f40f1`（12/8 23:21 用 git ls-remote 確認；之後連線失敗未能重新確認）。
-   本地分支：`items_voice`，接在 `e9c686e`（補回礦坑光源）後面。
-   道具新圖（Gemini 繪，Claude 切成 128×128 放 `ui_art/`）：`item_cactus.png` 砂岩棘晶、`item_chrono.png` 時之沙漏、`item_star.png` 星耀護符（無敵星星）、`item_1up.png` 生命星露。
    -   `assets.js` 的 `ITEM_ART_KEYS` 加這 4 個；場上道具、道具欄、圖鑑、說明視窗都走 `drawPowerupIcon()`，自動換新圖。
    -   補給屋中間的 1UP：有圖就畫生命星露，沒圖畫原本的綠蘑菇（`ui_modals.js`）。
-   劇情矛盾：序章覺醒（CG21、22）Claude 補的兩句「星火從提燈裡說話」，跟騎士飛船結尾總製作人的台詞「原來你有自我意識嗎？」矛盾。改成：CG21 換成旁白「提燈裡的火光輕輕跳動了一下，像是在回應她的呼喚。」，CG22 的星火台詞刪掉。星火到飛船打完才第一次共鳴。飛船台詞不動。
-   對話說話聲（新檔 `dialog_voice.js`，`index.html` 放在 `prologue_music.js` 後面；README、AI_TEAM_RULES 已更新）：
    -   像 Undertale：字一個一個跑出來時，每 2～3 個字發一聲短音。Web Audio 現場合成，共用 `nativeAudioCtx`，照靜音設定。
    -   角色聲音 `DIALOG_VOICES`：艾莉亞（清亮方波 820Hz）、萊昂（方波 520Hz）、艾薇妲（柔和三角波 420Hz，較慢）、星火／星火核心（鈴聲正弦波＋泛音）、黑曜石騎士（低沉方波 150Hz、音尾下滑）、星海統治者（更低的鋸齒波）、村民、旁白（輕打字機聲）、系統提示不發聲。
    -   音高起伏由字的編碼決定（不用 random），同一句每次聽起來一樣；標點、括號裡的動作描述不發聲；按鍵直接顯示整句時不發聲。
    -   掛載：`prologue.js` 的 `drawPrologueDialogBand()`、`miniboss_knight.js` 的騎士開場對話與「老子腿都站麻了」泡泡、`airship_level.js` 的結尾對話，各 1 行。
    -   飛船結尾對話原本整句直接出現，改成逐字出現（每字 40ms）：按一下先顯示整句，再按下一句；沒按時字跑完再 2.5 秒自動往下（最少 4 秒）。
-   測試：新增 `voice_items_test.py` 7/7；`airship_test.py` F3 改成算實際播過幾句（逐字後按鍵次數比句數多）；`item_art_test.py` I1、I2 改成 10 張圖、無敵星星與沙漏也畫新圖。airship 34、item_art 9、prologue 33、startup 76、knight 28／19／57／16／27、characters 32 全過；mine_lights F1 偶發（同前）。
-   試聽：交付包裡的 `說話聲試聽.mp3`（Python 照同樣參數合成，8 個角色各一句）。
-   實測：**尚未實機測試**。
-   檔案鎖：`dialog_voice.js`、`assets.js`、`ui_modals.js`、`prologue_script.js`、`prologue.js`、`miniboss_knight.js`、`airship_level.js` 由 Claude 修改中。

## 2026-12-08 --- Claude --- 序章追兵換成正式圖（虛空影魂＋影獵犬）

-   倉庫：`Starfire-Odyssey-Full-2.14Ver`，`main` = `0423b56`（12/8 22:55 確認未變動）。
-   本地分支：`prologue_polish`，接在 `c48ef46`（序章小修，總製作人通過）後面。
-   設計：Claude 出 3 個概念方向，總製作人選 C＋B：虛空影魂飄在後面驅使，霧化成的影獵犬衝在前面。Gemini 畫正式圖。
-   圖檔（`prologue/sprites/`，Claude 切格、對齊、縮放，存成 webp）：
    -   `wraith.webp`：5 格（0～2 飄動、3～4 伸爪），以兜帽中心對齊。
    -   `hound_run.webp`：跑步 6 格；`hound_pounce.webp`：撲咬 2 格（原圖比跑步大 2.7 倍，已縮成同比例）。以身體中心、地面對齊。
-   演出（`prologue.js` 的 `drawPrologueChaserSprites()`）：
    -   站位 `PROLOGUE_CHASER_CAST`：2 隻影魂（後排、壓暗、飄在獵犬後上方）、2 隻獵犬（前排，帶頭那隻的鼻尖約在追兵判定線上）。
    -   影魂飄動 0→1→2→1（每格 200ms）加上下晃，每 3.6 秒伸爪一次；獵犬跑步每格 75ms，兩隻錯開。
    -   被追上時：帶頭的獵犬播撲咬並往前衝一點，影魂一直伸爪，接「被追上了！重新開始」。
    -   追兵速度、判定都沒改。圖沒載入時畫原本的黑影士兵佔位。
-   測試：`prologue_test.py` 33/33（S3 素材數改 33；G3 改成檢查影魂、獵犬都有畫、獵犬腳踩地面、被追上時換撲咬）。startup 76、characters 32、features_1207 30。
-   實測：**尚未實機測試**。
-   檔案鎖：`prologue.js`、`prologue/` 由 Claude 修改中。

## 2026-12-08 --- Claude --- 序章小修：奶奶正式圖、黑髮艾莉亞、追兵、底部提示列

-   倉庫：`Starfire-Odyssey-Full-2.14Ver`，`main` = `0423b56`（12/8 22:16 確認未變動）。
-   本地分支：`prologue_polish`，接在 `a3c118b`（序章正式素材）後面。
-   來源：總製作人錄影給 Gemini 看，Gemini 回了 3 點；另外 Gemini 提供奶奶坐姿圖（3 格）。
-   奶奶（`prologue.js` 的 `drawPrologueGrandma()`）：
    -   `prologue/sprites/grandma.png`：Claude 把 Gemini 的圖切成 3 格橫條（睜眼／半閉低頭／閉眼），以裙襬左緣對齊、腳底對齊，縮到高 420px。
    -   腳底踩地面、椅面高度對齊長椅（圖中椅面在 70% 高）。
    -   播放照 Gemini 建議：停在第 0 格 1.5～2 秒（4 種長度輪流，不用 random），再以每格 85ms 播 1→2→1→0。用時間算，不受螢幕更新率影響。
    -   圖載入失敗時畫原本的佔位小人。
-   艾莉亞（Gemini 第 2 點）：
    -   序章兩段可操作關卡改用黑髮村姑裝的圖（就是現有的小艾莉亞 `aria_small`），`character_sprites.js` 的 `getActiveCharacterSetId()` 加 1 行判斷。進 1-1 之後照常。
    -   奶奶換成正式圖後跟長椅同比例，原本 80px 高的艾莉亞站在旁邊像小娃娃，所以序章裡顯示高度放大到 150px（`PROLOGUE_ARIA_DISPLAY_H`）。只放大圖，碰撞框不變；序章地上沒有障礙物，不影響操作。`sketch.js` 加 1 行。森林開頭的喊話泡泡跟著往上移。
-   追兵（Gemini 第 1 點）：
    -   錄影 01:16～01:26 森林左側的「紅點虛線」不是背景接縫，是追兵佔位畫法的三對紅眼上下排成一直線（背景圖邊緣檢查過，沒有紅色像素）。
    -   改成 4 個站在地上、前後高低錯開的黑影士兵（斗篷＋頭罩＋紅眼，跑步上下晃、偶爾眨眼），身高 135～158px。
    -   霧的前緣改用畫布漸層；原本疊 6 塊半透明長方形會看到一條條直紋。
-   底部提示列（Gemini 第 3 點，`ui_hud.js`）：電腦版的「WORLD 1-1 | NORMAL | …」膠囊改成深藍半透明、淡金細框、寬度貼合文字；進關卡或能力改變後顯示 6 秒，0.8 秒淡出；無敵星星倒數時一直顯示。
-   測試：`prologue_test.py` 33/33（新增 G1 奶奶圖與眨眼順序、G2 黑髮艾莉亞與顯示高度、G3 追兵紅眼都在地面上方、H1 1-1 恢復一般大小與提示列淡出）。回歸見交付說明。
-   實測：**尚未實機測試**。
-   檔案鎖：`prologue.js`、`prologue/`、`character_sprites.js`、`sketch.js`、`ui_hud.js` 由 Claude 修改中。

## 2026-12-08 --- Claude --- 序章換上正式 CG、背景、劇本與配樂

-   倉庫：`Starfire-Odyssey-Full-2.14Ver`，`main` = `0423b56`（12/8 21:30 確認未變動）。
-   本地分支：`prologue_art`，接在 `0dfadaa`（礦坑光源，GPT 已通過）後面。
-   總製作人 12/8 提供：CG 1～23（1～11 第一組、12～23 第二組）、兩個可操作段落各 3 層背景、《第一幕～第三幕》劇本、角色設定表；Gemini 前傳劇本。
-   確認事項（總製作人 12/8 選擇）：銀髮盔甲火焰劍＝星火、橘髮眼鏡白袍＝年輕的艾薇妲；順序照總製作人劇本（家園在前）；配樂由 Claude 先合成，留位置換檔。
-   新流程（`prologue.js`）：`OPENING`（CG10）→ `PLAYABLE_HOME`（三層背景，走到長椅旁坐下）→ `HOME_TALK`（CG11）→ `FLASHBACK`（CG1～9）→ `INVASION`（CG13、12、14、15）→ `PLAYABLE_FOREST`（三層背景，追兵）→ `AWAKENING`（CG16～23）→ `TITLE_LOGO`（加「第一章：星火啟程」）。23 張 CG 每張用一次。
-   劇本（新檔 `prologue_script.js`）：總製作人與 Gemini 的台詞全部收錄。標【補】的是 Claude 補的：開場旁白、星海統治者的台詞（CG2、3、12）、長椅對話接前傳的一句、村中逃亡時奶奶喊「往後山跑」、項鍊與星紋相同、提燈裡的星火對艾莉亞說話等。
-   CG 畫面：
    -   電影式版面，CG 完整顯示在上方，對話框在下方黑邊，不會擋到人物。直式手機的黑邊會用到 CG 下方的空間，框的高度跟著句子長度。
    -   CG 緩慢推近（9 秒放大 4.5%），換頁交叉淡入。
    -   台詞逐字出現：按一下先顯示整句，再按才下一句。
    -   名牌依人物上色；旁白置中、不顯示名牌；系統提示用金框。
-   可操作段落：
    -   路面對齊地面第 13 列，跟一般關卡一樣。這個比例下長椅、山洞跟一般大小的艾莉亞相稱，所以序章改用一般大小（powerLevel 2）。
    -   天空：螢幕座標，填滿畫面、慢速視差。遠景：半速視差，左右翻轉接續鋪滿。前景：跟主角同速。
    -   一張圖比畫面窄，所以用幾段接起來：相鄰兩段一正一翻轉，接縫處是同一欄像素。家園 58 格（長椅在最右邊），森林 74 格（山洞在最右邊）。
    -   序章地圖不畫地磚（`level_tiles.js` 的 `drawMap()` 開頭改畫前景）。
    -   森林的遠景、前景頂端加淡出，避免樹冠和岩石被切成一條直線。
    -   奶奶是坐在長椅上的佔位小人。艾莉亞仍是現有精靈圖，黑髮版等 Gemini。
-   配樂（新檔 `prologue_music.js`）：home、past、invasion、chase、awaken、title 六首，多聲部（旋律、低音、和弦墊音、琶音、鼓）。用 Web Audio 預先排 0.25 秒；換場 1 秒交叉淡入淡出；照遊戲的靜音設定。`prologue/music/<名稱>.mp3` 放了檔案就改播檔案（說明見 `prologue/music/放音樂檔說明.md`）。序章中不放關卡音樂（`audio.js` 的 `updateBGM()` 開頭）。
-   素材：`prologue/cg/cg01～23.jpg`（1600×900）、`prologue/bg/*`（1920 寬，有透明的用 webp），原始 86MB 壓到 6.7MB。序章開始時才依播放順序載入，圖還沒到會顯示「載入中」。
-   測試：`prologue_test.py` 改寫成 29 項，全過。回歸全部通過。
-   實測：**尚未實機測試**。
-   檔案鎖：`prologue.js`、`prologue_script.js`、`prologue_music.js`、`prologue/`、`sketch.js`、`level_tiles.js`、`audio.js` 由 Claude 修改中。

## 2026-12-08 --- Claude --- 第 6 步之五：2-4 礦坑光源（第 6 步完成）

-   倉庫：`Starfire-Odyssey-Full-2.14Ver`，`main` = `0423b56`（12/8 19:38 確認未變動）。
-   本地分支：`mine_lights`，接在 `846bf6a`（騎士開場對峙，總製作人實機測試通過）後面。
-   新檔 `mine_lights.js`（`index.html` 放在 `prologue.js` 後面；README、AI_TEAM_RULES 已更新）。
-   規格（第 6 步提案第 5 節）：沿用 `world2_miner.js` 的頭燈與火把作法（暗幕上 destination-out 挖光，再用 lighter 疊暖色光暈），新增：
    -   岩漿：同一列、左右相連的岩漿表面（上面不是岩漿）合成一個膠囊形光，左右各多照約 2.5 格、上方約 2.5 格，帶輕微閃爍。一段只畫一次，不會一格一格疊得太亮。
    -   火球（星火聖焰）：跟著火球，半徑 1.5 格。
    -   爆炸（`bomb_beetle.js` 的 `bombBlasts`）：半徑 4 格，0.6 秒淡出。
    -   炸彈甲蟲本身不是光源。
    -   效能：畫面外不算；同一幀最多 20 個，離主角近的優先；挖光、光暈共用同一份清單，一幀只算一次。補給屋沒有暗幕，也不畫。
-   掛載點：`world2_miner.js` 的 `drawMinerLampAndTorches()`，挖光後呼叫 `cutMineExtraLights(dctx)`、疊光暈時呼叫 `glowMineExtraLights(ctx)`，各 1 行。
-   測試：
    -   新增 `mine_lights_test.py` 10/10（在真正的 2-4 主礦坑量亮度：岩漿上方原本 6 → 33、5 格外仍是 6；相連 5 格只算 1 個光源；火球 6 → 34、3 格外 15；爆炸 16 → 48，0.75 秒後回到 16；甲蟲衝刺時周圍 24 → 26 不算變亮；最多 20 個；畫面外不畫；補給屋不畫）。
    -   `airship_test.py` F1：大碎片剛好落在主角身上會立刻拿到並播變身動畫（遊戲正常），測試改成也接受 TRANSFORM_FREEZE。這是第二次因此不穩，改完連跑兩次 34/34。
-   實測：**尚未實機測試**。
-   **第 6 步五項全部完成**：騎士飛船關、擬態仙人掌、炸彈甲蟲、沙暴、礦坑光源。
-   檔案鎖：`mine_lights.js`、`world2_miner.js` 由 Claude 修改中。

## 2026-12-08 --- Claude --- 騎士開場對峙、困難模式、打完破圖修正

-   倉庫：`Starfire-Odyssey-Full-2.14Ver`，`main` = `0423b56`（12/8 18:24 確認未變動）。
-   本地分支：`knight_intro`，接在 `a2930ae`（序章小修）後面。
-   總製作人 12/8 實機回饋：
    1.  打完小 boss 有破圖感：右邊那扇門打完會打開，那一欄後面原本是天空，最右邊的舷窗也畫到牆外。`airship_level.js` 的 `drawAirshipCabinBack()` 把木牆延伸到右門那一欄，並用 clip 讓舷窗、吊燈不畫出牆外。飛船的右邊本來就是船頭，打完不需要往右走：拿到大碎片 1.2 秒後就進結尾。
    2.  開場對峙（`miniboss_knight.js`，所有騎士房都適用）：
        -   交戰後主角不能操作（不能移動、跳、攻擊），自己往騎士方向走 5 格（最多走到離騎士 3 格；卡住最多走 3 秒）。
        -   門完全升起後，騎士說話（畫面中間的對話框，逐字出現；任意鍵或點一下推進）：「你不能再前進了」→「接下來就由我　黑曜石騎士來做你的對手」，第 2 句同時揮動披風。講完開打。
        -   開場對峙中騎士不攻擊，碰到也不會受傷。
        -   10 秒沒推進對話 → 騎士頭上刺刺的黃色對話框「老子腿都站麻了！！！」（2.2 秒），直接開打並進入困難模式。
        -   困難模式：出招與冷卻計時快 1.5 倍（`dt` 乘 1.5），移動、衝刺速度不變。只在這一場有效，死亡重來是新的騎士。
        -   ESC 照常可以叫出回主選單。
    3.  `knightIntroEnabled`（預設 true）：只給舊的自動測試關掉開場對峙用，正式遊戲一律開啟。
-   掛載點：`sketch.js`（讀輸入時套用開場對峙的自動走路）、`input.js`（台詞推進、吃掉動作鍵、禁止攻擊與跳躍）。
-   測試：
    -   `airship_test.py` 34/34：新增 I1～I7（自動走 5 格且不能操作、門升完才說話、兩句台詞＋揮披風、講完才開打、10 秒不耐煩＋困難模式、攻擊速度 1.5 倍、右門那一欄不再露出天空）。
    -   knight、knight_v2、knight_fix1、knight_repeat、knight_final、knight_rage_logo、scene_art2 在載入頁面後關掉開場對峙（這些測試是測戰鬥本身），判定條件沒有放寬。
-   實測：**尚未實機測試**。
-   檔案鎖：`miniboss_knight.js`、`airship_level.js`、`sketch.js`、`input.js` 由 Claude 修改中。

## 2026-12-08 --- Claude --- 序章：總製作人實機回饋小修

-   本地分支：`prologue_fix1`，接在 `de8d3fb`（序章狀態機，總製作人實機測試通過，免程式審查）後面。
-   佔位地圖加長：家園 20 → 40 格（奶奶移到第 34 欄），森林 45 → 80 格（山洞移到第 76 欄，台階 3 個），畫面不會缺一塊。仍是平地佔位，正式地圖由總製作人設計。
-   追兵走過的地方整片黑壓壓：追兵左邊全暗（alpha 235），交界處保留原本的漸層。
-   測試：`prologue_test.py` 21/21（地圖寬度、走到奶奶的時間跟著調整）、`startup_test.py` 76/76。
-   實測：**尚未實機測試**。

## 2026-12-08 --- Claude --- 序章狀態機（佔位版）

-   倉庫：`Starfire-Odyssey-Full-2.14Ver`，`main` = `0423b56`（12/8 10:58 確認未變動）。
-   本地分支：`prologue`，接在 `bc168a2`（沙暴系統，GPT 已通過）後面。
-   規格：Gemini 12/8《序章狀態機施工規格》＋總製作人與 GPT 確認的 6 點。
-   新檔 `prologue.js`（`index.html` 放在 `sandstorm.js` 後面；README、AI_TEAM_RULES 已更新）。
-   流程：
    -   存檔畫面開新遊戲（選空存檔，或有存檔選「重新開始」）→ `startNewGameInSlot()` 照舊選好存檔槽 → 序章。
    -   繼續遊戲照原本流程進大地圖，不播序章。「不存檔直接玩」也照原本流程。
    -   六階段：`PRELUDE_TEXT`（3 頁）→ `PLAYABLE_HOME`（20 格佔位地圖，走到奶奶身邊自動坐下，對話 3 句）→ `INVASION_COMIC`（2 頁）→ `PLAYABLE_FOREST`（45 格佔位地圖，追兵）→ `AWAKENING_COMIC`（4 頁）→ `TITLE_LOGO`（沿用星火匯聚 logo 動畫）。
    -   `TITLE_LOGO` 按下開始 → `finishPrologue()`：`resetProgressToDefaults()` 把生命、分數、能力、關卡進度清回新遊戲預設（存檔槽保留）→ 把新遊戲寫進存檔槽（跟原本進大地圖會自動存一次一樣）→ 從大地圖的 1-1 正常進關。
    -   字幕、漫畫、logo 是 `gameState = "PROLOGUE"`。可操作段落是 PLAYING 加上序章旗標，內部關卡編號是世界 1 第 90、91 關。
-   跳過：全程右上角「跳過 ▶▶」（`TITLE_LOGO` 除外）。可操作段落按 ESC 也等於跳過。跳過後清掉序章狀態，進 `TITLE_LOGO`；正常看完與跳過，進 1-1 後的狀態完全一樣（測試 K2）。
-   隔離：
    -   序章中不畫 HUD（`drawNSMBHUD` 開頭直接返回）、不倒數、不能攻擊（`triggerFireAction`）。
    -   O、M、C、R、B、I、F 等按鍵不作用；HUD 按鈕點了也不作用。手機十字鍵、跳躍照常（另外讀取）。
    -   坐下對話、被追到、淡出時不能動。
    -   序章中死亡（正常不會發生）改成重來這一段、不扣命（`handlePlayerDeath` 開頭）。
-   追兵：森林開始 1.5 秒後從左邊追來，每幀 3.3px（主角走路 4px）；落後 10 格以上加速到 4.6px，保持壓迫感。被追到 → 顯示「被追上了！重新開始」→ 1.1 秒後森林從頭開始，不扣命、不寫存檔。不能攻擊它。
-   舊開場故事：`ui_startup.js` 新增 `INTRO_STORY_ON_LAUNCH = false`，開機不再播五幕故事（直接星火 logo 動畫）。`INTRO_STORY_PAGES` 和換頁程式都保留，等序章完整測試後再整理。
-   佔位：純色背景、佔位文字（`PROLOGUE_PRELUDE_PAGES` 等）、佔位地圖（`MAP_PROLOGUE_HOME`／`MAP_PROLOGUE_FOREST`）、奶奶與追兵是簡單色塊、黑髮小艾莉亞先用小艾莉亞的圖。正式地圖由總製作人設計，插畫與精靈圖由 Gemini 提供。
-   掛載點：`ui_startup.js`（開新遊戲改呼叫 `startPrologue`、開機不播五幕）、`sketch.js`（`draw()` 畫序章、背景、不倒數、鎖輸入）、`level_flow.js`（第 90、91 關）、`input.js`（按鍵、點擊、禁止攻擊、鎖跳躍）、`ui_hud.js`（不畫 HUD）、`player.js`（序章中死亡）。
-   測試：
    -   新增 `prologue_test.py` 21/21：正常播放全程、HUD／計時／攻擊／按鍵隔離、坐下對話、追兵重來、山洞、logo 進 1-1、寫入存檔、5 個階段各自跳過、跳過與正常結果一致、ESC、死亡、繼續遊戲不播、重新開始會播、手機。
    -   `startup_test.py` 76/76：A1／E0 改成開機直接 logo，再手動切到故事模式，測保留的五幕程式；B7／B8 改成新遊戲播序章、結束時存檔；C-uncertain／C-unavailable 改成提示後播序章。
-   實測：**尚未實機測試**。
-   檔案鎖：`prologue.js`、`ui_startup.js`、`sketch.js`、`level_flow.js`、`input.js`、`ui_hud.js`、`player.js` 由 Claude 修改中，等 GPT 審查。

## 2026-12-07 --- Claude --- 第 6 步之四：沙暴系統

-   倉庫：`Starfire-Odyssey-Full-2.14Ver`，`main` = `0423b56`（未變動）。
-   本地分支：`sandstorm`，接在 `6d33f95`（飛船關修正 3，GPT 已通過）後面。
-   新檔 `sandstorm.js`（`index.html` 放在 `bomb_beetle.js` 後面；README、AI_TEAM_RULES 已更新）。
-   規格（第 6 步提案第 4 節）：
    -   哪些關卡有：世界 2 關卡設定（`WORLD2_LEVEL_CONFIGS`，編輯器匯出的 config 會合併進來）的 `hasSandstorm: true`。風向 `sandstormWind: "left"`／`"right"`（也可以寫 -1／1），沒寫就往左。2-1 地下秘室、2-4 補給屋、礦坑（主題 `dark_mine`）沒有沙暴。**目前沒有任何關卡打開**，等總製作人的關卡設定。
    -   循環：平靜 8 秒 → 預警 1.5 秒（上風處畫面邊緣開始飄沙、閃「沙暴來襲！」風向箭頭）→ 沙暴 5 秒（右上角留一個小箭頭）→ 平靜。只在 PLAYING 時計時；換地圖（進關、重生、進出密室）從平靜重新開始。
    -   風：沙暴期間每幀推主角 0.6px（開始、結束各 0.4 秒漸強漸弱），空中也推，所以跳躍弧線會被吹偏；前面是牆就不推。逆風走會變慢但走得動（實測 1 秒走 244px → 207px）。火球、砂岩棘晶刺針、擬態仙人掌刺針每幀吹偏 0.3px。
    -   視野：螢幕座標的放射狀沙霧（主角附近淡、外圍濃），加上亮沙、暗沙混合的橫向飛沙（背景是沙色，只畫亮色看不清楚）。
    -   效能：飛沙上限 220，手機版 110；回到平靜後飛沙自然散掉。
-   掛載點：`sketch.js`（每幀在主角移動前 `updateSandstorm()`＋`applySandstormWind()`；畫完世界、2-4 暗幕之後 `drawSandstormOverlay()`）。
-   測試：
    -   新增 `sandstorm_test.py` 16/16。
    -   `airship_test.py` V3b：比較灰塵位置時先凍結 `millis()`。門頂位置跟著時間一直變，原本是剛好通過，這次連續失敗。只改測試，修正 3 的遊戲程式沒動。27/27。
-   實測：**尚未實機測試**。
-   檔案鎖：`sandstorm.js`、`sketch.js` 由 Claude 修改中，等 GPT 審查。

## 2026-12-07 --- Claude --- 騎士飛船關修正 3：門升起的灰塵不用 random()

-   倉庫：`Starfire-Odyssey-Full-2.14Ver`，`main` = `0423b56`（12/7 22:59 確認未變動）。
-   本地分支：`airship_fix3`，接在 `e866acd`（飛船關實機回饋修正，GPT 已審查）後面。
-   GPT 審查唯一必修：`miniboss_knight.js` 的 `drawMiniBossDoorTile()` 灰塵特效原本用 p5 共用的 `random()`。改成依 `frameCount`、`tileX`、粒子編號計算：3 顆灰塵各自 0～1 循環往上飄 10px、由 4px 變大到 8px、越飄越淡，左右用 sin 輕輕擺動。不會每幀亂跳，也不消耗遊戲共用的隨機數序列。
-   只改這幾行。門的升起速度、碰撞、鏡頭、騎士戰鬥、圖鑑、存檔、船艙美術都沒動。
-   測試：`airship_test.py` 新增 V3b（畫門時 `random()` 被呼叫 0 次、灰塵 3 顆、同一幀畫兩次位置一樣），27/27。
-   實測：**尚未實機測試**。
-   檔案鎖：`miniboss_knight.js` 由 Claude 修改中，等 GPT 審查。

## 2026-12-07 --- Claude --- 騎士飛船關：總製作人實機回饋修正＋圖鑑騎士大碎片

-   倉庫：`Starfire-Odyssey-Full-2.14Ver`，`main` = `0423b56`（未變動）。
-   本地分支：`airship_fix2`，接在 `bc3b0e5`（炸彈甲蟲，GPT 已審查通過）後面。
-   總製作人 12/7 實機回饋：
    1.  打騎士時鏡頭固定在場地內，邊界是紫色的 `J` 門 → `miniboss_knight.js` 新增 `applyKnightArenaCamera()`，`sketch.js` 的 `updateCameraPosition()` 呼叫。交戰中鏡頭在兩扇門之間捲動（房間比畫面寬時），比畫面窄時置中；交戰後 0.4 秒滑進去。**所有騎士房都適用**（目前只有飛船關和 2-test 有騎士）。
    2.  門慢慢升上去、看不到紫色提示框 → `isMiniBossDoorClosedAt(col, row)` 加上 row：門從地面 1.5 秒升到頂，只有升過那一格一半的部分才擋路（`level_tiles.js` 碰撞傳入 row）；門開著時什麼都不畫；升起中的頂端發亮、冒灰塵。**所有騎士房都適用**。
    3.  擴大場地、把船艙蓋起來（不然可以在外面跟騎士大眼瞪小眼）→ `MAP_1_5` 改成 18 列 × 67 欄：船艙內 40 格寬（原 29），第 1 列是屋頂，門 14 格高；船艙內上下 14 格，騎士跳最高約 11 格＋身高約 2 格，碰不到屋頂。主角在船艙外時，船艙外牆（木板、圓窗、騎士紋章）蓋住整個船艙，看不到裡面；身體一進船艙外牆就淡出，裡面是木牆、舷窗、吊燈（`airship_level.js` 的 `drawAirshipCabinBack`／`drawAirshipCabinFacade`，`sketch.js` 兩處呼叫）。
    4.  兩排方塊擋住騎士進攻路線、暴怒後可能卡在方塊下 → 船艙內地板全平，沒有任何方塊。
-   圖鑑：騎士的星火大碎片放進收集品。
    -   `miniboss_knight.js` 新增 `knightShardsGot`（拿過哪幾關的大碎片），寫入存檔 `progress.knightShards`，讀檔只認 true。這跟「每次進關只給一次」的 `knightRewardClaimed` 分開，後者仍然不存。
    -   圖鑑世界 1 頁加入飛船那一列（1-2 和 1-3 中間）。有騎士的關卡多一格大碎片：拿過的畫成炫彩（顏色循環、彩虹光圈、閃光），沒拿過的是暗色剪影。「收集 x / y」的數字沒有變。
-   測試：
    -   `airship_test.py` 26/26：新增 V1～V4（船艙、外牆、門升起、鏡頭）、B1（圖鑑炫彩與存檔）；E2 改成 18×67。
    -   `knight_test.py` K2：門 1.5 秒升到頂後再檢查。
    -   `knight_fix1_test.py` A7：改成只確認「這次進關已領過」不存，允許新的 `knightShards`。
    -   判定條件沒有放寬。
-   實測：**尚未實機測試**。
-   檔案鎖：`airship_level.js`、`miniboss_knight.js`、`sketch.js`、`level_tiles.js`、`save_system.js`、`ui_modals.js` 由 Claude 修改中，等 GPT 審查。

## 2026-12-07 --- Claude --- 第 6 步之三：炸彈甲蟲

-   倉庫：`Starfire-Odyssey-Full-2.14Ver`，`main` = `0423b56`（未變動）。
-   本地分支：`bomb_beetle`，接在 `08551d5`（擬態仙人掌，GPT 已審查通過）後面。
-   新檔 `bomb_beetle.js`（`index.html` 放在 `mimic_cactus.js` 後面；README、AI_TEAM_RULES 已更新）。敵人種類名稱沿用編輯器與 2-test 已在用的 `bombbeetle`。
-   規格（第 6 步提案第 3 節）：
    -   巡邏：每幀 1px，碰牆或平台邊緣轉身。甲蟲本身不發光。
    -   偵測：玩家的光照到甲蟲、中間沒有牆（每 8px 取樣檢查）。光的範圍照 `world2_miner.js`：身邊光圈 145px（2-4 沒戴頭燈 165px）＋前方光束（光斑中心 0～400px、半徑 40～190px，光最遠到 590px）。沒有暗幕的關卡當作戴著頭燈；2-4 沒拿頭燈只有身邊光圈。
    -   預警 0.3 秒閃紅、鎖定玩家當時的左右方向 → 衝刺每幀 5px 不轉向；衝出邊緣會掉下去，落地繼續衝。
    -   爆炸：撞牆或撞到玩家。範圍 4×4 去掉四個角（12 格）。左右以離甲蟲最近的格線為中心；上下是甲蟲那一列往上 2 列、往下 1 列（甲蟲貼著地面，如果上下也取最近的格線，會有兩列浪費在地底，跳過牠的玩家也炸不到）。範圍內玩家受傷、一般磚塊 `B` 炸掉（`?`、`S`、管子、地面不會）、不傷其他敵人。
    -   提前引爆：火球、砂岩棘晶飛針、無敵星星 → 原地爆炸；踩它、碰到它也是原地爆炸。一般攻擊、龜殼、護罩、時光踹擊無效。
    -   分數：自爆、被踩、碰到 +200；被火球／飛針／星星引爆照現有命中加分（跟擬態仙人掌一樣）。
    -   演出：範圍內 12 格閃一下橘色（看得出範圍）、火球擴散、碎片、畫面震動 0.3 秒。
    -   2-4 暗幕：預警、衝刺的紅色閃光另外畫在暗幕上面，玩家在黑暗中看得到牠衝過來；只是警示，暗幕沒有挖洞，不照亮環境。
    -   `bombBlasts`（x、y、開始時間）留給 12/12 礦坑光源使用（爆炸半徑約 4 格、0.6 秒淡出）。
-   掛載點：`entities.js`（支援清單、命中規則、被打倒時改成爆炸、更新分派、接觸就爆炸、主角碰撞盒、繪圖）、`sketch.js`（畫世界時加上畫面震動、2-4 暗幕上的紅色警示）。
-   測試：新增 `beetle_test.py` 22/22。`guard_test.py` 原本拿 `bombbeetle` 當未知敵人的例子，改成不存在的 `sandwraith`；`scene_test.py` S7 的 2-test 敵人清單加上 `bombbeetle`。判定條件沒有放寬。
-   實測：**尚未實機測試**。
-   檔案鎖：`bomb_beetle.js`、`entities.js`、`sketch.js` 由 Claude 修改中，等 GPT 審查。

## 2026-12-07 --- Claude --- 第 6 步之二：擬態仙人掌

-   倉庫：`Starfire-Odyssey-Full-2.14Ver`，`main` = `0423b56`（未變動）。
-   本地分支：`mimic_cactus`，接在 `6f955eb`（騎士飛船關修正，GPT 已審查通過）後面。
-   新檔 `mimic_cactus.js`（`index.html` 放在 `miniboss_knight.js` 後面；README、AI_TEAM_RULES 已更新）。敵人種類名稱沿用編輯器與 2-test 已在用的 `mimiccactus`。
-   規格（第 6 步提案第 2 節）：
    -   偽裝：畫法跟地圖仙人掌 `K` 一樣；碰到不受傷、火球／飛針／星星／一般攻擊都打不到，火球也不會追蹤它，時光震波不會定住它。
    -   現身：玩家越過它到另一邊半格以上、上下相差 6 格以內 → 0.4 秒冒出（冒出、縮回途中碰到也不受傷），之後身體長高、紅眼、張嘴。
    -   攻擊：現身 0.7 秒後第一發，之後每 2 秒一根追蹤刺針：每幀 4px，前 3 格每幀最多轉 0.07 弧度追玩家，之後直線；碰牆或 3 秒消失；砂岩棘晶蹲下格擋（無敵 1 秒、往後彈 7.5，跟沙蟲一樣）。時光領域內刺針變慢（跟其他東西一樣 0.25 倍）；時光震波定身時不射擊。
    -   打倒：火球、砂岩棘晶飛針、無敵星星。一般攻擊、龜殼、時光踹擊無效；碰到砂岩棘晶蹲下護罩是擋住（跟熔岩跳跳怪一樣），不會打倒。
    -   踩：玩家受傷並往上彈（velocityY -11），仙人掌沒事（無敵星星照常撞飛）。
    -   離開：玩家離開 12 格以外 → 縮回去恢復偽裝；再走過去會重新現身。
    -   分數：沿用現有命中加分（火球 +300、飛針 +250、星星連擊），跟其他敵人一致；提案寫的 +200 沒有另外改。
-   掛載點：`entities.js`（支援清單、`getEnemyHitResponse`、`isEnemyHittableBy`、更新分派、刺針更新、接觸判定、繪圖）、`player.js`（時光震波略過偽裝中的仙人掌）。
-   測試：新增 `mimic_test.py` 19/19。`guard_test.py` 原本拿 `mimiccactus` 當「未知敵人」的例子，改成不存在的 `sandghost`；`scene_test.py` S7 的 2-test 敵人清單加上 `mimiccactus`。判定條件沒有放寬。
-   實測：**尚未實機測試**。
-   檔案鎖：`mimic_cactus.js`、`entities.js`、`player.js` 由 Claude 修改中，等 GPT 審查。

## 2026-12-07 --- Claude --- 騎士飛船關：GPT 審查後修正（殘骸看得見）＋正式台詞

-   倉庫：`Starfire-Odyssey-Full-2.14Ver`，`main` = `0423b56`（未變動）。
-   本地分支：`airship_fix1`，接在 `8d2ce97`（騎士飛船關）後面。
-   殘骸（`worldmap_art.js` 的 `wmAirship` 殘骸分支）：GPT 判斷是靜態地形蓋住，實際查證繪製順序是靜態層先畫、動畫層（含殘骸）後畫，沒有被蓋住；真正原因是殘骸畫在橋面上（y+2～y+11）、顏色跟橋板一樣深，又被節點名稱「飛船」擋住。改成用兩條吊索掛在吊橋下面（y+16～y+32），船身加大、加深色外框、紫色破氣囊、紅色破旗、火星，冒煙保留並往上穿過吊橋。節點座標、地形、橋、道路、降落動畫都沒動。
-   台詞（`airship_level.js` 的 `AIRSHIP_FINALE_LINES`）：換成總製作人 12/7 提供的 7 句。「*星火核心共鳴聲*」那句說話者顯示「星火核心」，其他是目前角色。
-   測試：`airship_test.py` 21/21（新增 W1 殘骸可見度：橋下區域 79% 像素被殘骸改變；F3 改成 7 句）。
-   實測：**尚未實機測試**。
-   檔案鎖：`worldmap_art.js`、`airship_level.js` 由 Claude 修改中，等 GPT 審查。

## 2026-12-07 --- Claude --- 第 6 步之一：騎士飛船關

-   倉庫：`Starfire-Odyssey-Full-2.14Ver`，`main` = `0423b56`（12/7 20:14 台北時間 `git ls-remote` 確認未變動）。
-   本地分支：`airship_level`，接在 `ce4d69d`（道路上色、地圖加速、圖鑑分世界）後面。
-   新檔 `airship_level.js`（`index.html` 放在 `miniboss_knight.js` 後面；README、AI_TEAM_RULES 已更新）。
-   流程（總製作人 12/7）：
    -   1-2 **第一次**通關回大地圖：游標停在 1-2，騎士的飛船從天上降到 1-2 → 1-3 的吊橋上（約 2.2 秒，期間不能操作）。
    -   飛船是大地圖節點 `1-5`（type `airship`），1-2 → 1-5 → 1-3。往右走到飛船就**自動進關**，不用再按確認。
    -   關卡：飛船甲板，左邊準備室（星火匣、星火幣、中繼旗 R），`J` 門後是騎士房。騎士的招式和獎勵規則都沿用 `miniboss_knight.js`。
    -   打倒騎士、拿到星火大碎片後過 1.2 秒：飛船爆炸（約 2.6 秒，畫面搖晃）→ 對話（按任意鍵／點一下往下）→ 畫面變白 → 回大地圖，白畫面淡出，角色從飛船跳下，自己走到 1-3（不自動進 1-3）。
    -   打過後飛船殘骸掛在吊橋下冒煙，選它按確認可以重打（走過去不會自動進）。
-   **對話是暫定文字**（`AIRSHIP_FINALE_LINES`），等總製作人提供正式台詞。
-   仙人掌護盾：騎士的重擊、尖刺、震波改走 `knightHurtPlayer(srcX)`（`miniboss_knight.js`），砂岩棘晶蹲下時格擋、主角往後彈 7.5、無敵 1 秒、顯示「🌵 尖刺格擋！」，跟 2-5 沙蟲一樣。碰到騎士本體原本就會擋住，沒改。
-   舊存檔（`save_system.js`）：1-2 已過但沒有飛船紀錄 → 飛船出現在路上、還沒打。飛船沒打倒前角色走不過去：往前或往回走都會停在飛船，並自動進關。
-   其他掛載點：`level_flow.js`（startLevel 世界 1 第 5 關）、`sketch.js`（天空、draw() 的結尾狀態、1-2 第一次通關、大地圖白畫面）、`level_tiles.js`（甲板與木箱）、`entities.js`（偵測騎士打倒）、`input.js`（結尾吃按鍵、演出中鎖大地圖、創作者模式加 1-5）、`ui_worldmap.js`（節點、道路、找路、自動進關、跳下）、`worldmap_art.js`（`wmAirship`）、`ui_hud.js`／`ui_screens.js`（顯示 KNIGHT AIRSHIP）。
-   測試：新增 `airship_test.py` 20/20。`features_1207_test.py` 的大地圖設定加上 1-5、M1 預期路線多經過飛船，30/30。回歸見交付說明。
-   實測：**尚未實機測試**。
-   檔案鎖：`airship_level.js`、`miniboss_knight.js`、`ui_worldmap.js`、`worldmap_art.js`、`sketch.js`、`input.js`、`level_flow.js`、`save_system.js` 由 Claude 修改中，等 GPT 審查。

## 2026-12-07 --- Claude --- 大地圖道路依打通狀態上色、走路快兩倍、圖鑑分世界、未取得道具只留名稱

-   倉庫：`Starfire-Odyssey-Full-2.14Ver`，`main` = `0423b56`（未變動）。
-   本地分支：`map_book_v2`，接在 `8d5773c`（大地圖走路、ESC、圖鑑、萊昂走路）後面。
-   道路（`ui_worldmap.js`）：新增 `isMapRoadOpen(a, b)`，起點已通關（岔路口不用）且終點已解鎖才算打通。畫道路的顏色和角色找路都用它，所以從 2-4 打通 2-5 時，2-3 → 2-5 是灰色，角色也不會走灰色的路。
-   大地圖走路速度：`MAP_WALK_SPEED` 3.4 → 6.8。
-   圖鑑（`ui_modals.js`）：分頁改成「世界 1」「世界 2」「道具圖鑑」三頁，打開時先翻到目前所在的世界；←／→ 依序換頁。道具圖鑑裡沒取得的只留名稱，說明欄是大大的「？」。圖示有新圖的畫成暗色剪影，程式畫的圖示（仙人掌、沙漏、星星）改畫暗色圓形，避免提前看到樣子。
-   走路補幀：又試了一種方法（Farneback 光流＋每個像素挑可信的一邊，不平均），腿還是會變成三條、頭髮有雜點，**沒有放進遊戲**。程式在 `補幀工具/flow_mid2.py` 供參考。
-   測試：`features_1207_test.py` 30/30（新增道路規則 M7～M10、圖鑑分頁 C2、未取得道具 C2b）；回歸見交付說明。
-   實測：**尚未實機測試**。
-   檔案鎖：`ui_worldmap.js`、`ui_modals.js` 由 Claude 修改中，等 GPT 審查。

## 2026-12-07 --- Claude --- 萊昂新走路圖、走路再放慢、大地圖走路、ESC 回主選單／退出、圖鑑

-   倉庫：`Starfire-Odyssey-Full-2.14Ver`，`main` = `0423b56`（未變動）。
-   本地分支：`features_1207`，接在 `d7ac0ea`（小艾莉雅新走路圖與走路放慢）後面。
-   萊昂走路：總製作人 12/7 提供 9 張（已是透明背景），同一倍率縮到原本走路圖高度、頭部對齊，只用原圖不補幀；`stride` 124 → 100。
-   走路再放慢：`CHARACTER_WALK_ANIM_RATE` 0.7 → 0.5。
-   大地圖走路（`ui_worldmap.js`）：選關後角色沿道路（BFS 找路，每段直線）走過去，用走路圖、依走過的距離換格、面向移動方向、每 9px 在腳後冒一團像素粉塵（世界 1 灰土色、世界 2 沙色）。走路中按進入會走到才進關；走路中改選別關會取消。剛進大地圖、讀檔、換世界、創作者模式直接站在選中的關卡上。1-4 → 世界 2 過場走到畫面邊緣時也會用走路動畫。
-   ESC（`ui_modals.js`、`input.js`、`sketch.js`）：
    -   關卡中、大地圖按 ESC → 詢問「要回到主選單嗎？」（預設選取消；遊戲停住）。大地圖上確定時先存檔；關卡中途的進度不保留（跟回大地圖一樣）。
    -   設定、道具欄、圖鑑、補給屋等視窗開著時，ESC 先關那個視窗。
    -   設定視窗（關卡、大地圖中）最後一列新增「🏠 回主選單」，手機玩家從這裡回去。
    -   標題畫面、裝置選擇畫面按 ESC → 詢問「要退出遊戲嗎？」→ `window.close()`。瀏覽器只允許關閉由程式開的分頁，不讓關時改顯示「請直接關閉這個分頁」，按任意鍵回到遊戲。
    -   `draw()` 包了一層：確認視窗開著時只畫定格畫面＋視窗，原本的內容改名為 `drawGameFrame()`。
-   圖鑑（`ui_modals.js`）：大地圖右上「📖 圖鑑」按鈕或 C 鍵。第 1 頁每關星火碎片（收集到的彩色、沒收集的暗色；總數照地圖上的 'Z' 計算，世界 2 目前只有 2-1 有）；第 2 頁道具圖鑑（`seenPowerups` 有紀錄的才算取得，沒取得的標「尚未取得」）。←／→ 換頁，ESC 或 C 關閉。
-   測試：新增 `features_1207_test.py` 25/25。舊測試因「走到才進關」調整等待方式（`worldmap_tap_test`、`worldmap_art_test` K2／P3、`scene_test` S7），判定條件沒有放寬；回歸結果見交付說明。
-   實測：**尚未實機測試**。
-   檔案鎖：`character_sprites.js`、`characters/leon/walk.png`、`ui_worldmap.js`、`ui_modals.js`、`input.js`、`sketch.js` 由 Claude 修改中，等 GPT 審查。

## 2026-12-07 --- Claude --- 小艾莉雅走路換新圖、走路播放放慢

-   倉庫：`Starfire-Odyssey-Full-2.14Ver`，`main` = `0423b56`（未變動）。
-   本地分支：`aria_walk_v2`，接在 `95ff88f`（覺醒版新走路圖）後面。
-   小艾莉雅走路：總製作人 12/7 提供 9 張（背景的灰白棋盤格是畫在圖上的，`key_checker.py` 從四邊往內去背，被包住的背景小洞也去掉）。9 張同一倍率縮到原本走路圖的高度（約 156px），以頭部對齊。補幀的手會有殘影，所以只用 9 格原圖。`stride` 依新圖重新量（74 → 118）。
-   走路放慢：新增 `CHARACTER_WALK_ANIM_RATE = 0.7`（character_sprites.js），三個角色的走路換格速度都乘上這個值；蹲著走不變。想再慢或快只要改這個數字。
-   改動檔案：`characters/aria_small/walk.png`、`character_sprites.js`、`sketch.js`（1 行）、本檔。
-   測試：`characters_test.py` 32/32（A1 的預期值乘上播放速度）。
-   實測：**尚未實機測試**。

## 2026-12-07 --- Claude --- 艾莉雅覺醒版走路換新圖

-   倉庫：`Starfire-Odyssey-Full-2.14Ver`。GitHub `main` = `0423b56`（12/7 17:15 `git ls-remote` 確認；內容與 12/6 最後一包 `item_art` 相同，另有總製作人放的兩張參考 jpg）。
-   本地分支：`aria_walk_v2`，基準 `0423b56`。
-   來源：總製作人 12/7 提供的 8 張走路圖（Gemini 繪製、Upscayl 放大）。
-   處理：透明度二值化、去碎屑；8 張共用一個倍率縮小，讓高度等於原本走路圖（約 162px，與站立 160px 同一比例）；腳底對齊後以頭部對齊（同 register.py）。
-   不補幀：這組步伐大，光流補出來的腿會破，所以只用 8 格原圖。走路依移動距離換格，`stride` 依新圖重新量（120 → 112）。
-   改動檔案：`characters/aria_big/walk.png`、`character_sprites.js`（aria_big 走路 8 格、stride 112）、本檔。
-   測試：`characters_test.py` 32/32（A1 改成依圖的格數計算，不寫死 12 格）。
-   實測：**尚未實機測試**。
-   檔案鎖：`characters/aria_big/walk.png`、`character_sprites.js` 由 Claude 修改中，等 GPT 審查。

## 2026-12-06 --- Claude --- 新道具圖（星火碎片、星火餘燼、星火聖焰、星翼披風、疾風星屑）

-   倉庫：`Starfire-Odyssey-Full-2.12Ver`。GitHub `main` = `0c55220`（未變動）。
-   本地分支：`item_art`，基準 `bd7220e`（殘影修整與新動作接入，GPT 已通過）。
-   新增：`ui_art/item_starcoin.png`、`item_starcoin_blue.png`（收集過的藍色版）、`item_mushroom.png`、`item_fire.png`、`item_feather.png`、`item_speed.png`（128×128，去背、去洋紅色影子）。
-   改動：`assets.js`（`itemArt` 載入）、`ui_hud.js`（`drawItemArt`、`getItemArtMotion`、`drawPowerupIcon` 有圖就畫圖）、`level_tiles.js`（`drawStarCoinGraphic` 有圖就畫圖，照樣左右旋轉）、`miniboss_knight.js`（特大碎片中間換成星火碎片圖，周圍彩光照舊）、README、AI_TEAM_RULES、本檔。
-   動畫：道具上下飄（±1.6px）、輕微呼吸；星火餘燼、星火聖焰多一點火焰跳動。只改畫的位置，撿取判定不變。
-   沒有新圖的道具（無敵星星、時之沙漏、仙人掌等）照舊。道具名稱 config.js 早已是新名字，這次沒改。
-   測試：新增 `item_art_test.py` 9/9；回歸見交付說明。
-   實測：**尚未實機測試**。
-   檔案鎖：上列檔案由 Claude 修改中，等 GPT 審查。

## 2026-12-06 --- Claude --- 蹲走殘影修整（GPT）＋新動作接入＋下落／蹲下／走路步伐／發射時機（總製作人）

-   倉庫：`Starfire-Odyssey-Full-2.12Ver`。GitHub `main` = `0c55220`（未變動）。
-   本地分支：`anim_fix2`，基準 `119628f`（角色動畫順化；GPT：程式可接受，請修三格殘影）。
-   GPT 指定的殘影：`aria_big/squatMove` 索引 1、5，`leon/squatMove` 索引 1。改成重複前一格原圖，格數與播放總時間不變。同一條裡同類型的殘影也一起處理（`aria_big` 索引 9、`leon` 索引 9）。前後對照圖：`殘影修整前後對照.png`。
-   新動作（總製作人 12/6 提供）：艾莉雅小 蹲下、蹲著走、往前跳、死亡；萊昂 往前跳、死亡。已切格、統一比例、對齊、補幀，有殘影的格改用原圖。艾莉雅小的蹲著走拿掉第 1 格（蹲到底的姿勢，循環時會一蹲一起），所以是 5 格原圖＋補幀＝10 格。三個角色都不再使用代替動作。
-   邏輯（只影響新圖，舊圖退路不變）：
    1. 下落：依下落速度挑格，不循環（原本 3 格循環像在抽搐）。
    2. 蹲下：從蹲著走停下或轉身時，直接停在蹲到底那格，不重播蹲下去的過程。
    3. 走路／蹲著走：依實際移動距離換格（`stride`，從走路圖量腳的間距），每幀最多前進一格。艾莉雅小的步伐比移動速度小很多，就算每幀換一格也還是會有點滑。
    4. 發射時機：每個角色設 `fireFrame = 4`，也就是放出法術的那格（覺醒版火球爆開、艾莉雅小指尖閃光、萊昂法杖炫彩）。
-   沒動到：`getCharacterAirFrame()` 的跳躍挑格、火球邏輯（照 GPT 要求）。這次只在 `getCharacterAirFrame()` 裡新增 falling 的分支。
-   改動檔案：`characters/aria_big/squatMove.png`、`characters/leon/squatMove.png`、`characters/aria_small/{squat,squatMove,jumpMove,dead}.png`（新增）、`characters/leon/{jumpMove,dead}.png`（新增）、`character_sprites.js`、`sketch.js`、本檔。其他圖片沒有重新輸出（處理流程重跑結果與現有檔案逐位元相同）。
-   測試：`characters_test.py` 32/32；回歸見交付說明。
-   實測：**尚未實機測試**。
-   檔案鎖：`sketch.js`、`character_sprites.js`、`characters/` 由 Claude 修改中，等 GPT 審查。

## 2026-12-06 --- Claude --- 角色動畫順化（對齊、補幀、空中依速度挑格）＋火球碰撞補測

-   倉庫：`Starfire-Odyssey-Full-2.12Ver`。GitHub `main` = `0c55220`（未變動）。
-   本地分支：`anim_smooth`，基準 `422b16d`（命數、金幣、密室、火球、特效；GPT 審查：不需重做，請補測火球）。
-   改動檔案：`characters/*/*.png`（三組全部重新輸出）、`character_sprites.js`（格數、`getCharacterAirFrame()`）、`sketch.js`（空中挑格 6 行）、本檔。
-   做了什麼：
    1. 對齊：每一格的身體位置對齊（走路、跳躍以頭為準；站立、攻擊、蹲下以腳為準；死亡不動），動作內與動作之間不再左右跳。
    2. 補幀：用光流在兩格之間補出中間格，約兩倍格數（站立 8、走路 12、蹲走 12、攻擊／跳／蹲下 7、往前跳 11、死亡 11）；兩格差太多的不補（一次性動作重複前一格，循環動作用棋盤格過渡）；下落維持 3 格。播放總時間不變。
    3. 空中挑格：新圖的「原地跳」「往前跳」改成依垂直速度挑格，不再照時間循環；空中不會出現起跳蹲姿，原地跳到最高點就接下落。舊圖不受影響。
    4. 火球補測（GPT 要求，未改程式）：核對 `checkCollision()` 實作（全部是方格，遊戲裡沒有斜坡），補測左右兩個方向、一格台階、落到平台上彈跳、往下的落差、上升中與下落中撞牆。
-   測試：`characters_test.py` 24/24（新增空中挑格 J1～J3）、`fixes_1207_test.py` 26/26（新增火球 F5～F9 左右各一）；回歸見交付說明。
-   實測：**尚未實機測試**。
-   檔案鎖：`sketch.js`、`character_sprites.js`、`characters/` 由 Claude 修改中，等 GPT 審查。

## 2026-12-06 --- Claude --- 命數上限、金幣換命、密室時光倒流 bug、火球撞牆、新特效圖（總製作人 12/6）

-   倉庫：`Starfire-Odyssey-Full-2.12Ver`。GitHub `main` = `0c55220`（未變動）。
-   本地分支：`fixes_1207`，基準 `43ae093`（角色精靈圖接入，GPT 已通過）。修改後的 commit 編號請看交付說明。
-   改動檔案：`entities.js`、`miniboss_knight.js`、`input.js`、`maps_world1.js`、`player.js`、`assets.js`、`action/special_effects/muzzle_flash.png`、`hit_effect.png`（新增）、README、本檔。
-   做了什麼：
    1. 命數上限 99（`LIVES_MAX`，所有加命都走 `addLives()`：1UP、金幣換命、商店、騎士獎勵）。
    2. 金幣 100 枚換 1 命（`COINS_PER_LIFE`，原本 10 枚）。打倒騎士的大碎片：金幣照樣彈 30 枚、照一般規則累計，另外固定 +3 命（`KNIGHT_REWARD_LIVES`）。
    3. 密室 bug：時之沙漏的回溯點存的是上一張地圖的座標，進 2-1 地下秘室後被咬，會被傳到秘室的同一座標；主關卡走過第 122 欄以後才掉進秘室，就會直接碰到紅旗通關。已重現。修法：`loadLevelMap()` 換地圖時清空回溯點（進出所有密室、補給站都適用）；剛進秘室還沒有回溯點時，被咬就照一般受傷。
    4. 火球：拿掉自動追蹤（Gemini 先前加的），改成直線拋物線＋落地彈跳；前方碰到牆就消失並冒一下小火花。
    5. 新特效圖：槍口特效、擊中特效換成總製作人提供的圖（去粉邊、縮成跟舊圖一樣 124×124）。舊圖檔還在資料夾裡、已不再使用。
-   測試：新增 `fixes_1207_test.py` 16/16；回歸結果見交付說明。
-   實測：**尚未實機測試**。
-   檔案鎖：上列程式檔由 Claude 修改中，等 GPT 審查；`character_sprites` 那包已通過，等總製作人合併。

## 2026-12-06 --- Claude --- 原創角色精靈圖接入（艾莉雅小、艾莉雅覺醒、萊昂）

-   倉庫：`Starfire-Odyssey-Full-2.12Ver`。GitHub `main` = `0c55220`（12/6 20:17 `git ls-remote` 確認，未變動）。
-   本地分支：`character_sprites`，基準 `5d7f361`（雙擊進關修正，GPT 已通過）。修改後的 commit 編號請看交付說明。
-   新增：`character_sprites.js`、`characters/aria_small|aria_big|leon/*.png`。
-   改動：`sketch.js`（畫主角改用新圖、倍率與播放速度換算、死亡與變身閃爍）、`ui_hud.js`（頭像）、`ui_worldmap.js`（地圖主角）、`assets.js`（呼叫載入）、`index.html`（`character_sprites.js` 接在 `assets.js` 後面）、README、AI_TEAM_RULES、本檔。
-   做了什麼：總製作人提供的三組圖由 Claude 切格、去粉邊、統一比例（每組以站立圖為準，所有動作同一倍率；萊昂的皮膚洋紅色污染改成膚色）。站立顯示高度：大 80px、小 53px（和原本一樣）。格數跟舊圖不同時，播放速度換算成一輪總時間不變；火球仍在攻擊動作的中段發出。
-   暫時代替（等 Gemini 補圖）：艾莉雅小 蹲下→站立圖壓扁、蹲走→走路、前跳→跳躍、死亡→下落；萊昂 前跳→跳躍、死亡→下落。補圖後只要放進 `characters/` 並在 `CHARACTER_SPRITE_SETS` 加一行。
-   舊的 `action/` 圖仍保留，只在新圖沒載入時當退路；要不要在比賽前刪掉由總製作人決定。
-   測試：新增 `characters_test.py` 20/20；回歸結果見交付說明。
-   實測：**尚未實機測試**。
-   檔案鎖：`sketch.js`、`character_sprites.js`、`ui_hud.js`、`ui_worldmap.js`、`assets.js`、`index.html` 由 Claude 修改中，等 GPT 審查；`input.js`、`worldmap_art.js` 的雙擊修正已通過審查，等總製作人合併後釋放。
-   給下一位：審查通過後由總製作人實機看三個角色各動作的大小與動作速度。

## 2026-12-06 --- Claude --- 大地圖雙擊進關判定修正（GPT 12/6 修正要求）

-   倉庫：`Starfire-Odyssey-Full-2.12Ver`。GitHub `main` = `0c55220`（未變動）。
-   本地分支：`worldmap_art`。基準 `34b491e`（大地圖美術接入）→ 修改後的 commit 就是包含這份 HANDOFF 的那一個（commit 編號沒辦法寫進自己裡面，請看交付說明）。
    -   候選版本鏈（都還沒上傳、沒合併）：`0c55220` → `a33272a` → `5c10151` 騎士第二版 → `fe20f46` 場景原創化 → `94020cc` 新 logo＋騎士暴怒 → `efc371a` 騎士收尾＋開場動畫 → `34b491e` 大地圖美術 → 本次雙擊修正。
-   改動檔案：`input.js`（只改大地圖點擊判定）、`AIteamDocs/HANDOFF.md`。
-   做了什麼：雙擊紀錄改成「只有真的選中已解鎖關卡才建立 { 關卡、世界、時間、螢幕座標 }」，第二下必須在 0.8 秒內、離第一下的螢幕位置 42px 內、而且那一關仍是目前選中的關卡；任何其他點擊（空白處、未解鎖關卡、按鈕、方向鍵）都會讓紀錄失效。
-   測試：新增 `worldmap_tap_test.py`（實際滑鼠／觸控點擊）18/18；大地圖、啟動、場景等相關舊測試重跑通過。
-   實測：**尚未實機測試**。
-   檔案鎖：`input.js`、`ui_worldmap.js`、`worldmap_art.js` 由 Claude 修改中，等 GPT 審查與總製作人決定；其他檔案無人佔用。
-   給下一位：審查通過後由總製作人實機驗收，再決定是否合併。

---

# （舊）HANDOFF 補寫與狀態修正（2026-12-04，Claude）

**用途**：把漏記的交接紀錄補上，並修正過期的狀態。請把第二節貼到 HackMD 的「交接紀錄」最上面，再依第三節逐條修改舊紀錄。

**資料來源與限制**
-   根據 GitHub `main` 的 git 紀錄與程式差異，由 Claude 靜態分析寫成，**不是原實作者寫的**。「修改者」與「實測結果」我無法得知，標為待填。
-   HackMD 原文我只讀到工具整理的摘要，不是全文。如果某筆在原文其實已經有紀錄，請略過那一筆。
-   12/03 有幾筆 commit 互相覆蓋（例如先刪掉 `LEVEL_FIREBARS` 又加回來），下面寫的是**最後淨結果**，不是逐筆過程。

---

## 一、目前基準

-   **最新 commit：`2e14204`（12/03 23:31，已在 GitHub `main`）**。HANDOFF 原本寫「最新為 `808fbf4`、`2e14204` 未上傳」，已過期。
-   檔案鎖：目前無人佔用。

---

## 二、補寫的交接紀錄（由新到舊，貼到最上面）

### 2026-12-04 --- Claude --- 12/03 版靜態審查與自動化測試（未改程式）

-   基準：`2e14204`
-   改動檔案：無（只做審查與測試）
-   做了什麼：
    -   以載入順序合併全部 20 個 js 檔做靜態掃描：沒有拼錯或未定義的變數、沒有重複宣告。
    -   在無頭瀏覽器實際執行遊戲：1-1～1-4、2-1～2-5、2-1 秘室共 10 個場景，每關讓角色跑跳數秒，**沒有任何執行期錯誤**。
    -   地圖編輯器 V3.6：匯入遊戲的 `world_maps.js`，7 個場景逐一「合併匯出」，再與原檔逐欄比對：**磚塊、敵人、移動平台全部相同**（無損）。編輯器會自動補上起點欄位，實測只影響開場高度，落地位置相同。
    -   實測跳躍：大小隻都約 6 格高、走路跳水平約 6.3 格（無頭瀏覽器量測，實機可能略有差異）。
-   發現的問題（尚未修）：
    1.  **2-1 背景沒跟上新地圖**：2-1 已是 28 列，但 `world2_atmosphere.js` 的金字塔、棕櫚樹、石門底座寫死在 y=520（15 列時代的地面），也沒有跟著垂直鏡頭。實際地面在第 15、25 欄為第 20 列，第 118、126 欄為第 10 列，棕櫚樹會浮空或埋入地下。
    2.  **編輯器跳躍輔助線偏低**：框只畫 4.5 格（大隻）／3.5 格（小隻），實際約 6 格，且大小隻相同。
-   實測：靜態掃描＋無頭瀏覽器自動化測試；**沒有測音效、手機操作、遊玩手感**；測試時直接跳過開場畫面，開場流程未驗證。
-   給下一位：下一個任務是修第 1 項（Claude 實作，GPT 審查）。

### 2026-12-03 --- 修改者待填 --- 星幣跨房間同步、流沙行為調整、2-1 與秘室改用編輯器資料（9 筆 commit）

-   基準：`808fbf4` → 結果：`2e14204`（`23b5cb5`、`2ab928a`、`ebb98c5`、`1da3729`、`c99ea48`、`c529d2b`、`fbd9d86`、`b17cd1f`、`2e14204`）
-   淨改動：6 個檔案，+764／−332 行
-   改動檔案與函式：
    -   `level_tiles.js`
        -   星幣：新增 `getCurrentStarCoinRoomKey`、`countStarCoinsInMapStrings`、`getStageStarCoinLayoutInfo`、`resetRunStarCoinCache`，新增全域 `runCollectedStarCoinIndices`、`_lastScannedRoomKey`；修改 `getCurrentStarCoinStageKey`、`syncStarCoinsFromLevelMap`、`updateAndDrawStarCoins`、`commitStageStarCoins`。主地圖與秘室的星幣編號接續計算，本局在秘室吃到的星幣，回主地圖後仍算已吃。
        -   `checkFlagpole`：世界 2 的紅色秘密終點旗 `H` 現在也能走一般旗桿流程（設定 `isSecretClear`、固定 10000 分、顯示「SECRET GOAL!」）。原本函式前段就有一段專門偵測 `H` 的程式，兩條路徑都會處理 `H`；第二條有 `gameState !== "PLAYING"` 的檢查，靜態看不會重複觸發。
        -   `drawMovingPlatforms`：先畫移動軌道（虛線＋端點），再畫平台；支援 `waypoints` 與垂直範圍 `minY/maxY`。
        -   新增 `drawWorld2SandstoneTile`（世界 2 砂岩磚紋理）；修改 `drawMap`、`drawSecretBgLayer`、`drawSecretWallLayer`。
    -   `sketch.js` `updatePlayerPhysicsAndInput`：
        -   **流沙行為修正（總製作人已確認為刻意修改）**：
            -   原因：舊版只要按住跳躍鍵，每一幀都直接把角色往上搬 12 像素，沒有經過碰撞檢查，電腦版連按空白鍵會變成無限跳躍並穿牆卡住。
            -   現在改由按下跳躍鍵時觸發一次（`triggerJumpAction` 內的流沙「掙扎小跳」），不會再每幀觸發。
            -   下沉速度上限 0.42 → 0.65。
            -   移除「流沙！連跳脫困」提示文字，與特殊流沙統一。
            -   時光沙漏狀態只能站在流沙**最上層表面**，垂直流沙柱與按住 ↓ 時會下沉。
        -   仙人掌柱 `K`：腳底那一格也會判定；受傷後向上彈開，避免無敵結束後卡在刺上連續扣血。
    -   `level_flow.js`：`startLevel`、`exitToWorldMapRestoreEntry` 開頭呼叫 `resetRunStarCoinCache()`；世界 1 讀取 `LEVEL_PLATFORMS` 時補上 `dx: 0` 與 `_heightAdjustedForExpandedMap` 標記。
    -   `maps_world1.js`：`loadLevelMap` 在世界 2 把 `H` 當成旗桿欄；1-4 刪除 2 支與其他火棒重疊的火棒（原本 `cx` 1540 與 4100），只影響火球顆數，不影響遊戲進程（總製作人已確認）。
    -   `ui_hud.js` `drawNSMBHUD`：星幣狀態列改為主地圖＋秘室共用同步顯示。
    -   `world_maps.js`：**2-1 主關卡與 2-1 秘室改由編輯器資料接管**（新增 `__EDITOR_LEVEL_2_1`、`__EDITOR_CUSTOM_SUB_2_1`）。2-1：245×28、起點（第 2 欄、第 17 列）、假牆 193 格、敵人 13、平台 1、檢查點第 122 欄。秘室：135×22、起點（第 4 欄、第 3 列）、敵人 10、平台 0。原本的建關程式碼仍留在檔案裡，但這兩關不會再執行。
-   已上傳 GitHub：是（`2e14204`）
-   實測：待填
-   給下一位：
    -   2-1 與秘室之後**只能用編輯器改**，不要再改 `buildWorld2Level` 裡的舊程式碼（改了也不會生效）。
    -   commit 訊息是 GitHub 自動產生的（例如「Update print statement from 'Hello' to 'Goodbye'」實際是 `level_tiles.js` 改了 600 多行），追查時請以本紀錄為準。

### 2026-11-27～28 --- 修改者待填 --- 秘室專屬檢查點、垂直鏡頭、自訂出生點（7 筆 commit）

-   基準：`787af6a` → 結果：`ba6997a`（`495a024`、`4f5cf38`、`2bf5eba`、`0e33042`、`4eb6b75`、`be9448b`、`ba6997a`）
-   改動檔案與函式：
    -   `level_flow.js`：新增 `enterSubSecret`（進入秘室共用函式，首次進入與重生都用它）、`resetAllCheckpoints`、`getDefaultMapSpawnY`；新增 `window.subSecretCheckpointState`（秘室檢查點與主關卡分開存）；讀取地圖資料的 `spawnCol/spawnRow` 作為出生點；修改 `startLevel`、`exitToWorldMapRestoreEntry`。
    -   `sketch.js`：新增 `updateCameraPosition` 與全域 `cameraY`（**垂直鏡頭**，支援高於 15 列的地圖）；移除 `pipeFadeAlpha`；修改 `draw`、`updatePlayerPhysicsAndInput`。
    -   `level_tiles.js`：修改 `checkEnterPipe`、`checkFlagpole`（碰到秘室的 `R` 寫入秘室檢查點）、`drawPipesOnly`、`drawMap`（城堡材質選擇）。
    -   `ui_worldmap.js` `enterSelectedMapNode`：進入關卡時重設檢查點。
-   對應任務單：《任務單_秘室專屬檢查點》，並完成垂直鏡頭。
-   已上傳 GitHub：是
-   實測：待填（Claude 12/04 自動化測試已涵蓋秘室載入，無錯誤；**秘室內死亡重生沒有測**）

### 2026-11-26 --- 修改者待填 --- 2-1 秘室美術收尾（8 筆 commit）

-   基準：`521773c` → 結果：`787af6a`（`6d40983`、`2567642`、`2bebd48`、`69b66ca`、`04d2c69`、`7c9ecac`、`cdbe70b`、`787af6a`）
-   改動檔案與函式：
    -   `sketch.js`：新增 `applySkyBackground`（天空顏色判斷合併成一個函式，秘室有自己的深色）；修改 `draw`、`drawDeathAnimation`、`updatePlayerPhysicsAndInput`。
    -   `assets.js` `buildTexturePack`：新增世界 2 砂岩城堡材質（`CASTLE_SAND_TOP/WALL/DOOR`）。
    -   `level_tiles.js` `drawMap`：世界 2 城堡改用砂岩材質等。
    -   `world2_atmosphere.js`：背景與秘室美術（+109 行）。
    -   `world2_sandworm.js` `updateSandwormBoss`（+18 行）。
    -   `world_maps.js` `buildWorld2SubSecretMap`：秘室地圖重寫。
-   對應任務單：《任務單_2-1秘室美術收尾》（任務 0 清除殘留平台、任務 1 天空顏色、任務 4 砂岩城堡等）。
-   已上傳 GitHub：是
-   實測：待填

---

## 三、舊紀錄的狀態修正清單

「實際」欄的 commit 是該功能第一次出現在 `main` 的位置（`git log` 查得）。**「已在 main」只代表程式已上傳，不代表已實機測試**，實測欄請總製作人依實際情況填。

| 舊紀錄 | HANDOFF 目前寫 | 實際 |
|---|---|---|
| 版本基準 | 最新 `808fbf4`，`2e14204` 未上傳 | 最新是 `2e14204`，已上傳 |
| 12-01 Gemini 火棒／Boss 筆刷 | 待驗證 1-4 與編輯器匯入匯出 | 已上傳（`5b1b800`～`808fbf4`）。編輯器匯入匯出 Claude 12/04 已驗證世界 2 無損；**1-4 火棒仍待實機**（12/03 刪除的 2 支是重疊火棒，屬正常） |
| 11-30 Gemini 城堡門洞、1-3 平台高度、`LEVEL_PLATFORMS` 雙向讀寫 | 否／未測 | 已上傳（`a3e084e` 11-30、`0e72c90` 11-30、`23b5cb5` 12-03） |
| 11-29 Gemini 星星大金幣 `Z`、未通關回溯、洞窟藍磚 | 否／部分已測 | 已上傳（`ac7b78c` 11-29），12/03 又擴充成跨房間同步 |
| 11-29 Gemini 假牆 `X` 系列、三層密室 | 否／均未測 | 已上傳（`ac7b78c` 11-29 起） |
| 11-25 Gemini 2-1 主關卡、秘室美術、遺漏補齊 | 否／待驗收 | 已上傳（`bba0996`、`521773c` 11-25，`cdbe70b` 11-26）；**2-1 背景已不符合 12/03 的新地圖**（見 12-04 紀錄） |
| 11-24 DeepSeek 死亡與變身動畫補畫單向平台 | 否／未測 | 已上傳（`4a83cd6`） |
| 待辦：編輯器 V3.5 需要遊戲端支援動態高度、垂直鏡頭、`spawnCol`、秘室檢查點 | 待辦 | 遊戲端都已實作（11-27～28） |
| 待辦：用合併覆蓋檔實測 2-1～2-5、秘室、補給室 | 待辦 | Claude 12/04 已做自動化匯入匯出比對（無損）；**仍需實機遊玩** |

---

## 四、之後上傳的建議

-   **commit 訊息請寫一句真正的說明**，例如「修正 2-1 背景高度」，不要用 GitHub 自動產生的訊息。HANDOFF 靠 commit 代號追查，訊息錯了很難找。
-   一次任務盡量一次上傳，或在 HANDOFF 寫清楚「這個任務涵蓋哪幾個 commit」。

## 12/9 深夜 第二批之三：沙蟲看得清楚（batch2d，接在 batch2c 6b85796 後面）
- 起因：總製作人實機錄影「看不出碰撞箱跟弱點在哪、圖也沒接好」。
- world2_sandworm.js（只改畫法＋頭的碰撞半徑，招式／血量／弱點規則不變）：
  - 每張沙蟲圖加深色粗外框（drawSandwormOutlined，第一次用到時做一次快取）。
  - 身體改成沿身體曲線每 50px 放一張（SANDWORM_BODY_STEP），不再每節都畫、轉彎不再疊成一團。
  - 圖縮到貼近碰撞範圍：頭 150→124、身體 84→70、尾 78→70；頭的圖往下對齊碰撞點。
  - 頭的碰撞半徑 30→44（SANDWORM_HEAD_HIT_R），跟頭的圖一樣大（之前看到頭碰到卻沒事／沒碰到卻受傷）。
  - 喘息（WEAK_EXPOSE）時尾巴：橘色光＋黃色光圈＋上方跳動的「▼ 弱點」。
  - getSandwormBackdropDim()：Boss 戰鏡頭拉開時背景壓暗 45%，沙蟲跟背景骨骸分得開。
  - 2-5 中按 H：顯示碰撞範圍（紅＝頭、淡紅＝身體、黃＝尾巴弱點），測試用。
- level_backdrops.js：畫完背景後呼叫 getSandwormBackdropDim() 蓋一層暗色。
- input.js：H 鍵開關碰撞範圍（只在 2-5 遊戲中）。
- 測試：sandworm_test 15/15、backdrop_real_test 12/12；實機：尚未。
- 12/9 深夜 補修（GPT 複審）：BURROW_AMBUSH 的 ERUPT 破土判定半徑由固定 40 改用 SANDWORM_HEAD_HIT_R（44），跟一般頭部碰撞一致。只改這一處。node --check 通過、sandworm_test 15/15；實機：尚未。
