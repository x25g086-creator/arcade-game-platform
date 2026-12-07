// Orbital Mortar: BLAST shells on a chosen ground point anywhere on the map.

const TAU = Math.PI * 2;
const main = (s) => s.attacks.main;
const splash = (s) => s.attacks.main.splash;
const addOnHit = (sp, fx) => { sp.onHit = { ...(sp.onHit || {}), ...fx }; };

const massOf = (e) => e.hp + (e.childMass || 0) + (e.titan ? e.titan.shield : 0);
const onScreen = (e) => e.x > 0 && e.x < 1500 && e.y > 0 && e.y < 1000;
const blastOk = (e, bypass) => e.def.immune.indexOf('BLAST') < 0 || (bypass && bypass.indexOf('BLAST') >= 0);

const PATCH_TICK = 0.25;
const MAX_PATCHES = 16;

function fxState(t) {
  let d = t.data._field_shellfx;
  if (!d) d = t.data._field_shellfx = { pend: [], patches: [], acc: 0, q: [] };
  return d;
}

function shellFx(sim, t, a, dt) {
  const st = sim.state;
  const now = st.time;
  const d = fxState(t);
  const projs = st.projectiles;
  for (let i = projs.length - 1; i >= 0; i--) {
    const p = projs[i];
    if (p.towerId !== t.id || !p.mortar || p.prog !== 0) break;
    if (d.pend.length < 96) d.pend.push({ x: p.tx, y: p.ty, r: p.splash ? p.splash.radius : 50, at: now + p.flight - sim.TICK * 0.5 });
  }
  if (d.pend.length) {
    let w = 0;
    for (let i = 0; i < d.pend.length; i++) {
      const s = d.pend[i];
      if (now >= s.at) land(sim, t, a, d, s);
      else d.pend[w++] = s;
    }
    d.pend.length = w;
  }
  if (d.patches.length) burnGround(sim, t, a, d, dt);
}

function land(sim, t, a, d, s) {
  if (a.patchTime > 0) {
    if (d.patches.length >= MAX_PATCHES) d.patches.shift();
    const r = s.r * a.patchScale;
    d.patches.push({ x: s.x, y: s.y, r, t: a.patchTime, glow: 0 });
    sim.emit({ t: 'pulse', tower: t.id, type: t.type, x: s.x, y: s.y, r, dtype: 'THERMAL', color: '#ff8a3d', visual: 'fire' });
  }
  if (a.aftershocks > 0) {
    const n = a.aftershocks;
    const R = s.r * 0.72;
    const rot = sim.rng() * TAU;
    const sp = { radius: a.aftershockRadius, damage: a.aftershockDamage, pierce: 60, dtype: 'BLAST', shipDamage: a.aftershockShip, bypass: a.bypass && a.bypass.length ? a.bypass : undefined };
    const src = { tower: t, attackKey: 'aftershock', dtype: 'BLAST', bypass: sp.bypass };
    for (let k = 0; k < n; k++) {
      const g = rot + (TAU * k) / n;
      const x = s.x + Math.cos(g) * R, y = s.y + Math.sin(g) * R;
      sim.after(0.22 + k * 0.05, (S) => { if (S.getTower(t.id) === t) S.explode(x, y, sp, src); });
    }
  }
}

function burnGround(sim, t, a, d, dt) {
  d.acc += dt;
  if (d.acc < PATCH_TICK) return;
  d.acc -= PATCH_TICK;
  const src = a._src;
  if (!src._norm) src._norm = true;
  let fx = a._burnFx;
  if (!fx) fx = a._burnFx = { burn: { dps: a.patchDps, t: a.patchBurnT } };
  const max = a.patchMax;
  for (let k = d.patches.length - 1; k >= 0; k--) {
    const P = d.patches[k];
    const q = sim.grid.query(P.x, P.y, P.r, d.q);
    for (let i = 0, n = 0; i < q.length && n < max; i++) {
      const e = q[i];
      if (e.dead || e.def.immune.indexOf('THERMAL') >= 0) continue;
      sim.applyEffects(e, fx, src);
      n++;
    }
    P.glow -= PATCH_TICK;
    if (P.glow <= 0) {
      P.glow = 0.75;
      sim.emit({ t: 'pulse', tower: t.id, type: t.type, x: P.x, y: P.y, r: P.r, dtype: 'THERMAL', color: '#ff6a1a', visual: 'fire' });
    }
    P.t -= PATCH_TICK;
    if (P.t <= 0) d.patches.splice(k, 1);
  }
}

