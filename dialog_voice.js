// =====================================================================
// dialog_voice.js — 對話「嗶嗶聲」（像 Undertale：字一個一個跑出來時，每隔幾個字發出一聲短音）
//   每個角色一種聲音，符合形象；用 Web Audio 現場合成（共用 audio.js 的 nativeAudioCtx），不需要音檔。
//   照遊戲的靜音設定（audioMuted）。
//
// 用法：對話框每一幀呼叫 dialogVoiceTick(說話的人, 這句的識別字串, 目前顯示到第幾個字, 整句文字)
//   有新的字跑出來就可能發聲；同一句不會重複發聲。標點、空白、括號裡的動作描述不發聲。
// 呼叫的地方：prologue.js（序章 CG 對話）、miniboss_knight.js（騎士開場對話、不耐煩泡泡）、airship_level.js（飛船結尾對話）
// =====================================================================

// 聲音設定：
//   wave：波形（square 方波＝清脆 8-bit、triangle 三角波＝柔和、sine 正弦波＝純淨、sawtooth 鋸齒波＝粗）
//   f：基本音高（Hz）；spread：每聲之間的音高起伏（半音數，用字的編碼決定，不用 random，同一句每次聽起來都一樣）
//   len：一聲多長（秒）；every：每幾個字發一聲；vol：音量；
//   bell：疊一個高八度的泛音（閃亮感）；drop：音尾往下滑（比例，粗重感）；noise：用雜訊做打字機聲
const DIALOG_VOICES = {
  aria:     { wave: "square",   f: 820, spread: 3, len: 0.045, every: 2, vol: 0.055 },                 // 艾莉亞：清亮、有活力
  leon:     { wave: "square",   f: 520, spread: 2, len: 0.05,  every: 2, vol: 0.055 },                 // 萊昂：比艾莉亞低沉一點
  grandma:  { wave: "triangle", f: 420, spread: 2, len: 0.075, every: 3, vol: 0.09 },                  // 艾薇妲奶奶：柔和、慢
  starfire: { wave: "sine",     f: 1180, spread: 4, len: 0.09, every: 2, vol: 0.06, bell: true },      // 星火（提燈／核心）：鈴聲般的閃亮
  knight:   { wave: "square",   f: 150, spread: 2, len: 0.07,  every: 2, vol: 0.07, drop: 0.85 },      // 黑曜石騎士：低沉、厚重
  ruler:    { wave: "sawtooth", f: 95,  spread: 1, len: 0.11,  every: 3, vol: 0.06, drop: 0.7 },       // 星海統治者：更低、更粗、壓迫感
  villager: { wave: "square",   f: 640, spread: 3, len: 0.04,  every: 2, vol: 0.045 },                 // 村民
  narrator: { noise: true, len: 0.025, every: 2, vol: 0.05 },                                          // 旁白：輕輕的打字機聲
  none: null                                                                                           // 系統提示：不發聲
};

// 說話的人（對話裡的名字）→ 聲音
function getDialogVoiceKey(who) {
  if (!who) return "narrator";
  if (who === "提示") return "none";
  if (who === "旁白") return "narrator";
  if (who.indexOf("艾莉亞") >= 0 || who.indexOf("艾莉雅") >= 0) return "aria";
  if (who.indexOf("萊昂") >= 0) return "leon";
  if (who.indexOf("艾薇妲") >= 0 || who.indexOf("奶奶") >= 0) return "grandma";
  if (who.indexOf("星火") >= 0) return "starfire";
  if (who.indexOf("騎士") >= 0) return "knight";
  if (who.indexOf("統治者") >= 0) return "ruler";
  return "villager";
}

let dialogVoiceState = { id: null, n: 0, count: 0, lastT: 0 };

// 這個字要不要發聲：標點、空白、括號（動作描述）裡的字不發聲
function isDialogVoiceChar(text, i) {
  let ch = text[i];
  if (!ch || /[\s，。、！？…—「」『』：；,.!?~～*＊\-]/.test(ch)) return false;
  let open = 0;
  for (let k = 0; k < i; k++) { if (text[k] === "（" || text[k] === "(") open++; else if (text[k] === "）" || text[k] === ")") open--; }
  if (open > 0 || ch === "（" || ch === "）" || ch === "(" || ch === ")") return false;
  return true;
}

function dialogVoiceTick(who, lineId, shown, text) {
  let S = dialogVoiceState;
  if (S.id !== lineId) { S.id = lineId; S.n = 0; S.count = 0; }   // 新的一句
  if (shown <= S.n) return;
  let from = S.n; S.n = shown;
  if (shown - from > 6) return;   // 一次跳出很多字（按鍵直接顯示整句）→ 不發聲
  let key = getDialogVoiceKey(who), V = DIALOG_VOICES[key];
  if (!V) return;
  for (let i = from; i < shown; i++) {
    if (!isDialogVoiceChar(text, i)) continue;
    S.count++;
    if ((S.count - 1) % V.every !== 0) continue;
    let now = millis();
    if (now - S.lastT < 40) continue;   // 太密就跳過
    S.lastT = now;
    playDialogBlip(V, text.charCodeAt(i));
  }
}

function playDialogBlip(V, code) {
  if (typeof audioMuted !== "undefined" && audioMuted) return;
  if (typeof nativeAudioCtx === "undefined") return;
  try {
    if (typeof initAudioEngine === "function") initAudioEngine();
    let ctx = nativeAudioCtx;
    if (!ctx || ctx.state !== "running") return;
    let now = ctx.currentTime, len = V.len;
    let g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(V.vol, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, now + len);
    g.connect(ctx.destination);
    if (V.noise) {   // 打字機：一小段固定的雜訊（用固定種子產生，不用 random）
      let n = Math.floor(ctx.sampleRate * len), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
      let seed = 12345 + (code % 97);
      for (let i = 0; i < n; i++) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; d[i] = (seed / 0x7fffffff * 2 - 1) * (1 - i / n); }
      let src = ctx.createBufferSource(); src.buffer = buf;
      let hp = ctx.createBiquadFilter(); hp.type = "bandpass"; hp.frequency.value = 2600; hp.Q.value = 1.2;
      src.connect(hp); hp.connect(g); src.start(now); src.stop(now + len + 0.01);
      return;
    }
    // 音高：基本音高 ± 幾個半音（由字的編碼決定）
    let semi = ((code * 7) % (V.spread * 2 + 1)) - V.spread;
    let f = V.f * Math.pow(2, semi / 12);
    let o = ctx.createOscillator(); o.type = V.wave;
    o.frequency.setValueAtTime(f, now);
    if (V.drop) o.frequency.exponentialRampToValueAtTime(f * V.drop, now + len);
    o.connect(g); o.start(now); o.stop(now + len + 0.01);
    if (V.bell) {   // 高八度泛音，音量小一點
      let o2 = ctx.createOscillator(), g2 = ctx.createGain(); o2.type = "sine";
      o2.frequency.setValueAtTime(f * 2.01, now);
      g2.gain.setValueAtTime(0.0001, now); g2.gain.linearRampToValueAtTime(V.vol * 0.45, now + 0.004); g2.gain.exponentialRampToValueAtTime(0.0001, now + len * 1.4);
      o2.connect(g2); g2.connect(ctx.destination); o2.start(now); o2.stop(now + len * 1.4 + 0.01);
    }
  } catch (e) {}
}
