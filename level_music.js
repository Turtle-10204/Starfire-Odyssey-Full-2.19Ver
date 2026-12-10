// =====================================================================
// level_music.js — 關卡配樂（8-bit 合成；放了音樂檔就改播檔案）
// ---------------------------------------------------------------------
// 12/9 總製作人：「根據關卡名稱跟關卡配置生成合適的音樂」。取代 audio.js 原本單音的 updateBGM。
// 每首曲子、什麼時候播（getLevelMusicName）：
//   map1 / map2      世界 1、世界 2 大地圖
//   l11  1-1 草原起點（1-2 洞穴外的開頭也用這首）  l12  1-2 地下洞穴
//   airship 黑曜石騎士的飛船   knight 黑曜石騎士戰（任何關卡的騎士房間，門一關就換）
//   l13  1-3 黃昏浮島   l14  1-4 星蝕先鋒要塞   boss1 要塞魔王戰（走近魔王時換）
//   l21  2-1 黃沙綠洲   secret 2-1 地下秘室（20 秒）   l22  2-2 無盡流沙海   l23  2-3 太陽神殿
//   l24  2-4 幽暗古礦坑   l25  2-5 沙暴巨蟲巢穴   boss2 沙暴巨蟲戰（巨蟲醒來時換）
//   star 無敵星星（優先於其他）
//   title 標題畫面、選操作方式、存檔選擇、全破畫面
//   短樂句（播一次，LEVEL_JINGLES）：clear 過關（碰到旗子、打倒魔王）、death 死掉、gameover Game Over
//   短樂句播放時關卡配樂暫停，播完再從頭開始；序章（有自己的配樂）、過關走路、魔王倒下的過場 → 不放
// 換檔：把 mp3 放到 music/<名稱>.mp3（例如 music/l11.mp3），再把名稱加進下面的 LEVEL_MUSIC_FILES，那一首就改播檔案（循環）；
//   沒列的就播合成的版本。（用清單而不是自動偵測：沒放檔案的曲子不會去要檔案，console 不會出現一堆 404）
// 掛載：sketch.js 的 draw() 每幀呼叫 updateLevelMusic()；audio.js 的 updateBGM() 在這個檔案存在時直接 return。
// 引擎跟序章配樂同一套（每步八分音符，0.25 秒預先排程），共用 prologue_music.js 的 midiFreq／prologueTone／prologueKick。
// =====================================================================

const LEVEL_MUSIC_VOL = 0.13;   // 各曲 vol 已照實際響度平衡過（12/9 用 OfflineAudioContext 量 RMS）
const LEVEL_MUSIC_FOLDER = "music";
const LEVEL_MUSIC_FILES = [];   // 有放 mp3 的曲子名稱，例如 ["l11", "boss1"]

