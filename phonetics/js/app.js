import { CATEGORIES, PHONETICS } from './data.js';
import { initVoice, playPhonetic, speak, stopAudio } from './audio.js';
import { renderFilters, renderCards, renderQuizStats } from './render.js';

// ===== Supabase 统一反馈配置 =====
const SUPABASE_URL = 'https://tijekdtlvaukoftmwmip.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_gSiLVFW65_xnHw_u1Hv-TQ_1tF-orL0'; // 请替换为 Project Settings -> API 中的 anon public key

const STAR_KEY = 'phonetics_stars_v1';
let stars = new Set(JSON.parse(localStorage.getItem(STAR_KEY) || '[]'));

let activeCat = '全部';
let mode = 'learn'; // 'learn' | 'quiz'

// 极简线性 SVG 喇叭图标
const SPEAKER_ICON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px; margin-right:6px;"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>`;

// 清浊辅音成对对比映射
const PAIR_MAP = {
  '/p/': '/b/', '/b/': '/p/',
  '/t/': '/d/', '/d/': '/t/',
  '/k/': '/ɡ/', '/ɡ/': '/k/',
  '/f/': '/v/', '/v/': '/f/',
  '/θ/': '/ð/', '/ð/': '/θ/',
  '/s/': '/z/', '/z/': '/s/',
  '/ʃ/': '/ʒ/', '/ʒ/': '/ʃ/',
  '/tʃ/': '/dʒ/', '/dʒ/': '/tʃ/',
  '/tr/': '/dr/', '/dr/': '/tr/',
  '/ts/': '/dz/', '/dz/': '/ts/'
};

// 测验状态
let streak = 0;
let total = 0;
let right = 0;
let currentTarget = null;
let currentWord = '';
let currentZh = '';
let answered = false;

const els = {
  filters: document.getElementById('filters'),
  grid: document.getElementById('card-grid'),
  learnView: document.getElementById('learn-view'),
  quizView: document.getElementById('quiz-view'),
  btnLearn: document.getElementById('tab-learn'),
  btnQuiz: document.getElementById('tab-quiz'),
  qBack: document.getElementById('q-back'),
  voiceNote: document.getElementById('voice-note'),
  streak: document.getElementById('q-streak'),
  total: document.getElementById('q-total'),
  acc: document.getElementById('q-acc'),
  qPlay: document.getElementById('q-play'),
  qHint: document.getElementById('q-hint'),
  qOptions: document.getElementById('q-options'),
  qFeedback: document.getElementById('q-feedback'),
  qNext: document.getElementById('q-next')
};

function saveStars() {
  localStorage.setItem(STAR_KEY, JSON.stringify([...stars]));
}

function getFilteredList() {
  if (activeCat === '全部') return PHONETICS;
  if (activeCat === '⭐ 收藏') return PHONETICS.filter(p => stars.has(p.ipa));
  return PHONETICS.filter(p => p.cat === activeCat);
}

function renderAll() {
  renderFilters(els.filters, CATEGORIES, activeCat, stars.size, cat => {
    activeCat = cat;
    renderAll();
    if (mode === 'quiz') nextQuestion();
  });

  const list = getFilteredList();
  renderCards(els.grid, list, stars, {
    onSpeak: (text) => {
      const found = PHONETICS.find(p => p.ipa === text);
      if (found) {
        playPhonetic(found.file, found.ex[0][0]);
      } else {
        speak(text);
      }
    },
    onToggleStar: (ipa) => {
      if (stars.has(ipa)) stars.delete(ipa);
      else stars.add(ipa);
      saveStars();
      renderAll();
    }
  });
}

function setMode(newMode) {
  mode = newMode;
  stopAudio();

  els.btnLearn.classList.toggle('active', mode === 'learn');
  els.btnQuiz.classList.toggle('active', mode === 'quiz');
  els.learnView.style.display = mode === 'learn' ? '' : 'none';
  els.quizView.style.display = mode === 'quiz' ? 'block' : 'none';

  if (mode === 'quiz') {
    nextQuestion();
  }
}

function shuffle(arr) {
  return [...arr].sort(() => Math.random() - 0.5);
}

