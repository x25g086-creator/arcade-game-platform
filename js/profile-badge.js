(function () {
  let profileMap = {}; // username / decoded / nickname -> profile
  let playTimer = null;
  let activeGame = null;

  function decodeUsername(raw) {
    if (!raw || !raw.startsWith('u_')) return raw;
    try {
      const hex = raw.slice(2);
      const bytes = new Uint8Array(hex.match(/.{1,2}/g).map(h => parseInt(h, 16)));
      return new TextDecoder().decode(bytes);
    } catch {
      return raw;
    }
  }

  function getSafeDisplayName(profile) {
    if (!profile) return 'Player';
    if (window.getDisplayName) {
      return window.getDisplayName(profile);
    }
    return (profile.nickname && profile.nickname.trim())
      || decodeUsername(profile.username)
      || 'Player';
  }

  function formatDuration(totalSec) {
    const sec = Math.max(0, Math.floor(totalSec || 0));
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    if (h > 0) return `${h}小时 ${m}分钟`;
    if (m > 0) return `${m}分钟`;
    return `${sec}秒`;
  }

  // 外部展示：管理员只显示「🛡️ 管理员」，普通用户只显示总时长等级「Lv.X」
  function getBadgeHtml(profile) {
    if (!profile) return '';
    const lv = profile.level || 1;
    const role = profile.role || 'user';

    if (role === 'admin') {
      return `<span class="role-badge role-admin">🛡️ 管理员</span>`;
    }
    if (role === 'mod') {
      return `<span class="role-badge role-mod">🔧 房管</span>`;
    }
    if (role === 'vip') {
      return `<span class="role-badge role-vip">👑 VIP</span>`;
    }

    // 每 5 级一档渲染区分
    const tier = Math.min(5, Math.floor(lv / 5));
    return `<span class="role-badge lv-tier-${tier}">Lv.${lv}</span>`;
  }

  async function loadAllProfiles() {
    const sb = window.ArcadeCloud && window.ArcadeCloud.sb;
    if (!sb) return;

    const { data, error } = await sb
      .from('profiles')
      .select('id, username, nickname, role, level, exp');

    if (error || !data) return;

    const nextMap = {};
    data.forEach(p => {
      const decoded = decodeUsername(p.username);
      nextMap[p.username] = p;
      nextMap[decoded] = p;
      if (p.nickname && p.nickname.trim()) {
        nextMap[p.nickname.trim()] = p;
      }
    });
    profileMap = nextMap;

    const { data: sessionData } = await sb.auth.getSession();
    const user = sessionData && sessionData.session && sessionData.session.user;
    if (user) {
      const me = data.find(p => p.id === user.id) || null;
      if (me) {
        window.currentUserProfile = me;
        // 拿到最新昵称后，立刻刷新一次顶部栏按钮文字
        if (window.ArcadeCloud && window.ArcadeCloud.updateAuthUI) {
          window.ArcadeCloud.updateAuthUI();
        }
      }
    }
  }

  function renderHeaderBadge() {
    const btn = document.getElementById('open-profile-btn');
    const profile = window.currentUserProfile;
    if (!btn || !profile) return;

    const old = btn.querySelector('.role-badge');
    if (old) old.remove();
    btn.insertAdjacentHTML('beforeend', getBadgeHtml(profile));
  }

  // 点击玩家名字弹出详情卡片（昵称 + 账号 + 总时长 + 各游戏分类时长）
  async function openPlayerCard(profile) {
    const sb = window.ArcadeCloud && window.ArcadeCloud.sb;
    if (!sb || !profile) return;

    let modal = document.getElementById('player-info-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'player-info-modal';
      modal.className = 'modal-backdrop';
      modal.innerHTML = `
        <div class="auth-modal" style="max-width:360px;">
          <div class="auth-modal-header">
            <h3 id="pi-title">玩家信息</h3>
            <button type="button" id="pi-close-btn" class="secondary" style="padding:4px 10px;">✕</button>
          </div>
          <div id="pi-body" style="font-size:0.86rem; color:#e2e8f0; line-height:1.7;">加载中...</div>
        </div>
      `;
      document.body.appendChild(modal);
      modal.querySelector('#pi-close-btn').onclick = () => modal.classList.add('hidden');
      modal.onclick = e => { if (e.target === modal) modal.classList.add('hidden'); };
    }

    const displayName = getSafeDisplayName(profile);
    const rawAccount = decodeUsername(profile.username);
    modal.querySelector('#pi-title').innerHTML = `${displayName} ${getBadgeHtml(profile)}`;
    modal.querySelector('#pi-body').innerHTML = '加载游戏时长中...';
    modal.classList.remove('hidden');

    const { data: rows } = await sb
      .from('user_game_playtime')
      .select('game_name, seconds')
      .eq('user_id', profile.id)
      .order('seconds', { ascending: false });

    const totalSec = profile.exp || 0;
    let html = `
      <div style="padding:10px 12px; background:#0b0c12; border-radius:10px; margin-bottom:12px;">
        <div style="color:#94a3b8; font-size:0.8rem;">账号：<strong>${rawAccount}</strong></div>
        <div>总时长等级：<strong style="color:#38bdf8;">Lv.${profile.level || 1}</strong></div>
        <div>平台总游戏时长：<strong>${formatDuration(totalSec)}</strong></div>
      </div>
      <div style="font-weight:700; margin-bottom:6px; color:#cbd5e1;">🎮 游戏时长分类</div>
    `;

    if (!rows || rows.length === 0) {
      html += `<div style="color:#64748b; font-size:0.82rem;">暂无游戏时长记录</div>`;
    } else {
      html += `<div style="display:flex; flex-direction:column; gap:6px;">`;
      rows.forEach(r => {
        html += `
          <div style="display:flex; justify-content:space-between; background:#1c1f2e; padding:7px 10px; border-radius:8px;">
            <span>${r.game_name}</span>
            <strong style="color:#7dd3fc;">${formatDuration(r.seconds)}</strong>
          </div>
        `;
      });
      html += `</div>`;
    }

    modal.querySelector('#pi-body').innerHTML = html;
  }

  // 给排行榜、留言板、房间卡片加标识 + 点击查看详情 + 管理员「置顶/删除」按钮
  function decorateNames() {
    const isMod = ['admin', 'mod'].includes(window.currentUserProfile?.role);

    const selectors = [
      '#comment-list .comment-meta strong',
      '#leaderboard-list .player-cell',
      '#live-rooms-grid .room-card-top span:first-child',
      '#live-rooms-grid .room-card-top strong'
    ];

    selectors.forEach(sel => {
      document.querySelectorAll(sel).forEach(el => {
        const rawText = el.dataset.playerName || el.textContent.trim();
        const profile = profileMap[rawText];
        if (!profile) return;

        el.dataset.playerName = rawText;

        // 附加徽章（评论/排行外部只显示总等级或身份）
        if (!el.querySelector('.role-badge')) {
          el.insertAdjacentHTML('beforeend', getBadgeHtml(profile));
        }

        // 绑定点击查看该玩家详细游戏时长
        if (!el.dataset.cardBound) {
          el.dataset.cardBound = '1';
          el.style.cursor = 'pointer';
          el.title = '点击查看玩家详情与游戏时长';
          el.addEventListener('click', e => {
            e.stopPropagation();
            openPlayerCard(profile);
          });
        }
      });
    });

    // 管理员专属：留言板「置顶 / 删除」按钮
    if (isMod) {
      document.querySelectorAll('#comment-list .comment-item').forEach(item => {
        if (item.querySelector('.mod-actions')) return;
        const meta = item.querySelector('.comment-meta');
        const commentId = item.dataset.id || item.getAttribute('data-comment-id');
        if (!meta || !commentId) return;

        const bar = document.createElement('span');
        bar.className = 'mod-actions';
        bar.style.cssText = 'display:inline-flex; gap:4px; margin-left:6px;';
        bar.innerHTML = `
          <button type="button" class="secondary mod-pin-btn" style="padding:1px 6px; font-size:0.68rem;">置顶</button>
          <button type="button" class="danger mod-del-btn" style="padding:1px 6px; font-size:0.68rem;">删除</button>
        `;
        meta.appendChild(bar);

        bar.querySelector('.mod-del-btn').onclick = async () => {
          const sb = window.ArcadeCloud && window.ArcadeCloud.sb;
          if (!sb || !confirm('确定删除这条留言吗？')) return;
          const { error } = await sb.from('arcade_comments').delete().eq('id', commentId);
          if (!error) item.remove();
        };

        bar.querySelector('.mod-pin-btn').onclick = async () => {
          const sb = window.ArcadeCloud && window.ArcadeCloud.sb;
          if (!sb) return;
          const nextPinned = item.dataset.pinned !== '1';
          const { error } = await sb
            .from('arcade_comments')
            .update({ is_pinned: nextPinned })
            .eq('id', commentId);
          if (!error) {
            item.dataset.pinned = nextPinned ? '1' : '0';
            bar.querySelector('.mod-pin-btn').textContent = nextPinned ? '取消置顶' : '置顶';
            item.style.border = nextPinned ? '1px solid rgba(56,189,248,0.6)' : '';
          }
        };
      });
    }
  }

  // 自动统计当前全屏游戏在线时长（每 60 秒上报一次）
  function startPlaytimeTracker() {
    const overlay = document.getElementById('fullscreen-game-overlay');
    if (!overlay) return;

    const checkLoop = () => {
      const visible = overlay.style.display !== 'none';
      const titleEl = document.getElementById('fs-game-title');
      const gameName = titleEl ? titleEl.textContent.trim() : '';

      if (visible && gameName) {
        if (!activeGame || activeGame.name !== gameName) {
          activeGame = { id: gameName, name: gameName };
        }
      } else {
        activeGame = null;
      }
    };

    if (playTimer) clearInterval(playTimer);
    playTimer = setInterval(async () => {
      checkLoop();
      if (!activeGame || !window.currentUserProfile) return;
      const sb = window.ArcadeCloud && window.ArcadeCloud.sb;
      if (!sb) return;

      await sb.rpc('add_playtime', {
        p_game_id: activeGame.id,
        p_game_name: activeGame.name,
        p_seconds: 60
      });
      await loadAllProfiles();
      renderHeaderBadge();
    }, 60000);
  }

  async function refresh() {
    await loadAllProfiles();
    renderHeaderBadge();
    decorateNames();
  }

  function watchDynamicLists() {
    const ids = ['comment-list', 'leaderboard-list', 'live-rooms-grid'];
    const observer = new MutationObserver(() => decorateNames());
    ids.forEach(id => {
      const target = document.getElementById(id);
      if (target) observer.observe(target, { childList: true, subtree: true });
    });
  }

  window.ArcadeRole = {
    refresh,
    getBadgeHtml,
    openPlayerCard,
    isAdmin: () => window.currentUserProfile?.role === 'admin',
    isModOrAdmin: () => ['admin', 'mod'].includes(window.currentUserProfile?.role)
  };

  window.addEventListener('DOMContentLoaded', () => {
    watchDynamicLists();
    startPlaytimeTracker();
    setTimeout(refresh, 600);
  });
})();