import { loadDictionary, buildSessionWords, maskVowels, getDebtCount, markMistake, markCleared } from './data.js';
import { ensureAudio, pickBestVoice, speakWord, sfxHit, sfxError, sfxExplode } from './audio.js';

export function initGame() {
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  const hud = {
    score: document.getElementById('hud-score'),
    combo: document.getElementById('hud-combo'),
    progress: document.getElementById('hud-progress'),
    debt: document.getElementById('hud-debt'),
    hp: document.getElementById('hud-hp'),
    emp: document.getElementById('hud-emp'),
    empChip: document.getElementById('skill-emp'),
    hints: document.getElementById('hud-hints')
  };

  const startOverlay = document.getElementById('start-overlay');
  const endOverlay = document.getElementById('end-overlay');
  const endBadge = document.getElementById('end-badge');
  const endTitle = document.getElementById('end-title');
  const endStats = document.getElementById('end-stats');
  const mistakeReview = document.getElementById('mistake-review');

  const cfgMode = document.getElementById('cfg-mode');
  const cfgChapter = document.getElementById('cfg-chapter');
  const cfgChapterWrap = document.getElementById('cfg-chapter-wrap');
  const cfgGoal = document.getElementById('cfg-goal');
  const dictStatus = document.getElementById('dict-status');
  const voiceInfo = document.getElementById('voice-info');

  cfgMode.addEventListener('change', () => {
    cfgChapterWrap.style.opacity = cfgMode.value === 'nemesis' ? '0.35' : '1';
    cfgChapter.disabled = cfgMode.value === 'nemesis';
  });

  let width = window.innerWidth;
  let height = window.innerHeight;
  let cx = width / 2;
  let cy = height / 2;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    cx = width / 2;
    cy = height / 2;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  // 背景星尘 & 底部频谱能量条
  const stars = Array.from({ length: 85 }, () => ({
    x: Math.random() * 1920, y: Math.random() * 1080,
    r: Math.random() * 1.8 + 0.4, a: Math.random() * 0.5 + 0.15, s: Math.random() * 0.4 + 0.1
  }));
  const barCount = 48;
  const specBars = new Array(barCount).fill(8);

  let running = false;
  let score = 0;
  let combo = 0;
  let maxCombo = 0;
  let hp = 5;
  let empCharge = 0;
  let slowMoTimer = 0;
  let hintsLeft = 3;
  let time = 0;
  let gridOffset = 0;

  let sessionQueue = [];
  let sessionTotal = 10;
  let graduatedCount = 0;
  let sessionMistakes = new Map();

  let enemies = [];
  let lasers = [];
  let particles = [];
  let shockwaves = [];
  let floatingTexts = [];
  let targetEnemy = null;
  let spawnTimer = 0;
  let shakeTime = 0;
  let lastTime = 0;

  function getThemeColor() {
    if (slowMoTimer > 0) return '#e2e8f0';
    if (combo >= 30) return '#fbbf24'; // Godlike 金
    if (combo >= 15) return '#a78bfa'; // Overdrive 紫
    return '#38bdf8';                  // Normal 青
  }

  function updateHud() {
    hud.score.textContent = score;
    hud.combo.textContent = combo;
    hud.progress.textContent = `${graduatedCount}/${sessionTotal}`;
    hud.debt.textContent = getDebtCount();
    hud.hp.textContent = hp;
    hud.hints.textContent = hintsLeft;
    const pct = Math.min(100, Math.round(empCharge));
    hud.emp.textContent = `${pct}%`;
    hud.empChip.classList.toggle('ready', pct >= 100);
  }

  function pulseSpectrum(boost = 38) {
    for (let i = 0; i < barCount; i++) {
      specBars[i] = Math.min(120, Math.max(specBars[i], 14 + Math.random() * boost));
    }
  }

  function spawnEnemy() {
    const activeWords = new Set(enemies.map(e => e.word));
    const activeFirst = new Set([...activeWords].map(w => w[0]));
    const candidates = sessionQueue.filter(item => !activeWords.has(item.word));
    if (candidates.length === 0) return;

    const chosen = candidates.find(c => !activeFirst.has(c.word[0])) || candidates[0];
    const angle = Math.random() * Math.PI * 2;
    const spawnRadius = Math.min(cx, cy) + 36;
    const x = cx + Math.cos(angle) * spawnRadius;
    const y = cy + Math.sin(angle) * spawnRadius;

    const speed = 22 + chosen.stage * 5 + Math.min(graduatedCount * 1.2, 18);
    enemies.push({
      ref: chosen,
      word: chosen.word,
      trans: chosen.trans,
      stage: chosen.stage, // 1=显影 2=挖空 3=默写
      typed: '',
      mistake: false,
      x, y,
      initDist: Math.hypot(x - cx, y - cy),
      speed,
      rot: Math.random() * Math.PI * 2,
      radius: chosen.stage === 3 ? 20 : (chosen.stage === 2 ? 17 : 15)
    });
    speakWord(chosen.word, enemies.length === 1);
    pulseSpectrum(28);
  }

  function spawnParticles(x, y, color, count = 18) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * 240;
      particles.push({
        x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
        life: 0.45 + Math.random() * 0.4, maxLife: 0.85,
        size: 2 + Math.random() * 3.5, color
      });
    }
  }

  function spawnShockwave(x, y, color, maxR = 140) {
    shockwaves.push({ x, y, r: 10, maxR, color, life: 0.48, maxLife: 0.48 });
  }

  function addFloatText(x, y, text, color) {
    floatingTexts.push({ x, y, text, color, life: 1.05 });
  }

  function triggerEmp() {
    if (empCharge < 100 || !running) return;
    empCharge = 0;
    slowMoTimer = 4.0;
    shakeTime = 0.25;
    sfxExplode(true);
    spawnShockwave(cx, cy, '#38bdf8', Math.hypot(cx, cy));
    pulseSpectrum(95);
    addFloatText(cx, cy - 60, '⚡ EMP 子弹时间！', '#38bdf8');
    enemies.forEach(en => {
      const dx = en.x - cx, dy = en.y - cy;
      const d = Math.hypot(dx, dy) || 1;
      en.x += (dx / d) * 85;
      en.y += (dy / d) * 85;
    });
    updateHud();
  }

  function triggerHint() {
    if (hintsLeft <= 0 || !running) return;
    const focus = targetEnemy || enemies[0];
    if (!focus) return;
    hintsLeft -= 1;
    const nextChar = focus.word[focus.typed.length];
    if (nextChar) {
      addFloatText(focus.x, focus.y - 54, `提示: ${nextChar.toUpperCase()}`, '#fbbf24');
      speakWord(focus.word, true);
    }
    updateHud();
  }

  function finishGame(isWin) {
    running = false;
    endBadge.textContent = isWin ? 'CHAPTER CLEARED' : 'DEFENSE BREACHED';
    endBadge.className = 'badge' + (isWin ? ' win' : '');
    endTitle.textContent = isWin ? '章节共鸣通关！' : '译码塔失守';
    endStats.textContent = `得分 ${score} · 毕业 ${graduatedCount}/${sessionTotal} 词 · 最高连击 ${maxCombo}`;

    mistakeReview.innerHTML = '';
    if (sessionMistakes.size > 0) {
      mistakeReview.style.display = 'flex';
      sessionMistakes.forEach((trans, word) => {
        const tag = document.createElement('span');
        tag.className = 'review-tag';
        tag.textContent = `${word} · ${trans}`;
        tag.onclick = () => speakWord(word, true);
        mistakeReview.appendChild(tag);
      });
    } else {
      mistakeReview.style.display = 'none';
    }
    endOverlay.style.display = 'flex';
  }

  function handleKeyDown(e) {
    if (!running) return;
    if (e.key === 'Escape') { targetEnemy = null; return; }
    if (e.key === 'Shift' || e.key === '1') { triggerEmp(); return; }
    if (e.key === '2') { triggerHint(); return; }
    if (e.code === 'Space') {
      e.preventDefault();
      const focus = targetEnemy || enemies[0];
      if (focus) speakWord(focus.word, true);
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (!/^[a-zA-Z]$/.test(e.key)) return;

    ensureAudio();
    const ch = e.key.toLowerCase();

    if (!targetEnemy || !enemies.includes(targetEnemy)) {
      const candidates = enemies
        .filter(en => en.word.startsWith(ch))
        .sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy));
      if (candidates.length === 0) {
        combo = 0; sfxError(); updateHud(); return;
      }
      targetEnemy = candidates[0];
    }

    const expected = targetEnemy.word[targetEnemy.typed.length];
    if (ch === expected) {
      targetEnemy.typed += ch;
      combo += 1;
      if (combo > maxCombo) maxCombo = combo;
      empCharge = Math.min(100, empCharge + 6);
      sfxHit(combo);
      pulseSpectrum(24);

      const theme = getThemeColor();
      lasers.push({ x1: cx, y1: cy, x2: targetEnemy.x, y2: targetEnemy.y, color: theme, life: 0.16 });
      spawnParticles(targetEnemy.x, targetEnemy.y, theme, 5);

      if (targetEnemy.typed === targetEnemy.word) {
        const mult = combo >= 30 ? 2 : 1;
        const gained = targetEnemy.word.length * 10 * targetEnemy.stage * mult;
        score += gained;
        sfxExplode(targetEnemy.stage === 3);
        speakWord(targetEnemy.word, true);
        shakeTime = targetEnemy.stage === 3 ? 0.22 : 0.08;

        const stageColor = targetEnemy.stage === 3 ? '#fbbf24' : (targetEnemy.stage === 2 ? '#a78bfa' : '#38bdf8');
        spawnParticles(targetEnemy.x, targetEnemy.y, stageColor, targetEnemy.stage === 3 ? 34 : 20);
        spawnShockwave(targetEnemy.x, targetEnemy.y, stageColor, targetEnemy.stage === 3 ? 160 : 95);
        pulseSpectrum(58);

        if (targetEnemy.mistake) {
          addFloatText(targetEnemy.x, targetEnemy.y - 22, `重练 +${gained}`, '#fb7185');
        } else if (targetEnemy.stage < 3) {
          targetEnemy.ref.stage += 1;
          addFloatText(targetEnemy.x, targetEnemy.y - 22, `进化 Lv.${targetEnemy.ref.stage}! +${gained}`, stageColor);
        } else {
          // Lv.3 默写毕业！
          sessionQueue = sessionQueue.filter(item => item.word !== targetEnemy.word);
          graduatedCount += 1;
          addFloatText(targetEnemy.x, targetEnemy.y - 22, `★ 毕业! +${gained}`, '#fbbf24');
          markCleared(targetEnemy.word, false);
        }

        enemies = enemies.filter(en => en !== targetEnemy);
        targetEnemy = null;
        updateHud();

        if (graduatedCount >= sessionTotal || sessionQueue.length === 0) {
          finishGame(true);
        }
      } else {
        updateHud();
      }
    } else {
      targetEnemy.mistake = true;
      combo = 0;
      shakeTime = 0.14;
      sfxError();
      markMistake(targetEnemy.word, targetEnemy.trans);
      sessionMistakes.set(targetEnemy.word, targetEnemy.trans);
      addFloatText(targetEnemy.x, targetEnemy.y - 22, 'MISS!', '#fb7185');
      updateHud();
    }
  }
  window.addEventListener('keydown', handleKeyDown);

  function update(dt) {
    time += dt;
    const speedScale = slowMoTimer > 0 ? 0.25 : 1.0;
    if (slowMoTimer > 0) slowMoTimer = Math.max(0, slowMoTimer - dt);
    gridOffset = (gridOffset + dt * (42 + Math.min(combo, 40) * 1.6) * speedScale) % 60;

    for (let i = 0; i < barCount; i++) {
      specBars[i] = Math.max(6 + Math.sin(time * 4 + i * 0.4) * 3, specBars[i] - dt * 52);
    }

    if (!running) return;
    spawnTimer -= dt;
    const maxEnemies = Math.min(3, Math.max(1, sessionQueue.length));
    if (spawnTimer <= 0 && enemies.length < maxEnemies) {
      spawnEnemy();
      spawnTimer = 2.4;
    }
    if (shakeTime > 0) shakeTime -= dt;

    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      e.rot += dt * 1.4 * speedScale;
      const dx = cx - e.x, dy = cy - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      e.x += (dx / dist) * e.speed * dt * speedScale;
      e.y += (dy / dist) * e.speed * dt * speedScale;

      if (dist < 42) {
        hp -= 1; combo = 0; shakeTime = 0.28; sfxError();
        spawnShockwave(cx, cy, '#fb7185', 160);
        spawnParticles(e.x, e.y, '#fb7185', 24);
        markMistake(e.word, e.trans);
        sessionMistakes.set(e.word, e.trans);
        if (targetEnemy === e) targetEnemy = null;
        enemies.splice(i, 1);
        updateHud();
        if (hp <= 0) finishGame(false);
      }
    }

    for (let i = lasers.length - 1; i >= 0; i--) { lasers[i].life -= dt; if (lasers[i].life <= 0) lasers.splice(i, 1); }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.95; p.vy *= 0.95; p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i]; sw.life -= dt;
      sw.r = 12 + (sw.maxR - 12) * (1 - Math.max(0, sw.life / sw.maxLife));
      if (sw.life <= 0) shockwaves.splice(i, 1);
    }
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i]; ft.y -= 42 * dt; ft.life -= dt;
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }
  }

  function render() {
    ctx.save();
    if (shakeTime > 0) ctx.translate((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9);

    const theme = getThemeColor();
    const bgGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, Math.hypot(cx, cy));
    bgGrad.addColorStop(0, combo >= 30 ? '#1f1608' : (combo >= 15 ? '#160d29' : '#0a1428'));
    bgGrad.addColorStop(1, '#040712');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // 透视赛博光轨地板
    ctx.save();
    ctx.strokeStyle = theme;
    ctx.globalAlpha = 0.14;
    ctx.lineWidth = 1;
    const horizon = cy + 80;
    for (let i = -8; i <= 8; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * 35, horizon);
      ctx.lineTo(cx + i * 190, height);
      ctx.stroke();
    }
    for (let y = gridOffset; y < height - horizon; y += 45) {
      const py = horizon + y;
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(width, py);
      ctx.stroke();
    }
    ctx.restore();

    // 星空
    stars.forEach(st => {
      const sx = st.x % width, sy = st.y % height;
      ctx.fillStyle = `rgba(226, 232, 240, ${Math.max(0.08, st.a + Math.sin(time * 2 + st.s * 10) * 0.14)})`;
      ctx.beginPath(); ctx.arc(sx, sy, st.r, 0, Math.PI * 2); ctx.fill();
    });

    // 底部霓虹频谱柱
    const barW = width / barCount;
    for (let i = 0; i < barCount; i++) {
      const h = specBars[i];
      ctx.fillStyle = theme;
      ctx.globalAlpha = 0.28;
      ctx.fillRect(i * barW + 2, height - h, barW - 4, h);
    }
    ctx.globalAlpha = 1;

    // 冲击波
    shockwaves.forEach(sw => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, sw.life / sw.maxLife) * 0.75;
      ctx.strokeStyle = sw.color; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    });

    // 中心译码塔
    const glow = 48 + Math.min(combo * 0.7, 30);
    const tGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, glow);
    tGrad.addColorStop(0, theme);
    tGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = tGrad;
    ctx.beginPath(); ctx.arc(cx, cy, glow, 0, Math.PI * 2); ctx.fill();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-time * (1.2 + Math.min(combo * 0.04, 2.5)));
    ctx.strokeStyle = theme; ctx.lineWidth = 2; ctx.setLineDash([12, 8]);
    ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();

    ctx.fillStyle = theme;
    ctx.beginPath(); ctx.arc(cx, cy, 17, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();

    // 激光
    lasers.forEach(l => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, l.life / 0.16);
      ctx.strokeStyle = l.color; ctx.lineWidth = 6; ctx.shadowColor = l.color; ctx.shadowBlur = 18;
      ctx.beginPath(); ctx.moveTo(l.x1, l.y1); ctx.lineTo(l.x2, l.y2); ctx.stroke();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(l.x1, l.y1); ctx.lineTo(l.x2, l.y2); ctx.stroke();
      ctx.restore();
    });

    // 几何多面体敌人
    enemies.forEach(e => {
      const isTarget = e === targetEnemy;
      const focusEnemy = targetEnemy || enemies[0];
      const stageColor = e.stage === 3 ? '#fbbf24' : (e.stage === 2 ? '#a78bfa' : '#38bdf8');

      if (e === focusEnemy) {
        ctx.save();
        ctx.strokeStyle = isTarget ? 'rgba(251, 191, 36, 0.55)' : 'rgba(56, 189, 248, 0.25)';
        ctx.lineWidth = 1.3; ctx.setLineDash([5, 6]);
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(e.x, e.y); ctx.stroke();
        ctx.restore();
      }

      // 旋转多边形核心（Lv.1 三角, Lv.2 四边, Lv.3 六边金色）
      const sides = e.stage === 3 ? 6 : (e.stage === 2 ? 4 : 3);
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.rot);
      ctx.fillStyle = stageColor;
      ctx.shadowColor = stageColor; ctx.shadowBlur = 14;
      ctx.beginPath();
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * Math.PI * 2;
        const px = Math.cos(a) * e.radius * 0.8;
        const py = Math.sin(a) * e.radius * 0.8;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill();
      ctx.restore();

      if (isTarget) {
        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(e.x, e.y, e.radius + 7, 0, Math.PI * 2); ctx.stroke();
      }

      // 三阶显示规则
      let displayWord = e.word;
      if (!e.mistake) {
        if (e.stage === 2) displayWord = maskVowels(e.word);
        if (e.stage === 3) displayWord = e.word[0] + '·'.repeat(Math.max(1, e.word.length - 1));
      }
      // 已打出的部分始终显影
      const shown = e.typed + displayWord.slice(e.typed.length);

      ctx.font = 'bold 16px ui-monospace, SFMono-Regular, Menlo, monospace';
      const textW = ctx.measureText(shown).width;
      const boxW = Math.max(textW + 20, 66);
      const boxX = e.x - boxW / 2;
      const boxY = e.y - e.radius - 42;

      ctx.fillStyle = 'rgba(10, 18, 36, 0.92)';
      ctx.strokeStyle = isTarget ? '#fbbf24' : stageColor;
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.roundRect(boxX, boxY, boxW, 24, 6); ctx.fill(); ctx.stroke();

      const startX = e.x - textW / 2;
      ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      if (e.typed) {
        ctx.fillStyle = '#fbbf24';
        ctx.fillText(e.typed, startX, boxY + 12.5);
      }
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(shown.slice(e.typed.length), startX + ctx.measureText(e.typed).width, boxY + 12.5);

      const stageLabel = e.stage === 3 ? '默写' : (e.stage === 2 ? '残影' : '显影');
      ctx.font = '11px -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = stageColor;
      ctx.fillText(`[${stageLabel}] ${e.trans}`, e.x, e.y + e.radius + 16);
    });

    particles.forEach(p => {
      ctx.save(); ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });

    floatingTexts.forEach(ft => {
      ctx.save(); ctx.globalAlpha = Math.max(0, ft.life);
      ctx.font = 'bold 14px ui-monospace, monospace'; ctx.textAlign = 'center';
      ctx.fillStyle = ft.color; ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    });

    ctx.restore();
  }

  function loop(ts) {
    if (!lastTime) lastTime = ts;
    const dt = Math.min((ts - lastTime) / 1000, 0.05);
    lastTime = ts;
    update(dt); render();
    requestAnimationFrame(loop);
  }

  function startGame() {
    ensureAudio();
    pickBestVoice(voiceInfo);
    const goal = Number(cfgGoal.value) || 10;
    const ch = Number(cfgChapter.value) || 1;
    sessionQueue = buildSessionWords(cfgMode.value, ch, goal);
    sessionTotal = sessionQueue.length;
    graduatedCount = 0;
    sessionMistakes = new Map();

    score = 0; combo = 0; maxCombo = 0; hp = 5;
    empCharge = 0; slowMoTimer = 0; hintsLeft = 3;
    enemies = []; lasers = []; particles = []; shockwaves = []; floatingTexts = [];
    targetEnemy = null; shakeTime = 0; spawnTimer = 1.4;
    updateHud();

    startOverlay.style.display = 'none';
    endOverlay.style.display = 'none';
    running = true;
    spawnEnemy();
  }

  document.getElementById('start-btn').addEventListener('click', startGame);
  document.getElementById('restart-btn').addEventListener('click', () => {
    endOverlay.style.display = 'none';
    startOverlay.style.display = 'flex';
  });

  pickBestVoice(voiceInfo);
  loadDictionary(dictStatus, cfgChapter);
  updateHud();
  requestAnimationFrame(loop);
}