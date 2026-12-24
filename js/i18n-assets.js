// js/i18n-assets.js
window.ArcadeAssets = (function () {
  const svgCrests = {
    crest_nova: `<svg viewBox="0 0 24 24" fill="none"><path d="M12 2L14.8 9.2L22 12L14.8 14.8L12 22L9.2 14.8L2 12L9.2 9.2L12 2Z" fill="url(#g1)"/><defs><linearGradient id="g1" x1="2" y1="2" x2="22" y2="22"><stop stop-color="#5EEAD4"/><stop offset="1" stop-color="#38BDF8"/></linearGradient></defs></svg>`,
    crest_prism: `<svg viewBox="0 0 24 24" fill="none"><polygon points="12,2 21,7 21,17 12,22 3,17 3,7" stroke="#67E8F9" stroke-width="2" fill="rgba(56,189,248,0.22)"/><circle cx="12" cy="12" r="3.5" fill="#C084FC"/></svg>`,
    crest_vortex: `<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="8" stroke="#38BDF8" stroke-width="2" stroke-dasharray="10 4"/><circle cx="12" cy="12" r="4" fill="#5EEAD4"/></svg>`,
    crest_cyber: `<svg viewBox="0 0 24 24" fill="none"><path d="M12 3L20 8V16L12 21L4 16V8L12 3Z" fill="rgba(192,132,252,0.25)" stroke="#C084FC" stroke-width="2"/><path d="M8 12H16M12 8V16" stroke="#67E8F9" stroke-width="2" stroke-linecap="round"/></svg>`,
    crest_crown: `<svg viewBox="0 0 24 24" fill="none"><path d="M3 17L5 7L10 12L12 5L14 12L19 7L21 17H3Z" fill="#FDE047" stroke="#F59E0B" stroke-width="1.4"/></svg>`,
    crest_bolt: `<svg viewBox="0 0 24 24" fill="none"><path d="M13 2L4 14H11L10 22L20 10H13L13 2Z" fill="#38BDF8" stroke="#BAE6FD" stroke-width="1.2"/></svg>`
  };

  const uiI18n = {
    ja: {
      nav_lobby: 'ゲームロビー',
      nav_about: 'システム概要',
      nav_calendar: 'カレンダーへ',
      mode_guest: 'ゲスト',
      btn_login_reg: 'ログイン / 登録',
      btn_logout: 'ログアウト',
      catalog_title: 'ゲーム一覧',
      menu_td: 'キングダム・ディフェンス',
      menu_mario: 'スーパーマリオ',
      menu_2048: '2048 パズル',
      btn_start_full: 'ゲーム開始',
      btn_start_live: '配信 & マルチ',
      live_hall_title: '配信中 & マルチプレイロビー',
      rank_title: 'ランキング',
      btn_refresh: '更新',
      board_title: '掲示板',
      btn_post: '送信',
      about_title: 'システム概要',
      about_desc: 'クラウドセーブ、リアルタイム配信、カメラ通話、リモート協力プレイに対応したブラウザゲームプラットフォーム。',
      auth_title: 'アカウント',
      tab_login: 'ログイン',
      tab_register: '新規登録',
      label_avatar: 'アバター設定（写真アップロード対応）',
      btn_upload_avatar: '端末の写真をアップロード',
      avatar_upload_hint: '自動で正方形に最適化しクラウドへ同期',
      label_username: 'ユーザー名（メール不要）',
      label_password: 'パスワード（6文字以上）',
      btn_do_login: 'ログイン',
      btn_update_avatar: 'アバター保存',
      btn_quick_gen: 'ワンクリックID発行',
      fs_native: '全画面',
      fs_reload: 'リセット',
      fs_close: '退出',
      pad_a: 'ダッシュ',
      pad_s: 'ジャンプ',
      toggle_label: '中文'
    },
    zh: {
      nav_lobby: '游戏大厅',
      nav_about: '系统概要',
      nav_calendar: '返回日历',
      mode_guest: '游客',
      btn_login_reg: '登录 / 注册',
      btn_logout: '退出',
      catalog_title: '游戏目录',
      menu_td: '星陨战略塔防',
      menu_mario: '超级马里奥',
      menu_2048: '2048 数字合成',
      btn_start_full: '开始游戏',
      btn_start_live: '开播 & 联机',
      live_hall_title: '正在直播 & 联机大厅',
      rank_title: '全服排行榜',
      btn_refresh: '刷新',
      board_title: '玩家留言板',
      btn_post: '发送',
      about_title: '系统概要',
      about_desc: '集云端存档、实时游戏直播、摄像头连麦与多人远程联机于一体的浏览器互动游戏平台。',
      auth_title: '玩家账号',
      tab_login: '账号登录',
      tab_register: '免费注册',
      label_avatar: '设置头像（支持上传本地相册照片）',
      btn_upload_avatar: '上传本地照片头像',
      avatar_upload_hint: '自动压缩同步至账号资料与留言板',
      label_username: '用户名（无需邮箱）',
      label_password: '密码（至少 6 位）',
      btn_do_login: '登录',
      btn_update_avatar: '保存头像',
      btn_quick_gen: '一键生成随机账号',
      fs_native: '全屏',
      fs_reload: '重置',
      fs_close: '退出',
      pad_a: '加速/火',
      pad_s: '跳跃/开始',
      toggle_label: '日本語'
    }
  };

  const gameConfigs = {
    td: {
      src: './shardstorm-main/index.html',
      ja: { logo: 'キングダム・ディフェンス', sub: '防衛線を構築し、星陨の嵐を迎え撃て', hint: 'マウスでタワー建設・アップグレード' },
      zh: { logo: '星陨战略塔防', sub: '坚守核心，风暴永不停歇。', hint: '鼠标点击建造与升级防御塔' }
    },
    mario: {
      src: './mario/main.html',
      ja: { logo: 'スーパーマリオ', sub: 'クラシック・アクションステージ', hint: 'S ジャンプ / ← → 移動 / A ダッシュ' },
      zh: { logo: '超级马里奥', sub: '经典横版闯关冒险', hint: 'S 开始·跳跃 / ← → 移动 / A 冲刺·火球' }
    },
    '2048': {
      src: './2048/index.html',
      ja: { logo: '2048 パズル', sub: '同じ数字を合わせて2048を目指そう', hint: '矢印キー / スワイプで移動' },
      zh: { logo: '2048 数字合成', sub: '滑动合并相同数字，挑战合成 2048！', hint: '方向键 / 手机滑动屏幕移动方块' }
    },
    phonetics: {
      src: './phonetics/index.html',
      ja: { logo: '48 英語発音記号メモリー', sub: 'タップして発音・お気に入り登録対応', hint: 'カードをクリックして発音を聞く' },
      zh: { logo: '48 英语音标专项记忆', sub: '点卡片听发声 · 点 ★ 收藏难记音标', hint: '点击音标卡片发声练习' }
    }
  };

  function renderAvatarHtml(av, large = false) {
    const val = av || 'crest_nova';
    const cls = large ? 'cyber-avatar-badge lg' : 'cyber-avatar-badge';
    if (val.startsWith('data:image/') || val.startsWith('http')) {
      return `<span class="${cls}"><img src="${val}" alt="avatar" /></span>`;
    }
    const svg = svgCrests[val] || svgCrests.crest_nova;
    return `<span class="${cls}">${svg}</span>`;
  }

  function renderRankCrest(idx) {
    return `<span class="rank-crest normal">${idx + 1}</span>`;
  }

  function refreshCatalogMarquee() {
    document.querySelectorAll('#game-catalog-list .menu-item').forEach(item => {
      const rawText = item.dataset.rawText || item.textContent.trim();
      item.dataset.rawText = rawText;
      item.classList.remove('is-overflowing');
      item.innerHTML = `<span class="marquee-wrap"><span class="marquee-text">${rawText}</span></span>`;
      const wrap = item.querySelector('.marquee-wrap');
      const txt = item.querySelector('.marquee-text');
      if (txt && wrap && txt.scrollWidth > wrap.clientWidth + 2) {
        item.classList.add('is-overflowing');
        txt.innerHTML = `${rawText}&nbsp;&nbsp;&nbsp;&nbsp;•&nbsp;&nbsp;&nbsp;&nbsp;${rawText}`;
      }
    });
  }

  return {
    svgCrests,
    uiI18n,
    gameConfigs,
    renderAvatarHtml,
    renderRankCrest,
    refreshCatalogMarquee
  };
})();