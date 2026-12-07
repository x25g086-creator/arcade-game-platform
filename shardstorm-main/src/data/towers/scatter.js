// Scatter Pod: short-range radial KINETIC shards.

const TAU = Math.PI * 2;
const main = (s) => s.attacks.main;

const SHARD = '#c6a8ff';
const BLADE = '#b98cff';
const CRYSTAL = '#4fe6ff';
const FIRE = '#ff8a3d';

function fit(a, s) {
  a.lifetime = Math.max(0.08, (s.range - 4) / a.speed);
}

function syncSplits(a) {
  let sp = a.split;
  while (sp && sp.attack) {
    const c = sp.attack;
    c.onHit = a.onHit || null;
    c.bypass = (a.bypass || []).slice();
    if (a.detection) c.detection = true;
    sp = c.split;
  }
}

function splinter(damage, speed, lifetime, extra = {}) {
  return {
    kind: 'projectile', damage, pierce: 1, speed, lifetime, projRadius: 4, scale: 0.8,
    visual: 'shard', color: CRYSTAL, ...extra,
  };
}

function fieldLive(sim) { return sim.state.phase === 'wave' || sim.state.enemies.length > 0; }

const DULL_SRC = { tower: null, attackKey: 'blades', dtype: 'KINETIC', bypass: null, shipDamage: 0, bonus: null, crit: null };
function stormGrow(t, now) {
  const m = t.data._field_mael;
  if (!m || now >= m.until) return 0;
  const up = Math.min(1, (now - m.t0) / 0.5);
  const down = Math.min(1, (m.until - now) / 0.6);
  const g = Math.min(up, down);
  return g * g * (3 - 2 * g);
}

function ringRadius(a, r, g) {
  const base = r === 1 ? a.orbit2 : a.orbit;
  return base + (a.stormOrbit - base) * g * (r === 1 ? 1 : 0.85);
}
function ringSpin(a, r) {
  const rate = a.cooldown > 0 ? 1 / a.cooldown : 1;
  return a.spin * rate * (r === 1 ? -0.8 : 1);
}

function updateBlades(sim, t, a, dt) {
  if (!fieldLive(sim)) return;
  const n = Math.max(0, a.blades | 0);
  const rings = Math.max(1, a.rings | 0);
  let st = t.data._field_blades;
  if (!st || st.list.length !== n || st.th.length !== rings) {
    if (st) for (const b of st.list) if (b.p && b.p.id === b.id && !b.p.dead) b.p.dead = true;
    st = t.data._field_blades = { list: [], th: [] };
    for (let r = 0; r < rings; r++) st.th.push(r * 0.5);
    for (let i = 0; i < n; i++) st.list.push({ p: null, id: -1, rev: 0, base: 0, dull: false });
  }
  const now = sim.state.time;
  const g0 = stormGrow(t, now), g1 = stormGrow(t, now + dt);
  const perRing = Math.ceil(n / rings);
  for (let i = 0; i < n; i++) {
    const r = i % rings, k = Math.floor(i / rings);
    const w = ringSpin(a, r);
    const th0 = st.th[r] + (TAU * k) / perRing;
    const th1 = th0 + w * dt;
    const R0 = ringRadius(a, r, g0), R1 = ringRadius(a, r, g1);
    const x0 = t.x + Math.cos(th0) * R0, y0 = t.y + Math.sin(th0) * R0;
    const x1 = t.x + Math.cos(th1) * R1, y1 = t.y + Math.sin(th1) * R1;
    const rev = Math.floor(th0 / TAU);
    const b = st.list[i];
    let p = b.p;
    const alive = p && p.id === b.id && !p.dead;
    if (!alive || b.rev !== rev) {
      const np = sim.spawnProjectile({
        tower: t, attackKey: a.key, x: x0, y: y0, angle: 0, speed: 1,
        damage: a.damage, pierce: 1e9, dtype: a.dtype, bypass: a.bypass, shipDamage: a.shipDamage,
        onHit: a.onHit || null, lifetime: 0.2, projRadius: a.bladeRadius, scale: a.scale || 0.8,
        visual: a.visual || 'blade', color: a.color || BLADE,
      });
      if (alive) {
        for (const id of p.hit) {
          const e = sim.getEnemy(id);
          if (!e || e.dead) continue;
          const dx = e.x - x0, dy = e.y - y0, rr = a.bladeRadius + e.radius + 6;
          if (dx * dx + dy * dy <= rr * rr) np.hit.push(id);
        }
        p.dead = true;
      }
      p = np; b.p = np; b.id = np.id; b.rev = rev; b.base = np.hit.length; b.dull = false;
    } else if (!b.dull && p.hit.length - b.base >= a.cuts) {
      b.dull = true;
      p.damage = 0; p.onHit = null; p.src = DULL_SRC; p.color = a.dullColor || '#6d6488';
    }
    p.x = x0; p.y = y0;
    p.vx = (x1 - x0) / dt; p.vy = (y1 - y0) / dt;
    p.speed = Math.hypot(p.vx, p.vy);
    p.angle = Math.atan2(p.vy, p.vx);
    p.life = 0.2;
  }
  for (let r = 0; r < rings; r++) st.th[r] += ringSpin(a, r) * dt;
}