// 在主按钮下方动态创建「原音」「显示答案」辅助按钮
function ensureQuizHelperBtns() {
  if (document.getElementById('q-helper-row')) return;
  const row = document.createElement('div');
  row.id = 'q-helper-row';
  row.style.cssText = 'display:flex; gap:12px; justify-content:center; align-items:center; margin:16px 0 20px; flex-wrap:wrap;';
  row.innerHTML = `
    <button type="button" id="q-play-ipa" style="display:inline-flex; align-items:center; padding:8px 18px; border-radius:999px; border:1px solid #38bdf8; background:rgba(56,189,248,0.12); color:#e2e8f0; cursor:pointer; font-size:14px;">${SPEAKER_ICON}原音</button>
    <button type="button" id="q-show-ans" style="padding:8px 18px; border-radius:999px; border:1px solid #94a3b8; background:rgba(148,163,184,0.12); color:#e2e8f0; cursor:pointer; font-size:14px;">显示答案</button>
  `;
  els.qPlay.insertAdjacentElement('afterend', row);

  document.getElementById('q-play-ipa').addEventListener('click', () => {
    if (currentTarget) playPhonetic(currentTarget.file, currentWord);
  });
  document.getElementById('q-show-ans').addEventListener('click', () => {
    if (!answered) revealAnswer(null, false);
  });
}

// 把「点读记忆」卡片直接搬运到反馈区作为答案展示，并附带清浊音对比按钮
function renderAnswerCard(prefixHtml, statusClass) {
  els.qFeedback.className = `quiz-feedback ${statusClass}`;
  els.qFeedback.innerHTML = `
    <div style="margin-bottom:10px;">${prefixHtml}</div>
    <div id="q-answer-card" style="text-align:left; max-width:340px; margin:0 auto;"></div>
  `;
  const cardWrap = document.getElementById('q-answer-card');
  renderCards(cardWrap, [currentTarget], stars, {
    onSpeak: (text) => {
      const found = PHONETICS.find(p => p.ipa === text);
      if (found) {
        playPhonetic(found.file, found.ex[0][0]);
      } else {
        speak(text);
      }
    },
    onToggleStar: (ipa) => {
      if (stars.has(ipa)) stars.delete(ipa);
      else stars.add(ipa);
      saveStars();
      renderAll();
      renderAnswerCard(prefixHtml, statusClass);
    }
  });

  // 清浊辅音成对对比按钮
  const pairIpa = PAIR_MAP[currentTarget.ipa];
  if (pairIpa) {
    const pairObj = PHONETICS.find(p => p.ipa === pairIpa);
    if (pairObj) {
      const pairWrap = document.createElement('div');
      pairWrap.style.cssText = 'text-align:center; margin-top:10px;';
      const pairBtn = document.createElement('button');
      pairBtn.type = 'button';
      pairBtn.textContent = `对比对应音：${pairIpa}（点此听）`;
      pairBtn.style.cssText = 'padding:6px 14px; border-radius:999px; border:1px solid #38bdf8; background:rgba(56,189,248,0.12); color:#e2e8f0; cursor:pointer; font-size:13px;';
      pairBtn.addEventListener('click', () => playPhonetic(pairObj.file, pairObj.ex[0][0]));
      pairWrap.appendChild(pairBtn);
      cardWrap.appendChild(pairWrap);
    }
  }
}

function revealAnswer(btn, isCorrect) {
  answered = true;
  const allBtns = els.qOptions.querySelectorAll('.opt-btn');
  allBtns.forEach(b => (b.disabled = true));

  allBtns.forEach(b => {
    if (b.querySelector('.opt-ipa')?.textContent === currentTarget.ipa) {
      b.classList.add('correct');
    }
  });

  if (btn === null) {
    streak = 0;
    if (!stars.has(currentTarget.ipa)) {
      stars.add(currentTarget.ipa);
      saveStars();
      renderAll();
    }
    renderAnswerCard(`本题参考单词：<strong>${currentWord}</strong>（${currentZh}）`, 'ok');
  } else if (isCorrect) {
    total++;
    streak++;
    right++;
    btn.classList.add('correct');
    renderAnswerCard(`✅ 正确！参考单词：<strong>${currentWord}</strong>（${currentZh}）`, 'ok');
  } else {
    total++;
    streak = 0;
    btn.classList.add('wrong');
    if (!stars.has(currentTarget.ipa)) {
      stars.add(currentTarget.ipa);
      saveStars();
      renderAll();
    }
    renderAnswerCard(`❌ 正确答案如下 · 参考单词：<strong>${currentWord}</strong>（${currentZh}）`, 'err');
  }

  renderQuizStats(els, { streak, total, right });
  els.qNext.style.display = 'inline-block';
}

