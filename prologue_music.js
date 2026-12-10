// =====================================================================
// prologue_music.js — 序章配樂（8-bit 合成；放了音樂檔就改播檔案）
// ---------------------------------------------------------------------
// 每個階段一首（總製作人 12/8：Claude 先合成，留位置換檔）：
//   home     星夜家園：C 大調 3/4 搖籃曲（開場、家園、長椅對話）
//   past     前傳回憶：A 小調慢板
//   invasion 侵略爆發：D 小調、低音頑固節奏＋鼓
//   chase    深林逃亡：E 小調快板
//   awaken   密室覺醒：F 大調琶音、逐漸明亮
//   title    標題 logo：C 大調號角
// 換檔：把 mp3 放到 prologue/music/<名稱>.mp3（例如 prologue/music/home.mp3），那一首就自動改播檔案（循環）；
//   沒有檔案就播合成的版本。換場時 1 秒交叉淡入淡出。靜音設定照遊戲的 audioMuted。
//
// 掛載點：prologue.js（goPrologueStage 呼叫 setPrologueMusicForStage、finishPrologue 呼叫 stopPrologueMusic），
//   sketch.js 的 draw() 每幀呼叫 updatePrologueMusic()
// =====================================================================

const PROLOGUE_MUSIC_VOL = 0.16;
const PROLOGUE_MUSIC_FADE_S = 1.0;
const PROLOGUE_MUSIC_FOR_STAGE = {
  OPENING: "home", PLAYABLE_HOME: "home", HOME_TALK: "home", FLASHBACK: "past",
  INVASION: "invasion", PLAYABLE_FOREST: "chase", AWAKENING: "awaken", TITLE_LOGO: "title"
};

