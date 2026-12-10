// =====================================================================
// save_system.js — 3 槽存檔系統（邏輯層）
// ---------------------------------------------------------------------
// 規則（2026-12-04 總製作人確認）：
//   1. 自動存檔：過關後、以及待在大地圖時狀態有變動就存（例如補給屋、切換世界）。
//   2. 關卡進行中不存檔：只存大地圖上的狀態，中途關掉遊戲下次從大地圖重新進關。
//   3. 存的內容：lives、coinCount、score、collectedStarCoins、大地圖節點進度、
//      selectedMapNode、currentWorld、unlockedNewChar、activeCharacterId、
//      powerLevel、powerType、reservedItem、seenPowerups（道具圖鑑看過的紀錄）。
//   4. 大地圖節點只存會變的欄位（unlocked / cleared / isOpen），
//      路線、標題等設定一律以程式碼為準，舊存檔不會覆蓋新設定。
//   5. 開過創作者模式（大地圖按 P 或連點頭像 5 下）後，本次遊戲停止存檔。
//   6. localStorage 不能用或存檔壞掉時，遊戲照常進行，不會當機。
//
// 存檔選擇畫面（SAVE_SELECT）屬於啟動流程（第 3 步）。在那之前固定使用第 1 格。
// 注意：startNewGameInSlot() 回傳字串狀態（"ok"/"readonly"/"unavailable"/"failed"），
//       只有 "ok" 代表舊存檔已確認清除。
// 第 3 步要用到的函式：listSaveSlots()、getSaveSlotSummary()、
// startSessionFromSlot()、startNewGameInSlot()、startNoSaveSession()、deleteSaveSlot()。
// 換槽或開新遊戲時，記憶體中的進度會先清回開機預設，不會混到上一個存檔。
// =====================================================================

const SAVE_FORMAT_VERSION = 1;   // 存檔「內容格式」的版本，寫在每份存檔的 saveVersion 欄位
const SAVE_SLOT_COUNT = 3;
// 儲存鍵名：只用專屬前綴（GitHub Pages 同一個帳號的所有專案共用網域，避免互相覆蓋），
// 刻意不含格式版本。之後升級格式時鍵名不變，舊存檔才找得到、才能交給 SAVE_MIGRATIONS 升級。
// 這個值之後不要再改，改了等於丟掉所有玩家的存檔。
const SAVE_KEY_PREFIX = "starfire_odyssey.save.slot";
const SAVE_GAME_VERSION = "2.2-dev";

const SAVE_VALID_POWER_TYPES = ["none", "mushroom", "fire", "feather", "speed", "cactus", "chrono"];
const SAVE_VALID_RESERVED_ITEMS = ["mushroom", "fire", "feather", "speed", "cactus", "chrono"];
const SAVE_WORLD_MAP_CHECK_INTERVAL = 15; // 大地圖上每 15 幀檢查一次是否需要存檔
const SAVE_CORRUPT_BACKUP_LIMIT = 3;      // 每個槽位保留最近 3 份損壞存檔的備份
const SAVE_MAX_STAR_COINS_PER_STAGE = 64; // 單一關卡星幣陣列長度上限（防止異常資料）

let saveSystemState = {
  currentSlot: 1,            // 目前使用的存檔槽（1～3）
  sessionStarted: false,     // 本次開啟遊戲後是否已決定使用哪個存檔
  disabledReason: null,      // 非 null 時停止存檔，例如 "creator_debug"、"storage_unavailable"
  readOnlySlots: {},         // 存檔格式比本程式新的槽：只讀不寫，避免舊程式蓋掉新存檔
  lastSavedJson: null,       // 上次寫入的進度內容，用來判斷是否有變動
  frameCounter: 0,
  backupSeq: 0,              // 損壞備份鍵的序號，避免同一毫秒產生重複鍵名
  lastError: null
};

// ---------------------------------------------------------------------
// 基本工具
// ---------------------------------------------------------------------
function getSaveSlotKey(slot) {
  return SAVE_KEY_PREFIX + slot;
}