function nextQuestion() {
  ensureQuizHelperBtns();
  answered = false;
  els.qFeedback.innerHTML = '';
  els.qFeedback.className = 'quiz-feedback';
  els.qNext.style.display = 'none';

  let pool = getFilteredList();
  if (pool.length < 4) pool = PHONETICS;

  currentTarget = pool[Math.floor(Math.random() * pool.length)];
  // 固定使用原音自带的第一个主例词，不再随机抽其它单词
  const [word, zh] = currentTarget.ex[0];
  currentWord = word;
  currentZh = zh;

  // 主按钮：显示极简 SVG 喇叭 +「单词」
  els.qPlay.style.display = 'inline-flex';
  els.qPlay.style.alignItems = 'center';
  els.qPlay.style.justifyContent = 'center';
  els.qPlay.innerHTML = `${SPEAKER_ICON}单词`;

  els.qHint.style.cssText = 'margin:0 0 22px; font-size:14px; color:#94a3b8; line-height:1.6;';
  els.qHint.innerHTML = `听单词选音标 · 当前单词：<strong style="color:#f1f5f9; font-size:16px; margin:0 2px;">${currentWord}</strong>（${currentZh}）`;

  const sameCat = PHONETICS.filter(p => p.cat === currentTarget.cat && p.ipa !== currentTarget.ipa);
  const others = PHONETICS.filter(p => p.ipa !== currentTarget.ipa && !sameCat.includes(p));
  const distractors = shuffle([...shuffle(sameCat), ...shuffle(others)]).slice(0, 3);
  const options = shuffle([currentTarget, ...distractors]);

  els.qOptions.innerHTML = '';
  options.forEach(opt => {
    const btn = document.createElement('button');
    btn.className = 'opt-btn';
    btn.innerHTML = `
      <span class="opt-ipa">${opt.ipa}</span>
      ${opt.letters ? `<span class="opt-letters">${opt.letters}</span>` : ''}
    `;
    btn.addEventListener('click', () => {
      if (!answered) revealAnswer(btn, opt.ipa === currentTarget.ipa);
    });
    els.qOptions.appendChild(btn);
  });

  // 进题默认播「单词」发音（原音仅在点击「原音」按钮时发声）
  speak(currentWord);
}

// 事件绑定
els.btnLearn.addEventListener('click', () => setMode('learn'));
els.btnQuiz.addEventListener('click', () => setMode('quiz'));
els.qBack.addEventListener('click', () => setMode('learn'));
els.qPlay.addEventListener('click', () => {
  if (currentWord) speak(currentWord);
});
els.qNext.addEventListener('click', nextQuestion);

// 初始化
initVoice(els.voiceNote);
renderAll();
renderQuizStats(els, { streak, total, right });

// 键盘快捷键（仅在「听音辨音」模式下生效）
document.addEventListener('keydown', (e) => {
  if (mode !== 'quiz') return;
  if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;

  const key = e.key;

  if (key === ' ') {
    e.preventDefault();
    if (currentWord) speak(currentWord);
  } else if (key === 'r' || key === 'R') {
    if (currentTarget) playPhonetic(currentTarget.file, currentWord);
  } else if (['1', '2', '3', '4'].includes(key)) {
    if (!answered) {
      const idx = Number(key) - 1;
      const btns = els.qOptions.querySelectorAll('.opt-btn');
      if (btns[idx]) btns[idx].click();
    }
  } else if (key === 'Enter') {
    e.preventDefault();
    if (answered) {
      nextQuestion();
    } else {
      revealAnswer(null, false);
    }
  }
});