const maelstrom = {
  id: 'maelstrom',
  name: '刀锋漩涡',
  icon: 'maelstrom',
  cooldown: 45,
  duration: 6,
  desc: '旋转刀刃环向外扩张至 210 单位，且发射舱攻速翻倍，持续 6 秒。',
  activate(sim, tower) {
    const now = sim.state.time;
    tower.data._field_mael = { t0: now, until: now + 6 };
    sim.addTempBuff(tower, { rateMult: 2 }, 6);
    sim.emit({ t: 'abilityFx', id: 'maelstrom', x: tower.x, y: tower.y, r: 210 });
  },
};

function updateStoke(sim, t, a, dt) {
  if (!fieldLive(sim)) return;
  let st = t.data._field_stoke;
  if (!st) st = t.data._field_stoke = { acc: 0 };
  st.acc += dt;
  if (st.acc < 0.5) return;
  st.acc -= 0.5;
  const r = t.stats.attacks.main ? t.stats.attacks.main.radius : t.stats.range;
  const list = sim.enemiesInRange(t.x, t.y, r);
  for (let i = 0; i < list.length; i++) {
    const burns = list[i].burn;
    if (!burns) continue;
    for (let k = 0; k < burns.length; k++) {
      const b = burns[k];
      if (b.towerId !== t.id) continue;
      b.dps = Math.min(a.cap, b.dps + a.step);
      if (b.t < 3) b.t = 3;
    }
  }
}