// 譜：每一步是一個八分音符；-1 代表延長上一個音、0 代表休止
//   chord 和弦墊音、bass 低音、mel 旋律；
//   選項：melWave／bassWave／padWave（波形）、arp（和弦琶音）、echo（旋律回音，洞穴感）、bell（旋律高八度鈴聲）、
//         pluck（旋律短促像撥弦）、wind（每小節一陣風聲）、drip（偶爾的水滴聲）、
//         drums：kick／snare（第幾步打）、hat（true＝每步，或陣列）、tabla（手鼓音色）
const LEVEL_TRACKS = {
  // 1-1 草原起點
  l11: {  bpm: 150, steps: 8, melWave: "square", bassWave: "triangle", vol: 0.72, drums: { kick: [0, 4], snare: [2, 6], hat: true } , bars: [
    { chord: [60, 64, 67], bass: [48, 0, 48, 43, 48, 0, 43, 0], mel: [76, 0, 79, 0, 84, -1, 83, 81] },
    { chord: [55, 59, 62], bass: [43, 0, 43, 50, 43, 0, 50, 0], mel: [79, -1, -1, 0, 74, 0, 79, 77] },
    { chord: [57, 60, 64], bass: [45, 0, 45, 52, 45, 0, 52, 0], mel: [76, 0, 81, 0, 84, -1, 83, 81] },
    { chord: [65, 69, 72], bass: [41, 0, 41, 48, 41, 0, 48, 0], mel: [81, -1, 79, 77, 76, -1, 74, 0] },
    { chord: [60, 64, 67], bass: [48, 0, 48, 43, 48, 0, 43, 0], mel: [76, 0, 79, 0, 84, 0, 88, -1] },
    { chord: [55, 59, 62], bass: [43, 0, 43, 50, 43, 0, 50, 0], mel: [86, -1, 83, 0, 79, 0, 81, 83] },
    { chord: [65, 69, 72], bass: [41, 0, 41, 48, 41, 0, 48, 0], mel: [84, -1, 81, 0, 77, 0, 81, 79] },
    { chord: [55, 59, 62], bass: [43, 0, 43, 0, 47, 0, 50, 0], mel: [79, -1, -1, -1, 74, 0, 0, 0] }
  ] },
  // 1-2 地下洞穴
  l12: {  bpm: 132, steps: 8, melWave: "triangle", bassWave: "square", vol: 0.72, echo: true, drums: { kick: [0], snare: [4], hat: [2, 6] } , bars: [
    { chord: [62, 65, 69], bass: [38, 50, 38, 50, 38, 50, 38, 50], mel: [74, 0, 0, 77, 0, 81, 0, 0] },
    { chord: [64, 67, 71], bass: [40, 52, 40, 52, 40, 52, 40, 52], mel: [79, 0, 0, 76, 0, 71, 0, 0] },
    { chord: [62, 65, 69], bass: [38, 50, 38, 50, 38, 50, 38, 50], mel: [81, 0, 0, 79, 0, 77, 0, 76] },
    { chord: [64, 67, 71], bass: [40, 52, 40, 52, 40, 52, 40, 52], mel: [74, -1, -1, -1, 0, 0, 0, 0] },
    { chord: [60, 64, 67], bass: [36, 48, 36, 48, 36, 48, 36, 48], mel: [76, 0, 79, 0, 84, 0, 83, 0] },
    { chord: [57, 60, 64], bass: [33, 45, 33, 45, 33, 45, 33, 45], mel: [81, -1, -1, 0, 79, 0, 76, 0] },
    { chord: [58, 62, 65], bass: [34, 46, 34, 46, 34, 46, 34, 46], mel: [77, 0, 74, 0, 77, 0, 79, 0] },
    { chord: [57, 61, 64], bass: [33, 45, 33, 45, 33, 45, 33, 45], mel: [81, -1, -1, -1, 76, 0, 73, 0] }
  ] },
  // 黑曜石騎士的飛船
  airship: {  bpm: 138, steps: 8, melWave: "square", bassWave: "sawtooth", vol: 0.97, drums: { kick: [0, 4], snare: [2, 6, 7], hat: true } , bars: [
    { chord: [62, 65, 69], bass: [38, 0, 45, 0, 38, 0, 45, 0], mel: [74, 0, 74, 74, 77, 0, 81, 0] },
    { chord: [58, 62, 65], bass: [34, 0, 41, 0, 34, 0, 41, 0], mel: [82, -1, 81, 0, 79, 0, 77, 0] },
    { chord: [60, 64, 67], bass: [36, 0, 43, 0, 36, 0, 43, 0], mel: [76, 0, 79, 0, 84, -1, 82, 81] },
    { chord: [62, 65, 69], bass: [38, 0, 45, 0, 38, 0, 45, 0], mel: [81, -1, -1, 0, 77, 0, 74, 0] },
    { chord: [62, 65, 69], bass: [38, 0, 45, 0, 38, 0, 45, 0], mel: [86, 0, 84, 0, 81, 0, 77, 0] },
    { chord: [55, 58, 62], bass: [31, 0, 38, 0, 31, 0, 38, 0], mel: [79, 0, 82, 0, 86, -1, 84, 82] },
    { chord: [57, 61, 64], bass: [33, 0, 40, 0, 33, 0, 40, 0], mel: [81, 0, 76, 0, 73, 0, 76, 0] },
    { chord: [57, 61, 64], bass: [33, 0, 40, 0, 33, 33, 33, 33], mel: [81, -1, -1, -1, 69, 69, 69, 69] }
  ] },
  // 黑曜石騎士戰
  knight: {  bpm: 168, steps: 8, melWave: "square", bassWave: "sawtooth", vol: 0.89, drums: { kick: [0, 3, 4], snare: [2, 6], hat: true } , bars: [
    { chord: [64, 67, 71], bass: [40, 40, 52, 40, 40, 52, 40, 52], mel: [76, 0, 83, 0, 88, -1, 86, 83] },
    { chord: [60, 64, 67], bass: [36, 36, 48, 36, 36, 48, 36, 48], mel: [84, -1, 79, 0, 76, 0, 79, 0] },
    { chord: [62, 66, 69], bass: [38, 38, 50, 38, 38, 50, 38, 50], mel: [78, 0, 81, 0, 86, -1, 84, 81] },
    { chord: [59, 63, 66], bass: [35, 35, 47, 35, 35, 47, 35, 47], mel: [83, -1, -1, 0, 75, 0, 78, 0] },
    { chord: [64, 67, 71], bass: [40, 40, 52, 40, 40, 52, 40, 52], mel: [79, 0, 76, 0, 83, 0, 79, 0] },
    { chord: [60, 64, 67], bass: [36, 36, 48, 36, 36, 48, 36, 48], mel: [84, 0, 83, 0, 81, 0, 79, 0] },
    { chord: [57, 60, 64], bass: [33, 33, 45, 33, 33, 45, 33, 45], mel: [81, 0, 84, 0, 88, -1, 86, 84] },
    { chord: [59, 63, 66], bass: [35, 35, 47, 35, 35, 47, 35, 47], mel: [83, -1, -1, -1, 71, 0, 75, 78] }
  ] },
  // 1-3 黃昏浮島
  l13: {  bpm: 100, steps: 6, melWave: "triangle", bassWave: "sine", vol: 0.46, arp: true, drums: { hat: [2, 4] } , bars: [
    { chord: [65, 69, 72], bass: [41, -1, -1, 48, -1, -1], mel: [81, -1, 84, -1, 89, -1] },
    { chord: [67, 71, 74], bass: [43, -1, -1, 50, -1, -1], mel: [88, -1, 86, -1, 83, -1] },
    { chord: [57, 60, 64], bass: [45, -1, -1, 52, -1, -1], mel: [84, -1, -1, -1, 81, -1] },
    { chord: [62, 65, 69], bass: [38, -1, -1, 45, -1, -1], mel: [77, -1, -1, -1, -1, -1] },
    { chord: [58, 62, 65], bass: [34, -1, -1, 41, -1, -1], mel: [86, -1, 84, -1, 82, -1] },
    { chord: [60, 64, 67], bass: [36, -1, -1, 43, -1, -1], mel: [81, -1, 79, -1, 76, -1] },
    { chord: [65, 69, 72], bass: [41, -1, -1, 48, -1, -1], mel: [77, -1, 81, -1, 84, -1] },
    { chord: [60, 64, 67], bass: [36, -1, -1, 40, -1, 43], mel: [79, -1, -1, -1, -1, -1] }
  ] },
  // 1-4 星蝕先鋒要塞
  l14: {  bpm: 120, steps: 8, melWave: "square", bassWave: "sawtooth", padWave: "square", vol: 1.17, drums: { kick: [0, 4], snare: [6] } , bars: [
    { chord: [60, 63, 67], bass: [36, 0, 36, 0, 36, 0, 36, 0], mel: [72, 0, 75, 0, 78, -1, 79, 0] },
    { chord: [56, 60, 63], bass: [32, 0, 32, 0, 32, 0, 32, 0], mel: [80, -1, 79, 0, 78, 0, 75, 0] },
    { chord: [60, 63, 67], bass: [36, 0, 36, 0, 36, 0, 36, 0], mel: [72, 0, 75, 0, 78, 0, 79, 0] },
    { chord: [55, 59, 65], bass: [31, 0, 31, 0, 31, 0, 31, 0], mel: [71, -1, -1, -1, 74, 0, 77, 0] },
    { chord: [60, 63, 67], bass: [36, 0, 36, 0, 36, 0, 36, 0], mel: [79, 0, 80, 0, 79, 0, 78, 0] },
    { chord: [61, 65, 68], bass: [37, 0, 37, 0, 37, 0, 37, 0], mel: [77, -1, -1, 0, 73, 0, 72, 0] },
    { chord: [56, 60, 63], bass: [32, 0, 32, 0, 32, 0, 32, 0], mel: [75, 0, 77, 0, 78, 0, 79, 0] },
    { chord: [55, 59, 65], bass: [31, 0, 31, 0, 31, 0, 31, 0], mel: [79, -1, -1, -1, 71, 0, 0, 0] }
  ] },
  // 1-4 要塞魔王戰
  boss1: {  bpm: 176, steps: 8, melWave: "square", bassWave: "sawtooth", vol: 0.87, drums: { kick: [0, 2, 4, 6], snare: [2, 6], hat: true } , bars: [
    { chord: [60, 63, 67], bass: [36, 48, 36, 48, 36, 48, 36, 48], mel: [84, 0, 79, 0, 87, 0, 86, 84] },
    { chord: [60, 63, 67], bass: [36, 48, 36, 48, 36, 48, 36, 48], mel: [83, 0, 79, 0, 80, -1, 79, 0] },
    { chord: [56, 60, 63], bass: [32, 44, 32, 44, 32, 44, 32, 44], mel: [80, 0, 84, 0, 87, -1, 86, 84] },
    { chord: [55, 59, 62], bass: [31, 43, 31, 43, 31, 43, 31, 43], mel: [83, -1, -1, 0, 79, 0, 83, 0] },
    { chord: [65, 68, 72], bass: [29, 41, 29, 41, 29, 41, 29, 41], mel: [77, 0, 80, 0, 84, 0, 80, 0] },
    { chord: [60, 63, 67], bass: [36, 48, 36, 48, 36, 48, 36, 48], mel: [79, 0, 75, 0, 72, 0, 75, 0] },
    { chord: [61, 65, 68], bass: [37, 49, 37, 49, 37, 49, 37, 49], mel: [85, 0, 84, 0, 80, 0, 77, 0] },
    { chord: [55, 59, 62], bass: [31, 43, 31, 43, 31, 43, 31, 43], mel: [79, -1, 83, -1, 86, -1, 89, -1] }
  ] },
  // 世界 1 大地圖
  map1: {  bpm: 112, steps: 8, melWave: "triangle", bassWave: "triangle", vol: 0.71, drums: { kick: [0, 4], hat: [2, 6] } , bars: [
    { chord: [55, 59, 62], bass: [43, 0, 50, 0, 43, 0, 50, 0], mel: [71, 0, 74, 0, 79, 0, 78, 0] },
    { chord: [60, 64, 67], bass: [48, 0, 43, 0, 48, 0, 43, 0], mel: [76, -1, -1, 0, 72, 0, 76, 0] },
    { chord: [62, 66, 69], bass: [50, 0, 45, 0, 50, 0, 45, 0], mel: [78, 0, 81, 0, 86, -1, 84, 0] },
    { chord: [55, 59, 62], bass: [43, 0, 50, 0, 43, 0, 50, 0], mel: [83, -1, -1, -1, 0, 0, 0, 0] },
    { chord: [64, 67, 71], bass: [40, 0, 47, 0, 40, 0, 47, 0], mel: [79, 0, 83, 0, 88, 0, 86, 0] },
    { chord: [60, 64, 67], bass: [48, 0, 43, 0, 48, 0, 43, 0], mel: [84, 0, 83, 0, 81, 0, 79, 0] },
    { chord: [57, 60, 64], bass: [45, 0, 52, 0, 45, 0, 52, 0], mel: [81, 0, 84, 0, 83, 0, 81, 0] },
    { chord: [62, 66, 69], bass: [50, 0, 45, 0, 50, 0, 42, 0], mel: [74, -1, -1, -1, 78, 0, 81, 0] }
  ] },
  // 世界 2 大地圖
  map2: {  bpm: 104, steps: 8, melWave: "triangle", bassWave: "triangle", vol: 0.69, drums: { kick: [0, 3], snare: [4], hat: [2, 6, 7], tabla: true } , bars: [
    { chord: [62, 66, 69], bass: [38, 0, 45, 0, 38, 0, 45, 0], mel: [74, 0, 75, 0, 78, -1, 79, 0] },
    { chord: [62, 66, 69], bass: [38, 0, 45, 0, 38, 0, 45, 0], mel: [81, -1, 79, 78, 75, -1, 74, 0] },
    { chord: [55, 58, 62], bass: [43, 0, 50, 0, 43, 0, 50, 0], mel: [79, 0, 81, 0, 82, -1, 81, 79] },
    { chord: [62, 66, 69], bass: [38, 0, 45, 0, 38, 0, 45, 0], mel: [78, -1, -1, -1, 0, 0, 0, 0] },
    { chord: [60, 63, 67], bass: [36, 0, 43, 0, 36, 0, 43, 0], mel: [84, 0, 82, 0, 81, 0, 79, 0] },
    { chord: [62, 66, 69], bass: [38, 0, 45, 0, 38, 0, 45, 0], mel: [81, 0, 78, 0, 75, 0, 74, 0] },
    { chord: [55, 58, 62], bass: [43, 0, 50, 0, 43, 0, 50, 0], mel: [82, -1, 81, 0, 79, 0, 78, 0] },
    { chord: [62, 66, 69], bass: [38, 0, 45, 0, 38, 0, 45, 0], mel: [74, -1, -1, -1, 0, 0, 0, 0] }
  ] },
  // 2-1 黃沙綠洲
  l21: {  bpm: 120, steps: 8, melWave: "triangle", bassWave: "sine", vol: 0.7, pluck: true, drums: { kick: [0, 3], snare: [4], hat: [2, 6], tabla: true } , bars: [
    { chord: [62, 66, 69], bass: [38, 0, 0, 38, 45, 0, 0, 0], mel: [69, 0, 74, 0, 75, 0, 78, 0] },
    { chord: [62, 66, 69], bass: [38, 0, 0, 38, 45, 0, 0, 0], mel: [79, 0, 78, 0, 75, 0, 74, 0] },
    { chord: [60, 63, 67], bass: [36, 0, 0, 36, 43, 0, 0, 0], mel: [75, 0, 79, 0, 84, -1, 82, 0] },
    { chord: [62, 66, 69], bass: [38, 0, 0, 38, 45, 0, 0, 0], mel: [81, -1, -1, -1, 78, -1, -1, -1] },
    { chord: [55, 58, 62], bass: [31, 0, 0, 31, 38, 0, 0, 0], mel: [82, 0, 81, 0, 79, 0, 81, 0] },
    { chord: [62, 66, 69], bass: [38, 0, 0, 38, 45, 0, 0, 0], mel: [78, -1, 75, 0, 74, 0, 75, 0] },
    { chord: [60, 63, 67], bass: [36, 0, 0, 36, 43, 0, 0, 0], mel: [79, 0, 75, 0, 72, 0, 75, 0] },
    { chord: [62, 66, 69], bass: [38, 0, 0, 38, 45, 0, 0, 0], mel: [74, -1, -1, -1, 0, 0, 69, 0] }
  ] },
  // 2-1 地下秘室（20 秒）
  secret: {  bpm: 180, steps: 8, melWave: "square", bassWave: "triangle", vol: 0.73, drums: { kick: [0, 4], hat: true } , bars: [
    { chord: [57, 61, 64], bass: [45, 0, 45, 0, 45, 0, 45, 0], mel: [81, 85, 88, 93, 88, 85, 81, 76] },
    { chord: [66, 69, 73], bass: [42, 0, 42, 0, 42, 0, 42, 0], mel: [78, 81, 85, 90, 85, 81, 78, 73] },
    { chord: [62, 66, 69], bass: [38, 0, 38, 0, 38, 0, 38, 0], mel: [74, 78, 81, 86, 81, 78, 74, 69] },
    { chord: [64, 68, 71], bass: [40, 0, 40, 0, 40, 0, 40, 0], mel: [76, 80, 83, 88, 83, 80, 76, 71] }
  ] },
  // 2-2 無盡流沙海
  l22: {  bpm: 144, steps: 8, melWave: "square", bassWave: "sawtooth", vol: 0.91, wind: true, drums: { kick: [0, 3, 4], snare: [2, 6], hat: true } , bars: [
    { chord: [57, 61, 64], bass: [33, 33, 45, 33, 33, 45, 33, 45], mel: [81, 0, 82, 0, 85, -1, 82, 81] },
    { chord: [57, 61, 64], bass: [33, 33, 45, 33, 33, 45, 33, 45], mel: [79, 0, 77, 0, 76, -1, -1, 0] },
    { chord: [62, 65, 69], bass: [38, 38, 50, 38, 38, 50, 38, 50], mel: [77, 0, 79, 0, 81, 0, 82, 0] },
    { chord: [57, 61, 64], bass: [33, 33, 45, 33, 33, 45, 33, 45], mel: [85, -1, -1, -1, 81, 0, 0, 0] },
    { chord: [55, 58, 62], bass: [31, 31, 43, 31, 31, 43, 31, 43], mel: [82, 0, 81, 0, 79, 0, 77, 0] },
    { chord: [57, 61, 64], bass: [33, 33, 45, 33, 33, 45, 33, 45], mel: [76, 0, 77, 0, 79, 0, 81, 0] },
    { chord: [58, 62, 65], bass: [34, 34, 46, 34, 34, 46, 34, 46], mel: [82, 0, 86, 0, 89, -1, 88, 86] },
    { chord: [57, 61, 64], bass: [33, 33, 45, 33, 33, 45, 33, 45], mel: [85, -1, -1, -1, 76, 0, 81, 0] }
  ] },
  // 2-3 太陽神殿
  l23: {  bpm: 96, steps: 8, melWave: "triangle", bassWave: "sine", vol: 0.45, bell: true, drums: { kick: [0, 6] } , bars: [
    { chord: [62, 65, 69], bass: [38, -1, -1, -1, -1, -1, -1, -1], mel: [74, -1, -1, -1, 81, -1, -1, -1] },
    { chord: [58, 62, 65], bass: [34, -1, -1, -1, -1, -1, -1, -1], mel: [82, -1, 81, -1, 79, -1, 77, -1] },
    { chord: [55, 58, 62], bass: [31, -1, -1, -1, -1, -1, -1, -1], mel: [79, -1, -1, -1, 86, -1, -1, -1] },
    { chord: [57, 61, 64], bass: [33, -1, -1, -1, -1, -1, -1, -1], mel: [85, -1, -1, -1, 81, -1, -1, -1] },
    { chord: [62, 65, 69], bass: [38, -1, -1, -1, -1, -1, -1, -1], mel: [77, -1, 76, -1, 74, -1, 81, -1] },
    { chord: [60, 64, 67], bass: [36, -1, -1, -1, -1, -1, -1, -1], mel: [79, -1, -1, -1, 76, -1, -1, -1] },
    { chord: [58, 62, 65], bass: [34, -1, -1, -1, -1, -1, -1, -1], mel: [86, -1, 84, -1, 82, -1, 81, -1] },
    { chord: [57, 61, 64], bass: [33, -1, -1, -1, 40, -1, -1, -1], mel: [81, -1, -1, -1, -1, -1, -1, -1] }
  ] },
  // 2-4 幽暗古礦坑
  l24: {  bpm: 84, steps: 8, melWave: "triangle", bassWave: "sine", vol: 0.48, echo: true, drip: true, drums: {  } , bars: [
    { chord: [64, 67, 71], bass: [28, -1, -1, -1, -1, -1, -1, -1], mel: [0, 0, 71, 0, 0, 0, 67, 0] },
    { chord: [64, 67, 71], bass: [28, -1, -1, -1, -1, -1, -1, -1], mel: [0, 0, 0, 0, 66, -1, -1, 0] },
    { chord: [60, 64, 67], bass: [36, -1, -1, -1, -1, -1, -1, -1], mel: [0, 0, 76, 0, 0, 0, 72, 0] },
    { chord: [59, 63, 66], bass: [35, -1, -1, -1, -1, -1, -1, -1], mel: [0, 0, 75, -1, -1, -1, 0, 0] },
    { chord: [64, 67, 71], bass: [28, -1, -1, -1, -1, -1, -1, -1], mel: [79, 0, 0, 78, 0, 0, 76, 0] },
    { chord: [57, 60, 64], bass: [33, -1, -1, -1, -1, -1, -1, -1], mel: [0, 0, 72, 0, 0, 0, 69, 0] },
    { chord: [65, 69, 72], bass: [29, -1, -1, -1, -1, -1, -1, -1], mel: [71, -1, -1, 0, 0, 0, 65, 0] },
    { chord: [59, 63, 66], bass: [35, -1, -1, -1, -1, -1, -1, -1], mel: [75, -1, -1, -1, 0, 0, 0, 0] }
  ] },
  // 2-5 沙暴巨蟲巢穴
  l25: {  bpm: 108, steps: 8, melWave: "sawtooth", bassWave: "sawtooth", vol: 1.12, wind: true, drums: { kick: [0, 3, 6], snare: [4] } , bars: [
    { chord: [57, 60, 64], bass: [33, 0, 0, 33, 0, 0, 33, 0], mel: [69, -1, -1, -1, 70, -1, -1, -1] },
    { chord: [57, 60, 64], bass: [33, 0, 0, 33, 0, 0, 33, 0], mel: [69, -1, -1, -1, 67, -1, 65, -1] },
    { chord: [65, 69, 72], bass: [29, 0, 0, 29, 0, 0, 29, 0], mel: [64, -1, -1, -1, 65, -1, -1, -1] },
    { chord: [64, 68, 71], bass: [28, 0, 0, 28, 0, 0, 28, 0], mel: [68, -1, -1, -1, -1, -1, -1, -1] },
    { chord: [57, 60, 64], bass: [33, 0, 0, 33, 0, 0, 33, 0], mel: [72, -1, 71, -1, 70, -1, 69, -1] },
    { chord: [62, 65, 69], bass: [38, 0, 0, 38, 0, 0, 38, 0], mel: [77, -1, -1, -1, 76, -1, 74, -1] },
    { chord: [58, 62, 65], bass: [34, 0, 0, 34, 0, 0, 34, 0], mel: [74, -1, -1, -1, 77, -1, 76, -1] },
    { chord: [64, 68, 71], bass: [28, 0, 0, 28, 0, 0, 28, 0], mel: [76, -1, -1, -1, -1, -1, 68, -1] }
  ] },
  // 2-5 沙暴巨蟲戰
  boss2: {  bpm: 172, steps: 8, melWave: "square", bassWave: "sawtooth", vol: 0.85, drums: { kick: [0, 2, 4, 6], snare: [2, 6], hat: true } , bars: [
    { chord: [57, 61, 64], bass: [33, 45, 33, 45, 33, 45, 33, 45], mel: [81, 82, 81, 79, 81, 0, 76, 0] },
    { chord: [57, 61, 64], bass: [33, 45, 33, 45, 33, 45, 33, 45], mel: [77, 79, 77, 76, 77, 0, 73, 0] },
    { chord: [62, 65, 69], bass: [38, 50, 38, 50, 38, 50, 38, 50], mel: [74, 77, 81, 86, 85, 0, 81, 0] },
    { chord: [57, 61, 64], bass: [33, 45, 33, 45, 33, 45, 33, 45], mel: [82, -1, 81, -1, 79, -1, 77, -1] },
    { chord: [55, 58, 62], bass: [31, 43, 31, 43, 31, 43, 31, 43], mel: [79, 82, 86, 0, 84, 82, 81, 79] },
    { chord: [57, 61, 64], bass: [33, 45, 33, 45, 33, 45, 33, 45], mel: [81, 0, 85, 0, 88, 0, 85, 0] },
    { chord: [58, 62, 65], bass: [34, 46, 34, 46, 34, 46, 34, 46], mel: [86, 0, 82, 0, 77, 0, 74, 0] },
    { chord: [57, 61, 64], bass: [33, 45, 33, 45, 33, 45, 33, 45], mel: [85, -1, -1, -1, 88, -1, 93, -1] }
  ] },
  // 無敵星星
  star: {  bpm: 190, steps: 8, melWave: "square", bassWave: "square", vol: 0.77, drums: { kick: [0, 4], snare: [2, 6], hat: true } , bars: [
    { chord: [65, 69, 72], bass: [41, 53, 41, 53, 41, 53, 41, 53], mel: [77, 77, 77, 0, 72, 77, 0, 81] },
    { chord: [63, 67, 70], bass: [39, 51, 39, 51, 39, 51, 39, 51], mel: [79, 79, 79, 0, 74, 79, 0, 82] },
    { chord: [65, 69, 72], bass: [41, 53, 41, 53, 41, 53, 41, 53], mel: [77, 77, 77, 0, 72, 77, 0, 81] },
    { chord: [60, 64, 67], bass: [36, 48, 36, 48, 36, 48, 36, 48], mel: [81, 0, 79, 0, 77, 0, 84, 0] }
  ] },
  // 標題畫面、存檔選擇、全破
  title: {  bpm: 112, steps: 8, melWave: "triangle", bassWave: "sine", vol: 0.75, arp: true, bell: true, drums: { kick: [0, 4], hat: [2, 6] } , bars: [
    { chord: [62, 66, 69], bass: [38, 0, 45, 0, 50, 0, 45, 0], mel: [69, 0, 74, 0, 76, 0, 78, -1] },
    { chord: [59, 62, 66], bass: [35, 0, 42, 0, 47, 0, 42, 0], mel: [81, -1, -1, 0, 78, 0, 76, 0] },
    { chord: [55, 59, 62], bass: [31, 0, 38, 0, 43, 0, 38, 0], mel: [74, 0, 79, 0, 78, 0, 76, 0] },
    { chord: [57, 61, 64], bass: [33, 0, 40, 0, 45, 0, 40, 0], mel: [76, -1, -1, -1, 0, 0, 69, 0] },
    { chord: [62, 66, 69], bass: [38, 0, 45, 0, 50, 0, 45, 0], mel: [69, 0, 74, 0, 76, 0, 78, -1] },
    { chord: [59, 62, 66], bass: [35, 0, 42, 0, 47, 0, 42, 0], mel: [83, -1, 81, 0, 78, 0, 86, 0] },
    { chord: [55, 59, 62], bass: [31, 0, 38, 0, 43, 0, 45, 0], mel: [85, -1, 83, 0, 81, 0, 76, 0] },
    { chord: [62, 66, 69], bass: [38, 0, 45, 0, 38, 0, 0, 0], mel: [74, -1, -1, -1, -1, -1, 0, 0] }
  ] }
};