// ===== 极简「意见反馈」悬浮按钮 + 弹窗（对接 Supabase 统一表） =====
(function initFeedbackWidget() {
  const fab = document.createElement('button');
  fab.type = 'button';
  fab.textContent = '意见反馈';
  fab.style.cssText = `
    position: fixed; right: 20px; bottom: 20px; z-index: 999;
    padding: 8px 14px; border-radius: 999px;
    border: 1px solid #334155; background: rgba(15,23,42,0.92);
    color: #cbd5e1; font-size: 13px; cursor: pointer;
    backdrop-filter: blur(8px); box-shadow: 0 4px 14px rgba(0,0,0,0.35);
    transition: border-color 0.2s, color 0.2s;
  `;
  fab.addEventListener('mouseenter', () => {
    fab.style.borderColor = '#38bdf8';
    fab.style.color = '#f8fafc';
  });
  fab.addEventListener('mouseleave', () => {
    fab.style.borderColor = '#334155';
    fab.style.color = '#cbd5e1';
  });
  document.body.appendChild(fab);

  const mask = document.createElement('div');
  mask.style.cssText = `
    display: none; position: fixed; inset: 0; z-index: 1000;
    background: rgba(2,6,23,0.72); backdrop-filter: blur(4px);
    align-items: center; justify-content: center; padding: 16px;
  `;
  mask.innerHTML = `
    <div style="width:100%; max-width:380px; background:#0f172a; border:1px solid #1e293b; border-radius:16px; padding:20px; color:#e2e8f0; box-shadow:0 20px 50px rgba(0,0,0,0.5);">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
        <h3 style="margin:0; font-size:16px; font-weight:600;">意见反馈</h3>
        <button type="button" id="fb-close" style="background:none; border:none; color:#94a3b8; font-size:18px; cursor:pointer; padding:2px 6px;">✕</button>
      </div>
      <div style="display:flex; gap:8px; margin-bottom:12px; flex-wrap:wrap;" id="fb-types">
        <button type="button" data-type="发音有误" class="fb-type active" style="padding:5px 12px; border-radius:999px; border:1px solid #38bdf8; background:rgba(56,189,248,0.18); color:#f8fafc; font-size:12px; cursor:pointer;">发音有误</button>
        <button type="button" data-type="界面建议" class="fb-type" style="padding:5px 12px; border-radius:999px; border:1px solid #334155; background:transparent; color:#94a3b8; font-size:12px; cursor:pointer;">界面建议</button>
        <button type="button" data-type="其他" class="fb-type" style="padding:5px 12px; border-radius:999px; border:1px solid #334155; background:transparent; color:#94a3b8; font-size:12px; cursor:pointer;">其他</button>
      </div>
      <textarea id="fb-text" rows="4" placeholder="请描述你遇到的问题或建议（例如某个音标发音不对、想加什么功能）..." style="width:100%; box-sizing:border-box; border-radius:10px; border:1px solid #334155; background:#020617; color:#f1f5f9; padding:10px 12px; font-size:13px; resize:vertical; outline:none; font-family:inherit;"></textarea>
      <div id="fb-msg" style="min-height:18px; font-size:12px; color:#38bdf8; margin-top:8px;"></div>
      <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:10px;">
        <button type="button" id="fb-copy" style="padding:7px 14px; border-radius:8px; border:1px solid #334155; background:transparent; color:#cbd5e1; font-size:13px; cursor:pointer;">复制内容</button>
        <button type="button" id="fb-submit" style="padding:7px 16px; border-radius:8px; border:none; background:#0284c7; color:#fff; font-size:13px; font-weight:500; cursor:pointer;">提交反馈</button>
      </div>
    </div>
  `;
  document.body.appendChild(mask);

  let selectedType = '发音有误';
  const textEl = mask.querySelector('#fb-text');
  const msgEl = mask.querySelector('#fb-msg');

  const openModal = () => {
    msgEl.textContent = '';
    mask.style.display = 'flex';
    textEl.focus();
  };
  const closeModal = () => {
    mask.style.display = 'none';
  };

  fab.addEventListener('click', openModal);
  mask.querySelector('#fb-close').addEventListener('click', closeModal);
  mask.addEventListener('click', (e) => {
    if (e.target === mask) closeModal();
  });

  mask.querySelectorAll('.fb-type').forEach(btn => {
    btn.addEventListener('click', () => {
      selectedType = btn.dataset.type;
      mask.querySelectorAll('.fb-type').forEach(b => {
        const active = b === btn;
        b.style.borderColor = active ? '#38bdf8' : '#334155';
        b.style.background = active ? 'rgba(56,189,248,0.18)' : 'transparent';
        b.style.color = active ? '#f8fafc' : '#94a3b8';
      });
    });
  });

  mask.querySelector('#fb-copy').addEventListener('click', async () => {
    const content = textEl.value.trim();
    if (!content) {
      msgEl.textContent = '请先输入反馈内容';
      return;
    }
    const formatted = `[48音标反馈 - ${selectedType}] ${content}`;
    try {
      await navigator.clipboard.writeText(formatted);
      msgEl.textContent = '已复制到剪贴板！';
    } catch {
      msgEl.textContent = '复制失败，请手动选中复制';
    }
  });

  mask.querySelector('#fb-submit').addEventListener('click', async () => {
    const content = textEl.value.trim();
    if (!content) {
      msgEl.textContent = '请先输入反馈内容';
      return;
    }
    const submitBtn = mask.querySelector('#fb-submit');
    submitBtn.disabled = true;
    msgEl.textContent = '提交中...';

    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/feedback`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`
        },
        body: JSON.stringify({
          page: 'phonetics',
          type: selectedType,
          content
        })
      });
      if (!res.ok) throw new Error('提交失败');
      textEl.value = '';
      msgEl.textContent = '感谢反馈！已收到记录。';
      setTimeout(closeModal, 900);
    } catch (err) {
      msgEl.textContent = '提交失败，请检查 Key 或点「复制内容」';
    } finally {
      submitBtn.disabled = false;
    }
  });
})();