function isValidSaveSlot(slot) {
  return Number.isInteger(slot) && slot >= 1 && slot <= SAVE_SLOT_COUNT;
}

let _saveStorageAvailableCache = null;
function isSaveStorageAvailable() {
  if (_saveStorageAvailableCache !== null) return _saveStorageAvailableCache;
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      _saveStorageAvailableCache = false;
      return false;
    }
    const testKey = SAVE_KEY_PREFIX + "_test";
    window.localStorage.setItem(testKey, "1");
    window.localStorage.removeItem(testKey);
    _saveStorageAvailableCache = true;
  } catch (e) {
    _saveStorageAvailableCache = false;
  }
  return _saveStorageAvailableCache;
}

function saveSystemLog(message, detail) {
  if (typeof console !== "undefined" && console.info) {
    if (detail !== undefined) console.info("[存檔] " + message, detail);
    else console.info("[存檔] " + message);
  }
}

// 讀取槽位原始內容。回傳 { status, data, raw }
//   status: "empty" | "ok" | "corrupt" | "newer" | "unavailable"
function readSaveSlotRaw(slot) {
  if (!isValidSaveSlot(slot)) return { status: "empty", data: null, raw: null };
  if (!isSaveStorageAvailable()) return { status: "unavailable", data: null, raw: null };

  let raw = null;
  try {
    raw = window.localStorage.getItem(getSaveSlotKey(slot));
  } catch (e) {
    return { status: "unavailable", data: null, raw: null };
  }
  if (raw === null || raw === "") return { status: "empty", data: null, raw: null };

  let data = null;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    return { status: "corrupt", data: null, raw };
  }
  if (!data || typeof data !== "object" || Array.isArray(data) || data.game !== "starfire_odyssey") {
    return { status: "corrupt", data: null, raw };
  }
  // 存檔格式版本必須是正整數，"1"、1.5、0、負數都視為損壞
  if (!Number.isInteger(data.saveVersion) || data.saveVersion < 1) {
    return { status: "corrupt", data: null, raw };
  }
  if (data.saveVersion > SAVE_FORMAT_VERSION) {
    return { status: "newer", data, raw };
  }
  let migrated = migrateSaveData(data);
  if (!migrated || !isSaveDataShapeValid(migrated)) {
    // 舊版無法遷移，或遷移後結構不完整：不當成有效存檔
    return { status: "corrupt", data: null, raw };
  }
  return { status: "ok", data: migrated, raw };
}

// 舊格式逐版升級表：SAVE_MIGRATIONS[n] 負責把 vn 轉成 v(n+1)。
// 之後改格式時：把 SAVE_FORMAT_VERSION 加 1，並在這裡加上上一版的轉換函式，不要跳版。
const SAVE_MIGRATIONS = {
  // 範例（v1 → v2）：1: (d) => { d.progress.newField = 預設值; d.saveVersion = 2; return d; }
};

// 回傳升級到目前版本的資料；缺少任何一步遷移時回傳 null
function migrateSaveData(data) {
  let d = data;
  while (d.saveVersion < SAVE_FORMAT_VERSION) {
    let step = SAVE_MIGRATIONS[d.saveVersion];
    if (typeof step !== "function") {
      saveSystemLog(`找不到 v${d.saveVersion} 的存檔遷移，無法讀取。`);
      return null;
    }
    let from = d.saveVersion;
    try {
      d = step(d);
    } catch (e) {
      saveSystemLog(`v${from} 存檔遷移失敗：` + String(e));
      return null;
    }
    if (!d || !Number.isInteger(d.saveVersion) || d.saveVersion !== from + 1) return null;
  }
  return d;
}

