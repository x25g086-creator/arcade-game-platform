(function () {
  function getSb() {
    return window.ArcadeCloud && window.ArcadeCloud.sb;
  }

  function getDisplayName(profile) {
    if (!profile) return 'Player';
    return (profile.nickname && profile.nickname.trim())
      || (profile.username && profile.username.trim())
      || 'Player';
  }

  let selectedPlayer = null;
  let dmTimer = null;

  function ensureModals() {
    if (document.getElementById('player-profile-modal')) return;

    // 1. 玩家资料弹窗
    const profileModal = document.createElement('div');
    profileModal.id = 'player-profile-modal';
    profileModal.style.cssText = 'display:none; position:fixed; inset:0; background:rgba(0,0,0,0.65); z-index:9999; align-items:center; justify-content:center; padding:16px;';
    profileModal.innerHTML = `
      <div style="background:#0f172a; border:1px solid rgba(148,163,184,0.25); border-radius:14px; padding:18px; width:280px; color:#f8fafc; box-shadow:0 20px 50px rgba(0,0,0,0.5);">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
          <strong id="pm-nickname" style="font-size:1rem;">玩家昵称</strong>
          <button type="button" id="pm-close-btn" style="background:transparent; border:none; color:#94a3b8; font-size:1.1rem; cursor:pointer;">✕</button>
        </div>
        <div style="font-size:0.82rem; color:#94a3b8; margin-bottom:14px;">
          账号：<span id="pm-username" style="color:#e2e8f0;">-</span>
        </div>
        <div style="display:flex; gap:8px;">
          <button id="pm-btn-friend" type="button" style="flex:1; padding:8px; border-radius:8px; border:1px solid rgba(56,189,248,0.4); background:rgba(14,165,233,0.15); color:#7dd3fc; cursor:pointer; font-size:0.82rem;">➕ 添加好友</button>
          <button id="pm-btn-dm" type="button" style="flex:1; padding:8px; border-radius:8px; border:none; background:#3b82f6; color:#fff; cursor:pointer; font-size:0.82rem;">💬 私聊</button>
        </div>
      </div>
    `;
    document.body.appendChild(profileModal);

    // 2. 私聊小窗口
    const dmModal = document.createElement('div');
    dmModal.id = 'player-dm-modal';
    dmModal.style.cssText = 'display:none; position:fixed; inset:0; background:rgba(0,0,0,0.65); z-index:10000; align-items:center; justify-content:center; padding:16px;';
    dmModal.innerHTML = `
      <div style="background:#0f172a; border:1px solid rgba(148,163,184,0.25); border-radius:14px; padding:16px; width:340px; max-width:92vw; color:#f8fafc; display:flex; flex-direction:column; gap:10px;">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <strong style="font-size:0.95rem;">💬 与 <span id="dm-target-name">玩家</span> 私聊</strong>
          <button type="button" id="dm-close-btn" style="background:transparent; border:none; color:#94a3b8; font-size:1.1rem; cursor:pointer;">✕</button>
        </div>
        <div id="dm-messages" style="height:240px; overflow-y:auto; padding:10px; border-radius:10px; background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.07); display:flex; flex-direction:column; gap:8px; font-size:0.82rem;"></div>
        <div style="display:flex; gap:6px;">
          <input id="dm-input" type="text" placeholder="输入私聊内容..." style="flex:1; padding:8px 10px; border-radius:8px; border:1px solid rgba(148,163,184,0.25); background:#1e293b; color:#f8fafc; font-size:0.82rem; outline:none;" />
          <button id="dm-send-btn" type="button" style="padding:8px 14px; border-radius:8px; border:none; background:#3b82f6; color:#fff; cursor:pointer; font-size:0.82rem;">发送</button>
        </div>
      </div>
    `;
    document.body.appendChild(dmModal);

    // 关闭弹窗
    document.getElementById('pm-close-btn').onclick = () => { profileModal.style.display = 'none'; };
    profileModal.addEventListener('click', (e) => {
      if (e.target === profileModal) profileModal.style.display = 'none';
    });

    document.getElementById('dm-close-btn').onclick = closeDm;
    dmModal.addEventListener('click', (e) => {
      if (e.target === dmModal) closeDm();
    });

    // 添加好友
    document.getElementById('pm-btn-friend').onclick = sendFriendRequest;

    // 打开私聊
    document.getElementById('pm-btn-dm').onclick = async () => {
      const sb = getSb();
      if (!sb || !selectedPlayer) return;
      const { data: sessionData } = await sb.auth.getSession();
      const me = sessionData?.session?.user;
      if (!me) return alert('请先登录后再发起私聊');
      if (me.id === selectedPlayer.id) return alert('不能给自己发私聊');

      profileModal.style.display = 'none';
      document.getElementById('dm-target-name').textContent = getDisplayName(selectedPlayer);
      dmModal.style.display = 'flex';
      await loadDirectMessages();

      clearInterval(dmTimer);
      dmTimer = setInterval(loadDirectMessages, 3000);
    };

    // 发送私聊
    document.getElementById('dm-send-btn').onclick = sendDirectMessage;
    document.getElementById('dm-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') sendDirectMessage();
    });
  }

  function closeDm() {
    const dmModal = document.getElementById('player-dm-modal');
    if (dmModal) dmModal.style.display = 'none';
    clearInterval(dmTimer);
    dmTimer = null;
  }

  async function sendFriendRequest() {
    const sb = getSb();
    if (!sb || !selectedPlayer) return;
    const { data: sessionData } = await sb.auth.getSession();
    const me = sessionData?.session?.user;
    if (!me) return alert('请先登录后再添加好友');
    if (me.id === selectedPlayer.id) return alert('不能添加自己为好友');

    const { error } = await sb.from('friendships').insert({
      requester_id: me.id,
      addressee_id: selectedPlayer.id,
      status: 'pending'
    });

    if (error) {
      if (error.code === '23505') return alert('已经发送过好友申请啦！');
      return alert('发送失败：' + error.message);
    }
    alert('好友申请已发送！');
  }

  async function loadDirectMessages() {
    const sb = getSb();
    const box = document.getElementById('dm-messages');
    if (!sb || !box || !selectedPlayer) return;

    const { data: sessionData } = await sb.auth.getSession();
    const me = sessionData?.session?.user;
    if (!me) return;

    const { data, error } = await sb
      .from('direct_messages')
      .select('id, sender_id, receiver_id, content, created_at')
      .or(`and(sender_id.eq.${me.id},receiver_id.eq.${selectedPlayer.id}),and(sender_id.eq.${selectedPlayer.id},receiver_id.eq.${me.id})`)
      .order('created_at', { ascending: true })
      .limit(50);

    if (error || !data) return;

    if (!data.length) {
      box.innerHTML = '<div style="color:#64748b; text-align:center; margin-top:20px;">暂无私聊记录，打个招呼吧 👋</div>';
      return;
    }

    box.innerHTML = data.map((m) => {
      const isMe = m.sender_id === me.id;
      const align = isMe ? 'flex-end' : 'flex-start';
      const bg = isMe ? '#2563eb' : 'rgba(255,255,255,0.08)';
      const safe = String(m.content).replace(/[&<>"']/g, (c) => (
        { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
      ));
      return `
        <div style="display:flex; justify-content:${align};">
          <div style="max-width:78%; padding:6px 10px; border-radius:10px; background:${bg}; color:#f8fafc; word-break:break-word;">
            ${safe}
          </div>
        </div>
      `;
    }).join('');

    box.scrollTop = box.scrollHeight;
  }

  async function sendDirectMessage() {
    const sb = getSb();
    const input = document.getElementById('dm-input');
    if (!sb || !input || !selectedPlayer) return;

    const content = input.value.trim();
    if (!content) return;

    const { data: sessionData } = await sb.auth.getSession();
    const me = sessionData?.session?.user;
    if (!me) return alert('请先登录');

    input.value = '';
    const { error } = await sb.from('direct_messages').insert({
      sender_id: me.id,
      receiver_id: selectedPlayer.id,
      content
    });

    if (error) return alert('发送失败：' + error.message);
    await loadDirectMessages();
  }

  // 全局事件委托：点击任意带 .player-avatar-trigger[data-user-id] 的元素都会弹出资料卡
  document.addEventListener('click', async (e) => {
    const trigger = e.target.closest('.player-avatar-trigger');
    if (!trigger) return;

    const userId = trigger.dataset.userId;
    if (!userId) return;

    const sb = getSb();
    if (!sb) return;

    ensureModals();

    const { data: profile, error } = await sb
      .from('profiles')
      .select('id, username, nickname')
      .eq('id', userId)
      .single();

    if (error || !profile) return;

    selectedPlayer = profile;
    document.getElementById('pm-nickname').textContent = getDisplayName(profile);
    document.getElementById('pm-username').textContent = profile.username || '未设置';
    document.getElementById('player-profile-modal').style.display = 'flex';
  });

  window.addEventListener('DOMContentLoaded', ensureModals);
})();