// 短樂句：播一次就停（同樣的譜格式）
const LEVEL_JINGLES = {
  // 過關
  clear: {  bpm: 180, steps: 8, melWave: "square", bassWave: "triangle", vol: 0.85, bell: true , bars: [
    { chord: [60, 64, 67], bass: [48, -1, -1, -1, -1, -1, -1, -1], mel: [67, 72, 76, 79, 84, -1, -1, -1] },
    { chord: [56, 60, 63], bass: [44, -1, -1, -1, 46, -1, -1, -1], mel: [80, -1, -1, 0, 82, -1, -1, 0] },
    { chord: [60, 64, 67], bass: [48, 0, 43, 0, 36, -1, -1, -1], mel: [84, -1, -1, -1, -1, -1, -1, -1] }
  ] },
  // 死掉
  death: {  bpm: 150, steps: 8, melWave: "square", bassWave: "triangle", vol: 0.85 , bars: [
    { chord: [57, 60, 64], bass: [45, -1, -1, -1, -1, -1, -1, -1], mel: [76, 74, 72, 71, 0, 69, -1, -1] },
    { chord: [64, 68, 71], bass: [40, -1, -1, -1, 33, -1, -1, -1], mel: [68, -1, -1, -1, 69, -1, -1, -1] }
  ] },
  // Game Over
  gameover: {  bpm: 88, steps: 8, melWave: "triangle", bassWave: "sine", vol: 0.65, echo: true , bars: [
    { chord: [57, 60, 64], bass: [45, -1, -1, -1, -1, -1, -1, -1], mel: [69, -1, 72, -1, 71, -1, 67, -1] },
    { chord: [65, 69, 72], bass: [41, -1, -1, -1, -1, -1, -1, -1], mel: [65, -1, -1, -1, 64, -1, -1, -1] },
    { chord: [57, 60, 64], bass: [33, -1, -1, -1, -1, -1, -1, -1], mel: [57, -1, -1, -1, -1, -1, -1, -1] }
  ] }
};