// 目前版本的必要結構（本程式寫出的存檔一定具備）：
//   player、progress、progress.nodes 必須是物件；player.lives 必須是數字；
//   progress.currentWorld 必須是數字；progress.selectedMapNode 必須是字串。
// 其他欄位允許缺少或不合法，由 applySaveData() 逐欄檢查並退回預設值。
function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function isSaveDataShapeValid(d) {
  return isPlainObject(d) && d.saveVersion === SAVE_FORMAT_VERSION &&
    isPlainObject(d.player) && typeof d.player.lives === "number" &&
    isPlainObject(d.progress) && isPlainObject(d.progress.nodes) &&
    typeof d.progress.currentWorld === "number" &&
    typeof d.progress.selectedMapNode === "string";
}

// 損壞的存檔不直接刪除：先備份原文，再清空，方便事後查原因。
// 備份鍵名為「槽位鍵.corrupt.時間戳記」，每個槽位只保留最近 SAVE_CORRUPT_BACKUP_LIMIT 份。
// 備份失敗時不清空原存檔，避免資料遺失。
function getCorruptBackupKeys(slot) {
  let prefix = getSaveSlotKey(slot) + ".corrupt.";
  let keys = [];
  for (let i = 0; i < window.localStorage.length; i++) {
    let k = window.localStorage.key(i);
    if (k && k.startsWith(prefix)) keys.push(k);
  }
  return keys.sort(); // 鍵名為「固定長度 ISO 時間戳記.4 位序號」，字串排序即時間先後
}

function backupCorruptSave(slot, raw) {
  try {
    // 時間戳記後加 4 位序號；同一毫秒內多次備份也不會重複，且已存在的鍵不覆蓋
    let stamp = new Date().toISOString();
    let key;
    do {
      saveSystemState.backupSeq = (saveSystemState.backupSeq + 1) % 10000;
      key = getSaveSlotKey(slot) + ".corrupt." + stamp + "." + String(saveSystemState.backupSeq).padStart(4, "0");
    } while (window.localStorage.getItem(key) !== null);
    window.localStorage.setItem(key, raw);
    let backups = getCorruptBackupKeys(slot);
    while (backups.length > SAVE_CORRUPT_BACKUP_LIMIT) {
      window.localStorage.removeItem(backups.shift());
    }
    window.localStorage.removeItem(getSaveSlotKey(slot));
    saveSystemLog(`第 ${slot} 格存檔損壞，已備份（${key}）並清空。`);
    return true;
  } catch (e) {
    saveSystemState.lastError = String(e);
    saveSystemLog(`第 ${slot} 格存檔損壞，但備份失敗，保留原資料不清空：` + String(e));
    return false;
  }
}

// ---------------------------------------------------------------------
// 收集與套用遊戲狀態
// ---------------------------------------------------------------------
function buildSaveProgressSnapshot() {
  let nodes = {};
  if (typeof mapNodesData === "object" && mapNodesData) {
    for (let id of Object.keys(mapNodesData)) {
      let n = mapNodesData[id];
      let entry = { unlocked: Boolean(n.unlocked), cleared: Boolean(n.cleared) };
      if (n.isOpen !== undefined) entry.isOpen = Boolean(n.isOpen);
      nodes[id] = entry;
    }
  }

  let starCoins = {};
  if (typeof collectedStarCoins === "object" && collectedStarCoins) {
    for (let stageKey of Object.keys(collectedStarCoins)) {
      if (Array.isArray(collectedStarCoins[stageKey])) {
        starCoins[stageKey] = collectedStarCoins[stageKey].map(Boolean);
      }
    }
  }

  let seen = {};
  if (typeof seenPowerups === "object" && seenPowerups) {
    for (let k of Object.keys(seenPowerups)) {
      if (seenPowerups[k]) seen[k] = true;
    }
  }

  let shards = {};
  if (typeof knightShardsGot === "object" && knightShardsGot) {
    for (let k of Object.keys(knightShardsGot)) if (knightShardsGot[k]) shards[k] = true;
  }

  return {
    player: {
      lives: lives,
      coinCount: coinCount,
      score: score,
      powerLevel: powerLevel,
      powerType: powerType,
      reservedItem: reservedItem
    },
    progress: {
      currentWorld: currentWorld,
      selectedMapNode: selectedMapNode,
      nodes: nodes,
      collectedStarCoins: starCoins,
      unlockedNewChar: Boolean(unlockedNewChar),
      activeCharacterId: activeCharacterId,
      seenPowerups: seen,
      knightShards: shards
    }
  };
}

