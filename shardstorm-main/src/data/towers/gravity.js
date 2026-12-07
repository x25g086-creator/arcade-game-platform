// Gravity Well: a slowing field around the tower. Pure data.

const field = (s) => s.attacks.field;

const massOf = (e) => e.hp + (e.childMass || 0) + (e.titan ? e.titan.shield : 0);
const onScreen = (e) => e.x > 0 && e.x < 1500 && e.y > 0 && e.y < 1000;
const toCore = (sim, e) => (sim.paths[e.lane] || sim.paths[0]).length - e.d;

function canHurt(e, dtype, bypass) {
  const imm = e.def.immune;
  if (imm.length && imm.indexOf(dtype) >= 0) {
    if (!bypass || (bypass.indexOf(dtype) < 0 && bypass.indexOf(e.type) < 0)) return false;
  }
  return true;
}

function normSrc(a) {
  const src = a._src;
  if (!src._norm) src._norm = true;
  return src;
}

const CRUSH_TICK = 0.25;

function crushUpdate(sim, t, a, dt) {
  let d = t.data._field_crush;
  if (!d) d = t.data._field_crush = { acc: 0, q: [], pick: [] };
  if (d.bh) blackHoleTick(sim, t, d, dt);
  d.acc += dt;
  if (d.acc < CRUSH_TICK) return;
  d.acc -= CRUSH_TICK;
  const q = sim.grid.query(t.x, t.y, a.range, d.q);
  if (!q.length) { d.acc = 0; return; }
  const pick = d.pick; pick.length = 0;
  for (let i = 0; i < q.length; i++) {
    const e = q[i];
    if (!e.dead && canHurt(e, a.dtype, a.bypass)) { e._gk = toCore(sim, e); pick.push(e); }
  }
  if (!pick.length) return;
  if (pick.length > a.max) { pick.sort((p, r) => p._gk - r._gk); pick.length = a.max; }
  const src = normSrc(a);
  const dmg = a.dps * CRUSH_TICK;
  let sparks = 0;
  for (let i = 0; i < pick.length; i++) {
    const e = pick[i];
    if (e.dead) continue;
    const x = e.x, y = e.y;
    const r = sim.damage(e, dmg, a.dtype, src);
    if (sparks < 5 && !e.dead && !r.blocked) { sparks++; sim.emit({ t: 'hit', x, y, dtype: a.dtype }); }
  }
}

const BH_RADIUS = 110;
const BH_TIME = 3;
const BH_SHIP_DPS = 2000;
const BH_TITAN_DPS = 1000;
const bhQ = [];

function densestSpot(sim, radius) {
  const list = sim.state.enemies;
  const n = list.length;
  const step = Math.max(1, Math.floor(n / 150));
  let best = null, bestM = 0;
  for (let i = 0; i < n; i += step) {
    const e = list[i];
    if (e.dead || !onScreen(e)) continue;
    const near = sim.grid.query(e.x, e.y, radius, bhQ);
    let m = 0;
    for (let k = 0; k < near.length; k++) if (!near[k].dead) m += massOf(near[k]);
    if (m > bestM) { bestM = m; best = e; }
  }
  return best;
}

function blackHoleTick(sim, t, d, dt) {
  const bh = d.bh;
  bh.t -= dt;
  bh.acc += dt;
  const pullR = BH_RADIUS * 2.2;
  const q = sim.grid.query(bh.x, bh.y, pullR, d.q);
  for (let i = 0; i < q.length; i++) {
    const e = q[i];
    if (e.dead || e.titan !== null || e.lane !== bh.lane) continue;
    const gap = bh.d - e.d;
    if (Math.abs(gap) > pullR) continue;
    const v = (e.ship ? 25 : 220) * dt;
    if (gap > 0) e.d += Math.min(gap, v);
    else if (!e.ship) e.d -= Math.min(-gap, v);
  }
  if (bh.acc >= 0.1) {
    bh.acc -= 0.1;
    const src = bh.src;
    const inner = sim.grid.query(bh.x, bh.y, BH_RADIUS, d.q);
    for (let i = 0; i < inner.length; i++) {
      const e = inner[i];
      if (e.dead) continue;
      if (e.ship) sim.damage(e, (e.titan !== null ? BH_TITAN_DPS : BH_SHIP_DPS) * 0.1, 'VOID', src);
      else sim.damage(e, e.hp + (e.childMass || 0) + 1, 'VOID', src);
    }
    bh.fx -= 0.1;
    if (bh.fx <= 0) {
      bh.fx = 0.2;
      sim.emit({ t: 'pulse', tower: t.id, type: t.type, x: bh.x, y: bh.y, r: BH_RADIUS, dtype: 'VOID', color: '#7b2cff', visual: 'blackhole' });
    }
  }
  if (bh.t <= 0) {
    sim.emit({ t: 'explode', x: bh.x, y: bh.y, r: BH_RADIUS * 1.2, dtype: 'VOID', visual: 'blackhole', color: '#b86bff' });
    d.bh = null;
  }
}