let levelMusic = { name: null, master: null, nextTime: 0, step: 0, files: {}, audio: null, muted: false, jingleEnd: 0, lastState: null };

// 現在該放哪一首（null＝不放）
function getLevelMusicName() {
  if (typeof isPrologueActive === "function" && isPrologueActive()) return null;
  let gs = gameState;
  let w = (typeof currentWorld !== "undefined") ? currentWorld : 1;
  let ctx = (typeof nativeAudioCtx !== "undefined") ? nativeAudioCtx : null;
  if (ctx && ctx.currentTime < levelMusic.jingleEnd) return null;   // 短樂句播放中：先停
  if (gs === "TITLE_DEMO" || gs === "DEVICE_SELECT" || gs === "SAVE_SELECT" || gs === "ALL_CLEAR" || gs === "ENDING") return "title";
  if (gs === "WORLD_MAP") return w === 2 ? "map2" : "map1";
  if (!(gs === "PLAYING" || gs === "TRANSFORM_FREEZE" || gs === "ITEM_GUIDE" || gs === "ENTERING_PIPE" || gs === "ENTERING_QUICKSAND")) return null;
  if (typeof starTimer !== "undefined" && starTimer > 0) return "star";
  if (typeof getEngagedRoomKnight === "function" && getEngagedRoomKnight()) return "knight";
  if (w === 1) {
    if (typeof isAirshipLevel === "function" && isAirshipLevel()) return "airship";
    if (currentLevel === 4 && typeof boss !== "undefined" && boss && boss.alive && characterX > boss.minX - 10 * TILE_SIZE) return "boss1";
    if (currentLevel === 2) return (typeof is1_2Intro !== "undefined" && is1_2Intro) ? "l11" : "l12";
    return ({ 1: "l11", 3: "l13", 4: "l14" })[currentLevel] || "l11";
  }
  if (typeof is2_1SubSecret !== "undefined" && is2_1SubSecret) return "secret";
  if (typeof sandwormBoss !== "undefined" && sandwormBoss && sandwormBoss.state === "INTRO") return null;   // 12/9 晚：開場動畫時先安靜，沙蟲吼完才進音樂
  if (typeof sandwormBoss !== "undefined" && sandwormBoss && sandwormBoss.active && sandwormBoss.state !== "DEFEATED") return "boss2";
  return ({ 1: "l21", 2: "l22", 3: "l23", 4: "l24", 5: "l25" })[currentLevel] || "l21";
}