// 開機時的預設進度（本檔載入時記下；state.js、ui_worldmap.js 等都已先載入，setup() 不會改動這些值）。
// 用途：換存檔槽或開新遊戲時，先把記憶體中的進度清回預設，避免上一個存檔的進度混進來。
const SAVE_DEFAULT_SNAPSHOT = JSON.parse(JSON.stringify(buildSaveProgressSnapshot()));

function resetProgressToDefaults() {
  const d = SAVE_DEFAULT_SNAPSHOT;
  lives = d.player.lives;
  coinCount = d.player.coinCount;
  score = d.player.score;
  powerLevel = d.player.powerLevel;
  powerType = d.player.powerType;
  reservedItem = d.player.reservedItem;

  for (let id of Object.keys(mapNodesData)) {
    let def = d.progress.nodes[id];
    if (!def) continue;
    mapNodesData[id].unlocked = def.unlocked;
    mapNodesData[id].cleared = def.cleared;
    if (def.isOpen !== undefined) mapNodesData[id].isOpen = def.isOpen;
  }
  collectedStarCoins = JSON.parse(JSON.stringify(d.progress.collectedStarCoins));
  for (let k of Object.keys(seenPowerups)) delete seenPowerups[k];
  for (let k of Object.keys(d.progress.seenPowerups)) seenPowerups[k] = true;
  if (typeof knightShardsGot === "object") { for (let k of Object.keys(knightShardsGot)) delete knightShardsGot[k]; for (let k of Object.keys(d.progress.knightShards || {})) knightShardsGot[k] = true; }
  unlockedNewChar = d.progress.unlockedNewChar;
  activeCharacterId = d.progress.activeCharacterId;
  currentWorld = d.progress.currentWorld;
  selectedMapNode = d.progress.selectedMapNode;

  mapAvatarX = 0;
  mapAvatarY = 0;
  if (typeof levelEntrySnapshot !== "undefined") {
    levelEntrySnapshot = { lives, powerLevel, powerType, reservedItem, coinCount, score };
  }
}

function countSaveSummary(snapshot) {
  let clearedCount = 0;
  for (let id of Object.keys(snapshot.progress.nodes)) {
    let n = snapshot.progress.nodes[id];
    let def = (typeof mapNodesData === "object") ? mapNodesData[id] : null;
    let isStage = def && (def.type === "stage" || def.type === "castle");
    if (isStage && n.cleared) clearedCount++;
  }
  let starCoinCount = 0;
  for (let k of Object.keys(snapshot.progress.collectedStarCoins)) {
    starCoinCount += snapshot.progress.collectedStarCoins[k].filter(Boolean).length;
  }
  return { clearedCount, starCoinCount };
}

function clampInt(v, min, max, fallback) {
  if (typeof v !== "number" || !isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(v)));
}

