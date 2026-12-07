// Tesla Coil: ENERGY chain lightning.

const main = (s) => s.attacks.main;

function hurts(e, dtype, bypass) {
  const imm = e.def.immune;
  if (imm.length && imm.indexOf(dtype) >= 0) {
    if (!bypass || (bypass.indexOf(dtype) < 0 && bypass.indexOf(e.type) < 0)) return false;
  }
  return true;
}

function srcOf(atk) {
  const s = atk._src;
  if (s && !s._norm) s._norm = true;
  return s;
}

const zapBuf = [];
function orbUpdate(sim, tower, atk, dt) {
  const list = sim.state.projectiles;
  if (!list.length) return;
  let orbs = tower.data._field_orbs;
  const tick = sim.state.tick;
  let zapFx = 0;
  const src = srcOf(atk);
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    if (p.dead || p.towerId !== tower.id || p.attackKey !== 'orb') continue;
    if (!orbs) orbs = tower.data._field_orbs = new Map();
    let o = orbs.get(p.id);
    if (!o) {
      const tg = p.targetId >= 0 ? sim.getEnemy(p.targetId) : null;
      let lane, d;
      if (tg && !tg.dead) { lane = tg.lane; d = tg.d; } else { const np = sim.nearestPathPoint(p.x, p.y); lane = np.lane; d = np.d; }
      o = { lane, d, zt: atk.zapEvery * 0.5, seen: tick };
      orbs.set(p.id, o);
    }
    o.seen = tick;
    let gx, gy;
    const g = sim.pathPoint(o.lane, o.d);
    const dx = g.x - p.x, dy = g.y - p.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const stepLen = atk.approach * dt;
    if (dist > stepLen && dist > 12) {
      gx = p.x + (dx / dist) * stepLen; gy = p.y + (dy / dist) * stepLen;
    } else {
      o.d -= atk.roll * dt;
      if (o.d <= 0) { p.dead = true; continue; }
      const g2 = sim.pathPoint(o.lane, o.d);
      gx = g2.x; gy = g2.y;
    }
    p.vx = (gx - p.x) / dt; p.vy = (gy - p.y) / dt;
    o.zt -= dt;
    if (o.zt > 0) continue;
    o.zt += atk.zapEvery;
    const near = sim.enemiesInRange(p.x, p.y, atk.zapRadius);
    zapBuf.length = 0;
    for (let k = 0; k < near.length; k++) {
      const e = near[k];
      if (e.dead || !hurts(e, atk.dtype, atk.bypass)) continue;
      const dx = e.x - p.x, dy = e.y - p.y;
      e._zd = dx * dx + dy * dy;
      zapBuf.push(e);
    }
    if (!zapBuf.length) continue;
    if (zapBuf.length > atk.zapCount) zapBuf.sort((a, b) => a._zd - b._zd);
    const n = Math.min(atk.zapCount, zapBuf.length);
    for (let k = 0; k < n; k++) {
      const e = zapBuf[k];
      if (e.dead) continue;
      const ex = e.x, ey = e.y;
      sim.damage(e, atk.damage, atk.dtype, src);
      if (zapFx < 10) { zapFx++; sim.emit({ t: 'zap', points: [[p.x, p.y], [ex, ey]], tower: tower.id, type: 'tesla', dtype: atk.dtype, color: atk.color, visual: 'orbzap' }); }
    }
  }
  if (orbs && orbs.size && (tick & 31) === 0) {
    for (const [id, o] of orbs) if (o.seen !== tick) orbs.delete(id);
  }
}

function strongScore(e) {
  return (e.titan !== null ? 1e13 : 0) + (e.ship ? 1e12 : 0) + (e.hp + e.childMass + (e.titan ? e.titan.shield : 0)) * 1000 + e.d * 1e-3;
}
function strongest(sim, exclude) {
  let best = null, bs = -Infinity;
  for (const e of sim.state.enemies) {
    if (e.dead || exclude.indexOf(e.id) >= 0) continue;
    if (e.x < 0 || e.x > 1500 || e.y < 0 || e.y > 1000) continue;
    if (!hurts(e, 'ENERGY', null)) continue;
    const s = strongScore(e);
    if (s > bs) { bs = s; best = e; }
  }
  return best;
}

