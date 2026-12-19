/**
 * 统一获取玩家显示名（全局 Helper）
 * 优先级：nickname（昵称） > username（账号名） > 邮箱前缀 > 'Player'
 */
function getDisplayName(profile, fallback = 'Player') {
  if (!profile) return fallback;

  // 如果传入的是字符串（旧代码兼容），直接去空格返回
  if (typeof profile === 'string') {
    const str = profile.trim();
    return str || fallback;
  }

  // 1. 优先使用自定义昵称
  if (profile.nickname && profile.nickname.trim()) {
    return profile.nickname.trim();
  }

  // 2. 其次使用账号名 / 用户名
  if (profile.username && profile.username.trim()) {
    return profile.username.trim();
  }

  // 3. 再次尝试从邮箱提取 @ 前缀（避开自动生成的伪造后缀也可以在这里处理）
  if (profile.email && profile.email.includes('@')) {
    return profile.email.split('@')[0].trim() || fallback;
  }

  return fallback;
}

// 挂载到 window，确保多个 js 文件之间也能直接调用
window.getDisplayName = getDisplayName;

(function () {
  const { uiI18n, gameConfigs, renderAvatarHtml } = window.ArcadeAssets;
  let currentSelectedGame = 'td';
  let currentLang = localStorage.getItem('arcade_lang') || 'zh';
  let cloudSyncInterval = null;
  let isImmersiveMode = false;

  const fsFrame = document.getElementById('fs-game-frame');
  const overlay = document.getElementById('fullscreen-game-overlay');
  const fsTopBar = document.getElementById('fs-top-bar');
  const fsRestoreBarBtn = document.getElementById('fs-restore-bar-btn');
  const mobileGamepad = document.getElementById('mobile-gamepad');

  function applyLanguage(lang) {
    currentLang = lang;
    localStorage.setItem('arcade_lang', lang);
    const dict = uiI18n[lang] || uiI18n.zh;
    document.documentElement.lang = lang;

    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.dataset.i18n;
      if (dict[key]) el.textContent = dict[key];
    });

    document.getElementById('lang-toggle-btn').textContent = dict.toggle_label;
    document.getElementById('comment-input').placeholder =
      lang === 'zh' ? '写下你的攻略或感想...' : '攻略や感想を投稿...';

    const cfg = gameConfigs[currentSelectedGame];
    if (cfg) {
      document.getElementById('fs-game-title').textContent = (cfg[lang] || cfg.zh).logo;
    }

    window.ArcadeCloud.switchAuthTab('login');
    window.ArcadeCloud.updateAuthUI();
    window.ArcadeCloud.loadLeaderboard();
    window.ArcadeCloud.loadComments();
    window.ArcadeLive.loadLiveRooms();
  }

  document.getElementById('lang-toggle-btn').addEventListener('click', () => {
    applyLanguage(currentLang === 'ja' ? 'zh' : 'ja');
  });

  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', function () {
      const view = this.dataset.view;
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b === this));
      document.getElementById('view-lobby').classList.toggle('hidden', view !== 'lobby');
      document.getElementById('view-about').classList.toggle('hidden', view === 'lobby');
    });
  });

  // 点击游戏卡片启动游戏（动态预览已分离至 js/preview.js）
  document.querySelectorAll('.game-tile').forEach(tile => {
    tile.addEventListener('click', () => {
      window.startGameByKey(tile.dataset.game, false);
    });
  });

  window.startGameByKey = function (gameKey, autoGoLive) {
    currentSelectedGame = gameKey;
    const cfg = gameConfigs[gameKey];
    if (cfg) {
      document.getElementById('fs-game-title').textContent = (cfg[currentLang] || cfg.zh).logo;
    }
    launchGame(autoGoLive);
  };

  function enableImmersiveFallback(enable) {
    isImmersiveMode = enable;
    fsTopBar.classList.toggle('hidden', enable);
    fsRestoreBarBtn.classList.toggle('hidden', !enable);
    if (enable && screen.orientation && screen.orientation.lock) {
      screen.orientation.lock('landscape').catch(() => {});
    }
  }

  document.getElementById('fs-native-btn').addEventListener('click', () => {
    const reqFs = overlay.requestFullscreen || overlay.webkitRequestFullscreen;
    if (reqFs && !document.fullscreenElement && !document.webkitFullscreenElement) {
      reqFs.call(overlay).catch(() => enableImmersiveFallback(true));
    } else if (document.fullscreenElement || document.webkitFullscreenElement) {
      (document.exitFullscreen || document.webkitExitFullscreen).call(document).catch(() => {});
      enableImmersiveFallback(false);
    } else {
      enableImmersiveFallback(!isImmersiveMode);
    }
  });
  fsRestoreBarBtn.addEventListener('click', () => enableImmersiveFallback(false));

  async function launchGame(autoGoLive = false) {
    const cfg = gameConfigs[currentSelectedGame];
    if (!cfg) return;
    if (window.ArcadeCloud.getUser()) await window.ArcadeCloud.pullCloudSave();
    mobileGamepad.classList.toggle('active', currentSelectedGame === 'mario');
    enableImmersiveFallback(false);

    overlay.style.display = 'flex';
    document.body.style.overflow = 'hidden';
    document.body.classList.add('playing-game'); // 进入游戏时自动隐藏语音房悬浮按钮
    fsFrame.src = cfg.src;
    fsFrame.onload = () => {
      try { fsFrame.contentWindow.focus(); } catch (e) {}
      if (autoGoLive) setTimeout(() => window.ArcadeLive.toggleBroadcast(), 600);
    };

    if (cloudSyncInterval) clearInterval(cloudSyncInterval);
    cloudSyncInterval = setInterval(() => {
      if (window.ArcadeCloud.getUser()) window.ArcadeCloud.pushCloudSave(false);
    }, 5000);
  }

  async function closeGame() {
    await window.ArcadeLive.stopBroadcast();
    enableImmersiveFallback(false);
    if (window.ArcadeCloud.getUser()) {
      await window.ArcadeCloud.pushCloudSave(true);
      window.ArcadeCloud.updateAuthUI();
      window.ArcadeCloud.loadLeaderboard();
    }
    if (cloudSyncInterval) { clearInterval(cloudSyncInterval); cloudSyncInterval = null; }
    mobileGamepad.classList.remove('active');
    overlay.style.display = 'none';
    document.body.style.overflow = '';
    document.body.classList.remove('playing-game'); // 退出游戏时恢复显示语音房悬浮按钮
    fsFrame.src = 'about:blank';
  }

  document.getElementById('fs-close-btn').addEventListener('click', closeGame);
  document.getElementById('fs-reload-btn').addEventListener('click', () => {
    const s = fsFrame.src;
    if (s && s !== 'about:blank') { fsFrame.src = 'about:blank'; setTimeout(() => { fsFrame.src = s; }, 50); }
  });

  // 主播端虚拟手柄事件转发
  mobileGamepad.querySelectorAll('.v-btn').forEach(btn => {
    const send = (type) => {
      try {
        const win = fsFrame.contentWindow;
        const doc = fsFrame.contentDocument || win.document;
        const kc = Number(btn.dataset.keycode);
        const evt = new KeyboardEvent(type, { key: btn.dataset.key, code: btn.dataset.code, keyCode: kc, which: kc, bubbles: true });
        Object.defineProperty(evt, 'keyCode', { get: () => kc });
        doc.dispatchEvent(evt);
        win.dispatchEvent(evt);
      } catch (e) {}
    };
    btn.addEventListener('touchstart', (e) => { e.preventDefault(); btn.classList.add('pressed'); send('keydown'); }, { passive: false });
    const rel = (e) => { e.preventDefault(); btn.classList.remove('pressed'); send('keyup'); };
    btn.addEventListener('touchend', rel, { passive: false });
    btn.addEventListener('touchcancel', rel, { passive: false });
  });

  // 启动所有独立模块
  (async function bootstrap() {
    await window.ArcadeCloud.init(() => currentLang);
    window.ArcadeLive.init({
      supabase: window.ArcadeCloud.sb,
      renderAvatar: renderAvatarHtml,
      getState: () => ({
        user: window.ArcadeCloud.getUser(),
        username: window.ArcadeCloud.getUsername(),
        avatar: window.ArcadeCloud.getAvatar(),
        lang: currentLang,
        gameKey: currentSelectedGame,
        gameTitle: gameConfigs[currentSelectedGame][currentLang].logo,
        frameEl: fsFrame
      })
    });
    applyLanguage(currentLang);
    if (window.ArcadeCategory) await window.ArcadeCategory.init();
  })();
})();