// 把存檔內容套回遊戲。每個欄位都檢查型別與範圍，不合法的欄位維持目前（預設）值。
function applySaveData(data) {
  const p = (data && data.player) || {};
  const g = (data && data.progress) || {};

  lives = clampInt(p.lives, 1, 99, lives);
  coinCount = clampInt(p.coinCount, 0, 99, coinCount);
  score = clampInt(p.score, 0, 99999999, score);

  let pl = clampInt(p.powerLevel, 1, 3, 1);
  let pt = SAVE_VALID_POWER_TYPES.includes(p.powerType) ? p.powerType : "none";
  if (pl === 1) pt = "none";
  if (pl === 2 && pt === "none") pt = "mushroom";
  if (pl === 3 && (pt === "none" || pt === "mushroom")) { pl = 2; pt = "mushroom"; }
  powerLevel = pl;
  powerType = pt;
  reservedItem = SAVE_VALID_RESERVED_ITEMS.includes(p.reservedItem) ? p.reservedItem : null;

  // 大地圖節點：只套用程式碼中存在的節點、只套用布林欄位
  if (g.nodes && typeof g.nodes === "object" && typeof mapNodesData === "object") {
    for (let id of Object.keys(g.nodes)) {
      let saved = g.nodes[id];
      let node = mapNodesData[id];
      if (!node || !saved || typeof saved !== "object") continue;
      if (typeof saved.unlocked === "boolean") node.unlocked = node.unlocked || saved.unlocked;
      if (typeof saved.cleared === "boolean") node.cleared = node.cleared || saved.cleared;
      if (typeof saved.isOpen === "boolean" && node.isOpen !== undefined) node.isOpen = saved.isOpen;
    }
  }

  // 12/7 新增騎士飛船關（1-5，在 1-2 與 1-3 之間）：舊存檔 1-2 已通關但沒有飛船紀錄 → 飛船停在路上，要打過才通
  if (typeof mapNodesData === "object" && mapNodesData["1-5"] && mapNodesData["1-2"] && mapNodesData["1-2"].cleared && !mapNodesData["1-5"].unlocked) {
    mapNodesData["1-5"].unlocked = true;
  }

  // 星星大金幣：保留每關的收集陣列
  if (g.collectedStarCoins && typeof g.collectedStarCoins === "object") {
    // 只有真正的 true 才算已收集；1、"abc" 等其他值一律視為未收集（寧可少給，不可多給）
    let restored = {};
    for (let stageKey of Object.keys(g.collectedStarCoins)) {
      let arr = g.collectedStarCoins[stageKey];
      if (!Array.isArray(arr) || !/^\d+-\d+$/.test(stageKey)) continue;
      restored[stageKey] = arr.slice(0, SAVE_MAX_STAR_COINS_PER_STAGE).map(v => v === true);
    }
    collectedStarCoins = restored;
  }

  // 騎士的星火大碎片（圖鑑）：只認 true、只認「數字-數字」的關卡代號
  if (g.knightShards && typeof g.knightShards === "object" && typeof knightShardsGot === "object") {
    for (let k of Object.keys(g.knightShards)) if (g.knightShards[k] === true && /^\d+-\d+$/.test(k)) knightShardsGot[k] = true;
  }

  if (g.seenPowerups && typeof g.seenPowerups === "object" && typeof seenPowerups === "object") {
    for (let k of Object.keys(g.seenPowerups)) {
      if (g.seenPowerups[k] === true) seenPowerups[k] = true;
    }
  }

  unlockedNewChar = (g.unlockedNewChar === true);
  activeCharacterId = (unlockedNewChar && g.activeCharacterId === 1) ? 1 : 0;

  // 世界與游標位置：節點必須存在、屬於該世界且已解鎖，否則退回該世界第一個已解鎖節點
  let world = (g.currentWorld === 2) ? 2 : 1;
  let sel = (typeof g.selectedMapNode === "string") ? g.selectedMapNode : null;
  let selNode = sel ? mapNodesData[sel] : null;
  if (!selNode || selNode.world !== world || !selNode.unlocked) {
    sel = null;
    for (let id of Object.keys(mapNodesData)) {
      let n = mapNodesData[id];
      if (n.world === world && n.unlocked) { sel = id; break; }
    }
    if (!sel) { world = 1; sel = "1-1"; }
  }
  currentWorld = world;
  selectedMapNode = sel;

  // 讓大地圖頭像直接出現在讀回的節點上（drawWorldMap 遇到 0,0 會自動對齊）
  mapAvatarX = 0;
  mapAvatarY = 0;

  // 進入關卡、退出關卡時使用的「進關快照」也同步成讀回的狀態
  if (typeof levelEntrySnapshot !== "undefined") {
    levelEntrySnapshot = { lives, powerLevel, powerType, reservedItem, coinCount, score };
  }
}

