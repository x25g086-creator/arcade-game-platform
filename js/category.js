(function () {
  let allGames = [];

  // 分类名称映射（已去除语音房/开黑）
  const CATEGORY_META = [
    { key: 'tower-defense', zh: '塔防游戏', ja: 'タワーディフェンス' },
    { key: 'action',        zh: '动作闯关', ja: 'アクション' },
    { key: 'puzzle',        zh: '益智休闲', ja: 'パズル・カジュアル' },
    { key: 'battle',        zh: '对战游戏', ja: '対戦ゲーム' },
    { key: 'multiplayer',   zh: '联机游戏', ja: 'マルチプレイ' }
  ];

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
      <div class="game-tile game-mini-tile" data-game="${g.game_key}">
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

    if (!allGames.length) {
      container.innerHTML = '<div style="color:#64748b; font-size:0.85rem; padding:18px 0;">暂时还没有游戏</div>';
      return;
    }

    const categorySectionsHtml = CATEGORY_META.map(cat => {
      const list = allGames.filter(g => g.category === cat.key);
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