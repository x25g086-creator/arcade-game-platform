const DEBT_KEY = 'babel_debt_v1';
const CHAPTER_SIZE = 20;

const FALLBACK_WORDS = [
  { word: 'echo', trans: '回响' }, { word: 'signal', trans: '信号' },
  { word: 'shield', trans: '护盾' }, { word: 'cipher', trans: '密码' },
  { word: 'pulse', trans: '脉冲' }, { word: 'memory', trans: '记忆' },
  { word: 'orbit', trans: '轨道' }, { word: 'prism', trans: '棱镜' },
  { word: 'vector', trans: '向量' }, { word: 'silent', trans: '安静的' },
  { word: 'abandon', trans: '放弃' }, { word: 'balance', trans: '平衡' },
  { word: 'capture', trans: '捕获' }, { word: 'decode', trans: '解码' },
  { word: 'energy', trans: '能量' }, { word: 'galaxy', trans: '星系' },
  { word: 'horizon', trans: '地平线' }, { word: 'matrix', trans: '矩阵' },
  { word: 'nova', trans: '新星' }, { word: 'quantum', trans: '量子' }
];

let wordPool = [];
let debtMap = loadDebtMap();

function cleanTrans(text) {
  if (!text) return '未知释义';
  const cleaned = text
    .replace(/<[^>]+>/g, '')
    .replace(/（[^）]*）/g, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/^[a-z]+\.\s*/i, '')
    .split(/[；;,，]/)[0]
    .trim();
  return cleaned.length > 10 ? cleaned.slice(0, 10) + '…' : (cleaned || '未知释义');
}

function normalizeEntry(raw) {
  if (!raw) return null;
  const w = String(raw.word || raw.name || '').trim().toLowerCase();
  if (!/^[a-z]{3,14}$/.test(w)) return null;
  let trans = '';
  if (Array.isArray(raw.trans)) {
    trans = raw.trans.map(t => (typeof t === 'string' ? t : (t.cn || t.tranCn || ''))).filter(Boolean)[0] || '';
  } else if (typeof raw.trans === 'string') {
    trans = raw.trans;
  } else if (Array.isArray(raw.translations)) {
    trans = raw.translations.map(t => t.translation || t.cn || '').filter(Boolean)[0] || '';
  }
  return { word: w, trans: cleanTrans(trans) };
}

export async function loadDictionary(statusEl, chapterSelectEl) {
  try {
    const res = await fetch('../typewords/dicts/en/word/CET4_T.json');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    const list = Array.isArray(data) ? data : (data.words || data.data || []);
    const parsed = list.map(normalizeEntry).filter(Boolean);
    if (parsed.length > 20) {
      wordPool = parsed;
      if (statusEl) statusEl.textContent = `已接入 CET-4 词库：${wordPool.length} 词（共 ${getChapterCount()} 章）`;
    } else {
      throw new Error('词条不足');
    }
  } catch {
    wordPool = FALLBACK_WORDS;
    if (statusEl) statusEl.textContent = `已启用演示词库 (${wordPool.length} 词)`;
  }

  if (chapterSelectEl) {
    const total = getChapterCount();
    chapterSelectEl.innerHTML = '';
    for (let i = 1; i <= total; i++) {
      const opt = document.createElement('option');
      opt.value = String(i);
      opt.textContent = `第 ${i} 章`;
      chapterSelectEl.appendChild(opt);
    }
  }
}

export function getChapterCount() {
  const pool = wordPool.length ? wordPool : FALLBACK_WORDS;
  return Math.max(1, Math.ceil(pool.length / CHAPTER_SIZE));
}

export function buildSessionWords(mode, chapterNum, goalCount) {
  let list = [];
  if (mode === 'nemesis') {
    const debts = Object.values(debtMap).map(d => ({ word: d.word, trans: d.trans }));
    list = debts.length > 0 ? debts : (wordPool.length ? wordPool : FALLBACK_WORDS);
  } else {
    const pool = wordPool.length ? wordPool : FALLBACK_WORDS;
    const start = (chapterNum - 1) * CHAPTER_SIZE;
    list = pool.slice(start, start + CHAPTER_SIZE);
    if (list.length === 0) list = pool.slice(0, CHAPTER_SIZE);
  }
  return list.slice(0, goalCount).map(item => ({
    word: item.word,
    trans: item.trans,
    stage: 1 // 1: 显影  2: 挖空  3: 默写毕业
  }));
}

export function maskVowels(word) {
  let out = '';
  for (let i = 0; i < word.length; i++) {
    const ch = word[i];
    if (i > 0 && 'aeiou'.includes(ch)) out += '_';
    else out += ch;
  }
  // 确保至少挖空 1 个字母
  if (!out.includes('_') && word.length >= 3) {
    return word[0] + '_' + word.slice(2);
  }
  return out;
}

function loadDebtMap() {
  try { return JSON.parse(localStorage.getItem(DEBT_KEY) || '{}'); }
  catch { return {}; }
}
function saveDebtMap() {
  try { localStorage.setItem(DEBT_KEY, JSON.stringify(debtMap)); } catch {}
}

export function getDebtCount() { return Object.keys(debtMap).length; }

export function markMistake(word, trans) {
  const entry = debtMap[word] || { word, trans, streak: 0, errors: 0 };
  entry.errors += 1;
  entry.streak = 0;
  debtMap[word] = entry;
  saveDebtMap();
}

export function markCleared(word, hadMistake) {
  const entry = debtMap[word];
  if (!entry) return;
  if (hadMistake) { entry.streak = 0; }
  else {
    entry.streak += 1;
    if (entry.streak >= 2) delete debtMap[word];
  }
  saveDebtMap();
}