// 譜：每一步是一個八分音符；-1 代表延長上一個音、0 代表休止
// bars：chord（和弦墊音）、bass（低音每步）、mel（旋律每步）
const PROLOGUE_TRACKS = {
  home: { bpm: 84, steps: 6, melWave: "triangle", bassWave: "sine", vol: 1.0, bars: [
    { chord: [60, 64, 67], bass: [48, -1, -1, -1, -1, -1], mel: [76, -1, 79, -1, 84, -1] },
    { chord: [57, 60, 64], bass: [45, -1, -1, -1, -1, -1], mel: [83, -1, 81, -1, 76, -1] },
    { chord: [53, 57, 60], bass: [41, -1, -1, -1, -1, -1], mel: [77, -1, 81, -1, 84, -1] },
    { chord: [55, 59, 62], bass: [43, -1, -1, -1, -1, -1], mel: [86, -1, 83, -1, 79, -1] },
    { chord: [60, 64, 67], bass: [48, -1, -1, -1, -1, -1], mel: [76, 79, 84, -1, 88, -1] },
    { chord: [57, 60, 64], bass: [45, -1, -1, -1, -1, -1], mel: [86, 84, 83, -1, 81, -1] },
    { chord: [53, 57, 62], bass: [41, -1, -1, -1, -1, -1], mel: [81, -1, 79, -1, 77, -1] },
    { chord: [55, 59, 62], bass: [43, -1, -1, 48, -1, -1], mel: [74, -1, 79, -1, 72, -1] }
  ] },
  past: { bpm: 72, steps: 8, melWave: "triangle", bassWave: "sine", vol: 1.0, bars: [
    { chord: [57, 60, 64], bass: [45, -1, -1, -1, 52, -1, -1, -1], mel: [69, -1, 72, -1, 76, -1, 74, 72] },
    { chord: [53, 57, 60], bass: [41, -1, -1, -1, 48, -1, -1, -1], mel: [72, -1, 69, -1, 65, -1, -1, -1] },
    { chord: [60, 64, 67], bass: [48, -1, -1, -1, 55, -1, -1, -1], mel: [76, -1, 79, -1, 76, 74, 72, -1] },
    { chord: [55, 59, 62], bass: [43, -1, -1, -1, 50, -1, -1, -1], mel: [74, -1, 71, -1, 67, -1, -1, -1] },
    { chord: [57, 60, 64], bass: [45, -1, -1, -1, 52, -1, -1, -1], mel: [81, -1, 79, -1, 76, -1, 72, -1] },
    { chord: [53, 57, 60], bass: [41, -1, -1, -1, 48, -1, -1, -1], mel: [77, -1, 76, -1, 72, -1, 69, -1] },
    { chord: [55, 59, 62], bass: [43, -1, -1, -1, 50, -1, -1, -1], mel: [71, -1, 74, -1, 79, -1, 77, -1] },
    { chord: [52, 56, 59], bass: [40, -1, -1, -1, 47, -1, -1, -1], mel: [76, -1, -1, -1, 68, -1, -1, -1] }
  ] },
  invasion: { bpm: 132, steps: 8, melWave: "square", bassWave: "sawtooth", vol: 0.8, drums: { kick: [0, 4], snare: [2, 6] }, bars: [
    { chord: [62, 65, 69], bass: [38, 38, 50, 38, 38, 50, 38, 50], mel: [74, -1, -1, 72, 74, -1, 77, -1] },
    { chord: [58, 62, 65], bass: [34, 34, 46, 34, 34, 46, 34, 46], mel: [70, -1, -1, 69, 70, -1, 74, -1] },
    { chord: [55, 58, 62], bass: [31, 31, 43, 31, 31, 43, 31, 43], mel: [67, -1, -1, 69, 70, -1, 72, -1] },
    { chord: [57, 61, 64], bass: [33, 33, 45, 33, 33, 45, 33, 45], mel: [73, -1, -1, -1, 69, -1, -1, -1] }
  ] },
  chase: { bpm: 160, steps: 8, melWave: "square", bassWave: "triangle", vol: 0.8, drums: { kick: [0, 3, 4], snare: [2, 6], hat: true }, bars: [
    { chord: [64, 67, 71], bass: [40, 52, 40, 52, 40, 52, 40, 52], mel: [76, -1, 79, -1, 83, -1, 81, 79] },
    { chord: [60, 64, 67], bass: [36, 48, 36, 48, 36, 48, 36, 48], mel: [76, -1, 79, -1, 84, -1, 83, 81] },
    { chord: [62, 66, 69], bass: [38, 50, 38, 50, 38, 50, 38, 50], mel: [78, -1, 81, -1, 86, -1, 84, 83] },
    { chord: [59, 63, 66], bass: [35, 47, 35, 47, 35, 47, 35, 47], mel: [83, -1, -1, 81, 79, -1, 78, -1] }
  ] },
  awaken: { bpm: 90, steps: 8, melWave: "triangle", bassWave: "sine", vol: 1.0, arp: true, bars: [
    { chord: [65, 69, 72], bass: [41, -1, -1, -1, -1, -1, -1, -1], mel: [81, -1, -1, -1, 79, -1, -1, -1] },
    { chord: [64, 67, 72], bass: [40, -1, -1, -1, -1, -1, -1, -1], mel: [76, -1, -1, -1, 79, -1, -1, -1] },
    { chord: [62, 65, 69], bass: [38, -1, -1, -1, -1, -1, -1, -1], mel: [77, -1, -1, -1, 81, -1, -1, -1] },
    { chord: [58, 62, 65], bass: [34, -1, -1, -1, -1, -1, -1, -1], mel: [82, -1, -1, -1, 81, -1, 79, -1] },
    { chord: [65, 69, 72], bass: [41, -1, -1, -1, -1, -1, -1, -1], mel: [84, -1, -1, -1, 81, -1, -1, -1] },
    { chord: [60, 64, 67], bass: [36, -1, -1, -1, -1, -1, -1, -1], mel: [79, -1, -1, -1, 76, -1, 79, -1] },
    { chord: [58, 62, 65], bass: [34, -1, -1, -1, -1, -1, -1, -1], mel: [77, -1, -1, -1, 82, -1, -1, -1] },
    { chord: [60, 64, 67], bass: [36, -1, -1, -1, 43, -1, -1, -1], mel: [79, -1, -1, -1, -1, -1, -1, -1] }
  ] },
  title: { bpm: 120, steps: 8, melWave: "square", bassWave: "triangle", vol: 0.85, drums: { kick: [0, 4], snare: [4] }, bars: [
    { chord: [60, 64, 67], bass: [48, -1, 48, -1, 48, -1, 48, -1], mel: [72, -1, 79, -1, -1, 77, 76, 74] },
    { chord: [65, 69, 72], bass: [41, -1, 41, -1, 41, -1, 41, -1], mel: [77, -1, 81, -1, -1, 79, 77, 76] },
    { chord: [67, 71, 74], bass: [43, -1, 43, -1, 43, -1, 43, -1], mel: [79, -1, 83, -1, 86, -1, 84, 83] },
    { chord: [60, 64, 67], bass: [48, -1, 43, -1, 48, -1, -1, -1], mel: [84, -1, -1, -1, 79, -1, -1, -1] }
  ] }
};