// 換曲：淡出舊的、淡入新的（同一首不重來）
function setLevelMusic(name, fadeS) {
  if (name === levelMusic.name) return;
  fadeOutLevelMusic(fadeS);
  levelMusic.name = name;
  levelMusic.step = 0;
  if (!name || !LEVEL_TRACKS[name]) return;
  let ctx = (typeof prologueMusicCtx === "function") ? prologueMusicCtx() : null;
  if (ctx) {
    let g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.linearRampToValueAtTime(audioMuted ? 0.0001 : LEVEL_MUSIC_VOL * (LEVEL_TRACKS[name].vol || 1), ctx.currentTime + Math.max(0.05, fadeS * 0.6));
    g.connect(ctx.destination);
    levelMusic.master = g;
    levelMusic.nextTime = ctx.currentTime + 0.06;
  }
  probeLevelMusicFile(name);
}

function fadeOutLevelMusic(fadeS) {
  let ctx = (typeof nativeAudioCtx !== "undefined") ? nativeAudioCtx : null;
  if (levelMusic.master && ctx) {
    let g = levelMusic.master;
    try { g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setValueAtTime(g.gain.value, ctx.currentTime); g.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + fadeS); } catch (e) {}
    setTimeout(() => { try { g.disconnect(); } catch (e) {} }, (fadeS + 0.6) * 1000);
  }
  levelMusic.master = null;
  if (levelMusic.audio) {
    let a = levelMusic.audio, v0 = a.volume, t0 = performance.now();
    let iv = setInterval(() => { let p = (performance.now() - t0) / (fadeS * 1000); a.volume = Math.max(0, v0 * (1 - p)); if (p >= 1) { clearInterval(iv); a.pause(); } }, 40);
  }
  levelMusic.audio = null;
}