const blackHole = {
  id: 'blackhole',
  name: '奇点黑洞',
  icon: 'blackhole',
  cooldown: 60,
  duration: BH_TIME,
  desc: '在航道敌人最密集处开启黑洞持续 3 秒：将同航道 242 范围内的陨石吸入并向前牵引后方战舰（风暴泰坦除外），瞬间吞噬 110 范围内的所有陨石，并对战舰每秒造成 2,000 点虚空伤害（对风暴泰坦每秒 1,000 点）。',
  activate(sim, tower) {
    const c = densestSpot(sim, BH_RADIUS);
    let x, y, lane, d;
    if (c) { x = c.x; y = c.y; lane = c.lane; d = c.d; }
    else { const np = sim.nearestPathPoint(tower.x, tower.y); x = np.x; y = np.y; lane = np.lane; d = np.d; }
    let st = tower.data._field_crush;
    if (!st) st = tower.data._field_crush = { acc: 0, q: [], pick: [] };
    st.bh = {
      x, y, lane, d, t: BH_TIME, acc: 0.1, fx: 0,
      src: { _norm: true, tower, attackKey: 'blackhole', dtype: 'VOID', bypass: null, shipDamage: 0, bonus: null, crit: null },
    };
    sim.emit({ t: 'explode', x, y, r: BH_RADIUS, dtype: 'VOID', visual: 'blackhole', color: '#7b2cff' });
    sim.emit({ t: 'abilityFx', id: 'blackhole', x, y, r: BH_RADIUS });
  },
};

function crush(s) {
  if (!s.attacks.crush) {
    s.attacks.crush = { kind: 'custom', dtype: 'ENERGY', damage: 0, dps: 0, max: 0, needsTarget: false, update: crushUpdate };
  }
  return s.attacks.crush;
}

function implode(s) {
  if (!s.attacks.implode) {
    s.attacks.implode = { kind: 'pulse', cooldown: 1.5, damage: 0, pierce: 30, dtype: 'ENERGY', color: '#d45dff', visual: 'implode' };
  }
  return s.attacks.implode;
}

function pullBack(e, amount, cap) {
  const rew = e.gRew || 0;
  if (rew >= cap || e.d <= 0) return 0;
  let m = amount;
  if (m > cap - rew) m = cap - rew;
  if (m > e.d) m = e.d;
  if (m <= 0) return 0;
  e.d -= m;
  e.gRew = rew + m;
  return m;
}

function tideUpdate(sim, t, a, dt) {
  let d = t.data._field_tide;
  if (!d) d = t.data._field_tide = { q: [], surgeT: a.surgeEvery > 0 ? a.surgeEvery * 0.5 : 0 };
  const q = sim.grid.query(t.x, t.y, a.range, d.q);
  let surge = false;
  if (a.surge > 0) {
    d.surgeT -= dt;
    if (d.surgeT <= 0) {
      if (q.length) { surge = true; d.surgeT = a.surgeEvery; }
      else d.surgeT = 0;
    }
  }
  if (!q.length) return;
  for (let i = 0; i < q.length; i++) {
    const e = q[i];
    if (e.dead || e.titan !== null) continue;
    const ship = e.ship;
    const cap = ship ? a.shipCap : a.cap;
    if (!(cap > 0)) continue;
    const pv = ship ? a.shipPull : a.pull;
    if (pv > 0) {
      const left = 1 - (e.gRew || 0) / cap;
      if (left > 0) pullBack(e, pv * dt * (0.25 + 0.75 * left), cap);
    }
    if (surge) pullBack(e, ship ? a.shipSurge : a.surge, cap);
  }
  if (surge) sim.emit({ t: 'pulse', tower: t.id, type: t.type, x: t.x, y: t.y, r: a.range, dtype: 'VOID', color: '#4de8e0', visual: 'surge' });
}

