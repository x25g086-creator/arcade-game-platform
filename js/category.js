(function () {
  let allGames = [];
  let currentCategory = 'featured';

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

  function renderGames() {
    const featuredSlot = document.getElementById('featured-game-slot');
    const miniGrid = document.getElementById('game-showcase-grid');
    if (!featuredSlot || !miniGrid) return;

    const lang = localStorage.getItem('arcade_lang') || 'zh';

    if (!allGames.length) {
      featuredSlot.innerHTML = '';
      miniGrid.innerHTML = '<div style="color:#64748b; font-size:0.85rem; padding:18px 0;">暂时还没有游戏</div>';
      return;
    }

    let featuredGames = [];
    let otherGames = [];

    if (currentCategory === 'featured') {
      // 推荐栏：展示所有 is_featured 为 true 的游戏（动态视频）
      featuredGames = allGames.filter(g => g.is_featured);
      if (!featuredGames.length) featuredGames = allGames.slice(0, 1);
      otherGames = [];
    } else if (currentCategory === 'all') {
      // 全部栏：所有游戏只显示静态封面图 + 文字（不放视频）
      featuredGames = [];
      otherGames = allGames;
    } else {
      // 其余分类栏：1 个动态推荐位 + 其余小图封面
      const filtered = allGames.filter(g => g.category === currentCategory);
      if (!filtered.length) {
        featuredSlot.innerHTML = '';
        miniGrid.innerHTML = '<div style="color:#64748b; font-size:0.85rem; padding:18px 0;">该分类暂时还没有游戏</div>';
        return;
      }
      featuredGames = [filtered.find(g => g.is_featured) || filtered[0]];
      const featuredKeys = new Set(featuredGames.map(g => g.game_key));
      otherGames = filtered.filter(g => !featuredKeys.has(g.game_key));
    }

    // 渲染动态视频推荐位
    featuredSlot.innerHTML = featuredGames.map(fg => {
      const fTitle = lang === 'ja' ? fg.title_ja : fg.title_zh;
      const hasVideo = Boolean(fg.preview_video_url);
      return `
        <div class="game-tile featured-tile" data-game="${fg.game_key}">
          <div class="game-card-media">
            <img class="game-cover" src="${fg.cover_url}" alt="${fTitle}" />
            ${hasVideo ? `
              <video class="game-preview" muted loop playsinline preload="none">
                <source src="${fg.preview_video_url}" type="video/mp4" />
              </video>
            ` : ''}
          </div>
          <div class="featured-badge">🔥 推荐</div>
          <div class="game-tile-overlay">
            <span class="game-tile-name">${fTitle}</span>
            <button type="button" class="tile-live-btn" onclick="event.stopPropagation(); window.startGameByKey('${fg.game_key}', true);">📡 LIVE</button>
          </div>
        </div>
      `;
    }).join('');

    // 渲染静态小图封面网格
    miniGrid.innerHTML = otherGames.map(g => {
      const title = lang === 'ja' ? g.title_ja : g.title_zh;
      return `
        <div class="game-mini-tile" data-game="${g.game_key}">
          <div class="game-mini-media">
            <img src="${g.cover_url}" alt="${title}" loading="lazy" />
          </div>
          <div class="game-mini-title">${title}</div>
        </div>
      `;
    }).join('');

    // 绑定点击启动事件（支持多个推荐位）
    featuredSlot.querySelectorAll('.featured-tile').forEach(tile => {
      tile.addEventListener('click', () => {
        window.startGameByKey(tile.dataset.game, false);
      });
    });
    miniGrid.querySelectorAll('.game-mini-tile').forEach(tile => {
      tile.addEventListener('click', () => {
        window.startGameByKey(tile.dataset.game, false);
      });
    });

    // 重新初始化动态视频预览（仅针对推荐位生效）
    if (featuredGames.length && typeof window.initGamePreviews === 'function') {
      window.initGamePreviews();
    }
  }

  function bindCategoryBar() {
    const bar = document.getElementById('category-bar');
    if (!bar) return;
    bar.addEventListener('click', (e) => {
      const btn = e.target.closest('.cat-btn');
      if (!btn) return;
      currentCategory = btn.dataset.category;
      bar.querySelectorAll('.cat-btn').forEach(b => b.classList.toggle('active', b === btn));
      renderGames();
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