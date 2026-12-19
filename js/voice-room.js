(function () {
  const ICE_SERVERS = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' }
    ]
  };

  let localStream = null;
  let currentRoom = null; // { id, title, host_id, host_name }
  let currentUser = null;
  let isMuted = false;
  let isCollapsed = false;
  let signalChannel = null;
  let membersChannel = null;
  const peers = {}; // peerUserId -> RTCPeerConnection
  const audioEls = {}; // peerUserId -> <audio>

  function getSb() {
    return window.ArcadeCloud && window.ArcadeCloud.sb;
  }

  function isAdminOrMod() {
    return ['admin', 'mod'].includes(window.currentUserProfile?.role);
  }

  function getMyDisplayName() {
    // 1. 优先使用全局 getDisplayName 工具函数（显示昵称）
    if (window.getDisplayName && window.currentUserProfile) {
      return window.getDisplayName(window.currentUserProfile);
    }
    // 2. 兜底使用 ArcadeCloud 缓存的用户名
    if (window.ArcadeCloud && window.ArcadeCloud.getUsername) {
      const u = window.ArcadeCloud.getUsername();
      if (u) return u;
    }
    // 3. 最后兜底读取按钮文本
    const btn = document.getElementById('open-profile-btn');
    if (btn) {
      const t = btn.textContent.replace(/管理员|版主|VIP/g, '').trim();
      if (t) return t;
    }
    return 'Player';
  }

  function renderBadgeForName(name) {
    // 复用 profile-badge.js 的徽章样式
    if (window.ArcadeRole && window.ArcadeRole.getBadgeHtml) {
      if (name === getMyDisplayName() && window.currentUserProfile) {
        return window.ArcadeRole.getBadgeHtml(window.currentUserProfile);
      }
    }
    return '';
  }

  function injectStyles() {
    if (document.getElementById('vr-styles')) return;
    const style = document.createElement('style');
    style.id = 'vr-styles';
    style.textContent = `
      #vr-fab {
        position: fixed;
        right: 16px;
        bottom: 16px;
        z-index: 10040;
        padding: 10px 14px;
        border-radius: 999px;
        background: linear-gradient(135deg, #0ea5e9, #6366f1);
        color: #fff;
        font-size: 0.84rem;
        font-weight: 700;
        border: none;
        box-shadow: 0 8px 24px rgba(14,165,233,0.4);
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      #vr-panel {
        position: fixed;
        right: 16px;
        bottom: 64px;
        width: 300px;
        max-height: 62vh;
        overflow-y: auto;
        z-index: 10040;
        background: rgba(11,15,28,0.96);
        border: 1px solid rgba(56,189,248,0.35);
        border-radius: 14px;
        padding: 12px;
        color: #e2e8f0;
        box-shadow: 0 12px 32px rgba(0,0,0,0.6);
        backdrop-filter: blur(10px);
        font-size: 0.82rem;
      }
      #vr-panel.hidden { display: none; }
      .vr-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 10px;
        padding-bottom: 6px;
        border-bottom: 1px solid rgba(255,255,255,0.08);
      }
      .vr-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 6px;
        background: rgba(255,255,255,0.05);
        padding: 7px 9px;
        border-radius: 8px;
        margin-bottom: 6px;
      }
      .vr-btn {
        padding: 4px 8px;
        font-size: 0.72rem;
        border-radius: 6px;
        border: 1px solid rgba(255,255,255,0.14);
        background: rgba(255,255,255,0.08);
        color: #e2e8f0;
        cursor: pointer;
      }
      .vr-btn-primary {
        background: rgba(56,189,248,0.22);
        border-color: rgba(56,189,248,0.5);
        color: #7dd3fc;
      }
      .vr-btn-danger {
        background: rgba(244,63,94,0.2);
        border-color: rgba(244,63,94,0.45);
        color: #fda4af;
      }
      .vr-controls {
        display: flex;
        gap: 6px;
        margin-top: 8px;
      }
      .vr-controls button { flex: 1; }
    `;
    document.head.appendChild(style);
  }

  function mountUI() {
    injectStyles();
    if (document.getElementById('vr-fab')) return;

    const fab = document.createElement('button');
    fab.id = 'vr-fab';
    fab.type = 'button';
    fab.innerHTML = '🎤 语音房';
    document.body.appendChild(fab);

    const panel = document.createElement('div');
    panel.id = 'vr-panel';
    panel.className = 'hidden';
    panel.innerHTML = `
      <div class="vr-header">
        <strong id="vr-title">🎤 语音开黑大厅</strong>
        <button type="button" class="vr-btn" id="vr-collapse-btn">收起</button>
      </div>
      <div id="vr-lobby-view">
        <div style="display:flex; gap:6px; margin-bottom:8px;">
          <input type="text" id="vr-room-name" placeholder="输入房间名（如：塔防开黑）"
            style="flex:1; padding:6px 8px; border-radius:6px; border:1px solid rgba(255,255,255,0.15); background:#0f172a; color:#fff; font-size:0.78rem;" />
          <button type="button" class="vr-btn vr-btn-primary" id="vr-create-btn">创建</button>
        </div>
        <div style="font-size:0.72rem; color:#94a3b8; margin-bottom:6px;">当前活跃语音房（推荐 2～4 人）：</div>
        <div id="vr-room-list">加载中...</div>
      </div>
      <div id="vr-inroom-view" class="hidden">
        <div style="font-size:0.74rem; color:#7dd3fc; margin-bottom:6px;">麦上成员：</div>
        <div id="vr-member-list"></div>
        <div class="vr-controls">
          <button type="button" class="vr-btn vr-btn-primary" id="vr-mute-btn">🔊 静音</button>
          <button type="button" class="vr-btn vr-btn-danger" id="vr-leave-btn">挂断退出</button>
        </div>
      </div>
    `;
    document.body.appendChild(panel);

    fab.onclick = () => {
      isCollapsed = !panel.classList.contains('hidden');
      panel.classList.toggle('hidden');
      if (!panel.classList.contains('hidden') && !currentRoom) loadRooms();
    };
    document.getElementById('vr-collapse-btn').onclick = () => panel.classList.add('hidden');
    document.getElementById('vr-create-btn').onclick = createRoom;
    document.getElementById('vr-mute-btn').onclick = toggleMute;
    document.getElementById('vr-leave-btn').onclick = leaveRoom;

    // 绑定分类栏里的「语音房/开黑」按钮直接展开面板
    document.querySelectorAll('.cat-btn[data-category="voice-room"]').forEach(btn => {
      btn.addEventListener('click', () => {
        panel.classList.remove('hidden');
        if (!currentRoom) loadRooms();
      });
    });
  }

  async function ensureUser() {
    const sb = getSb();
    if (!sb) return null;
    const { data } = await sb.auth.getSession();
    const user = data?.session?.user || null;
    if (!user) {
      alert('请先登录后再使用语音房间！');
      return null;
    }
    currentUser = user;
    return user;
  }

  async function loadRooms() {
    const sb = getSb();
    const listEl = document.getElementById('vr-room-list');
    if (!sb || !listEl) return;

    const { data, error } = await sb
      .from('voice_rooms')
      .select('*')
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .limit(15);

    if (error) {
      listEl.innerHTML = `<div style="color:#f87171;">加载失败：${error.message}</div>`;
      return;
    }
    if (!data || data.length === 0) {
      listEl.innerHTML = `<div style="color:#64748b; font-size:0.76rem;">暂无语音房，点击上方「创建」开一个吧！</div>`;
      return;
    }

    listEl.innerHTML = '';
    data.forEach(room => {
      const row = document.createElement('div');
      row.className = 'vr-row';
      row.innerHTML = `
        <div style="min-width:0; flex:1;">
          <div style="font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${room.title}</div>
          <div style="font-size:0.7rem; color:#94a3b8;">房主：${room.host_name}</div>
        </div>
        <button type="button" class="vr-btn vr-btn-primary">加入</button>
      `;
      row.querySelector('button').onclick = () => joinRoom(room);
      listEl.appendChild(row);
    });
  }

  async function createRoom() {
    const user = await ensureUser();
    if (!user) return;
    const sb = getSb();
    const input = document.getElementById('vr-room-name');
    const title = input.value.trim() || `${getMyDisplayName()} 的语音房`;

    const { data, error } = await sb
      .from('voice_rooms')
      .insert({
        title,
        host_id: user.id,
        host_name: getMyDisplayName(),
        is_active: true
      })
      .select()
      .single();

    if (error) return alert('创建失败：' + error.message);
    input.value = '';
    joinRoom(data);
  }

  async function joinRoom(room) {
    const user = await ensureUser();
    if (!user) return;

    try {
      localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    } catch (e) {
      return alert('无法获取麦克风权限，请检查浏览器设置。');
    }

    currentRoom = room;
    isMuted = false;

    const sb = getSb();
    await sb.from('voice_room_members').upsert({
      room_id: room.id,
      user_id: user.id,
      username: getMyDisplayName(),
      is_muted: false,
      is_on_mic: true
    });

    document.getElementById('vr-title').textContent = `🔴 ${room.title}`;
    document.getElementById('vr-lobby-view').classList.add('hidden');
    document.getElementById('vr-inroom-view').classList.remove('hidden');
    document.getElementById('vr-fab').innerHTML = '🔊 语音中';

    subscribeSignals(room.id);
    subscribeMembers(room.id);
    await loadMembers(room.id);

    // 广播自己加入，让房内其他人建立 WebRTC 连接
    signalChannel.send({
      type: 'broadcast',
      event: 'signal',
      payload: { type: 'join', from: user.id }
    });
  }

  async function leaveRoom() {
    const sb = getSb();
    if (currentRoom && currentUser && sb) {
      await sb.from('voice_room_members').delete()
        .eq('room_id', currentRoom.id)
        .eq('user_id', currentUser.id);
    }

    if (signalChannel) { sb?.removeChannel(signalChannel); signalChannel = null; }
    if (membersChannel) { sb?.removeChannel(membersChannel); membersChannel = null; }

    Object.keys(peers).forEach(closePeer);
    if (localStream) {
      localStream.getTracks().forEach(t => t.stop());
      localStream = null;
    }

    currentRoom = null;
    document.getElementById('vr-title').textContent = '🎤 语音开黑大厅';
    document.getElementById('vr-inroom-view').classList.add('hidden');
    document.getElementById('vr-lobby-view').classList.remove('hidden');
    document.getElementById('vr-fab').innerHTML = '🎤 语音房';
    loadRooms();
  }

  async function toggleMute() {
    if (!localStream || !currentRoom || !currentUser) return;
    isMuted = !isMuted;
    localStream.getAudioTracks().forEach(t => (t.enabled = !isMuted));
    document.getElementById('vr-mute-btn').textContent = isMuted ? '🔇 已静音' : '🔊 静音';

    await getSb().from('voice_room_members')
      .update({ is_muted: isMuted })
      .eq('room_id', currentRoom.id)
      .eq('user_id', currentUser.id);
  }

  function subscribeMembers(roomId) {
    const sb = getSb();
    if (membersChannel) sb.removeChannel(membersChannel);
    membersChannel = sb
      .channel(`vr-members-${roomId}`)
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'voice_room_members',
        filter: `room_id=eq.${roomId}`
      }, () => loadMembers(roomId))
      .subscribe();
  }

  async function loadMembers(roomId) {
    const sb = getSb();
    const listEl = document.getElementById('vr-member-list');
    if (!sb || !listEl || !currentRoom) return;

    const { data } = await sb
      .from('voice_room_members')
      .select('*')
      .eq('room_id', roomId)
      .order('joined_at', { ascending: true });

    // 如果自己被房主/管理员踢出
    if (currentUser && data && !data.some(m => m.user_id === currentUser.id)) {
      alert('你已被移出语音房间');
      return leaveRoom();
    }

    const canManage = isAdminOrMod() || (currentUser && currentRoom.host_id === currentUser.id);
    listEl.innerHTML = '';

    (data || []).forEach(m => {
      const row = document.createElement('div');
      row.className = 'vr-row';
      const badge = renderBadgeForName(m.username);
      const isMe = currentUser && m.user_id === currentUser.id;
      row.innerHTML = `
        <div style="display:flex; align-items:center; gap:6px; min-width:0;">
          <span>${m.is_muted ? '🔇' : '🎙️'}</span>
          <strong style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${m.username}</strong>
          ${badge}
        </div>
        ${canManage && !isMe ? `<button type="button" class="vr-btn vr-btn-danger">踢出</button>` : ''}
      `;
      const kickBtn = row.querySelector('button');
      if (kickBtn) {
        kickBtn.onclick = async () => {
          await sb.from('voice_room_members').delete()
            .eq('room_id', roomId)
            .eq('user_id', m.user_id);
        };
      }
      listEl.appendChild(row);
    });
  }

  function createPeer(peerId) {
    if (peers[peerId]) return peers[peerId];
    const pc = new RTCPeerConnection(ICE_SERVERS);
    peers[peerId] = pc;

    if (localStream) {
      localStream.getTracks().forEach(track => pc.addTrack(track, localStream));
    }

    pc.onicecandidate = e => {
      if (e.candidate && signalChannel) {
        signalChannel.send({
          type: 'broadcast',
          event: 'signal',
          payload: { type: 'ice', from: currentUser.id, to: peerId, candidate: e.candidate }
        });
      }
    };

    pc.ontrack = e => {
      if (!audioEls[peerId]) {
        const audio = document.createElement('audio');
        audio.autoplay = true;
        audio.playsInline = true;
        audio.srcObject = e.streams[0];
        document.body.appendChild(audio);
        audioEls[peerId] = audio;
      }
    };

    pc.onconnectionstatechange = () => {
      if (['failed', 'closed', 'disconnected'].includes(pc.connectionState)) {
        closePeer(peerId);
      }
    };
    return pc;
  }

  function closePeer(peerId) {
    if (peers[peerId]) {
      peers[peerId].close();
      delete peers[peerId];
    }
    if (audioEls[peerId]) {
      audioEls[peerId].remove();
      delete audioEls[peerId];
    }
  }

  function subscribeSignals(roomId) {
    const sb = getSb();
    if (signalChannel) sb.removeChannel(signalChannel);

    signalChannel = sb
      .channel(`vr-sig-${roomId}`, { config: { broadcast: { self: false } } })
      .on('broadcast', { event: 'signal' }, async ({ payload }) => {
        if (!currentUser || !payload || payload.from === currentUser.id) return;
        if (payload.to && payload.to !== currentUser.id) return;

        const from = payload.from;
        if (payload.type === 'join') {
          const pc = createPeer(from);
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          signalChannel.send({
            type: 'broadcast',
            event: 'signal',
            payload: { type: 'offer', from: currentUser.id, to: from, sdp: offer }
          });
        } else if (payload.type === 'offer') {
          const pc = createPeer(from);
          await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          signalChannel.send({
            type: 'broadcast',
            event: 'signal',
            payload: { type: 'answer', from: currentUser.id, to: from, sdp: answer }
          });
        } else if (payload.type === 'answer') {
          const pc = peers[from];
          if (pc) await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
        } else if (payload.type === 'ice') {
          const pc = peers[from];
          if (pc && payload.candidate) {
            await pc.addIceCandidate(new RTCIceCandidate(payload.candidate));
          }
        }
      })
      .subscribe();
  }

  window.addEventListener('DOMContentLoaded', mountUI);
  window.addEventListener('beforeunload', () => {
    if (currentRoom && currentUser) leaveRoom();
  });
})();