// 有沒有放音樂檔：試著載入 music/<名稱>.mp3
function probeLevelMusicFile(name) {
  if (LEVEL_MUSIC_FILES.indexOf(name) < 0) return;   // 沒列在清單裡：播合成的
  let st = levelMusic.files[name];
  if (st === "missing" || st === "probing") return;
  if (st && st.ok) { startLevelMusicFile(name); return; }
  levelMusic.files[name] = "probing";
  try {
    let a = new Audio();
    a.preload = "auto";
    a.addEventListener("canplaythrough", () => { if (levelMusic.files[name] === "probing") { levelMusic.files[name] = { ok: true }; if (levelMusic.name === name) startLevelMusicFile(name); } }, { once: true });
    a.addEventListener("error", () => { levelMusic.files[name] = "missing"; }, { once: true });
    a.src = `${LEVEL_MUSIC_FOLDER}/${name}.mp3`;
  } catch (e) { levelMusic.files[name] = "missing"; }
}

function startLevelMusicFile(name) {
  let ctx = (typeof nativeAudioCtx !== "undefined") ? nativeAudioCtx : null;
  if (levelMusic.master && ctx) { let g = levelMusic.master; try { g.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.4); } catch (e) {} setTimeout(() => { try { g.disconnect(); } catch (e) {} }, 1000); }
  levelMusic.master = null;
  let a = new Audio(`${LEVEL_MUSIC_FOLDER}/${name}.mp3`);
  a.loop = true; a.volume = 0;
  let target = audioMuted ? 0 : 0.6;
  a.play().catch(() => {});
  let t0 = performance.now();
  let iv = setInterval(() => { let p = (performance.now() - t0) / 800; a.volume = Math.min(target, target * p); if (p >= 1 || levelMusic.audio !== a) clearInterval(iv); }, 40);
  levelMusic.audio = a;
}