const ZEUS_STRIKES = 6;
const ZEUS_DAMAGE = 2500;
const zeus = {
  id: 'zeus',
  name: '宙斯之怒',
  icon: 'zeus',
  cooldown: 50,
  duration: 1,
  desc: '召唤天雷劈击全图最强的 6 个敌人（棱镜陨石除外），每道天雷造成 2,500 点能量伤害并眩晕 1.5 秒（风暴泰坦减半），同时在 110 范围内引发 30 点能量爆炸（最多命中 40 个目标）。',
  activate(sim, tower) {
    const struck = [];
    const src = { tower, attackKey: 'zeus', dtype: 'ENERGY' };
    for (let i = 0; i < ZEUS_STRIKES; i++) {
      sim.after(0.12 + i * 0.14, (s) => {
        if (s.getTower(tower.id) !== tower) return;
        const e = strongest(s, struck);
        if (!e) return;
        struck.push(e.id);
        const x = e.x, y = e.y;
        const jx = (s.rng() - 0.5) * 160;
        s.emit({ t: 'zap', points: [[x + jx, y - 560], [x + jx * 0.4 + (s.rng() - 0.5) * 60, y - 260], [x, y]], tower: tower.id, type: 'tesla', dtype: 'ENERGY', color: '#ffe14d', visual: 'zeus' });
        s.emit({ t: 'zap', points: [[x - jx * 0.6, y - 480], [x, y]], tower: tower.id, type: 'tesla', dtype: 'ENERGY', color: '#fff6c2', visual: 'zeus' });
        s.damage(e, ZEUS_DAMAGE, 'ENERGY', src, { onHit: { stun: { t: 1.5, shipT: 1.5 } } });
        s.explode(x, y, { radius: 110, damage: 30, pierce: 40, dtype: 'ENERGY' }, src);
        s.emit({ t: 'abilityFx', id: 'zeus', x, y, r: 130 });
      });
    }
  },
};

