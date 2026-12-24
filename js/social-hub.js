(function () {
  let chatChannel = null;
  let activeTab = 'chat';

  // 统一反馈汇总表配置（用于同步到桌面 feedback-admin.html）
  const FB_SUPABASE_URL = 'https://tijekdtlvaukoftmwmip.supabase.co';
  const FB_PUBLISHABLE_KEY = 'sb_publishable_gSiLVFW65_xnHw_u1Hv-TQ_1tF-orL0';

  function esc(str) {
    return String(str || '').replace(/[&<>"']/g, s => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[s]));
  }

  function formatTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function isMod() {
    return ['admin', 'mod'].includes(window.currentUserProfile?.role);
  }

  function mountUI() {
    const box = document.querySelector('.comment-box');
    if (!box || box.dataset.upgraded) return;
    box.dataset.upgraded = '1';

    Array.from(box.children).forEach(el => {
      el.style.display = 'none';
    });

    const wrap = document.createElement('div');
    wrap.id = 'social-hub-container';
    wrap.innerHTML = `
      <div class="rank-header" style="margin-bottom:8px;">
        <h3 style="font-size:0.95rem;">互动社区</h3>
        <div style="display:flex; align-items:center; gap:6px;">
          <button type="button" id="social-refresh-btn" class="secondary" style="padding:3px 10px; font-size:0.74rem;">刷新</button>
          <button type="button" class="mobile-drawer-close" onclick="window.closeMobileDrawer?.()">×</button>
        </div>
      </div>
      <div class="social-tabs">
        <button type="button" class="social-tab active" data-tab="chat">广场聊天室</button>
        <button type="button" class="social-tab" data-tab="feedback">建议意见</button>
      </div>

      <div id="panel-chat">
        <div style="display:flex; gap:5px; margin-bottom:6px; align-items:center;">
          <select id="chat-tag-select" class="sci-select">
            <option value="聊天">聊天</option>
            <option value="组队">组队</option>
            <option value="PK">PK</option>
            <option value="建房">建房</option>
          </select>
          <input type="text" id="chat-input" class="sci-input" maxlength="200" style="flex:1; padding:6px 10px !important; font-size:0.8rem !important;" placeholder="喊人组队、约PK、聊游戏..." />
          <button type="button" id="chat-send-btn" class="primary" style="padding:6px 11px; font-size:0.8rem;">发送</button>
        </div>
        <div style="font-size:0.7rem; color:#64748b;">实时滚动 · 每天凌晨自动清空 24 小时前消息</div>
        <ul id="lobby-chat-list" class="chat-scroll-list"></ul>
      </div>

      <div id="panel-feedback" class="hidden">
        <div style="display:flex; gap:6px; margin-bottom:6px;">
          <input type="text" id="feedback-input" class="sci-input" maxlength="300" style="flex:1; padding:6px 10px !important; font-size:0.8rem !important;" placeholder="向管理员提交建议或反馈..." />
          <button type="button" id="feedback-send-btn" class="primary" style="padding:6px 11px; font-size:0.8rem;">提交</button>
        </div>
        <div style="font-size:0.7rem; color:#64748b;">手动刷新 · 保留 30 天（置顶内容永久保留）</div>
        <ul id="feedback-list" class="chat-scroll-list"></ul>
      </div>
    `;
    box.appendChild(wrap);

    wrap.querySelectorAll('.social-tab').forEach(btn => {
      btn.onclick = () => {
        activeTab = btn.dataset.tab;
        wrap.querySelectorAll('.social-tab').forEach(b => b.classList.toggle('active', b === btn));
        document.getElementById('panel-chat').classList.toggle('hidden', activeTab !== 'chat');
        document.getElementById('panel-feedback').classList.toggle('hidden', activeTab !== 'feedback');
        if (activeTab === 'feedback') loadFeedback();
        else loadChatHistory();
      };
    });

    document.getElementById('social-refresh-btn').onclick = () => {
      if (activeTab === 'chat') loadChatHistory();
      else loadFeedback();
    };

    document.getElementById('chat-send-btn').onclick = sendChat;
    document.getElementById('feedback-send-btn').onclick = sendFeedback;
  }

  function renderChatItem(row) {
    const li = document.createElement('li');
    li.className = 'chat-msg-item';
    li.dataset.id = row.id;
    li.innerHTML = `
      <div class="comment-meta" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:3px;">
        <span>
          <span class="chat-tag-pill">${esc(row.tag)}</span>
          <strong class="player-avatar-trigger" data-user-id="${esc(row.user_id || '')}" style="color:#e2e8f0; cursor:pointer;" title="点击查看玩家资料">${esc(row.username)}</strong>
        </span>
        <span style="font-size:0.68rem; color:#64748b;">${formatTime(row.created_at)}</span>
      </div>
      <div style="color:#cbd5e1; word-break:break-word;">${esc(row.content)}</div>
    `;
    if (isMod()) {
      const del = document.createElement('button');
      del.className = 'danger';
      del.textContent = '删除';
      del.style.cssText = 'padding:1px 6px; font-size:0.66rem; margin-top:4px;';
      del.onclick = async () => {
        const sb = window.ArcadeCloud?.sb;
        if (!sb) return;
        const { error } = await sb.from('lobby_chat_messages').delete().eq('id', row.id);
        if (!error) li.remove();
      };
      li.appendChild(del);
    }
    return li;
  }

  async function loadChatHistory() {
    const sb = window.ArcadeCloud?.sb;
    const list = document.getElementById('lobby-chat-list');
    if (!sb || !list) return;

    const { data, error } = await sb
      .from('lobby_chat_messages')
      .select('*')
      .order('created_at', { ascending: true })
      .limit(60);

    if (error) {
      list.innerHTML = `<li class="chat-msg-item" style="color:#f87171;">加载失败：${esc(error.message)}</li>`;
      return;
    }

    list.innerHTML = '';
    if (!data || data.length === 0) {
      list.innerHTML = `<li class="chat-msg-item" style="color:#64748b;">暂无消息，快来发第一条吧！</li>`;
      return;
    }
    data.forEach(r => list.appendChild(renderChatItem(r)));
    list.scrollTop = list.scrollHeight;
  }

  function subscribeChat() {
    const sb = window.ArcadeCloud?.sb;
    if (!sb || chatChannel) return;

    chatChannel = sb
      .channel('lobby-chat-live')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'lobby_chat_messages' }, payload => {
        const list = document.getElementById('lobby-chat-list');
        if (!list) return;
        if (list.textContent.includes('暂无消息')) list.innerHTML = '';
        list.appendChild(renderChatItem(payload.new));
        list.scrollTop = list.scrollHeight;
      })
      .subscribe();
  }

  async function sendChat() {
    const sb = window.ArcadeCloud?.sb;
    const input = document.getElementById('chat-input');
    const tag = document.getElementById('chat-tag-select').value;
    const content = input.value.trim();
    if (!sb || !content) return;

    const { data: sessionData } = await sb.auth.getSession();
    const user = sessionData?.session?.user;
    if (!user) return alert('请先登录后再发言！');

    const username = window.getDisplayName(window.currentUserProfile || {
      username: window.ArcadeCloud?.getUsername?.()
    });
    const { error } = await sb.from('lobby_chat_messages').insert({
      user_id: user.id,
      username,
      tag,
      content
    });
    if (!error) input.value = '';
    else alert('发送失败：' + error.message);
  }

  async function loadFeedback() {
    const sb = window.ArcadeCloud?.sb;
    const list = document.getElementById('feedback-list');
    if (!sb || !list) return;

    const { data } = await sb
      .from('feedback_comments')
      .select('*')
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(50);

    list.innerHTML = '';
    if (!data || data.length === 0) {
      list.innerHTML = `<li class="chat-msg-item" style="color:#64748b;">暂无建议意见</li>`;
      return;
    }

    data.forEach(row => {
      const li = document.createElement('li');
      li.className = 'chat-msg-item';
      if (row.is_pinned) li.style.border = '1px solid rgba(56,189,248,0.6)';
      li.innerHTML = `
        <div class="comment-meta" style="display:flex; justify-content:space-between; margin-bottom:3px;">
          <strong class="player-avatar-trigger" data-user-id="${esc(row.user_id || '')}" style="color:#e2e8f0; cursor:pointer;" title="点击查看玩家资料">${row.is_pinned ? '[置顶] ' : ''}${esc(row.username)}</strong>
          <span style="font-size:0.68rem; color:#64748b;">${formatTime(row.created_at)}</span>
        </div>
        <div style="color:#cbd5e1; word-break:break-word;">${esc(row.content)}</div>
      `;
      if (isMod()) {
        const bar = document.createElement('div');
        bar.style.cssText = 'display:flex; gap:5px; margin-top:5px;';
        bar.innerHTML = `
          <button type="button" class="secondary fb-pin" style="padding:1px 6px; font-size:0.66rem;">${row.is_pinned ? '取消置顶' : '置顶'}</button>
          <button type="button" class="danger fb-del" style="padding:1px 6px; font-size:0.66rem;">删除</button>
        `;
        bar.querySelector('.fb-del').onclick = async () => {
          const { error } = await sb.from('feedback_comments').delete().eq('id', row.id);
          if (!error) li.remove();
        };
        bar.querySelector('.fb-pin').onclick = async () => {
          const { error } = await sb.from('feedback_comments').update({ is_pinned: !row.is_pinned }).eq('id', row.id);
          if (!error) loadFeedback();
        };
        li.appendChild(bar);
      }
      list.appendChild(li);
    });
  }

  async function sendFeedback() {
    const sb = window.ArcadeCloud?.sb;
    const input = document.getElementById('feedback-input');
    const content = input.value.trim();
    if (!sb || !content) return;

    const { data: sessionData } = await sb.auth.getSession();
    const user = sessionData?.session?.user;
    if (!user) return alert('请先登录后再提交！');

    const username = window.getDisplayName(window.currentUserProfile || {
      username: window.ArcadeCloud?.getUsername?.()
    });

    // 1. 写入主站原有的 feedback_comments 表（用于社区弹窗展示）
    const { error } = await sb.from('feedback_comments').insert({
      user_id: user.id,
      username,
      content
    });

    if (!error) {
      // 2. 同步写入统一的云端 feedback 表（用于桌面 feedback-admin.html 查看）
      fetch(`${FB_SUPABASE_URL}/rest/v1/feedback`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: FB_PUBLISHABLE_KEY
        },
        body: JSON.stringify({
          page: 'main',
          type: `建议意见 (${username})`,
          content
        })
      }).catch(err => console.warn('同步统一反馈表失败:', err));

      input.value = '';
      loadFeedback();
    } else {
      alert('提交失败：' + error.message);
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    mountUI();
    setTimeout(() => {
      loadChatHistory();
      subscribeChat();
    }, 800);
  });
})();