// ---------------------------------------------------------------------
// 對外函式：讀、寫、刪、列表
// ---------------------------------------------------------------------
function canWriteSaveSlot(slot) {
  if (!isValidSaveSlot(slot)) return false;
  if (saveSystemState.disabledReason) return false;
  if (saveSystemState.readOnlySlots[slot]) return false;
  if (!isSaveStorageAvailable()) return false;
  return true;
}

// 寫入指定槽位。回傳 true 表示有寫入。
function saveGameToSlot(slot, reason = "manual") {
  if (!canWriteSaveSlot(slot)) return false;
  let snapshot = buildSaveProgressSnapshot();
  let json = JSON.stringify(snapshot);
  let data = {
    game: "starfire_odyssey",
    saveVersion: SAVE_FORMAT_VERSION,
    gameVersion: SAVE_GAME_VERSION,
    slot: slot,
    savedAt: new Date().toISOString(),
    reason: reason,
    summary: countSaveSummary(snapshot),
    player: snapshot.player,
    progress: snapshot.progress
  };
  try {
    window.localStorage.setItem(getSaveSlotKey(slot), JSON.stringify(data));
    saveSystemState.lastSavedJson = json;
    saveSystemState.lastError = null;
    return true;
  } catch (e) {
    // 例如儲存空間已滿、隱私模式：記錄錯誤，遊戲照常進行
    saveSystemState.lastError = String(e);
    saveSystemLog("寫入失敗：" + saveSystemState.lastError);
    return false;
  }
}

// 讀取指定槽位並套用到遊戲。回傳 "loaded" | "empty" | "corrupt" | "newer" | "unavailable"
function loadGameFromSlot(slot) {
  let result = readSaveSlotRaw(slot);
  if (result.status === "corrupt") {
    // 備份失敗時保留原資料，並把這格設為唯讀，避免之後的自動存檔把它蓋掉
    if (!backupCorruptSave(slot, result.raw)) saveSystemState.readOnlySlots[slot] = true;
    return "corrupt";
  }
  if (result.status === "newer") {
    saveSystemState.readOnlySlots[slot] = true;
    saveSystemLog(`第 ${slot} 格是較新版本的存檔，這個版本只讀不寫。`);
    return "newer";
  }
  if (result.status !== "ok") return result.status;

  applySaveData(result.data);
  saveSystemState.lastSavedJson = JSON.stringify(buildSaveProgressSnapshot());
  return "loaded";
}

// 刪除指定槽位，並在刪除後重新讀取確認結果。回傳：
//   "deleted"      確認該槽沒有資料（包括原本就是空的，或 removeItem 報錯但資料其實已不在）
//   "still_present" 確認舊資料仍然完整存在（刪除沒有生效）
//   "unverified"   刪除後無法讀取確認（getItem 丟出例外）：舊資料可能已刪除、也可能還在。
//                  這時一律把該槽設為唯讀（本次遊戲不再寫入），所有呼叫入口都受這層保護。
//   "invalid"      槽位不合法或瀏覽器不允許儲存，沒有做任何事
function deleteSaveSlotDetailed(slot) {
  if (!isValidSaveSlot(slot) || !isSaveStorageAvailable()) return "invalid";
  let key = getSaveSlotKey(slot);
  try {
    window.localStorage.removeItem(key);
  } catch (e) {
    // 先不下結論：removeItem 報錯不代表資料一定還在，下面重新讀取確認
    saveSystemState.lastError = String(e);
  }
  let remaining;
  try {
    remaining = window.localStorage.getItem(key);
  } catch (e) {
    saveSystemState.lastError = "刪除後無法確認：" + String(e);
    // 狀態不明的槽位不可再寫入，否則大地圖自動存檔可能覆蓋無法確認的資料
    saveSystemState.readOnlySlots[slot] = true;
    return "unverified";
  }
  if (remaining !== null) {
    saveSystemState.lastError = `第 ${slot} 格刪除後仍有資料`;
    return "still_present";
  }
  delete saveSystemState.readOnlySlots[slot];
  if (slot === saveSystemState.currentSlot) saveSystemState.lastSavedJson = null;
  return "deleted";
}

