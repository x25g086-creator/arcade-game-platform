(function () {
  let allGames = [];

  // 分类名称映射（已新增学习工具）
  const CATEGORY_META = [
    { key: 'tower-defense', zh: '塔防游戏', ja: 'タワーディフェンス' },
    { key: 'action',        zh: '动作闯关', ja: 'アクション' },
    { key: 'puzzle',        zh: '益智休闲', ja: 'パズル・カジュアル' },
    { key: 'battle',        zh: '对战游戏', ja: '対戦ゲーム' },
    { key: 'multiplayer',   zh: '联机游戏', ja: 'マルチプレイ' },
    { key: 'learning',      zh: '学习工具', ja: '学習ツール' }
  ];

  // 本地集成的开源学习工具（不依赖 Supabase 也能直接显示）
  const LOCAL_ITEMS = [
    {
      game_key: 'qwerty-learner',
      category: 'learning',
      title_zh: '单词打字',
      title_ja: '単語タイピング',
      // 用内置的深蓝渐变 SVG 封面，居中显示「⌨️ 单词打字」视觉更统一
      cover_url: "data:image/svg+xml;charset=UTF-8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 320 180'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0%25' y1='0%25' x2='100%25' y2='100%25'%3E%3Cstop offset='0%25' stop-color='%231e3a8a'/%3E%3Cstop offset='100%25' stop-color='%230ea5e9'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='320' height='180' fill='url(%23g)'/%3E%3Crect x='95' y='52' width='130' height='56' rx='10' fill='rgba(255,255,255,0.16)' stroke='rgba(255,255,255,0.35)' stroke-width='2'/%3E%3Ctext x='160' y='91' font-family='system-ui,sans-serif' font-size='30' font-weight='700' fill='%23ffffff' text-anchor='middle'%3EABC%3C/text%3E%3Ctext x='160' y='138' font-family='system-ui,sans-serif' font-size='15' fill='rgba(255,255,255,0.85)' text-anchor='middle'%3E%E9%94%AE%E7%9B%98%E5%8D%95%E8%AF%8D%E7%BB%83%E4%B9%A0%3C/text%3E%3C/svg%3E",
      direct_url: './qwerty/index.html',
      desktop_only: true,
      sort_order: 1
    },
    {
      game_key: 'typewords',
      category: 'learning',
      title_zh: 'TypeWords 背单词',
      title_ja: 'TypeWords 単語学習',
      cover_url: "data:image/svg+xml;charset=UTF-8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 320 180'%3E%3Cdefs%3E%3ClinearGradient id='g2' x1='0%25' y1='0%25' x2='100%25' y2='100%25'%3E%3Cstop offset='0%25' stop-color='%234c1d95'/%3E%3Cstop offset='100%25' stop-color='%230891b2'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='320' height='180' fill='url(%23g2)'/%3E%3Crect x='75' y='52' width='170' height='56' rx='10' fill='rgba(255,255,255,0.16)' stroke='rgba(255,255,255,0.35)' stroke-width='2'/%3E%3Ctext x='160' y='89' font-family='system-ui,sans-serif' font-size='26' font-weight='700' fill='%23ffffff' text-anchor='middle'%3EWORDS%3C/text%3E%3Ctext x='160' y='138' font-family='system-ui,sans-serif' font-size='15' fill='rgba(255,255,255,0.85)' text-anchor='middle'%3E%E8%B7%9F%E6%89%93%20%C2%B7%20%E5%90%AC%E5%86%99%20%C2%B7%20%E9%BB%98%E5%86%99%3C/text%3E%3C/svg%3E",
      direct_url: './typewords/words/index.html',
      desktop_only: true,
      sort_order: 2
    },
    {
      game_key: 'echoes-of-babel',
      category: 'learning',
      title_zh: '巴别回响 · 声纹打字',
      title_ja: 'バベルの残響',
      cover_url: "data:image/svg+xml;charset=UTF-8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 320 180'%3E%3Cdefs%3E%3ClinearGradient id='g3' x1='0%25' y1='0%25' x2='100%25' y2='100%25'%3E%3Cstop offset='0%25' stop-color='%23090d16'/%3E%3Cstop offset='100%25' stop-color='%230284c7'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='320' height='180' fill='url(%23g3)'/%3E%3Ccircle cx='160' cy='80' r='34' fill='none' stroke='%2338bdf8' stroke-width='2' opacity='0.5'/%3E%3Ccircle cx='160' cy='80' r='22' fill='none' stroke='%23fbbf24' stroke-width='2' opacity='0.7'/%3E%3Ctext x='160' y='86' font-family='system-ui,sans-serif' font-size='20' font-weight='800' fill='%23ffffff' text-anchor='middle'%3EBABEL%3C/text%3E%3Ctext x='160' y='142' font-family='system-ui,sans-serif' font-size='14' fill='rgba(255,255,255,0.85)' text-anchor='middle'%3E%E5%90%AC%E9%9F%B3%E7%9B%B2%E6%89%93%20%C2%B7%20%E5%AE%BF%E6%95%8C%E5%A4%8D%E4%BB%87%3C/text%3E%3C/svg%3E",
      direct_url: './babel/babel.html',
      desktop_only: true,
      sort_order: 3
    },
    {
      game_key: 'phonetics',
      category: 'learning',
      title_zh: '48 英语音标专项记忆',
      title_ja: '48 英語発音記号メモリー',
      cover_url: "data:image/svg+xml;charset=UTF-8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 320 180'%3E%3Cdefs%3E%3ClinearGradient id='g4' x1='0%25' y1='0%25' x2='100%25' y2='100%25'%3E%3Cstop offset='0%25' stop-color='%230f172a'/%3E%3Cstop offset='100%25' stop-color='%2310b981'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='320' height='180' fill='url(%23g4)'/%3E%3Crect x='90' y='48' width='140' height='60' rx='12' fill='rgba(255,255,255,0.14)' stroke='rgba(255,255,255,0.38)' stroke-width='2'/%3E%3Ctext x='160' y='88' font-family='system-ui,sans-serif' font-size='30' font-weight='800' fill='%23ffffff' text-anchor='middle'%3E%2Fi%CB%90%2F%3C/text%3E%3Ctext x='160' y='138' font-family='system-ui,sans-serif' font-size='14' fill='rgba(255,255,255,0.88)' text-anchor='middle'%3E%E7%82%B9%E8%AF%BB%E8%AE%B0%E5%BF%86%20%C2%B7%20%E5%90%AC%E9%9F%B3%E8%BE%A8%E9%9F%B3%3C/text%3E%3C/svg%3E",
      direct_url: './phonetics/index.html',
      desktop_only: false,
      sort_order: 4
    }
  ];

  function isMobileDevice() {
    return window.innerWidth <= 768 || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  }

  function showDesktopOnlyNotice(frame, lang) {
    const isJa = lang === 'ja';
    const titleText = isJa ? 'PCキーボードでの学習を推奨' : '建议使用电脑端键盘练习';
    const descText = isJa
      ? 'Qwerty Learner は物理キーボードの打鍵感覚と単語記憶を同時に鍛えるツールです。快適な体験のため、パソコンのブラウザからアクセスしてください。'
      : 'Qwerty Learner 是专为实体键盘工作者设计的单词与肌肉记忆练习工具。手机端触屏体验受限，建议在电脑端打开本平台使用。';
    const tipText = isJa
      ? '※ スマホ向けのタッチ学習ツールも順次追加予定です。'
      : '※ 后续将在「学习工具」中补充适合手机触屏的学习项目。';
    const btnText = isJa ? 'ロビーに戻る' : '返回大厅';

    const noticeHtml = `
      <!DOCTYPE html>
      <html lang="${isJa ? 'ja' : 'zh'}">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <style>
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body {
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 24px;
            background: radial-gradient(circle at top, #172554 0%, #090d16 70%);
            color: #f8fafc;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
          }
          .notice-card {
            width: 100%;
            max-width: 360px;
            padding: 32px 24px;
            border-radius: 18px;
            background: rgba(15, 23, 42, 0.88);
            border: 1px solid rgba(56, 189, 248, 0.3);
            box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45);
            text-align: center;
          }
          .icon {
            font-size: 46px;
            margin-bottom: 14px;
            line-height: 1;
          }
          h2 {
            font-size: 1.2rem;
            color: #e0f2fe;
            margin-bottom: 12px;
          }
          p {
            font-size: 0.9rem;
            line-height: 1.65;
            color: #cbd5e1;
            margin-bottom: 14px;
          }
          .tip {
            font-size: 0.78rem;
            color: #94a3b8;
            background: rgba(30, 41, 59, 0.7);
            padding: 10px 12px;
            border-radius: 10px;
            margin-bottom: 22px;
          }
          button {
            width: 100%;
            padding: 11px 16px;
            border: none;
            border-radius: 10px;
            background: linear-gradient(135deg, #0284c7, #38bdf8);
            color: #fff;
            font-size: 0.92rem;
            font-weight: 600;
            cursor: pointer;
          }
        </style>
      </head>
      <body>
        <div class="notice-card">
          <div class="icon">⌨️</div>
          <h2>${titleText}</h2>
          <p>${descText}</p>
          <div class="tip">${tipText}</div>
          <button onclick="window.parent.document.getElementById('fs-close-btn')?.click()">${btnText}</button>
        </div>
      </body>
      </html>
    `;

    frame.removeAttribute('src');
    frame.srcdoc = noticeHtml;
  }

  async function fetchGames() {
    const sb = window.ArcadeCloud && window.ArcadeCloud.sb;
    if (!sb) return [];

    const { data, error } = await sb
      .from('games')
      .select('*')
      .order('sort_order', { ascending: true });

    if (error || !data) {
      console.warn('获取游戏列表失败:', error);
      return [];
    }
    return data;
  }

  function buildCardHtml(g, lang) {
    const title = lang === 'ja' ? g.title_ja : g.title_zh;
    const hasVideo = Boolean(g.preview_video_url);
    return `
      <div class="game-tile game-mini-tile"
           data-game="${g.game_key}"
           ${g.direct_url ? `data-url="${g.direct_url}"` : ''}
           ${g.desktop_only ? 'data-desktop-only="true"' : ''}>
        <div class="game-card-media game-mini-media">
          <img class="game-cover" src="${g.cover_url}" alt="${title}" loading="lazy" />
          ${hasVideo ? `
            <video class="game-preview" muted loop playsinline preload="none">
              <source src="${g.preview_video_url}" type="video/mp4" />
            </video>
          ` : ''}
        </div>
        <div class="game-tile-info">
          <span class="game-tile-name">${title}</span>
        </div>
      </div>
    `;
  }

  function renderGames() {
    const container = document.getElementById('game-showcase-grid');
    if (!container) return;

    const lang = localStorage.getItem('arcade_lang') || 'zh';
    const combinedList = [...allGames, ...LOCAL_ITEMS];

    if (!combinedList.length) {
      container.innerHTML = '<div style="color:#64748b; font-size:0.85rem; padding:18px 0;">暂时还没有游戏</div>';
      return;
    }

    const categorySectionsHtml = CATEGORY_META.map(cat => {
      const list = combinedList.filter(g => g.category === cat.key);
      if (!list.length) return '';
      const catTitle = lang === 'ja' ? cat.ja : cat.zh;
      return `
        <section class="cg-section" id="cat-section-${cat.key}">
          <div class="cg-section-header">
            <h3 class="cg-section-title">${catTitle}</h3>
          </div>
          <div class="cg-grid">
            ${list.map(g => buildCardHtml(g, lang)).join('')}
          </div>
        </section>
      `;
    }).join('');

    container.style.display = 'block';
    container.innerHTML = categorySectionsHtml;

    container.querySelectorAll('.game-mini-tile').forEach(tile => {
      tile.addEventListener('click', () => {
        if (tile.dataset.url) {
          const overlay = document.getElementById('fullscreen-game-overlay');
          const frame = document.getElementById('fs-game-frame');
          const title = document.getElementById('fs-game-title');
          const nameEl = tile.querySelector('.game-tile-name');

          if (overlay && frame) {
            if (title && nameEl) title.textContent = nameEl.textContent;
            const pad = document.getElementById('mobile-gamepad');
            if (pad) pad.style.display = 'none';

            if (tile.dataset.desktopOnly === 'true' && isMobileDevice()) {
              showDesktopOnlyNotice(frame, lang);
            } else {
              frame.removeAttribute('srcdoc');
              frame.src = tile.dataset.url;
              frame.addEventListener('load', () => frame.focus(), { once: true });
            }

            overlay.style.display = 'flex';
            return;
          }
        }
        window.startGameByKey(tile.dataset.game, false);
      });
    });

    if (typeof window.initGamePreviews === 'function') {
      window.initGamePreviews();
    }
  }

  function bindCategoryBar() {
    const bar = document.getElementById('category-bar');
    if (!bar) return;

    bar.addEventListener('click', (e) => {
      const btn = e.target.closest('.cat-btn');
      if (!btn) return;

      const targetKey = btn.dataset.category;
      bar.querySelectorAll('.cat-btn').forEach(b => b.classList.toggle('active', b === btn));

      if (targetKey === 'all') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      const targetEl = document.getElementById(`cat-section-${targetKey}`);
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }

  window.ArcadeCategory = {
    async init() {
      bindCategoryBar();
      allGames = await fetchGames();
      renderGames();
    },
    refresh() {
      renderGames();
    }
  };
})();