function tide(s) {
  if (!s.attacks.tide) {
    s.attacks.tide = {
      kind: 'custom', dtype: 'ENERGY', damage: 0, needsTarget: false,
      pull: 0, cap: 0, shipPull: 0, shipCap: 0, surge: 0, shipSurge: 0, surgeEvery: 0,
      update: tideUpdate,
    };
  }
  return s.attacks.tide;
}

const MARK_TICK = 0.1;

function markScore(sim, e, mode, t) {
  switch (mode) {
    case 'first': return -toCore(sim, e);
    case 'last': return toCore(sim, e);
    case 'close': { const dx = e.x - t.x, dy = e.y - t.y; return -(dx * dx + dy * dy); }
    default: return (e.titan !== null ? 1e13 : 0) + (e.ship ? 1e12 : 0) + massOf(e) * 1000 - toCore(sim, e) * 1e-3;
  }
}

function markUpdate(sim, t, a, dt) {
  let d = t.data._field_mark;
  if (!d) d = t.data._field_mark = { ids: [], acc: MARK_TICK, q: [], cand: [] };
  const byRange = a.range;
  for (let k = d.ids.length - 1; k >= 0; k--) {
    const e = sim.getEnemy(d.ids[k]);
    let ok = !!e && !e.dead;
    if (ok) { const dx = e.x - t.x, dy = e.y - t.y, rr = byRange + e.radius; ok = dx * dx + dy * dy <= rr * rr; }
    if (!ok) d.ids.splice(k, 1);
  }
  d.acc += dt;
  if (d.acc >= MARK_TICK) {
    d.acc -= MARK_TICK;
    const q = sim.grid.query(t.x, t.y, byRange, d.q);
    const cand = d.cand; cand.length = 0;
    for (let i = 0; i < q.length; i++) {
      const e = q[i];
      if (e.dead || !onScreen(e)) continue;
      e._gk = markScore(sim, e, t.targeting, t);
      cand.push(e);
    }
    cand.sort((p, r) => r._gk - p._gk);
    d.ids.length = 0;
    for (let i = 0; i < cand.length && d.ids.length < a.beams; i++) d.ids.push(cand[i].id);
    if (d.ids.length) {
      const src = normSrc(a);
      const fx = a._markFx || (a._markFx = { expose: { t: 0.4, mult: a.mult } });
      const now = sim.state.time;
      for (const id of d.ids) {
        const e = sim.getEnemy(id);
        if (!e || e.dead) continue;
        sim.applyEffects(e, fx, src);
        if (!(e._gmT > now) || a.mult >= e._gmM) { e._gmM = a.mult; e._gmT = now + MARK_TICK * 1.5; }
      }
    }
  }
  if (!d.ids.length) return;
  const beams = t.data.beams || (t.data.beams = []);
  const pool = d.pool || (d.pool = []);
  for (let k = 0; k < d.ids.length; k++) {
    const e = sim.getEnemy(d.ids[k]);
    if (!e || e.dead) continue;
    let b = pool[k];
    if (!b) b = pool[k] = { x1: 0, y1: 0, x2: 0, y2: 0, width: 3, color: '#ffe28a', ramp: 1, dtype: 'VOID', targetId: -1 };
    b.x1 = t.x; b.y1 = t.y; b.x2 = e.x; b.y2 = e.y;
    b.width = a.width; b.color = a.color; b.targetId = e.id;
    beams.push(b);
  }
}

function mark(s) {
  if (!s.attacks.mark) {
    s.attacks.mark = {
      kind: 'custom', dtype: 'VOID', damage: 0, needsTarget: false,
      beams: 1, mult: 1.5, width: 3, color: '#ffe28a', update: markUpdate,
    };
  }
  return s.attacks.mark;
}