// 刪除指定槽位。回傳 true 代表刪除後已確認該槽位沒有資料（包括原本就是空的）。
// 回傳 false 且刪除後無法確認時，該槽已被設為唯讀（見 deleteSaveSlotDetailed）。
function deleteSaveSlot(slot) {
  return deleteSaveSlotDetailed(slot) === "deleted";
}

// 存檔選擇畫面用的摘要（不會改動遊戲狀態）
function getSaveSlotSummary(slot) {
  let result = readSaveSlotRaw(slot);
  let summary = { slot, status: result.status, exists: false };
  if (result.status === "ok" || result.status === "newer") {
    let d = result.data;
    summary.exists = true;
    summary.savedAt = d.savedAt || null;
    summary.gameVersion = d.gameVersion || null;
    summary.currentWorld = d.progress ? d.progress.currentWorld : null;
    summary.selectedMapNode = d.progress ? d.progress.selectedMapNode : null;
    summary.lives = d.player ? d.player.lives : null;
    summary.score = d.player ? d.player.score : null;
    summary.clearedCount = d.summary ? d.summary.clearedCount : null;
    summary.starCoinCount = d.summary ? d.summary.starCoinCount : null;
  }
  return summary;
}

function listSaveSlots() {
  let list = [];
  for (let s = 1; s <= SAVE_SLOT_COUNT; s++) list.push(getSaveSlotSummary(s));
  return list;
}

// ---------------------------------------------------------------------
// 遊戲流程掛載點
// ---------------------------------------------------------------------

// 進入「無存檔遊玩」模式：進度清回開機預設，以全新進度開始，本次不讀也不寫任何存檔。
// 由 startSessionFromSlot()／startNewGameInSlot() 在無法使用儲存空間時自動呼叫；
// 第 3 步也可以直接呼叫（例如「不存檔直接玩」），呼叫前不需要自己重設進度。
function startNoSaveSession(reason = "storage_unavailable") {
  resetProgressToDefaults();
  saveSystemState.sessionStarted = true;
  saveSystemState.currentSlot = null;
  saveSystemState.lastSavedJson = null;
  if (!saveSystemState.disabledReason) saveSystemState.disabledReason = reason;
  saveSystemLog("無存檔遊玩模式（原因：" + saveSystemState.disabledReason + "），本次進度不會保留。");
}

// 選定存檔槽並讀取（第 3 步的存檔選擇畫面呼叫這個）。
// 讀取前會先把記憶體中的進度清回開機預設，所以換槽不會混到上一個存檔的進度。
// 回傳："loaded" | "empty" | "corrupt" | "newer"
//       | "unavailable"（瀏覽器不允許儲存，已自動進入無存檔遊玩模式，介面只需提示後繼續）
function startSessionFromSlot(slot) {
  if (!isValidSaveSlot(slot)) slot = 1;
  resetProgressToDefaults();
  if (!isSaveStorageAvailable()) {
    startNoSaveSession("storage_unavailable");
    return "unavailable";
  }
  saveSystemState.currentSlot = slot;
  saveSystemState.sessionStarted = true;
  saveSystemState.lastSavedJson = null;
  let result = loadGameFromSlot(slot);
  if (result === "unavailable") {
    // 儲存空間的開機檢查通過，但真正讀取時才失敗（例如 getItem 丟出例外）：
    // 一樣正式切換成無存檔模式，不保留這個槽位，避免之後嘗試寫入
    startNoSaveSession("storage_unavailable");
  }
  return result;
}

