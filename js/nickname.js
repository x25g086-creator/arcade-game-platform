(function () {
  function getSb() {
    return window.ArcadeCloud && window.ArcadeCloud.sb;
  }

  function formatCooldownMsg(updatedAt) {
    if (!updatedAt) return '支持中文、日文、英文、符号（2～10字），每 7 天可修改一次';
    const nextTime = new Date(updatedAt).getTime() + 7 * 24 * 60 * 60 * 1000;
    const diff = nextTime - Date.now();
    if (diff <= 0) return '支持中文、日文、英文、符号（2～10字），当前可修改';
    const days = Math.floor(diff / (24 * 60 * 60 * 1000));
    const hours = Math.ceil((diff % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
    return `冷却中：约 ${days} 天 ${hours} 小时后可再次修改`;
  }

  function mountNicknameEditor() {
    const saveArea = document.getElementById('profile-save-area');
    if (!saveArea || document.getElementById('nickname-editor-box')) return;

    const box = document.createElement('div');
    box.id = 'nickname-editor-box';
    box.style.cssText = 'margin: 12px 0; padding: 10px 12px; border-radius: 10px; background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.08);';
    box.innerHTML = `
      <div style="font-size:0.8rem; color:#cbd5e1; font-weight:600; margin-bottom:6px;">✨ 显示昵称</div>
      <div style="display:flex; gap:6px; align-items:center;">
        <input type="text" id="nickname-input" class="sci-input" maxlength="10"
          placeholder="输入 2～10 个字符（支持中文/符号）"
          style="flex:1; padding:6px 10px !important; font-size:0.82rem !important;" />
        <button type="button" id="nickname-save-btn" class="primary"
          style="padding:6px 12px; font-size:0.8rem; white-space:nowrap;">保存昵称</button>
      </div>
      <div id="nickname-hint" style="font-size:0.7rem; color:#94a3b8; margin-top:5px;">
        支持中文、日文、英文、符号（2～10字），每 7 天可修改一次
      </div>
    `;

    // 放进 #profile-save-area 内部，这样在「账号登录」界面会自动隐藏
    saveArea.appendChild(box);

    document.getElementById('nickname-save-btn').onclick = saveNickname;
    refreshNicknameInfo();
  }

  async function refreshNicknameInfo() {
    const sb = getSb();
    const input = document.getElementById('nickname-input');
    const hint = document.getElementById('nickname-hint');
    if (!sb || !input || !hint) return;

    const { data: sessionData } = await sb.auth.getSession();
    const user = sessionData?.session?.user;
    if (!user) return;

    const { data: profile } = await sb
      .from('profiles')
      .select('nickname, nickname_updated_at')
      .eq('id', user.id)
      .single();

    if (profile) {
      if (profile.nickname) input.value = profile.nickname;
      hint.textContent = formatCooldownMsg(profile.nickname_updated_at);
    }
  }

  async function saveNickname() {
    const sb = getSb();
    const input = document.getElementById('nickname-input');
    const hint = document.getElementById('nickname-hint');
    const btn = document.getElementById('nickname-save-btn');
    if (!sb || !input) return;

    const val = input.value.trim();
    if (val.length < 2 || val.length > 10) {
      return alert('昵称长度需在 2～10 个字符之间');
    }

    btn.disabled = true;
    btn.textContent = '保存中...';

    const { data, error } = await sb.rpc('update_my_nickname', {
      p_new_nickname: val
    });

    btn.disabled = false;
    btn.textContent = '保存昵称';

    if (error) {
      alert(error.message || '修改失败');
      return;
    }

    // 同步更新本地缓存与页面显示
    if (window.currentUserProfile) {
      window.currentUserProfile.nickname = data;
      window.currentUserProfile.nickname_updated_at = new Date().toISOString();
    }

    if (window.ArcadeCloud && window.ArcadeCloud.updateAuthUI) {
      window.ArcadeCloud.updateAuthUI();
    } else {
      const profileBtn = document.getElementById('open-profile-btn');
      if (profileBtn && profileBtn.childNodes[0]) {
        profileBtn.childNodes[0].textContent = data + ' ';
      }
    }

    if (hint) {
      hint.style.color = '#34d399';
      hint.textContent = `✅ 昵称已更新为「${data}」，下次可修改时间：7 天后`;
    }
    alert('昵称修改成功！');
  }

  window.addEventListener('DOMContentLoaded', () => {
    mountNicknameEditor();
    // 监听打开账号中心按钮，每次打开都刷新一次冷却提示
    document.addEventListener('click', (e) => {
      if (e.target && e.target.closest('#open-profile-btn')) {
        setTimeout(() => {
          mountNicknameEditor();
          refreshNicknameInfo();
        }, 200);
      }
    });
  });
})();