function lensTick(sim, t, e, a) {
  const ex = a.expose;
  const fm = ex && typeof ex === 'object' ? (ex.mult || 1) : 1;
  const tick = sim.state.tick;
  if (e._gfTick !== tick) {
    e._gfPrev = e._gfTick === tick - 1 ? e._gfM : 1;
    e._gfTick = tick; e._gfM = fm;
  } else if (fm > e._gfM) e._gfM = fm;
  let m = e._gfM > e._gfPrev ? e._gfM : e._gfPrev;
  if (e._gmT > sim.state.time && e._gmM > m) m = e._gmM;
  if (e.exposedT > 0) e.exposeMult = m;
  if (a.stripPhantom && e.phantom) e.phantom = false;
}

export default {
  id: 'gravity',
  name: '引力井',
  hotkey: 'f',
  cost: 400,
  radius: 22,
  blurb: '释放减速力场，使范围内的所有敌人移速大幅降低。',
  desc: '扭曲局部重力，使力场内的陨石移速降低 40%（战舰降低 15%，风暴泰坦效果减半）。基础状态无伤害，仅“引力碾压”路线可附加伤害。',
  art: {
    sprite: 'tower_gravity', rotates: false, color: '#a78bfa', accent: '#e0c3ff', shape: 'circle', barrels: 0,
    variant(levels) { return levels[0] >= 3 ? 1 : levels[1] >= 3 ? 2 : levels[2] >= 3 ? 3 : 0; },
  },
  base: {
    range: 105,
    detection: false,
    targetModes: ['strong', 'first', 'last', 'close'],
    attacks: {
      field: {
        kind: 'field', dtype: 'ENERGY', damage: 0,
        slow: { mult: 0.6, shipMult: 0.85 },
        color: '#a78bfa',
      },
    },
    aura: null,
    income: null,
    abilities: [],
  },
  paths: [
    {
      name: '引力碾压',
      upgrades: [
        { name: '碾压力场', cost: 240, desc: '力场内的陨石每秒受到 1 点能量伤害，最多同时作用于 4 个目标。',
          apply(s) { const c = crush(s); c.dps = 1; c.max = 4; } },
        { name: '致密核心', cost: 460, desc: '碾压伤害提升至每秒 1.5 点并最多作用于 6 个陨石，力场半径 +15。',
          apply(s) { const c = crush(s); c.dps = 1.5; c.max = 6; s.range += 15; } },
        { name: '引力子内爆', cost: 1500, desc: '每 2.5 秒引发一次内爆，对最多 16 个陨石造成 2 点伤害（对战舰 8 点）；碾压伤害提升至每秒 2 点、最多 8 个目标。',
          apply(s) {
            const c = crush(s); c.dps = 2; c.max = 8;
            const im = implode(s); im.damage = 2; im.shipDamage = 6; im.cooldown = 2.5; im.pierce = 16;
            field(s).color = '#d45dff';
          } },
        { name: '中子星核', cost: 5200, desc: '碾压每秒对 12 个陨石造成 3 点伤害，内爆每 1.5 秒对最多 24 个陨石造成 4 点伤害（对战舰 16 点），且均可击伤棱镜陨石。',
          apply(s) {
            const c = crush(s); c.dps = 3; c.max = 12; c.bypass = [...(c.bypass || []), 'prism'];
            const im = implode(s); im.damage = 4; im.shipDamage = 12; im.cooldown = 1.5; im.pierce = 24;
            im.bypass = [...(im.bypass || []), 'prism'];
            field(s).color = '#e04dff';
          } },
        { name: '事件视界', cost: 26000, desc: '碾压转为虚空伤害，每秒对最多 30 个任意敌人造成 10 点伤害；虚空内爆每秒对最多 50 个目标造成 16 点伤害（对战舰 80 点）；力场半径 +30，解锁技能“奇点黑洞”。',
          apply(s) {
            const c = crush(s); c.dps = 10; c.max = 30; c.dtype = 'VOID';
            const im = implode(s); im.damage = 16; im.shipDamage = 64; im.cooldown = 1; im.pierce = 50; im.dtype = 'VOID'; im.color = '#b86bff';
            const f = field(s); f.dtype = 'VOID'; f.color = '#7b2cff';
            s.range += 30;
            s.abilities.push(blackHole);
          } },
      ],
    },
    {
      name: '逆流回溯',
      upgrades: [
        { name: '逆向漂移', cost: 220, desc: '力场以最高每秒 30 单位的速度将陨石向后拉回（接近上限时衰减），每个最多拉回 100 单位。',
          apply(s) { const w = tide(s); w.pull = 30; w.cap = 100; } },
        { name: '深层暗流', cost: 420, desc: '陨石拉回速度提升至每秒 50 单位（每个最多拉回 160 单位），力场半径 +15。',
          apply(s) { const w = tide(s); w.pull = 50; w.cap = 160; s.range += 15; } },
        { name: '激流涌动', cost: 1400, desc: '每 3 秒爆发一次引力激流，将力场内的陨石瞬间击退 60 单位；持续拉回速度提升至每秒 70 单位（上限 260 单位）。',
          apply(s) {
            const w = tide(s); w.pull = 70; w.cap = 260; w.surge = 60; w.surgeEvery = 3;
            field(s).color = '#4de8e0';
          } },
        { name: '潮汐锁定', cost: 4800, desc: '可每秒向后拖拽战舰 14 单位（上限 120，风暴泰坦除外）并减速 25%；陨石拉回速度提升至每秒 100 单位（上限 360），激流击退陨石 80 单位（战舰 25 单位）。',
          apply(s) {
            const w = tide(s); w.pull = 100; w.cap = 360; w.surge = 80;
            w.shipPull = 14; w.shipCap = 120; w.shipSurge = 25;
            field(s).slow.shipMult = 0.75;
            field(s).color = '#2fd6ff';
          } },
        { name: '时空回溯场', cost: 22000, desc: '每 2.5 秒将陨石回溯 180 单位（战舰 70 单位）；力场半径 +35，使陨石减速 55%（战舰 35%），持续拉回速度达每秒 160 单位（战舰 30），上限 700 单位（战舰 320）。',
          apply(s) {
            const w = tide(s); w.pull = 160; w.cap = 700; w.surge = 180; w.surgeEvery = 2.5;
            w.shipPull = 30; w.shipCap = 320; w.shipSurge = 70;
            const f = field(s); f.slow.mult = Math.min(f.slow.mult, 0.45); f.slow.shipMult = 0.65; f.color = '#7df9ff';
            s.range += 35;
          } },
      ],
    },
    {
      name: '引力透镜',
      upgrades: [
        { name: '扫描透镜', cost: 200, desc: '力场内的陨石失去幽灵隐形掩护，使所有防御塔都能在此范围内锁定它们。',
          apply(s) { const f = field(s); f.expose = { mult: 1 }; f.onTick = lensTick; } },
        { name: '应力透镜', cost: 380, desc: '力场内的陨石承受的所有来源伤害提高 15%，且力场半径 +10。',
          apply(s) { const f = field(s); f.expose = { mult: 1.15 }; s.range += 10; } },
        { name: '聚焦光束', cost: 1400, desc: '一道聚焦光束标记力场内符合当前索敌模式的目标（默认最强敌人），使其额外承受 50% 伤害；力场整体易伤提升至 20%。',
          apply(s) {
            const f = field(s); f.expose = { mult: 1.2 }; f.color = '#ffd166';
            const m = mark(s); m.beams = 1; m.mult = 1.5;
          } },
        { name: '双生聚焦', cost: 4600, desc: '同时标记 2 个目标使其承受 75% 额外伤害，且力场整体易伤提升至 30%。',
          apply(s) {
            const f = field(s); f.expose = { mult: 1.3 };
            const m = mark(s); m.beams = 2; m.mult = 1.75; m.width = 4;
          } },
        { name: '量子透镜', cost: 20000, desc: '力场半径 +40，整体易伤提升至 50% 并永久剥离幽灵隐形状态；4 道聚焦光束同时标记目标使其承受双倍伤害。',
          apply(s) {
            const f = field(s); f.expose = { mult: 1.5 }; f.stripPhantom = true; f.color = '#ffc940';
            const m = mark(s); m.beams = 4; m.mult = 2; m.width = 5; m.color = '#fff3b0';
            s.range += 40;
          } },
      ],
    },
  ],
};