// 在指定槽位開新遊戲（第 3 步「新遊戲」或「覆蓋存檔」時呼叫，會刪除該槽舊資料）。
// 回傳與後續處理：
//   "ok"          舊存檔已確認清除（或原本就是空的），進度已重設為開機預設，新遊戲開始。
//   "unavailable" 無法使用儲存空間（開機檢查失敗，或刪除前讀取就失敗）：沒有刪除任何資料，
//                 進度已重設為開機預設並進入無存檔遊玩模式。介面提示「這個瀏覽器無法存檔，
//                 進度不會保留」後直接進遊戲即可。
//   "uncertain"   已送出刪除，但刪除後無法讀取確認：舊存檔可能已刪除、也可能還在。
//                 為了不在狀態不明時覆蓋任何資料，已進入無存檔遊玩模式，並把這格設為唯讀。
//                 介面必須提示「無法確認這格的存檔狀態，本次不會存檔」。
//   "readonly"    該槽是較新版本的存檔，不允許覆蓋。沒有刪除任何資料，介面應請玩家選別格。
//   "failed"      刪除沒有生效，且已重新讀取確認舊存檔仍完整存在。沒有改變任何資料與遊戲狀態，
//                 介面必須提示，不可當成成功。（槽位不合法時也回傳 "failed"，同樣沒有任何改變）
function startNewGameInSlot(slot) {
  if (!isValidSaveSlot(slot)) return "failed";
  if (!isSaveStorageAvailable()) {
    startNoSaveSession("storage_unavailable"); // 會先清回預設進度
    return "unavailable";
  }
  if (saveSystemState.readOnlySlots[slot]) return "readonly";

  let peek = readSaveSlotRaw(slot);
  if (peek.status === "unavailable") {
    // 開機檢查通過，但刪除前的讀取就失敗：不刪除任何資料，直接進入無存檔模式
    startNoSaveSession("storage_unavailable");
    return "unavailable";
  }
  if (peek.status === "newer") {
    saveSystemState.readOnlySlots[slot] = true;
    return "readonly";
  }

  let del = deleteSaveSlotDetailed(slot);
  if (del === "still_present" || del === "invalid") return "failed";
  if (del === "unverified") {
    // deleteSaveSlotDetailed() 已把這格設為唯讀；這裡再進入無存檔模式，本次不寫入任何槽位
    startNoSaveSession("storage_unverified"); // 會先清回預設進度
    return "uncertain";
  }

  resetProgressToDefaults();
  saveSystemState.currentSlot = slot;
  saveSystemState.sessionStarted = true;
  saveSystemState.lastSavedJson = null;
  return "ok";
}

// 由 drawWorldMap() 每幀呼叫：
//   第一次進大地圖時，若尚未選定存檔（第 3 步前），自動使用第 1 格並讀取。
//   之後每隔幾幀比對狀態，有變動才寫入。
function saveSystemWorldMapFrame() {
  if (!saveSystemState.sessionStarted) {
    startSessionFromSlot(saveSystemState.currentSlot);
  }
  saveSystemState.frameCounter++;
  if (saveSystemState.frameCounter % SAVE_WORLD_MAP_CHECK_INTERVAL !== 0) return;
  // 1-4 → 世界 2 的過場動畫期間，世界與游標會暫時變動，等動畫結束再存
  if (typeof worldTransition !== "undefined" && worldTransition.active) return;
  if (!canWriteSaveSlot(saveSystemState.currentSlot)) return;

  let json = JSON.stringify(buildSaveProgressSnapshot());
  if (json !== saveSystemState.lastSavedJson) {
    saveGameToSlot(saveSystemState.currentSlot, "world_map");
  }
}

// 由過關提交點（sketch.js，WALK_TO_CASTLE 結束後）呼叫。
// 2-5 通關後進入全破畫面、不會回大地圖，所以過關時一定要明確存一次。
function saveSystemOnLevelCleared(stageId) {
  if (!saveSystemState.sessionStarted) return;
  saveGameToSlot(saveSystemState.currentSlot, "clear:" + stageId);
}

// 由 activateCreatorDebugMode() 呼叫：本次遊戲停止存檔，避免測試用進度寫進玩家存檔
function saveSystemDisableForSession(reason) {
  if (saveSystemState.disabledReason) return;
  saveSystemState.disabledReason = reason || "disabled";
  saveSystemLog("本次遊戲已停止存檔（原因：" + saveSystemState.disabledReason + "）。重新整理頁面後恢復。");
}