let prologueMusic = { name: null, master: null, nextTime: 0, step: 0, files: {}, audio: null, audioFade: null, old: [] };

function midiFreq(m) { return 440 * Math.pow(2, (m - 69) / 12); }

function prologueMusicCtx() {
  if (typeof initAudioEngine === "function") initAudioEngine();
  return (typeof nativeAudioCtx !== "undefined") ? nativeAudioCtx : null;
}

// 換成這個階段的那一首（同一首就不重來）
function setPrologueMusicForStage(stage) {
  let name = PROLOGUE_MUSIC_FOR_STAGE[stage] || null;
  if (name === prologueMusic.name) return;
  fadeOutPrologueMusicCurrent();
  prologueMusic.name = name;
  prologueMusic.step = 0;
  if (!name) return;
  let ctx = prologueMusicCtx();
  if (ctx) {
    let g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.linearRampToValueAtTime(audioMuted ? 0.0001 : PROLOGUE_MUSIC_VOL * (PROLOGUE_TRACKS[name].vol || 1), ctx.currentTime + PROLOGUE_MUSIC_FADE_S);
    g.connect(ctx.destination);
    prologueMusic.master = g;
    prologueMusic.nextTime = ctx.currentTime + 0.08;
  }
  probePrologueMusicFile(name);
}

function fadeOutPrologueMusicCurrent() {
  let ctx = (typeof nativeAudioCtx !== "undefined") ? nativeAudioCtx : null;
  if (prologueMusic.master && ctx) {
    let g = prologueMusic.master;
    try { g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setValueAtTime(g.gain.value, ctx.currentTime); g.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + PROLOGUE_MUSIC_FADE_S); } catch (e) {}
    setTimeout(() => { try { g.disconnect(); } catch (e) {} }, (PROLOGUE_MUSIC_FADE_S + 0.6) * 1000);
  }
  prologueMusic.master = null;
  if (prologueMusic.audio) {
    let a = prologueMusic.audio, v0 = a.volume, t0 = performance.now();
    let iv = setInterval(() => { let p = (performance.now() - t0) / (PROLOGUE_MUSIC_FADE_S * 1000); a.volume = Math.max(0, v0 * (1 - p)); if (p >= 1) { clearInterval(iv); a.pause(); } }, 50);
  }
  prologueMusic.audio = null;
}

function stopPrologueMusic() {
  fadeOutPrologueMusicCurrent();
  prologueMusic.name = null;
}

// 有沒有放音樂檔：試著載入 prologue/music/<名稱>.mp3，載得到就改播檔案
function probePrologueMusicFile(name) {
  let st = prologueMusic.files[name];
  if (st === "missing") return;
  if (st && st.ok) { startPrologueMusicFile(name); return; }
  if (st === "probing") return;
  prologueMusic.files[name] = "probing";
  try {
    let a = new Audio();
    a.preload = "auto";
    a.addEventListener("canplaythrough", () => { if (prologueMusic.files[name] === "probing") { prologueMusic.files[name] = { ok: true }; if (prologueMusic.name === name) startPrologueMusicFile(name); } }, { once: true });
    a.addEventListener("error", () => { prologueMusic.files[name] = "missing"; }, { once: true });
    a.src = `prologue/music/${name}.mp3`;
  } catch (e) { prologueMusic.files[name] = "missing"; }
}

function startPrologueMusicFile(name) {
  // 檔案取代合成：合成那一軌淡出
  let ctx = (typeof nativeAudioCtx !== "undefined") ? nativeAudioCtx : null;
  if (prologueMusic.master && ctx) { let g = prologueMusic.master; try { g.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.5); } catch (e) {} setTimeout(() => { try { g.disconnect(); } catch (e) {} }, 1200); }
  prologueMusic.master = null;
  let a = new Audio(`prologue/music/${name}.mp3`);
  a.loop = true; a.volume = 0;
  let target = audioMuted ? 0 : 0.7;
  a.play().catch(() => {});
  let t0 = performance.now();
  let iv = setInterval(() => { let p = (performance.now() - t0) / (PROLOGUE_MUSIC_FADE_S * 1000); a.volume = Math.min(target, target * p); if (p >= 1 || prologueMusic.audio !== a) clearInterval(iv); }, 50);
  prologueMusic.audio = a;
}

