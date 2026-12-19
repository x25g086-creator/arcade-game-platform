// js/account-security.js
// 为 Arcade Cloud 玩家账号弹窗 (#profile-save-area) 动态挂载「修改密码」与「绑定邮箱」模块
(function () {
  function getSb() {
    return window.ArcadeCloud && window.ArcadeCloud.sb;
  }

  function injectSecurityUI() {
    const container = document.getElementById('profile-save-area');
    if (!container || document.getElementById('account-security-section')) return;

    const section = document.createElement('div');
    section.id = 'account-security-section';
    section.style.cssText = [
      'margin-top: 16px;',
      'padding-top: 14px;',
      'border-top: 1px solid rgba(255,255,255,0.1);',
      'display: flex;',
      'flex-direction: column;',
      'gap: 14px;'
    ].join('');

    section.innerHTML = `
      <div style="font-size:0.88rem; font-weight:700; color:#7dd3fc;">🔐 账号安全维护</div>

      <!-- 1. 绑定安全邮箱 -->
      <div style="background:rgba(15,23,42,0.65); border:1px solid rgba(255,255,255,0.08); border-radius:10px; padding:10px 12px;">
        <div style="font-size:0.78rem; color:#cbd5e1; margin-bottom:6px;">
          绑定邮箱（用于找回账号/接收通知，不影响用户名登录）
        </div>
        <div style="display:flex; gap:6px;">
          <input
            type="email"
            id="sec-email-input"
            placeholder="输入真实邮箱，如 name@example.com"
            style="flex:1; min-width:0; padding:7px 10px; border-radius:8px; border:1px solid rgba(255,255,255,0.15); background:#0b0c12; color:#fff; font-size:0.82rem;"
          />
          <button
            type="button"
            id="sec-email-save-btn"
            class="secondary"
            style="padding:7px 12px; font-size:0.8rem; white-space:nowrap; border-color:rgba(56,189,248,0.45); color:#7dd3fc;"
          >绑定</button>
        </div>
        <div id="sec-email-msg" style="font-size:0.75rem; margin-top:5px; min-height:1em;"></div>
      </div>

      <!-- 2. 修改登录密码 -->
      <div style="background:rgba(15,23,42,0.65); border:1px solid rgba(255,255,255,0.08); border-radius:10px; padding:10px 12px;">
        <div style="font-size:0.78rem; color:#cbd5e1; margin-bottom:6px;">
          修改登录密码（至少 6 位）
        </div>
        <div style="display:flex; flex-direction:column; gap:6px;">
          <input
            type="password"
            id="sec-new-pwd"
            placeholder="新密码（至少 6 位）"
            style="width:100%; box-sizing:border-box; padding:7px 10px; border-radius:8px; border:1px solid rgba(255,255,255,0.15); background:#0b0c12; color:#fff; font-size:0.82rem;"
          />
          <div style="display:flex; gap:6px;">
            <input
              type="password"
              id="sec-confirm-pwd"
              placeholder="再次输入新密码"
              style="flex:1; min-width:0; padding:7px 10px; border-radius:8px; border:1px solid rgba(255,255,255,0.15); background:#0b0c12; color:#fff; font-size:0.82rem;"
            />
            <button
              type="button"
              id="sec-pwd-save-btn"
              class="secondary"
              style="padding:7px 12px; font-size:0.8rem; white-space:nowrap; border-color:rgba(250,204,21,0.45); color:#fde047;"
            >修改密码</button>
          </div>
        </div>
        <div id="sec-pwd-msg" style="font-size:0.75rem; margin-top:5px; min-height:1em;"></div>
      </div>
    `;

    container.appendChild(section);

    // 绑定「保存邮箱」事件
    document.getElementById('sec-email-save-btn').addEventListener('click', handleSaveEmail);
    // 绑定「修改密码」事件
    document.getElementById('sec-pwd-save-btn').addEventListener('click', handleUpdatePassword);
    // 每次打开弹窗时回显已绑定的邮箱
    const openProfileBtn = document.getElementById('open-profile-btn');
    if (openProfileBtn) {
      openProfileBtn.addEventListener('click', loadCurrentEmail);
    }
  }

  function showMsg(elId, text, isOk) {
    const el = document.getElementById(elId);
    if (!el) return;
    el.textContent = text;
    el.style.color = isOk ? '#4ade80' : '#f87171';
  }

  async function loadCurrentEmail() {
    const sb = getSb();
    const input = document.getElementById('sec-email-input');
    if (!sb || !input) return;

    showMsg('sec-email-msg', '', true);
    showMsg('sec-pwd-msg', '', true);

    const { data: sessionData } = await sb.auth.getSession();
    const user = sessionData?.session?.user;
    if (!user) return;

    const { data, error } = await sb
      .from('profiles')
      .select('bind_email')
      .eq('id', user.id)
      .maybeSingle();

    if (!error && data && data.bind_email) {
      input.value = data.bind_email;
      showMsg('sec-email-msg', `当前已绑定：${data.bind_email}`, true);
    } else {
      input.value = '';
    }
  }

  async function handleSaveEmail() {
    const sb = getSb();
    const btn = document.getElementById('sec-email-save-btn');
    const email = (document.getElementById('sec-email-input').value || '').trim();

    if (!sb) return;
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return showMsg('sec-email-msg', '请输入有效的邮箱地址', false);
    }

    const { data: sessionData } = await sb.auth.getSession();
    const user = sessionData?.session?.user;
    if (!user) return showMsg('sec-email-msg', '请先登录', false);

    btn.disabled = true;
    showMsg('sec-email-msg', '保存中...', true);

    const { error } = await sb
      .from('profiles')
      .update({ bind_email: email })
      .eq('id', user.id);

    btn.disabled = false;
    if (error) {
      showMsg('sec-email-msg', `绑定失败：${error.message}`, false);
    } else {
      if (window.currentUserProfile) window.currentUserProfile.bind_email = email;
      showMsg('sec-email-msg', `✅ 已成功绑定邮箱：${email}`, true);
    }
  }

  async function handleUpdatePassword() {
    const sb = getSb();
    const btn = document.getElementById('sec-pwd-save-btn');
    const newPwd = document.getElementById('sec-new-pwd').value;
    const confirmPwd = document.getElementById('sec-confirm-pwd').value;

    if (!sb) return;
    if (!newPwd || newPwd.length < 6) {
      return showMsg('sec-pwd-msg', '新密码长度至少需要 6 位', false);
    }
    if (newPwd !== confirmPwd) {
      return showMsg('sec-pwd-msg', '两次输入的密码不一致', false);
    }

    btn.disabled = true;
    showMsg('sec-pwd-msg', '修改中...', true);

    const { error } = await sb.auth.updateUser({ password: newPwd });

    btn.disabled = false;
    if (error) {
      showMsg('sec-pwd-msg', `修改失败：${error.message}`, false);
    } else {
      document.getElementById('sec-new-pwd').value = '';
      document.getElementById('sec-confirm-pwd').value = '';
      showMsg('sec-pwd-msg', '✅ 密码已更新，下次请使用新密码登录', true);
    }
  }

  window.addEventListener('DOMContentLoaded', injectSecurityUI);
})();