export default {
  id: 'tesla',
  name: '特斯拉线圈',
  hotkey: 'y',
  cost: 600,
  radius: 22,
  blurb: '释放可在陨石间连续跳跃的连锁闪电。',
  desc: '发射在陨石之间跳跃传导的能量电弧。可击伤精钢陨石与冰冻陨石，但棱镜陨石免疫能量伤害。',
  art: {
    sprite: 'tower_tesla', rotates: false, color: '#6fd8ff', accent: '#e39a52', shape: 'circle', barrels: 0,
    variant(levels) { return levels[0] >= 3 ? 1 : levels[1] >= 3 ? 2 : levels[2] >= 3 ? 3 : 0; },
  },
  base: {
    range: 145,
    detection: false,
    targetModes: ['first', 'last', 'strong', 'close'],
    attacks: {
      main: {
        kind: 'chain', cooldown: 0.8, damage: 1, jumps: 3, jumpRange: 95, falloff: 1, dtype: 'ENERGY',
        visual: 'arc', color: '#8fe9ff',
      },
    },
    aura: null,
    income: null,
    abilities: [],
  },
  paths: [
    {
      name: '连锁电弧',
      upgrades: [
        { name: '分叉电弧', cost: 250, desc: '电弧可额外跳跃 2 个陨石（每次共命中 6 个），跳跃距离 +15。',
          apply(s) { const a = main(s); a.jumps += 2; a.jumpRange += 15; } },
        { name: '高压电流', cost: 900, desc: '电弧伤害提升至 2 点，释放速度加快 15%。',
          apply(s) { const a = main(s); a.damage += 1; a.cooldown *= 0.87; } },
        { name: '电弧电网', cost: 1700, desc: '每次同时释放 2 条连锁闪电，每条最多在相距 125 单位内的 9 个陨石间跳跃。',
          apply(s) { const a = main(s); a.count = (a.count || 1) + 1; a.jumps += 3; a.jumpRange += 15; a.color = '#7fe3ff'; a.visual = 'arcweb'; } },
        { name: '雷暴矩阵', cost: 7500, desc: '连锁闪电频率翻倍，造成 5 点伤害（对战舰 15 点），射程与跳跃距离各 +20。',
          apply(s) { const a = main(s); a.damage += 3; a.shipDamage = (a.shipDamage || 0) + 10; a.cooldown *= 0.5; a.jumpRange += 20; s.range += 20; } },
        { name: '风暴王冠', cost: 25000, desc: '连锁闪电释放速度提升至 4 倍，造成 8 点伤害（对战舰 30 点），射程 +35。',
          apply(s) {
            const a = main(s);
            a.damage += 3; a.shipDamage = (a.shipDamage || 0) + 12; a.cooldown /= 4;
            a.color = '#63d4ff'; a.visual = 'stormcrown';
            s.range += 35;
          } },
      ],
    },
    {
      name: '球状闪电',
      upgrades: [
        { name: '广域线圈', cost: 250, desc: '射程 +25，电弧额外跳跃 2 个陨石。',
          apply(s) { const a = main(s); s.range += 25; a.jumps += 2; } },
        { name: '蓄能电容器', cost: 1100, desc: '释放速度加快 33%，电弧伤害提升至 2 点。',
          apply(s) { const a = main(s); a.cooldown *= 0.75; a.damage += 1; } },
        { name: '球状闪电', cost: 1800, desc: '每 2 秒发射一颗逆流沿航道滚动的球状闪电，碾压最多 40 个陨石各造成 1 点伤害，并每 0.3 秒电击 75 范围内最近的 3 个陨石（含幽灵隐形目标）。',
          apply(s) {
            s.attacks.orb = {
              kind: 'projectile', cooldown: 2, damage: 1, pierce: 40, dtype: 'ENERGY', speed: 380, projRadius: 11,
              lifetime: 4.5, noLead: true, visual: 'orb', color: '#c28cff',
            };
            s.attacks.orbfx = {
              kind: 'custom', dtype: 'ENERGY', damage: 1, needsTarget: false, color: '#d9b8ff',
              approach: 380, roll: 95, zapEvery: 0.3, zapCount: 3, zapRadius: 75, update: orbUpdate,
            };
          } },
        { name: '等离子电球', cost: 7400, desc: '每秒发射一颗电球，穿透 80 个陨石造成 2 点伤害，每 0.25 秒电击 5 个陨石造成 2 点伤害，并可击碎棱镜陨石。',
          apply(s) {
            const o = s.attacks.orb, fx = s.attacks.orbfx;
            o.cooldown *= 0.5; o.pierce += 40; o.damage += 1; o.projRadius = 14; o.color = '#d08cff';
            o.bypass = [...(o.bypass || []), 'prism'];
            fx.damage += 1; fx.zapCount += 2; fx.zapEvery = 0.25;
            fx.bypass = [...(fx.bypass || []), 'prism'];
          } },
        { name: '等离子大风暴', cost: 50000, desc: '每 0.6 秒释放巨大且缓行的等离子电球，穿透 180 个陨石造成 5 点伤害，并电击 150 范围内 6 个陨石各造成 5 点伤害。',
          apply(s) {
            const o = s.attacks.orb, fx = s.attacks.orbfx;
            o.cooldown = 0.6; o.pierce += 100; o.damage += 3; o.projRadius = 24; o.lifetime = 7; o.color = '#c070ff'; o.visual = 'plasma orb';
            fx.damage += 3; fx.zapCount += 1; fx.zapRadius = 150; fx.zapEvery = 0.25; fx.roll = 70; fx.color = '#cf8cff';
            main(s).color = '#d6a8ff';
          } },
      ],
    },
    {
      name: '过载雷击',
      upgrades: [
        { name: '高热线圈', cost: 420, desc: '电弧伤害提升至 2 点。',
          apply(s) { main(s).damage += 1; } },
        { name: '扫描线圈', cost: 480, desc: '获得反隐侦测能力（电弧可锁定幽灵隐形陨石），射程 +20。',
          apply(s) { s.detection = true; s.range += 20; } },
        { name: '过载雷击', cost: 2400, desc: '电弧凝聚为高能单体雷击，对单个目标造成 12 点伤害（对战舰 40 点）并眩晕 0.5 秒（战舰 0.15 秒）。',
          apply(s) {
            const a = main(s);
            a.jumps = 0; a.damage += 10; a.shipDamage = (a.shipDamage || 0) + 28;
            a.onHit = { ...(a.onHit || {}), stun: { t: 0.5, shipT: 0.15 } };
            a.color = '#ffe14d'; a.visual = 'overload';
          } },
        { name: '雷霆一击', cost: 8800, desc: '雷击造成 30 点伤害（对战舰 130 点），射速加快 25% 且眩晕战舰 0.25 秒。',
          apply(s) {
            const a = main(s);
            a.damage += 18; a.shipDamage = (a.shipDamage || 0) + 72; a.cooldown *= 0.8;
            a.onHit = { ...(a.onHit || {}), stun: { t: 0.5, shipT: 0.25 } };
            a.color = '#fff08a';
          } },
        { name: '宙斯阵列', cost: 43000, desc: '每次齐射 2 道雷击且射速加快 67%，每道造成 80 点伤害（对战舰 500 点）。解锁技能“宙斯之怒”：召唤天雷轰击 6 个最强敌人。',
          apply(s) {
            const a = main(s);
            a.damage += 50; a.shipDamage = (a.shipDamage || 0) + 320; a.cooldown *= 0.6; a.count = (a.count || 1) + 1;
            a.color = '#fff6c2'; a.visual = 'zeus';
            s.abilities.push(zeus);
          } },
      ],
    },
  ],
};