// 每幀：把接下來 0.25 秒內的音排進 Web Audio
function updatePrologueMusic() {
  if (!prologueMusic.name) return;
  if (prologueMusic.audio) { prologueMusic.audio.muted = !!audioMuted; return; }
  let ctx = (typeof nativeAudioCtx !== "undefined") ? nativeAudioCtx : null;
  if (!ctx || !prologueMusic.master) return;
  if (audioMuted) { prologueMusic.master.gain.setValueAtTime(0.0001, ctx.currentTime); prologueMusic.nextTime = ctx.currentTime + 0.1; return; }
  let tr = PROLOGUE_TRACKS[prologueMusic.name];
  let stepDur = 60 / tr.bpm / 2;
  if (prologueMusic.nextTime < ctx.currentTime - 0.5) prologueMusic.nextTime = ctx.currentTime + 0.05;   // 分頁在背景太久：重新對齊
  let guard = 0;
  while (prologueMusic.nextTime < ctx.currentTime + 0.25 && guard++ < 32) {
    schedulePrologueStep(ctx, tr, prologueMusic.step, prologueMusic.nextTime, stepDur);
    prologueMusic.step++;
    prologueMusic.nextTime += stepDur;
  }
}

function schedulePrologueStep(ctx, tr, step, t, stepDur) {
  let barIdx = Math.floor(step / tr.steps) % tr.bars.length, s = step % tr.steps, bar = tr.bars[barIdx];
  let dest = prologueMusic.master;
  const holdLen = (arr, i) => { let n = 1; while (i + n < arr.length && arr[i + n] === -1) n++; return n; };
  // 旋律
  let m = bar.mel[s];
  if (m > 0) prologueTone(ctx, dest, midiFreq(m), t, holdLen(bar.mel, s) * stepDur * 0.92, tr.melWave, 0.26);
  // 低音
  let b = bar.bass[s];
  if (b > 0) prologueTone(ctx, dest, midiFreq(b), t, holdLen(bar.bass, s) * stepDur * 0.9, tr.bassWave, tr.bassWave === "sawtooth" ? 0.12 : 0.3);
  // 和弦墊音（每小節第一拍，持續整小節）
  if (s === 0) for (let c of bar.chord) prologueTone(ctx, dest, midiFreq(c), t, tr.steps * stepDur, "sine", 0.07, 0.25);
  // 覺醒：和弦琶音
  if (tr.arp) { let c = bar.chord[s % 3] + (s >= 3 ? 12 : 0) + (s >= 6 ? 12 : 0); prologueTone(ctx, dest, midiFreq(c), t, stepDur * 0.9, "triangle", 0.09); }
  // 鼓
  if (tr.drums) {
    if (tr.drums.kick && tr.drums.kick.includes(s)) prologueKick(ctx, dest, t);
    if (tr.drums.snare && tr.drums.snare.includes(s)) prologueNoise(ctx, dest, t, 0.12, 1800, 0.22);
    if (tr.drums.hat) prologueNoise(ctx, dest, t, 0.03, 7000, 0.06);
  }
}

function prologueTone(ctx, dest, freq, t, dur, type, vol, attack = 0.012) {
  try {
    let o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.setValueAtTime(vol, t + Math.max(attack, dur * 0.6));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.05);
  } catch (e) {}
}
function prologueKick(ctx, dest, t) {
  try {
    let o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
    g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.2);
  } catch (e) {}
}
let prologueNoiseBuffer = null;
function prologueNoise(ctx, dest, t, dur, cutoff, vol) {
  try {
    if (!prologueNoiseBuffer) {
      prologueNoiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate);
      let d = prologueNoiseBuffer.getChannelData(0), seed = 12345;
      for (let i = 0; i < d.length; i++) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; d[i] = (seed / 0x7fffffff) * 2 - 1; }   // 固定種子，不用 random()
    }
    let src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = prologueNoiseBuffer; f.type = "highpass"; f.frequency.setValueAtTime(cutoff, t);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(dest); src.start(t); src.stop(t + dur + 0.02);
  } catch (e) {}
}