function fx(s) {
  if (!s.attacks.fx) {
    s.attacks.fx = {
      kind: 'custom', dtype: 'THERMAL', damage: 0, needsTarget: false,
      patchTime: 0, patchScale: 0.85, patchDps: 0, patchBurnT: 2, patchMax: 12,
      aftershocks: 0, aftershockRadius: 0, aftershockDamage: 0, aftershockShip: 0,
      update: shellFx,
    };
  }
  return s.attacks.fx;
}

const BARRAGE_SHELLS = 40;
const barrageQ = [];
const BARRAGE_EVERY = 0.1;

function barrageTarget(sim, radius) {
  const list = sim.state.enemies;
  let best = null, bestM = 0;
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    if (e.dead || !e.ship || !onScreen(e) || !blastOk(e, null)) continue;
    const m = massOf(e);
    if (m > bestM) { bestM = m; best = e; }
  }
  if (best) return best;
  const n = list.length;
  const step = Math.max(1, Math.floor(n / 120));
  const q = barrageQ;
  for (let i = 0; i < n; i += step) {
    const e = list[i];
    if (e.dead || !onScreen(e)) continue;
    const near = sim.grid.query(e.x, e.y, radius, q);
    let m = 0;
    for (let k = 0; k < near.length; k++) { const o = near[k]; if (!o.dead && blastOk(o, null)) m += massOf(o); }
    if (m > bestM) { bestM = m; best = e; }
  }
  return best;
}

function launchShell(sim, tower, tx, ty, o) {
  const sp = { radius: o.radius, damage: o.damage, pierce: o.pierce, dtype: 'BLAST', shipDamage: o.shipDamage, onHit: o.onHit };
  const p = sim.spawnProjectile({
    x: tower.x, y: tower.y, tower, speed: 1, damage: 0, pierce: 1, dtype: 'BLAST',
    lifetime: o.flight, visual: 'shell', color: o.color, projRadius: o.projRadius, splash: sp, attackKey: 'barrage',
  });
  p.mortar = true;
  p.x0 = tower.x; p.y0 = tower.y; p.tx = tx; p.ty = ty;
  p.flight = o.flight; p.prog = 0; p.arc = o.arc;
  p.vx = 0; p.vy = 0; p.speed = 0;
  p.life = o.flight; p.maxLife = o.flight;
  p.scale = o.scale;
  p.angle = Math.atan2(ty - tower.y, tx - tower.x);
  return p;
}

const BARRAGE_SHELL = {
  radius: 72, damage: 12, pierce: 40, shipDamage: 60, onHit: { stun: { t: 0.6, shipT: 0.15 } },
  flight: 0.75, arc: 220, scale: 1.25, projRadius: 9, color: '#ffd23d',
};

function barrageStep(sim, tower) {
  if (sim.getTower(tower.id) !== tower) return;
  const d = tower.data._field_barrage || (tower.data._field_barrage = { id: -1, until: -1 });
  let tg = d.id >= 0 ? sim.getEnemy(d.id) : null;
  if (!tg || tg.dead || sim.state.time >= d.until || !onScreen(tg)) {
    tg = barrageTarget(sim, 80);
    d.id = tg ? tg.id : -1;
    d.until = sim.state.time + 0.6;
  }
  if (!tg) return;
  const rr = 34 * Math.sqrt(sim.rng()), th = sim.rng() * TAU;
  const p = launchShell(sim, tower, tg.x + Math.cos(th) * rr, tg.y + Math.sin(th) * rr, BARRAGE_SHELL);
  sim.emit({ t: 'shot', tower: tower.id, type: tower.type, x: tower.x, y: tower.y, angle: p.angle, visual: 'shell', dtype: 'BLAST', attack: 'barrage' });
}

const barrage = {
  id: 'barrage',
  name: '炮火覆盖',
  icon: 'barrage',
  cooldown: 45,
  duration: 4,
  desc: '4 秒内向最强战舰（或最密集陨石群）倾泻 40 枚重型炮弹，每枚对 72 范围内最多 40 个敌人造成 12 点伤害（对战舰 72 点），并眩晕陨石 0.6 秒、战舰 0.15 秒。',
  activate(sim, tower) {
    for (let k = 0; k < BARRAGE_SHELLS; k++) sim.after(k * BARRAGE_EVERY, (s) => barrageStep(s, tower));
    const tg = barrageTarget(sim, 80);
    if (tg) sim.emit({ t: 'abilityFx', id: 'barrage', x: tg.x, y: tg.y, r: 90 });
  },
};