// 每幀：決定要放哪首，再把接下來 0.25 秒內的音排進 Web Audio
function updateLevelMusic() {
  if (gameState !== levelMusic.lastState) {   // 進入 Game Over：播一次短樂句
    if (gameState === "GAME_OVER") playLevelJingle("gameover");
    levelMusic.lastState = gameState;
  }
  let want = getLevelMusicName();
  if (want !== levelMusic.name) {
    let gs = gameState;
    let fade = (gs === "DYING_ANIMATION" || gs === "GAME_OVER") ? 0.2 : (want === "star" || levelMusic.name === "star" || want === "knight" || want === "boss1" || want === "boss2") ? 0.25 : 0.8;
    setLevelMusic(want, fade);
  }
  if (!levelMusic.name) return;
  if (levelMusic.audio) { levelMusic.audio.muted = !!audioMuted; return; }
  let ctx = (typeof nativeAudioCtx !== "undefined") ? nativeAudioCtx : null;
  if (!ctx || !levelMusic.master) return;
  if (audioMuted) { let g = levelMusic.master.gain; g.cancelScheduledValues(ctx.currentTime); g.setValueAtTime(0.0001, ctx.currentTime); levelMusic.nextTime = ctx.currentTime + 0.1; levelMusic.muted = true; return; }
  if (levelMusic.muted) { levelMusic.muted = false; levelMusic.master.gain.setValueAtTime(LEVEL_MUSIC_VOL * (LEVEL_TRACKS[levelMusic.name].vol || 1), ctx.currentTime); }   // 取消靜音後恢復
  let tr = LEVEL_TRACKS[levelMusic.name];
  let stepDur = 60 / tr.bpm / 2;
  if (levelMusic.nextTime < ctx.currentTime - 0.5) levelMusic.nextTime = ctx.currentTime + 0.05;   // 分頁在背景太久：重新對齊
  let guard = 0;
  while (levelMusic.nextTime < ctx.currentTime + 0.25 && guard++ < 32) {
    scheduleLevelMusicStep(ctx, levelMusic.master, tr, levelMusic.step, levelMusic.nextTime, stepDur);
    levelMusic.step++;
    levelMusic.nextTime += stepDur;
  }
}

// 各波形的音量（方波、鋸齒波聽起來比較大聲）
const LEVEL_WAVE_VOL = { square: 0.13, sawtooth: 0.11, triangle: 0.26, sine: 0.3 };