export default {
  id: 'scatter',
  name: '散射发射舱',
  hotkey: 'w',
  cost: 280,
  radius: 22,
  blurb: '近距离向四周全方位喷射 8 枚动能破片。',
  desc: '近程防御舱，每当陨石靠近便向四周全方位发射 8 枚动能破片。升级前无法击伤精钢陨石与冰冻陨石。',
  art: {
    sprite: 'tower_scatter', rotates: false, color: '#8f5bff', accent: '#c6a8ff', shape: 'oct', barrels: 8,
    variant(levels) { return levels[0] >= 3 ? 1 : levels[1] >= 3 ? 2 : levels[2] >= 3 ? 3 : 0; },
  },
  base: {
    range: 110,
    detection: false,
    targetModes: ['first', 'last', 'strong', 'close'],
    attacks: {
      main: {
        kind: 'projectile', radial: true, count: 8, cooldown: 1.2, damage: 1, pierce: 1, dtype: 'KINETIC',
        speed: 620, projRadius: 6, lifetime: 106 / 620, visual: 'shard', color: SHARD,
      },
    },
    aura: null,
    income: null,
    abilities: [],
  },
  paths: [
    {
      name: '旋转刀环',
      upgrades: [
        { name: '高速旋转', cost: 150, desc: '发射速度提升 25%。',
          apply(s) { main(s).cooldown *= 0.8; } },
        { name: '十二方位齐射', cost: 260, desc: '每次发射 12 枚破片，且射速加快 11%。',
          apply(s) { const a = main(s); a.count += 4; a.cooldown *= 0.9; } },
        { name: '刀锋环绕', cost: 1000, desc: '3 把旋转飞刃环绕发射舱，每圈可切割最多 4 个陨石各造成 1 点伤害（磨钝后下圈恢复锋利），破片额外穿透 1 个陨石。',
          apply(s) {
            const a = main(s);
            a.pierce += 1; a.visual = 'blade'; a.color = BLADE;
            s.attacks.blades = {
              kind: 'custom', needsTarget: false, dtype: 'KINETIC', damage: 1, cooldown: 1,
              blades: 3, rings: 1, orbit: 66, orbit2: 102, stormOrbit: 210, spin: 6, cuts: 4, bladeRadius: 12, scale: 0.8,
              visual: 'blade', color: BLADE, update: updateBlades,
            };
          } },
        { name: '剃刀光环', cost: 3800, desc: '5 把飞刃转速加快 40%，每圈切割最多 6 个陨石各造成 2 点伤害；破片额外穿透 1 个陨石，飞刃与破片均可切割冰冻陨石。',
          apply(s) {
            const a = main(s), b = s.attacks.blades;
            b.blades = 5; b.spin *= 1.4; b.damage += 1; b.cuts = 6; b.bladeRadius = 13;
            b.bypass = [...(b.bypass || []), 'FROZEN'];
            a.bypass = [...(a.bypass || []), 'FROZEN'];
            a.pierce += 1;
          } },
        { name: '刀锋大漩涡', cost: 17000, desc: '双层共 10 把飞刃每圈切割 10 个陨石造成 5 点伤害（对战舰 10 点）；每次发射 20 枚破片且射速加快 25%，造成 2 点伤害（对战舰 4 点）并额外穿透 1 个陨石。解锁技能“刀锋漩涡”。',
          apply(s) {
            const a = main(s), b = s.attacks.blades;
            b.blades = 10; b.rings = 2; b.cuts = 10; b.damage += 3; b.shipDamage = (b.shipDamage || 0) + 5; b.bladeRadius = 14; b.scale = 0.8;
            a.count += 8; a.damage += 1; a.pierce += 1; a.cooldown *= 0.8; a.shipDamage = (a.shipDamage || 0) + 2;
            s.abilities.push(maelstrom);
          } },
      ],
    },
    {
      name: '热能核心',
      upgrades: [
        { name: '散热阵列', cost: 180, desc: '攻击速度提升 20%。',
          apply(s) { main(s).cooldown *= 0.83; } },
        { name: '熔融破片', cost: 380, desc: '破片转为热能伤害：可击伤精钢与冰冻陨石并灼烧 1.5 秒（每秒 1 点伤害），但无法伤害棱镜陨石。',
          apply(s) {
            const a = main(s);
            a.dtype = 'THERMAL'; a.color = FIRE; a.visual = 'ember';
            a.onHit = { ...(a.onHit || {}), burn: { dps: 1, t: 1.5 } };
          } },
        { name: '烈焰火环', cost: 1500, desc: '释放环形热能火焰冲击波，对射程内最多 20 个陨石造成 1 点伤害并灼烧 1.5 秒（每秒 1 点），可击伤精钢与冰冻陨石。',
          apply(s) {
            const a = main(s);
            a.kind = 'pulse'; a.dtype = 'THERMAL'; a.damage = 1; a.pierce = 20;
            a.color = FIRE; a.visual = 'flame';
            a.onHit = { ...(a.onHit || {}), burn: { dps: 1, t: 1.5 } };
            delete a.radial; delete a.count; delete a.split; delete a.splitOn; delete a.lifetime;
          } },
        { name: '地狱火核心', cost: 3200, desc: '火环脉冲频率加快 40%、射程 +25，对最多 40 个陨石造成 4 点伤害（对战舰 12 点）并灼烧 2.5 秒（每秒 2 点）。',
          apply(s) {
            const a = main(s);
            s.range += 25; a.damage += 3; a.pierce = 40; a.shipDamage = (a.shipDamage || 0) + 8;
            a.cooldown /= 1.4; a.color = '#ff6a2a';
            a.onHit = { ...(a.onHit || {}), burn: { dps: 2, t: 2.5 } };
          } },
        { name: '太阳耀斑', cost: 20000, desc: '耀斑半径 +45 且脉冲频率加快 70%，对最多 120 个目标造成 6 点伤害（对战舰 200 点）并灼烧 3 秒（每秒 6 点），留在圈内的敌人每 0.5 秒灼烧伤害叠加 3 点（最高每秒 30 点）。',
          apply(s) {
            const a = main(s);
            s.range += 45; a.damage += 2; a.pierce = 120; a.shipDamage = (a.shipDamage || 0) + 186;
            a.cooldown /= 1.7; a.color = '#ffd76a';
            a.onHit = { ...(a.onHit || {}), burn: { dps: 6, t: 3 } };
            s.attacks.stoke = { kind: 'custom', needsTarget: false, dtype: 'THERMAL', damage: 0, step: 3, cap: 30, update: updateStoke };
          } },
      ],
    },
    {
      name: '集束晶簇',
      upgrades: [
        { name: '远程破片', cost: 130, desc: '射程 +25，破片飞行速度加快 20%。',
          apply(s) { const a = main(s); s.range += 25; a.speed *= 1.2; fit(a, s); } },
        { name: '二次碎裂', cost: 440, desc: '射程 +10，每枚破片命中目标或飞行至终点时分裂出 2 枚次级破片。',
          apply(s) {
            const a = main(s);
            s.range += 10;
            if (a.kind === 'projectile') {
              fit(a, s);
              a.split = { count: 2, spread: TAU, attack: splinter(1, 480, 0.1) };
              a.splitOn = 'both';
              syncSplits(a);
            }
          } },
        { name: '晶体弹簇', cost: 1200, desc: '射程 +15，重型晶体可穿透 2 个陨石，且每次命中和飞行终点都会爆裂出 3 枚次级破片。',
          apply(s) {
            const a = main(s);
            s.range += 15; a.pierce += 1; a.projRadius = 8; a.scale = 1.25; a.visual = 'crystal'; a.color = CRYSTAL;
            a.split.count = 3; a.splitOn = 'both';
            fit(a, s); syncSplits(a);
          } },
        { name: '断裂之网', cost: 2600, desc: '射速加快 25%，晶体与次级破片伤害提升至 2 点，次级破片命中陨石后会再分裂出 2 枚小破片，同时获得反隐侦测能力。',
          apply(s) {
            const a = main(s);
            s.detection = true;
            a.cooldown /= 1.25; a.damage += 1;
            const sp = a.split.attack;
            sp.damage += 1;
            sp.split = { count: 2, spread: TAU, attack: splinter(1, 440, 0.1) };
            sp.splitOn = 'hit';
            syncSplits(a);
          } },
        { name: '碎裂风暴', cost: 16000, desc: '每次多发射 4 枚晶体且射速提升至 2.5 倍，射程 +15，每枚晶体爆裂出 4 枚破片并引发三层连锁分裂，所有弹片均造成 3 点伤害（对战舰 8 点）。',
          apply(s) {
            const a = main(s);
            s.range += 15;
            a.count += 4; a.cooldown /= 2.5; a.damage += 1; a.shipDamage = (a.shipDamage || 0) + 5;
            a.scale = 1.4; a.color = '#3fd8ff';
            a.split.count = 4;
            const g1 = a.split.attack;
            g1.damage += 1; g1.shipDamage = (g1.shipDamage || 0) + 5;
            const g2 = g1.split.attack;
            g2.damage += 2; g2.shipDamage = (g2.shipDamage || 0) + 5;
            g2.split = { count: 2, spread: TAU, attack: splinter(3, 400, 0.09, { shipDamage: 5 }) };
            g2.splitOn = 'hit';
            fit(a, s); syncSplits(a);
          } },
      ],
    },
  ],
};