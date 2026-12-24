let audioCtx = null;
let preferredVoice = null;

export function ensureAudio() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
}

export function pickBestVoice(infoEl) {
  if (!('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  preferredVoice =
    voices.find(v => /Google US English/i.test(v.name)) ||
    voices.find(v => /Google UK English/i.test(v.name)) ||
    voices.find(v => /Samantha|Daniel|Alex|Karen/i.test(v.name)) ||
    voices.find(v => /^en[-_]/i.test(v.lang)) ||
    null;
  if (infoEl && preferredVoice) {
    infoEl.textContent = `当前语音引擎：${preferredVoice.name}`;
  }
  return preferredVoice;
}

if ('speechSynthesis' in window) {
  pickBestVoice();
  window.speechSynthesis.onvoiceschanged = () => pickBestVoice();
}

export function speakWord(text, interrupt = false) {
  if (!('speechSynthesis' in window)) return;
  try {
    if (interrupt) window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const v = preferredVoice || pickBestVoice();
    if (v) u.voice = v;
    u.lang = (v && v.lang) || 'en-US';
    u.rate = 0.88; // 稍微放慢语速，盲听更清晰
    u.volume = 1.0;
    window.speechSynthesis.speak(u);
  } catch {}
}

function playTone(freq, dur = 0.05, type = 'triangle', vol = 0.04, slideTo = null) {
  if (!audioCtx) return;
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + dur);
}

// 降低打击音效音量，避免盖住 TTS 人声
export function sfxHit(comboCount) {
  const pitch = 420 + Math.min(comboCount * 14, 380);
  playTone(pitch, 0.05, 'triangle', 0.04, pitch * 1.15);
}

export function sfxError() {
  playTone(150, 0.12, 'sawtooth', 0.05, 95);
}

export function sfxExplode(isCrit) {
  playTone(isCrit ? 660 : 280, isCrit ? 0.22 : 0.16, 'sine', 0.06, isCrit ? 1200 : 75);
}