let bestVoice = null;
let currentAudio = null;

export function initVoice(noteEl) {
  function pick() {
    const voices = speechSynthesis.getVoices();
    bestVoice =
      voices.find(v => /Google US English/i.test(v.name)) ||
      voices.find(v => v.lang === 'en-US') ||
      voices.find(v => v.lang.startsWith('en'));

    if (noteEl && bestVoice) {
      noteEl.textContent = `当前发音声色：${bestVoice.name} (${bestVoice.lang})（单音标优先真人原音）`;
    }
  }
  speechSynthesis.onvoiceschanged = pick;
  pick();
}

export function stopAudio() {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }
  if ('speechSynthesis' in window) {
    speechSynthesis.cancel();
  }
}

// 播放真人原音 MP3；如果文件不存在或播放失败，自动回退到 TTS 例词朗读
export function playPhonetic(file, fallbackWord) {
  stopAudio();

  if (file) {
    const audio = new Audio(file);
    currentAudio = audio;
    audio.play().catch(() => {
      if (fallbackWord) speak(fallbackWord);
    });
    return;
  }

  if (fallbackWord) speak(fallbackWord);
}

export function speak(word) {
  if (!('speechSynthesis' in window)) return;
  stopAudio();
  const u = new SpeechSynthesisUtterance(word);
  u.lang = bestVoice ? bestVoice.lang : 'en-US';
  if (bestVoice) u.voice = bestVoice;
  u.rate = 0.88;
  speechSynthesis.speak(u);
}