// 排一步（也給試聽用：可以傳 OfflineAudioContext）
function scheduleLevelMusicStep(ctx, dest, tr, step, t, stepDur) {
  let barIdx = Math.floor(step / tr.steps) % tr.bars.length, s = step % tr.steps, bar = tr.bars[barIdx];
  const holdLen = (arr, i) => { let n = 1; while (i + n < arr.length && arr[i + n] === -1) n++; return n; };
  // 旋律
  let mv = LEVEL_WAVE_VOL[tr.melWave] || 0.2;
  let m = bar.mel[s];
  if (m > 0) {
    let dur = holdLen(bar.mel, s) * stepDur * (tr.pluck ? 0.55 : 0.9);
    prologueTone(ctx, dest, midiFreq(m), t, dur, tr.melWave, mv, 0.008);
    if (tr.bell) prologueTone(ctx, dest, midiFreq(m + 12), t, Math.max(dur, stepDur * 2), "sine", 0.07, 0.004);
    if (tr.echo) prologueTone(ctx, dest, midiFreq(m), t + stepDur * 3, dur * 0.8, tr.melWave, mv * 0.3, 0.008);
  }
  // 低音
  let b = bar.bass[s];
  if (b > 0) prologueTone(ctx, dest, midiFreq(b), t, holdLen(bar.bass, s) * stepDur * 0.85, tr.bassWave, (LEVEL_WAVE_VOL[tr.bassWave] || 0.2) * 1.05, 0.006);
  // 和弦墊音（每小節第一拍，持續整小節）
  if (s === 0) {
    let pw = tr.padWave || "sine", pv = pw === "sine" ? 0.06 : 0.022;
    for (let c of bar.chord) prologueTone(ctx, dest, midiFreq(c), t, tr.steps * stepDur, pw, pv, 0.2);
  }
  // 琶音
  if (tr.arp) { let c = bar.chord[s % bar.chord.length] + 12 + (s >= 3 ? 12 : 0); prologueTone(ctx, dest, midiFreq(c), t, stepDur * 0.9, "triangle", 0.07); }
  // 鼓
  let D = tr.drums || {};
  if (D.kick && D.kick.includes(s)) prologueKick(ctx, dest, t);
  if (D.snare && D.snare.includes(s)) levelMusicNoise(ctx, dest, t, D.tabla ? 0.06 : 0.11, D.tabla ? 3200 : 1800, D.tabla ? "bandpass" : "highpass", D.tabla ? 0.25 : 0.2);
  if (D.hat === true || (Array.isArray(D.hat) && D.hat.includes(s))) {
    if (D.tabla) prologueTone(ctx, dest, s % 2 ? 620 : 410, t, 0.07, "sine", 0.12, 0.002);   // 手鼓：短促的高低兩音
    else levelMusicNoise(ctx, dest, t, 0.03, 7000, "highpass", D.hat === true ? 0.045 : 0.06);
  }
  // 風聲：每兩小節一陣
  if (tr.wind && s === 0 && barIdx % 2 === 0) levelMusicNoise(ctx, dest, t, tr.steps * stepDur * 1.8, 700, "bandpass", 0.05, true);
  // 水滴：每兩小節第 5 步一滴（高音往下滑）
  if (tr.drip && s === 5 && barIdx % 2 === 1) {
    try { let o = ctx.createOscillator(), g = ctx.createGain(); o.type = "sine"; o.frequency.setValueAtTime(1900 + (barIdx % 3) * 260, t); o.frequency.exponentialRampToValueAtTime(700, t + 0.09);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.09, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18); o.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.2); } catch (e) {}
  }
}

let levelMusicNoiseBuf = null;
function levelMusicNoise(ctx, dest, t, dur, freq, type, vol, swell) {
  try {
    if (!levelMusicNoiseBuf || levelMusicNoiseBuf.sampleRate !== ctx.sampleRate) {
      levelMusicNoiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1.0), ctx.sampleRate);
      let d = levelMusicNoiseBuf.getChannelData(0), seed = 24680;
      for (let i = 0; i < d.length; i++) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; d[i] = (seed / 0x7fffffff) * 2 - 1; }   // 固定種子，不用 random()
    }
    let src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = levelMusicNoiseBuf; src.loop = true;
    f.type = type; f.frequency.setValueAtTime(freq, t); if (type === "bandpass") f.Q.value = swell ? 0.7 : 4;
    if (swell) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.45); g.gain.linearRampToValueAtTime(0.0001, t + dur); }
    else { g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
    src.connect(f); f.connect(g); g.connect(dest); src.start(t); src.stop(t + dur + 0.02);
  } catch (e) {}
}

// 播一段短樂句（過關、死掉、Game Over）：獨立的音量節點，不受換曲淡出影響；播放期間關卡配樂暫停
// audio.js 的 playSFX("clear")／playSFX("death") 在這個檔案存在時改呼叫這裡
function playLevelJingle(name) {
  let J = LEVEL_JINGLES[name];
  if (!J || (typeof audioMuted !== "undefined" && audioMuted)) return false;
  let ctx = (typeof prologueMusicCtx === "function") ? prologueMusicCtx() : null;
  if (!ctx) return false;
  try {
    let g = ctx.createGain();
    g.gain.value = LEVEL_MUSIC_VOL * 1.3 * (J.vol || 1);
    g.connect(ctx.destination);
    let stepDur = 60 / J.bpm / 2, total = J.bars.length * J.steps, t0 = ctx.currentTime + 0.03;
    for (let i = 0; i < total; i++) scheduleLevelMusicStep(ctx, g, J, i, t0 + i * stepDur, stepDur);
    let dur = total * stepDur;
    levelMusic.jingleEnd = Math.max(levelMusic.jingleEnd, t0 + dur + 0.3);
    setTimeout(() => { try { g.disconnect(); } catch (e) {} }, (dur + 2) * 1000);
    return true;
  } catch (e) { return false; }
}
