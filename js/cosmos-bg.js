// js/cosmos-bg.js
(function () {
  const canvas = document.getElementById('global-bg-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let width = window.innerWidth;
  let height = window.innerHeight;
  let tick = 0;
  const mouse = { x: width * 0.5, y: height * 0.45, tx: width * 0.5, ty: height * 0.45, active: false };
  let ripples = [];
  let bgStars = [];
  let galaxyStars = [];
  let techNodes = [];

  function resizeGlobalCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function initCosmos() {
    bgStars = Array.from({ length: 140 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 1.3 + 0.3,
      phase: Math.random() * Math.PI * 2
    }));

    const arms = 4;
    const maxR = Math.min(width, height) * 0.58;
    const palette = [
      { r: 94, g: 234, b: 212 },
      { r: 56, g: 189, b: 248 },
      { r: 192, g: 132, b: 252 },
      { r: 244, g: 114, b: 182 },
      { r: 253, g: 224, b: 71 }
    ];

    galaxyStars = Array.from({ length: 620 }, (_, idx) => {
      const armIndex = idx % arms;
      const distRatio = Math.pow(Math.random(), 1.45);
      const radius = distRatio * maxR;
      const spinAngle = distRatio * 4.6;
      const baseAngle = (armIndex / arms) * Math.PI * 2 + spinAngle;
      const scatter = (Math.random() - 0.5) * (0.35 + distRatio * 0.55);
      const color = distRatio < 0.16 ? palette[4] : palette[Math.floor(Math.random() * 4)];
      return {
        radius,
        angle: baseAngle + scatter,
        speed: (0.0018 / (distRatio + 0.25)) * 0.45,
        size: (1 - distRatio * 0.55) * (Math.random() * 2.1 + 0.8),
        alpha: (1 - distRatio * 0.65) * (Math.random() * 0.65 + 0.3),
        zOffset: (Math.random() - 0.5) * 26 * (1 - distRatio),
        color
      };
    });

    techNodes = Array.from({ length: 36 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.4,
      vy: (Math.random() - 0.5) * 0.4,
      size: Math.random() * 2 + 1.2
    }));
  }

  window.addEventListener('mousemove', (e) => { mouse.tx = e.clientX; mouse.ty = e.clientY; mouse.active = true; });
  window.addEventListener('mouseleave', () => { mouse.active = false; });
  window.addEventListener('mousedown', (e) => { ripples.push({ x: e.clientX, y: e.clientY, r: 8, alpha: 0.65 }); });
  window.addEventListener('touchmove', (e) => {
    if (e.touches && e.touches[0]) {
      mouse.tx = e.touches[0].clientX;
      mouse.ty = e.touches[0].clientY;
      mouse.active = true;
    }
  }, { passive: true });

  function renderGlobalBg() {
    tick += 0.016;
    mouse.x += (mouse.tx - mouse.x) * 0.08;
    mouse.y += (mouse.ty - mouse.y) * 0.08;
    ctx.clearRect(0, 0, width, height);

    const baseGrad = ctx.createRadialGradient(width * 0.5, height * 0.42, 30, width * 0.5, height * 0.5, Math.max(width, height) * 0.85);
    baseGrad.addColorStop(0, '#131b42');
    baseGrad.addColorStop(0.45, '#070b1e');
    baseGrad.addColorStop(1, '#020308');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, width, height);

    for (let i = 0; i < bgStars.length; i++) {
      const s = bgStars[i];
      const a = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(tick * 2 + s.phase));
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(224, 242, 254, ${a})`;
      ctx.fill();
    }

    const gx = width * 0.5 - (mouse.x - width * 0.5) * 0.04;
    const gy = height * 0.46 - (mouse.y - height * 0.5) * 0.04;

    const nebulaGrad = ctx.createRadialGradient(gx, gy, 10, gx, gy, Math.min(width, height) * 0.52);
    nebulaGrad.addColorStop(0, 'rgba(94, 234, 212, 0.22)');
    nebulaGrad.addColorStop(0.28, 'rgba(56, 189, 248, 0.14)');
    nebulaGrad.addColorStop(0.62, 'rgba(168, 85, 247, 0.09)');
    nebulaGrad.addColorStop(1, 'transparent');
    ctx.fillStyle = nebulaGrad;
    ctx.fillRect(0, 0, width, height);

    const tilt = 0.46;
    const rotBias = -0.22;
    const cosB = Math.cos(rotBias);
    const sinB = Math.sin(rotBias);

    for (let i = 0; i < galaxyStars.length; i++) {
      const st = galaxyStars[i];
      st.angle += st.speed;
      const rawX = Math.cos(st.angle) * st.radius;
      const rawY = Math.sin(st.angle) * st.radius * tilt + st.zOffset;
      let sx = gx + (rawX * cosB - rawY * sinB);
      let sy = gy + (rawX * sinB + rawY * cosB);

      if (mouse.active) {
        const dx = sx - mouse.x;
        const dy = sy - mouse.y;
        const d = Math.hypot(dx, dy);
        if (d < 140 && d > 1) {
          const force = (1 - d / 140) * 14;
          sx += (dx / d) * force;
          sy += (dy / d) * force;
        }
      }

      ctx.beginPath();
      ctx.arc(sx, sy, st.size, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${st.color.r}, ${st.color.g}, ${st.color.b}, ${st.alpha})`;
      ctx.fill();
    }

    for (let i = 0; i < techNodes.length; i++) {
      const n = techNodes[i];
      n.x += n.vx;
      n.y += n.vy;
      if (n.x < 0) n.x = width;
      if (n.x > width) n.x = 0;
      if (n.y < 0) n.y = height;
      if (n.y > height) n.y = 0;

      if (mouse.active) {
        const distM = Math.hypot(mouse.x - n.x, mouse.y - n.y);
        if (distM < 190) {
          ctx.beginPath();
          ctx.moveTo(n.x, n.y);
          ctx.lineTo(mouse.x, mouse.y);
          ctx.strokeStyle = `rgba(94, 234, 212, ${(1 - distM / 190) * 0.42})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.size, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(125, 211, 252, 0.55)';
      ctx.fill();
    }

    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.r += 5.5;
      rp.alpha -= 0.018;
      if (rp.alpha <= 0) { ripples.splice(i, 1); continue; }
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(94, 234, 212, ${rp.alpha})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    requestAnimationFrame(renderGlobalBg);
  }

  window.addEventListener('resize', () => { resizeGlobalCanvas(); initCosmos(); });
  resizeGlobalCanvas();
  initCosmos();
  renderGlobalBg();
})();