export default {
  id: 'mortar',
  name: '轨道迫击炮',
  hotkey: 'd',
  cost: 650,
  radius: 22,
  blurb: '轰击地图上任意指定坐标的重型火炮。',
  desc: '向地图上任意指定瞄准点发射爆破炮弹（可在防御塔面板点击“设定目标”调整落点）。爆炸可击伤波及的幽灵隐形目标，但无法伤害熔岩陨石与晶洞陨石。',
  art: {
    sprite: 'tower_mortar', rotates: false, color: '#e8454b', accent: '#ffd166', shape: 'oct', barrels: 1,
    variant(levels) { return levels[0] >= 3 ? 1 : levels[1] >= 3 ? 2 : levels[2] >= 3 ? 3 : 0; },
  },
  base: {
    range: 9999,
    detection: false,
    targetModes: ['manual'],
    attacks: {
      main: {
        kind: 'mortar', cooldown: 1.2, dtype: 'BLAST', count: 1,
        inaccuracy: 28, flightTime: 0.9, arc: 150, projRadius: 8,
        splash: { radius: 54, damage: 1, pierce: 24 },
        visual: 'shell', color: '#ff5d5d',
      },
    },
    aura: null,
    income: null,
    abilities: [],
  },
  paths: [
    {
      name: '重型炮弹',
      upgrades: [
        { name: '重装炮弹', cost: 480, desc: '爆炸范围扩大 15%，伤害提升至 2 点并最多命中 32 个陨石。',
          apply(s) { const sp = splash(s); sp.radius += 8; sp.pierce += 8; sp.damage += 1; } },
        { name: '高密度装药', cost: 520, desc: '爆炸范围再扩大 15%，伤害提升至 4 点（对战舰 6 点），最多命中 40 个陨石。',
          apply(s) { const sp = splash(s); sp.damage += 2; sp.radius += 8; sp.pierce += 8; sp.shipDamage = (sp.shipDamage || 0) + 2; } },
        { name: '攻城巨炮', cost: 2000, desc: '发射巨型攻城炮弹，在更大爆炸范围内对最多 50 个陨石造成 7 点伤害（对战舰 20 点）。',
          apply(s) {
            const a = main(s), sp = a.splash;
            sp.damage += 3; sp.radius += 14; sp.pierce += 10; sp.shipDamage = (sp.shipDamage || 0) + 11;
            a.scale = 1.6; a.projRadius = 9; a.arc = 210; a.color = '#ff9f43'; a.inaccuracy *= 0.85;
          } },
        { name: '地壳震荡弹', cost: 6500, desc: '爆炸在更广范围内对最多 100 个陨石造成 14 点伤害（对战舰 56 点）并眩晕 0.4 秒，同时引发 3 次余震（每次 7 点伤害、对战舰 27 点）。',
          apply(s) {
            const a = main(s), sp = a.splash;
            sp.damage += 7; sp.radius += 26; sp.pierce += 50; sp.shipDamage = (sp.shipDamage || 0) + 29;
            addOnHit(sp, { stun: { t: 0.4, shipT: 0 } });
            a.scale = 1.9; a.arc = 260; a.color = '#ff7a1a';
            const f = fx(s);
            f.aftershocks = 3; f.aftershockRadius = 50; f.aftershockDamage = 7; f.aftershockShip = 20;
          } },
        { name: '末日炮台', cost: 26000, desc: '每次齐射 3 发末日炮弹，超大爆破无视爆破免疫对最多 300 个目标造成 40 点伤害（对战舰 200 点），眩晕陨石 1 秒、战舰 0.3 秒，每发引发 6 次余震（15 伤害、对战舰 60 点）。',
          apply(s) {
            const a = main(s), sp = a.splash;
            sp.damage += 26; sp.radius += 64; sp.pierce += 200; sp.shipDamage = (sp.shipDamage || 0) + 118;
            addOnHit(sp, { stun: { t: 1, shipT: 0.3 } });
            a.bypass = [...(a.bypass || []), 'BLAST'];
            a.count = Math.max(3, a.count || 1);
            a.scale = 2; a.projRadius = 10; a.arc = 300; a.flightTime += 0.25; a.color = '#fff3b0';
            const f = fx(s);
            f.aftershocks = 6; f.aftershockRadius = 70; f.aftershockDamage = 15; f.aftershockShip = 45;
            f.bypass = ['BLAST'];
          } },
      ],
    },
    {
      name: '燃烧火海',
      upgrades: [
        { name: '炽热炮弹', cost: 330, desc: '爆炸点燃陨石，在 1 秒内额外造成 1 点热能灼烧伤害。',
          apply(s) { addOnHit(splash(s), { burn: { dps: 1, t: 1 } }); } },
        { name: '铝热剂填充', cost: 700, desc: '灼烧伤害提升至每秒 2 点持续 1.5 秒，爆炸范围扩大 15%。',
          apply(s) { const sp = splash(s); sp.onHit.burn = { dps: 2, t: 1.5 }; sp.radius += 8; } },
        { name: '凝固汽油弹', cost: 1600, desc: '炮弹落地后留下持续 3 秒的燃烧地带，同时点燃最多 10 个陨石（含熔岩陨石），每秒造成 3 点热能伤害。',
          apply(s) {
            const a = main(s);
            a.color = '#ff7a1a';
            const f = fx(s);
            f.patchTime = 3; f.patchScale = 0.85; f.patchDps = 3; f.patchBurnT = 1; f.patchMax = 10;
          } },
        { name: '炼狱弹头', cost: 5800, desc: '爆炸伤害提升至 2 点并灼烧 2 秒（每秒 5 点）；燃烧地带持续 4 秒、范围扩大 30%，可同时点燃 16 个陨石。',
          apply(s) {
            const a = main(s), sp = a.splash;
            sp.damage += 1;
            sp.onHit.burn = { dps: 5, t: 2 };
            a.color = '#ff4d1a'; a.scale = Math.max(a.scale || 1, 1.2);
            const f = fx(s);
            f.patchTime = 4; f.patchScale = 1.1; f.patchDps = 5; f.patchBurnT = 2; f.patchMax = 16;
          } },
        { name: '火焰风暴', cost: 26000, desc: '每次齐射 3 发且射速翻倍；爆炸造成 6 点伤害（对战舰 40 点）并灼烧 2.5 秒（每秒 20 点）；火海持续 6 秒并同时点燃最多 40 个陨石。',
          apply(s) {
            const a = main(s), sp = a.splash;
            sp.damage += 4; sp.shipDamage = (sp.shipDamage || 0) + 34;
            sp.onHit.burn = { dps: 20, t: 2.5 };
            a.count = Math.max(3, a.count || 1); a.cooldown *= 0.5; a.inaccuracy += 16;
            a.color = '#ffe14d'; a.scale = Math.max(a.scale || 1, 1.35);
            const f = fx(s);
            f.patchTime = 6; f.patchScale = 1.2; f.patchDps = 20; f.patchBurnT = 2.5; f.patchMax = 40;
          } },
      ],
    },
    {
      name: '急速连射',
      upgrades: [
        { name: '快速装弹机', cost: 260, desc: '射击速度提升 25%。',
          apply(s) { main(s).cooldown *= 0.8; } },
        { name: '瞬发引信', cost: 520, desc: '炮弹飞行时间缩短 40%，射速提升 33%，爆炸伤害提升至 2 点。',
          apply(s) { const a = main(s); a.flightTime *= 0.6; a.cooldown *= 0.75; a.arc = 110; a.splash.damage += 1; } },
        { name: '震荡炮弹', cost: 1300, desc: '每次齐射 2 发炮弹，每发伤害提升至 3 点，且爆炸可眩晕陨石 0.5 秒。',
          apply(s) {
            const a = main(s);
            a.count = Math.max(2, a.count || 1); a.inaccuracy += 14; a.scale = 0.9; a.color = '#7fe9ff';
            a.splash.damage += 1;
            addOnHit(a.splash, { stun: { t: 0.5, shipT: 0 } });
          } },
        { name: '自动装填系统', cost: 5600, desc: '每次齐射 3 发炮弹且射速再快 43%，爆炸伤害提升至 4 点并可眩晕战舰 0.25 秒。',
          apply(s) {
            const a = main(s), sp = a.splash;
            a.count = Math.max(3, a.count || 1); a.cooldown *= 0.7;
            sp.damage += 1;
            addOnHit(sp, { stun: { t: 0.5, shipT: 0.25 } });
          } },
        { name: '炮击指挥部', cost: 27000, desc: '每次齐射 4 发炮弹且射速提升 67%，更广爆炸对最多 48 个陨石造成 7 点伤害（对战舰 27 点），眩晕陨石 0.8 秒、战舰 0.3 秒。解锁技能“炮火覆盖”。',
          apply(s) {
            const a = main(s), sp = a.splash;
            a.count = Math.max(4, a.count || 1); a.cooldown *= 0.6; a.color = '#ffd23d';
            sp.damage += 3; sp.shipDamage = (sp.shipDamage || 0) + 20; sp.pierce += 24; sp.radius += 10;
            addOnHit(sp, { stun: { t: 0.8, shipT: 0.3 } });
            s.abilities.push(barrage);
          } },
      ],
    },
  ],
};