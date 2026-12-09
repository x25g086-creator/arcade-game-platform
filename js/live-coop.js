// js/live-coop.js — 独立直播、WebRTC 联机、摄像头画中画与实时滚动互动栏模块
window.ArcadeLive = (function () {
  const rtcConfig = {
    iceServers: [
      { urls: 'stun:stun.miwifi.com:3478' },
      { urls: 'stun:stun.qq.com:3478' },
      { urls: 'stun:stun.l.google.com:19302' }
    ]
  };

  let sb = null;
  let getState = null; // 获取 { user, username, avatar, lang, gameKey, gameTitle, frameEl }
  let renderAvatar = null;

  let activeRoomId = null;
  let roomChannel = null;
  let roomHeartbeat = null;
  let lobbyAutoTimer = null;
  let gameMediaStream = null;
  let camMediaStream = null;
  const hostPeers = new Map();
  let viewerPc = null;
  let viewerDc = null;
  const myPeerId = 'p_' + Math.random().toString(36).slice(2, 10);

  // 动态注入直播互动栏样式与 DOM
  function injectLiveChatUI() {
    if (document.getElementById('live-chat-dock')) return;

    const style = document.createElement('style');
    style.textContent = `
      .live-chat-dock {
        position: fixed;
        left: 14px;
        bottom: 84px;
        width: 290px;
        max-width: calc(100vw - 28px);
        max-height: 230px;
        display: none;
        flex-direction: column;
        background: rgba(5, 10, 24, 0.72);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        border: 1px solid rgba(56, 189, 248, 0.35);
        border-radius: 14px;
        z-index: 10025;
        overflow: hidden;
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.65);
      }
      .live-chat-dock.active { display: flex; }
      .live-chat-messages {
        flex: 1;
        overflow-y: auto;
        padding: 8px 10px;
        display: flex;
        flex-direction: column;
        gap: 5px;
        font-size: 0.78rem;
        max-height: 170px;
      }
      .live-chat-msg {
        background: rgba(15, 23, 42, 0.65);
        padding: 4px 8px;
        border-radius: 8px;
        color: #f1f5f9;
        line-height: 1.35;
        word-break: break-word;
        animation: fadeInMsg 0.2s ease;
      }
      .live-chat-msg.sys {
        color: #7dd3fc;
        background: rgba(56, 189, 248, 0.14);
        font-size: 0.73rem;
      }
      @keyframes fadeInMsg {
        from { opacity: 0; transform: translateY(4px); }
        to { opacity: 1; transform: translateY(0); }
      }
      .live-chat-form {
        display: flex;
        border-top: 1px solid rgba(56, 189, 248, 0.2);
        background: rgba(2, 6, 23, 0.8);
      }
      .live-chat-form input {
        flex: 1;
        background: transparent;
        border: none;
        color: #fff;
        padding: 7px 10px;
        font-size: 0.78rem;
        outline: none;
      }
      .live-chat-form button {
        background: linear-gradient(90deg, #2dd4bf, #38bdf8);
        color: #030712;
        border: none;
        padding: 0 12px;
        font-weight: 800;
        font-size: 0.76rem;
        cursor: pointer;
      }
    `;
    document.head.appendChild(style);

    const dock = document.createElement('div');
    dock.id = 'live-chat-dock';
    dock.className = 'live-chat-dock';
    dock.innerHTML = `
      <div id="live-chat-messages" class="live-chat-messages"></div>
      <form id="live-chat-form" class="live-chat-form">
        <input type="text" id="live-chat-input" maxlength="100" placeholder="发送实时互动弹幕..." autocomplete="off" />
        <button type="submit">发送</button>
      </form>
    `;
    document.body.appendChild(dock);

    document.getElementById('live-chat-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('live-chat-input');
      const text = input.value.trim();
      if (!text || !roomChannel) return;
      const st = getState();
      const sender = st.username || (st.lang === 'zh' ? '游客玩家' : 'ゲスト');
      appendChatMessage(sender, text, false);
      roomChannel.send({
        type: 'broadcast',
        event: 'chat',
        payload: { sender, text }
      });
      input.value = '';
    });
  }

  function appendChatMessage(sender, text, isSystem = false) {
    const box = document.getElementById('live-chat-messages');
    if (!box) return;
    const div = document.createElement('div');
    div.className = isSystem ? 'live-chat-msg sys' : 'live-chat-msg';
    if (isSystem) {
      div.textContent = text;
    } else {
      const safeSender = sender.replace(/</g, '&lt;');
      const safeText = text.replace(/</g, '&lt;');
      div.innerHTML = `<strong style="color:#5eead4;">${safeSender}：</strong>${safeText}`;
    }
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
  }

  function setChatDockVisible(show) {
    const dock = document.getElementById('live-chat-dock');
    const box = document.getElementById('live-chat-messages');
    if (!dock) return;
    if (show) {
      if (box) box.innerHTML = '';
      dock.classList.add('active');
    } else {
      dock.classList.remove('active');
    }
  }

  // 加载大厅正在直播的房间列表
  async function loadLiveRooms() {
    const grid = document.getElementById('live-rooms-grid');
    if (!grid || !sb) return;
    const st = getState();
    const cutoff = new Date(Date.now() - 60000).toISOString();
    const { data, error } = await sb
      .from('arcade_rooms')
      .select('*')
      .eq('is_live', true)
      .gt('updated_at', cutoff)
      .order('updated_at', { ascending: false });

    if (error) {
      grid.innerHTML = `<div style="font-size:0.8rem; color:#f87171;">房间列表读取失败（请检查 Supabase arcade_rooms 表权限）：${error.message}</div>`;
      return;
    }

    if (!data || data.length === 0) {
      grid.innerHTML = `<div style="font-size:0.82rem; color:#64748b;">${
        st.lang === 'zh'
          ? '当前暂无直播房间，点击上方按钮即可开启第一场直播！'
          : '現在配信中のルームはありません。上のボタンから配信を開始できます！'
      }</div>`;
      return;
    }

    grid.innerHTML = data.map(r => `
      <div class="room-card">
        <div class="room-card-top">
          <span style="display:inline-flex; align-items:center;">${renderAvatar(r.host_avatar)}${r.host_name}</span>
          <span class="room-tag">LIVE · 可互动联机</span>
        </div>
        <div class="room-card-game">🎮 ${r.game_title}</div>
        <button type="button" class="primary" style="padding:6px 12px; font-size:0.8rem; width:100%;" onclick="window.ArcadeLive.joinRoom('${r.room_id}', '${r.host_name.replace(/'/g, '')}', '${r.game_title.replace(/'/g, '')}')">
          ${st.lang === 'zh' ? '👀 进入直播间 / 联机' : '👀 配信ルームへ参加'}
        </button>
      </div>
    `).join('');
  }

  // 尝试捕获游戏画面流（兼容手机与桌面端）
  async function captureGameStream(frameEl) {
    try {
      const doc = frameEl.contentDocument || frameEl.contentWindow.document;
      const innerCanvas = doc && doc.querySelector('canvas');
      if (innerCanvas && typeof innerCanvas.captureStream === 'function') {
        const stream = innerCanvas.captureStream(30);
        if (stream && stream.getVideoTracks().length > 0) return stream;
      }
    } catch (e) {}

    if (navigator.mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === 'function') {
      try {
        return await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      } catch (e) {}
    }
    return null; // 手机端若不支持抓流，返回 null 但依然允许创建联机与互动房间
  }

  function injectRemoteKeyToGame(frameEl, payload) {
    try {
      const win = frameEl.contentWindow;
      const doc = frameEl.contentDocument || win.document;
      const evt = new KeyboardEvent(payload.type, {
        key: payload.key,
        code: payload.code,
        keyCode: payload.keyCode,
        which: payload.keyCode,
        bubbles: true,
        cancelable: true
      });
      Object.defineProperty(evt, 'keyCode', { get: () => payload.keyCode });
      Object.defineProperty(evt, 'which', { get: () => payload.keyCode });
      doc.dispatchEvent(evt);
      win.dispatchEvent(evt);
    } catch (e) {}
  }

  async function toggleBroadcast() {
    if (activeRoomId) {
      await stopBroadcast();
      return;
    }
    const st = getState();
    const stream = await captureGameStream(st.frameEl);
    gameMediaStream = stream;

    activeRoomId = 'room_' + Math.random().toString(36).slice(2, 8);
    const hostName = st.username || (st.lang === 'zh' ? '游客主播' : 'ゲスト配信者');

    const { error } = await sb.from('arcade_rooms').upsert({
      room_id: activeRoomId,
      host_name: hostName,
      host_avatar: st.avatar,
      game_key: st.gameKey,
      game_title: st.gameTitle,
      is_live: true,
      updated_at: new Date().toISOString()
    });

    if (error) {
      activeRoomId = null;
      alert(`开播写入失败，请先在 Supabase 建表：${error.message}`);
      return;
    }

    roomHeartbeat = setInterval(() => {
      if (activeRoomId) {
        sb.from('arcade_rooms')
          .update({ updated_at: new Date().toISOString() })
          .eq('room_id', activeRoomId)
          .then(() => {});
      }
    }, 12000);

    roomChannel = sb.channel(`rtc_${activeRoomId}`, { config: { broadcast: { self: false } } });

    roomChannel.on('broadcast', { event: 'chat' }, ({ payload }) => {
      appendChatMessage(payload.sender, payload.text, false);
    });

    roomChannel.on('broadcast', { event: 'signal' }, async ({ payload }) => {
      if (payload.to !== myPeerId && payload.to !== 'host') return;
      const fromId = payload.from;

      if (payload.kind === 'join') {
        appendChatMessage('', `🔔 ${payload.viewerName || '一位观众'} 进入了直播间`, true);
        const pc = new RTCPeerConnection(rtcConfig);
        const dc = pc.createDataChannel('coop-input');
        dc.onmessage = (ev) => {
          try {
            const msg = JSON.parse(ev.data);
            if (msg.type === 'keydown' || msg.type === 'keyup') {
              injectRemoteKeyToGame(st.frameEl, msg);
            }
          } catch (e) {}
        };

        if (gameMediaStream) {
          gameMediaStream.getTracks().forEach(track => pc.addTrack(track, gameMediaStream));
        }
        if (camMediaStream) {
          camMediaStream.getTracks().forEach(track => pc.addTrack(track, camMediaStream));
        }

        pc.onicecandidate = (e) => {
          if (e.candidate) {
            roomChannel.send({
              type: 'broadcast',
              event: 'signal',
              payload: { from: myPeerId, to: fromId, kind: 'ice', candidate: e.candidate }
            });
          }
        };

        hostPeers.set(fromId, { pc, dc });
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        roomChannel.send({
          type: 'broadcast',
          event: 'signal',
          payload: { from: myPeerId, to: fromId, kind: 'offer', sdp: offer }
        });
      } else if (payload.kind === 'answer') {
        const peer = hostPeers.get(fromId);
        if (peer) await peer.pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
      } else if (payload.kind === 'ice') {
        const peer = hostPeers.get(fromId);
        if (peer && payload.candidate) await peer.pc.addIceCandidate(new RTCIceCandidate(payload.candidate));
      }
    });

    await roomChannel.subscribe();

    document.getElementById('fs-broadcast-btn').textContent = st.lang === 'zh' ? '⏹ 停播' : '⏹ 終了';
    document.getElementById('fs-live-status').classList.remove('hidden');
    document.getElementById('fs-invite-btn').classList.remove('hidden');

    setChatDockVisible(true);
    appendChatMessage('', stream
      ? '📡 直播已开启！画面与实时互动栏已上线'
      : '📡 手机兼容联机房已开启！好友可进入发送弹幕并远程操控', true);

    loadLiveRooms();
  }

  async function stopBroadcast() {
    if (roomHeartbeat) { clearInterval(roomHeartbeat); roomHeartbeat = null; }
    if (activeRoomId) {
      await sb.from('arcade_rooms').delete().eq('room_id', activeRoomId);
      activeRoomId = null;
    }
    if (roomChannel) { await sb.removeChannel(roomChannel); roomChannel = null; }
    hostPeers.forEach(({ pc }) => pc.close());
    hostPeers.clear();
    if (gameMediaStream) { gameMediaStream.getTracks().forEach(t => t.stop()); gameMediaStream = null; }

    const st = getState ? getState() : { lang: 'zh' };
    const bBtn = document.getElementById('fs-broadcast-btn');
    if (bBtn) bBtn.textContent = st.lang === 'zh' ? '📡 直播/联机' : '📡 配信/マルチ';
    const liveSt = document.getElementById('fs-live-status');
    if (liveSt) liveSt.classList.add('hidden');
    const invBtn = document.getElementById('fs-invite-btn');
    if (invBtn) invBtn.classList.add('hidden');

    setChatDockVisible(false);
    loadLiveRooms();
  }

  async function toggleCamera() {
    const st = getState();
    const camPipBox = document.getElementById('cam-pip-box');
    const camVideo = document.getElementById('cam-video');
    const camPipLabel = document.getElementById('cam-pip-label');
    const fsCamBtn = document.getElementById('fs-cam-btn');

    if (camMediaStream) {
      camMediaStream.getTracks().forEach(t => t.stop());
      camMediaStream = null;
      camVideo.srcObject = null;
      camPipBox.style.display = 'none';
      fsCamBtn.textContent = st.lang === 'zh' ? '📷 摄像头' : '📷 カメラ';
      return;
    }

    try {
      camMediaStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      camVideo.srcObject = camMediaStream;
      camVideo.muted = true;
      camPipLabel.textContent = `📷 ${st.username || 'LIVE CAM'}`;
      camPipBox.style.display = 'block';
      fsCamBtn.textContent = st.lang === 'zh' ? '📷 关摄像头' : '📷 カメラOFF';

      hostPeers.forEach(({ pc }) => {
        camMediaStream.getTracks().forEach(track => pc.addTrack(track, camMediaStream));
      });
    } catch (e) {
      alert(st.lang === 'zh' ? '无法打开摄像头，请检查权限' : 'カメラへのアクセスが拒否されました');
    }
  }

  async function joinRoom(roomId, hostName, gameTitle) {
    const st = getState();
    const watchOverlay = document.getElementById('watch-room-overlay');
    const watchRoomTitle = document.getElementById('watch-room-title');
    const remoteGameVideo = document.getElementById('remote-game-video');
    const camPipBox = document.getElementById('cam-pip-box');
    const camVideo = document.getElementById('cam-video');
    const camPipLabel = document.getElementById('cam-pip-label');

    watchRoomTitle.textContent = `${hostName} — ${gameTitle}`;
    watchOverlay.style.display = 'flex';
    document.body.style.overflow = 'hidden';

    setChatDockVisible(true);
    appendChatMessage('', `✨ 已连接至 ${hostName} 的直播间，可在下方发送互动消息`, true);

    let inboundStreams = [];
    viewerPc = new RTCPeerConnection(rtcConfig);

    viewerPc.ontrack = (event) => {
      const stream = event.streams[0];
      if (!stream) return;
      if (!inboundStreams.includes(stream)) {
        inboundStreams.push(stream);
        if (inboundStreams.length === 1) {
          remoteGameVideo.srcObject = stream;
        } else {
          camVideo.srcObject = stream;
          camVideo.muted = false;
          camPipLabel.textContent = `📷 ${hostName}`;
          camPipBox.style.display = 'block';
        }
      }
    };

    viewerPc.ondatachannel = (event) => { viewerDc = event.channel; };

    roomChannel = sb.channel(`rtc_${roomId}`, { config: { broadcast: { self: false } } });
    let hostPeerId = null;

    roomChannel.on('broadcast', { event: 'chat' }, ({ payload }) => {
      appendChatMessage(payload.sender, payload.text, false);
    });

    roomChannel.on('broadcast', { event: 'signal' }, async ({ payload }) => {
      if (payload.to !== myPeerId) return;
      hostPeerId = payload.from;

      if (payload.kind === 'offer') {
        await viewerPc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
        const answer = await viewerPc.createAnswer();
        await viewerPc.setLocalDescription(answer);
        roomChannel.send({
          type: 'broadcast',
          event: 'signal',
          payload: { from: myPeerId, to: hostPeerId, kind: 'answer', sdp: answer }
        });
      } else if (payload.kind === 'ice' && payload.candidate) {
        await viewerPc.addIceCandidate(new RTCIceCandidate(payload.candidate));
      }
    });

    viewerPc.onicecandidate = (e) => {
      if (e.candidate && hostPeerId) {
        roomChannel.send({
          type: 'broadcast',
          event: 'signal',
          payload: { from: myPeerId, to: hostPeerId, kind: 'ice', candidate: e.candidate }
        });
      }
    };

    await roomChannel.subscribe();
    roomChannel.send({
      type: 'broadcast',
      event: 'signal',
      payload: {
        from: myPeerId,
        to: 'host',
        kind: 'join',
        viewerName: st.username || '游客观众'
      }
    });
    watchOverlay.dataset.roomId = roomId;
  }

  async function leaveRoom() {
    if (viewerPc) { viewerPc.close(); viewerPc = null; }
    viewerDc = null;
    if (roomChannel) { await sb.removeChannel(roomChannel); roomChannel = null; }
    const watchOverlay = document.getElementById('watch-room-overlay');
    document.getElementById('remote-game-video').srcObject = null;
    document.getElementById('cam-video').srcObject = null;
    document.getElementById('cam-pip-box').style.display = 'none';
    watchOverlay.style.display = 'none';
    document.body.style.overflow = '';
    setChatDockVisible(false);
  }

  function sendCoopKey(type, key, code, keyCode) {
    if (viewerDc && viewerDc.readyState === 'open') {
      viewerDc.send(JSON.stringify({ type, key, code, keyCode }));
    }
  }

  function init(options) {
    sb = options.supabase;
    getState = options.getState;
    renderAvatar = options.renderAvatar;
    injectLiveChatUI();

    document.getElementById('fs-broadcast-btn').addEventListener('click', toggleBroadcast);
    document.getElementById('fs-cam-btn').addEventListener('click', toggleCamera);
    document.getElementById('refresh-rooms-btn').addEventListener('click', loadLiveRooms);
    document.getElementById('watch-leave-btn').addEventListener('click', leaveRoom);

    document.getElementById('fs-invite-btn').addEventListener('click', () => {
      if (!activeRoomId) return;
      const url = `${location.origin}${location.pathname}?room=${activeRoomId}`;
      navigator.clipboard.writeText(url).then(() => alert(`邀请链接已复制：\n${url}`));
    });

    document.getElementById('watch-copy-link-btn').addEventListener('click', () => {
      const rid = document.getElementById('watch-room-overlay').dataset.roomId;
      const url = `${location.origin}${location.pathname}?room=${rid}`;
      navigator.clipboard.writeText(url).then(() => alert('链接已复制！'));
    });

    // 观众键盘与虚拟手柄遥感输入
    window.addEventListener('keydown', (e) => {
      if (document.getElementById('watch-room-overlay').style.display === 'flex') {
        if (document.activeElement && document.activeElement.id === 'live-chat-input') return;
        sendCoopKey('keydown', e.key, e.code, e.keyCode);
      }
    });
    window.addEventListener('keyup', (e) => {
      if (document.getElementById('watch-room-overlay').style.display === 'flex') {
        if (document.activeElement && document.activeElement.id === 'live-chat-input') return;
        sendCoopKey('keyup', e.key, e.code, e.keyCode);
      }
    });

    document.getElementById('coop-mobile-gamepad').querySelectorAll('.v-btn').forEach(btn => {
      btn.addEventListener('touchstart', function (e) {
        e.preventDefault();
        this.classList.add('pressed');
        sendCoopKey('keydown', this.dataset.key, this.dataset.code, Number(this.dataset.keycode));
      }, { passive: false });
      const rel = function (e) {
        e.preventDefault();
        btn.classList.remove('pressed');
        sendCoopKey('keyup', btn.dataset.key, btn.dataset.code, Number(btn.dataset.keycode));
      };
      btn.addEventListener('touchend', rel, { passive: false });
      btn.addEventListener('touchcancel', rel, { passive: false });
    });

    // 开启实时订阅 + 8秒自动刷新大厅房间，电脑端不用手动点刷新也能秒看手机开播
    sb.channel('public:arcade_rooms')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'arcade_rooms' }, () => {
        loadLiveRooms();
      })
      .subscribe();

    if (lobbyAutoTimer) clearInterval(lobbyAutoTimer);
    lobbyAutoTimer = setInterval(loadLiveRooms, 8000);
  }

  return {
    init,
    loadLiveRooms,
    toggleBroadcast,
    stopBroadcast,
    toggleCamera,
    joinRoom,
    leaveRoom
  };
})();