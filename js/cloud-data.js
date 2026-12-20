// js/cloud-data.js
window.ArcadeCloud = (function () {
  const isLocal = location.hostname === '127.0.0.1' || location.hostname === 'localhost';

  const SUPABASE_URL = isLocal
    ? 'http://127.0.0.1:54321'
    : 'https://tijekdtlvaukoftmwmip.supabase.co';

  const SUPABASE_ANON_KEY = isLocal
    ? 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH'
    : 'sb_publishable_gSiLVFW65_xnHw_u1Hv-TQ_1tF-orL0';

  const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

  let currentUser = null;
  let currentUsername = '';
  let currentAvatar = 'crest_nova';
  let currentBestWave = 0;
  let authMode = 'login';
  let lastSyncedSnapshot = '';
  let getLang = () => 'zh';

  const { svgCrests, renderAvatarHtml, renderRankCrest } = window.ArcadeAssets;

  function getSafeDisplayName(profile, fallback) {
    if (window.getDisplayName) {
      return window.getDisplayName(profile, fallback || currentUsername || 'Player');
    }
    if (profile && typeof profile === 'object') {
      return (profile.nickname && profile.nickname.trim())
        || (profile.username && profile.username.trim())
        || fallback
        || 'Player';
    }
    return fallback || currentUsername || 'Player';
  }

  function usernameToEmail(rawName) {
    const clean = rawName.trim();
    const hex = Array.from(new TextEncoder().encode(clean))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
    return `u_${hex}@arcade.local`;
  }

  function collectGameStorage() {
    const dump = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || k.startsWith('sb-') || k === 'arcade_lang') continue;
      dump[k] = localStorage.getItem(k);
    }
    return dump;
  }

  function applyGameStorage(dump) {
    if (!dump || typeof dump !== 'object') return;
    const toRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && !k.startsWith('sb-') && k !== 'arcade_lang') toRemove.push(k);
    }
    toRemove.forEach(k => localStorage.removeItem(k));
    Object.entries(dump).forEach(([k, v]) => {
      if (typeof v === 'string') localStorage.setItem(k, v);
    });
  }

  function extractBestWave(dump) {
    let maxWave = currentBestWave || 0;
    const scanObj = (obj) => {
      if (!obj || typeof obj !== 'object') return;
      for (const [k, v] of Object.entries(obj)) {
        if (typeof v === 'number' && /(wave|best|round|stage)/i.test(k) && v > 0 && v < 10000) {
          maxWave = Math.max(maxWave, Math.floor(v));
        } else if (typeof v === 'object') {
          scanObj(v);
        }
      }
    };
    Object.values(dump).forEach(val => {
      try { scanObj(JSON.parse(val)); } catch (e) {}
    });
    try {
      const frame = document.getElementById('fs-game-frame');
      const doc = frame && (frame.contentDocument || frame.contentWindow.document);
      if (doc && doc.body) {
        const txt = doc.body.innerText || '';
        const matches = txt.match(/(?:最高波次|Best wave|WAVE)\s*[:：]?\s*(\d+)/gi);
        if (matches) {
          matches.forEach(m => {
            const num = parseInt(m.replace(/\D+/g, ''), 10);
            if (!isNaN(num) && num > 0 && num < 10000) maxWave = Math.max(maxWave, num);
          });
        }
      }
    } catch (e) {}
    currentBestWave = maxWave;
    return maxWave;
  }

  async function pullCloudSave() {
    if (!currentUser) return;
    const { data, error } = await sb
      .from('arcade_saves')
      .select('save_data, best_wave, avatar')
      .eq('user_id', currentUser.id)
      .maybeSingle();

    if (error) return;
    if (data) {
      if (data.avatar) currentAvatar = data.avatar;
      if (typeof data.best_wave === 'number') currentBestWave = Math.max(currentBestWave, data.best_wave);
      if (data.save_data && Object.keys(data.save_data).length > 0) {
        applyGameStorage(data.save_data);
        lastSyncedSnapshot = JSON.stringify(data.save_data);
      } else {
        await pushCloudSave(true);
      }
    } else {
      await pushCloudSave(true);
    }
  }

  async function pushCloudSave(force = false) {
    if (!currentUser) return;
    const dump = collectGameStorage();
    const bestWave = extractBestWave(dump);
    const snap = JSON.stringify({ dump, bestWave, currentAvatar });
    if (!force && snap === lastSyncedSnapshot) return;

    const { error } = await sb.from('arcade_saves').upsert({
      user_id: currentUser.id,
      username: currentUsername,
      avatar: currentAvatar,
      save_data: dump,
      best_wave: bestWave,
      updated_at: new Date().toISOString()
    });

    if (!error) {
      lastSyncedSnapshot = snap;
      const syncBadge = document.getElementById('fs-sync-badge');
      if (syncBadge) {
        const displayName = getSafeDisplayName(window.currentUserProfile || { username: currentUsername });
        syncBadge.innerHTML = getLang() === 'zh'
          ? `☁️ 已同步 (${renderAvatarHtml(currentAvatar)} ${displayName})`
          : `☁️ 同期済 (${renderAvatarHtml(currentAvatar)} ${displayName})`;
      }
    }
  }

  async function loadLeaderboard() {
    const listEl = document.getElementById('leaderboard-list');
    const { data, error } = await sb.from('arcade_leaderboard').select('user_id, username, nickname, avatar, best_wave');
    if (error || !data || data.length === 0) {
      listEl.innerHTML = `<li class="rank-item"><span>${getLang() === 'zh' ? '暂无记录' : '記録なし'}</span></li>`;
      return;
    }
    listEl.innerHTML = data.map((row, idx) => `
      <li class="rank-item ${idx === 0 ? 'top-1' : ''}">
        <span class="player-cell player-avatar-trigger" data-user-id="${row.user_id || ''}" style="cursor:pointer;" title="点击查看玩家资料">${renderRankCrest(idx)}${renderAvatarHtml(row.avatar)}${getSafeDisplayName(row, row.username)}</span>
        <strong>WAVE ${row.best_wave}</strong>
      </li>
    `).join('');
  }

  async function loadComments() {
    const listEl = document.getElementById('comment-list');
    const { data, error } = await sb
      .from('arcade_comments')
      .select('id, user_id, username, avatar, best_wave, content, created_at')
      .order('created_at', { ascending: false })
      .limit(20);

    if (error || !data || data.length === 0) {
      listEl.innerHTML = `<li class="comment-item" style="color:#94a3b8;">${getLang() === 'zh' ? '暂无留言' : '投稿なし'}</li>`;
      return;
    }

    listEl.innerHTML = data.map(item => {
      const dt = new Date(item.created_at);
      const timeLabel = `${dt.getMonth() + 1}/${dt.getDate()} ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
      const isMine = currentUser && currentUser.id === item.user_id;
      const waveTag = item.best_wave > 0 ? `<span class="wave-pill">WAVE ${item.best_wave}</span>` : '';
      const delBtn = isMine
        ? `<button type="button" onclick="window.ArcadeCloud.deleteComment(${item.id})" style="background:none;border:none;color:#f87171;cursor:pointer;font-size:0.74rem;">✕</button>`
        : '';
      const safeText = item.content.replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const displayName = getSafeDisplayName(item, item.username);
      return `
        <li class="comment-item">
          <div class="comment-meta">
            <span style="display:inline-flex; align-items:center;"><strong class="player-avatar-trigger" data-user-id="${item.user_id || ''}" style="color:#e2e8f0; display:inline-flex; align-items:center; cursor:pointer;" title="点击查看玩家资料">${renderAvatarHtml(item.avatar)}${displayName}</strong>${waveTag}</span>
            <span>${timeLabel} ${delBtn}</span>
          </div>
          <div style="color:#cbd5e1; line-height:1.45; word-break:break-word;">${safeText}</div>
        </li>
      `;
    }).join('');
  }

  async function deleteComment(id) {
    if (!currentUser) return;
    await sb.from('arcade_comments').delete().eq('id', id);
    loadComments();
  }

  function compressImageFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          const size = 128;
          const cvs = document.createElement('canvas');
          cvs.width = size;
          cvs.height = size;
          const c = cvs.getContext('2d');
          const minSide = Math.min(img.width, img.height);
          c.drawImage(img, (img.width - minSide) / 2, (img.height - minSide) / 2, minSide, minSide, 0, 0, size, size);
          resolve(cvs.toDataURL('image/jpeg', 0.78));
        };
        img.onerror = reject;
        img.src = ev.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function updateAuthUI() {
    extractBestWave(collectGameStorage());
    const guestArea = document.getElementById('guest-status-area');
    const loggedArea = document.getElementById('logged-status-area');
    const openProfileBtn = document.getElementById('open-profile-btn');
    const fsSyncBadge = document.getElementById('fs-sync-badge');

    if (currentUser) {
      guestArea.classList.add('hidden');
      loggedArea.classList.remove('hidden');
      const displayName = getSafeDisplayName(window.currentUserProfile || { username: currentUsername });
      openProfileBtn.innerHTML = `${renderAvatarHtml(currentAvatar)}${displayName}`;
      fsSyncBadge.innerHTML = getLang() === 'zh'
        ? `☁️ 已同步 (${renderAvatarHtml(currentAvatar)} ${displayName})`
        : `☁️ 同期済 (${renderAvatarHtml(currentAvatar)} ${displayName})`;
    } else {
      guestArea.classList.remove('hidden');
      loggedArea.classList.add('hidden');
      fsSyncBadge.textContent = getLang() === 'zh' ? '💾 本地保存' : '💾 ローカル保存';
    }
  }

  function switchAuthTab(mode) {
      authMode = mode;
      document.getElementById('auth-msg').textContent = '';
      document.getElementById('tab-login').classList.toggle('active', mode === 'login');
      document.getElementById('tab-register').classList.toggle('active', mode === 'register');
      document.getElementById('auth-submit-btn').textContent = mode === 'login'
        ? (getLang() === 'zh' ? '▶ 登录' : '▶ ログイン')
        : (getLang() === 'zh' ? '▶ 注册并登录' : '▶ 新規登録');

      // 登录页隐藏「一键生成随机账号」，仅在注册页显示
      const quickGen = document.getElementById('quick-gen-section');
      if (quickGen) {
        quickGen.classList.toggle('hidden', mode !== 'register');
      }
      const quickRes = document.getElementById('quick-gen-result');
      if (quickRes && mode !== 'register') {
        quickRes.classList.add('hidden');
      }

      // 联动隐藏/显示「显示昵称」栏（如果是 js/nickname.js 动态插入的）
      const nickSection = document.getElementById('nickname-section') || document.querySelector('#auth-modal-backdrop .nickname-box');
      if (nickSection) {
        nickSection.classList.toggle('hidden', mode === 'login');
      }
    }

  function bindEvents() {
    document.querySelectorAll('#avatar-picker .avatar-opt').forEach(btn => {
      const key = btn.dataset.avatar;
      btn.innerHTML = `<span class="cyber-avatar-badge" style="margin:0;">${svgCrests[key] || svgCrests.crest_nova}</span>`;
      btn.addEventListener('click', function () {
        document.querySelectorAll('.avatar-opt').forEach(b => b.classList.remove('selected'));
        this.classList.add('selected');
        currentAvatar = this.dataset.avatar;
        document.getElementById('avatar-preview-badge').innerHTML = renderAvatarHtml(currentAvatar, true);
      });
    });

    const avatarFileInput = document.getElementById('avatar-file-input');
    document.getElementById('trigger-avatar-upload-btn').addEventListener('click', () => avatarFileInput.click());
    avatarFileInput.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        currentAvatar = await compressImageFile(file);
        document.querySelectorAll('.avatar-opt').forEach(b => b.classList.remove('selected'));
        document.getElementById('avatar-preview-badge').innerHTML = renderAvatarHtml(currentAvatar, true);
      } catch (err) {
        document.getElementById('auth-msg').textContent = getLang() === 'zh' ? '图片读取失败' : '画像読込エラー';
      }
    });

    const syncPicker = () => {
      document.querySelectorAll('.avatar-opt').forEach(b => b.classList.toggle('selected', b.dataset.avatar === currentAvatar));
      document.getElementById('avatar-preview-badge').innerHTML = renderAvatarHtml(currentAvatar, true);
    };

    const backdrop = document.getElementById('auth-modal-backdrop');
    document.getElementById('open-auth-btn').addEventListener('click', () => {
      document.getElementById('auth-msg').textContent = '';
      document.getElementById('quick-gen-result').classList.add('hidden');
      document.getElementById('auth-tabs-bar').classList.remove('hidden');
      document.getElementById('auth-form').classList.remove('hidden');
      document.getElementById('profile-save-area').classList.add('hidden');
      switchAuthTab(authMode); // 自动按「登录/注册」决定是否显示一键生成和昵称栏
      syncPicker();
      backdrop.classList.remove('hidden');
    });

    document.getElementById('open-profile-btn').addEventListener('click', () => {
      document.getElementById('auth-msg').textContent = '';
      document.getElementById('quick-gen-result').classList.add('hidden');
      document.getElementById('auth-tabs-bar').classList.add('hidden');
      document.getElementById('auth-form').classList.add('hidden');
      document.getElementById('quick-gen-section').classList.add('hidden');
      document.getElementById('profile-save-area').classList.remove('hidden');
      syncPicker();
      backdrop.classList.remove('hidden');
    });

    document.getElementById('save-avatar-only-btn').addEventListener('click', async () => {
      await pushCloudSave(true);
      updateAuthUI();
      loadLeaderboard();
      loadComments();
      backdrop.classList.add('hidden');
    });

    document.getElementById('close-auth-btn').addEventListener('click', () => backdrop.classList.add('hidden'));
    document.getElementById('tab-login').addEventListener('click', () => switchAuthTab('login'));
    document.getElementById('tab-register').addEventListener('click', () => switchAuthTab('register'));

    document.getElementById('auth-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const username = document.getElementById('auth-username').value.trim();
      const password = document.getElementById('auth-password').value;
      const authMsg = document.getElementById('auth-msg');
      if (!username) return;

      authMsg.textContent = getLang() === 'zh' ? '连接中...' : '接続中...';
      const virtualEmail = usernameToEmail(username);

      if (authMode === 'register') {
        const { data, error } = await sb.auth.signUp({
          email: virtualEmail,
          password,
          options: { data: { display_username: username } }
        });
        if (error) { authMsg.textContent = error.message; return; }
        currentUser = data.user;
        currentUsername = username;
      } else {
        const { data, error } = await sb.auth.signInWithPassword({ email: virtualEmail, password });
        if (error) {
          authMsg.textContent = getLang() === 'zh' ? '用户名或密码错误' : 'ユーザー名またはパスワードが違います';
          return;
        }
        currentUser = data.user;
        currentUsername = (data.user.user_metadata && data.user.user_metadata.display_username) || username;
        const uploadedAvatar = currentAvatar.startsWith('data:image/') ? currentAvatar : null;
        await pullCloudSave();
        if (uploadedAvatar) currentAvatar = uploadedAvatar;
      }
      await pushCloudSave(true);
      updateAuthUI();
      loadLeaderboard();
      loadComments();
      backdrop.classList.add('hidden');
    });

    document.getElementById('quick-gen-btn').addEventListener('click', async () => {
      const randUser = `Player_${Math.floor(1000 + Math.random() * 9000)}`;
      const randPass = `ac${Math.floor(100000 + Math.random() * 900000)}`;
      const authMsg = document.getElementById('auth-msg');
      authMsg.textContent = getLang() === 'zh' ? '生成中...' : '生成中...';
      const { data, error } = await sb.auth.signUp({
        email: usernameToEmail(randUser),
        password: randPass,
        options: { data: { display_username: randUser } }
      });
      if (error) { authMsg.textContent = error.message; return; }
      currentUser = data.user;
      currentUsername = randUser;
      await pushCloudSave(true);
      updateAuthUI();
      loadLeaderboard();
      loadComments();
      authMsg.textContent = '';
      const resBox = document.getElementById('quick-gen-result');
      resBox.classList.remove('hidden');
      resBox.innerHTML = getLang() === 'zh'
        ? `✅ 已注册并登录，请保存：<br><strong>账号：${randUser}</strong><br><strong>密码：${randPass}</strong>`
        : `✅ 登録完了（メモしてください）：<br><strong>ID：${randUser}</strong><br><strong>PW：${randPass}</strong>`;
    });

    document.getElementById('logout-btn').addEventListener('click', async () => {
      await pushCloudSave(true);
      await sb.auth.signOut();
      currentUser = null;
      currentUsername = '';
      currentBestWave = 0;
      updateAuthUI();
      loadComments();
    });

    document.getElementById('post-comment-btn').addEventListener('click', async () => {
      if (!currentUser) { document.getElementById('open-auth-btn').click(); return; }
      const input = document.getElementById('comment-input');
      const text = input.value.trim();
      if (!text) return;
      input.disabled = true;
      const { error } = await sb.from('arcade_comments').insert({
        user_id: currentUser.id,
        username: currentUsername,
        avatar: currentAvatar,
        best_wave: currentBestWave,
        content: text
      });
      input.disabled = false;
      if (!error) { input.value = ''; loadComments(); }
    });

    document.getElementById('refresh-lb-btn')?.addEventListener('click', async () => {
      if (currentUser) await pushCloudSave(true);
      loadLeaderboard();
    });
  }

  async function init(langGetter) {
    getLang = langGetter;
    bindEvents();
    const { data } = await sb.auth.getSession();
    if (data && data.session && data.session.user) {
      currentUser = data.session.user;
      currentUsername = (currentUser.user_metadata && currentUser.user_metadata.display_username) || 'Player';
      await pullCloudSave();
    }
  }

  return {
    sb,
    init,
    getUser: () => currentUser,
    getUsername: () => currentUsername,
    getAvatar: () => currentAvatar,
    pullCloudSave,
    pushCloudSave,
    loadLeaderboard,
    loadComments,
    deleteComment,
    updateAuthUI,
    switchAuthTab
  };
})();