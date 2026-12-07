// Drone Bay: keeps drones that hunt meteors inside a large patrol radius. Pure data plus pure
// behavior functions.

const main = (s) => s.attacks.main;
const gun = (s) => s.attacks.main.weapon;
const bay = (s) => s.attacks.bay;

function srcOf(atk) {
  const s = atk._src;
  if (s && !s._norm) s._norm = true;
  return s;
}

function dronesOf(tower) { return tower.data._drones_main || null; }

function place(sim, e) {
  const p = sim.pathPoint(e.lane, e.d);
  if (e.off) { e.x = p.x - Math.sin(p.angle) * e.off; e.y = p.y + Math.cos(p.angle) * e.off; }
  else { e.x = p.x; e.y = p.y; }
}

const towFx = { slow: { mult: 1, shipMult: 1, t: 0.2 } };
function towUpdate(sim, tower, atk, dl, dt) {
  const tow = atk.tow;
  const reach = tower.stats.attacks.main.weapon.range + 12;
  const src = srcOf(atk);
  for (let i = 0; i < dl.length; i++) {
    const d = dl[i];
    d.towing = false;
    if (d.targetId < 0) continue;
    const e = sim.getEnemy(d.targetId);
    if (!e || e.dead) continue;
    const dx = e.x - d.x, dy = e.y - d.y, rr = reach + e.radius;
    if (dx * dx + dy * dy > rr * rr) continue;
    let speed, cap;
    if (e.ship) {
      if (!tow.ships) continue;
      if (e.titan !== null) {
        if (tow.titanSlow < 1) { towFx.slow.shipMult = tow.titanSlow; towFx.slow.titanMult = tow.titanSlow; sim.applyEffects(e, towFx, src); d.towing = true; }
        continue;
      }
      towFx.slow.shipMult = tow.shipSlow;
      sim.applyEffects(e, towFx, src);
      d.towing = true;
      speed = tow.shipSpeed; cap = tow.shipCap;
    } else {
      if (e.hp + e.childMass > tow.maxMass) continue;
      speed = tow.speed; cap = tow.cap;
    }
    const used = e._towed || 0;
    if (used >= cap || e.d <= 0) continue;
    let amt = speed * dt;
    if (amt > cap - used) amt = cap - used;
    if (amt > e.d) amt = e.d;
    e._towed = used + amt;
    e.d -= amt;
    d.towing = true;
    place(sim, e);
  }
}

const RUN_DELAY = 0.3, RUN_SWEEP = 2.2, RUN_BLASTS = 36;
function runUpdate(sim, tower, dl, run) {
  run.t = sim.state.time - run.t0;
  const f = (run.t - RUN_DELAY) / RUN_SWEEP;
  if (f > 1.08) { delete tower.data._field_run; return; }
  const lanes = sim.paths.length;
  for (let i = 0; i < dl.length; i++) {
    const d = dl[i];
    const lane = i % lanes;
    const L = sim.pathLength(lane);
    const slot = Math.floor(i / lanes);
    const along = Math.max(0, Math.min(L, L * (0.03 + 0.94 * Math.max(0, f)) - slot * 26));
    const p = sim.pathPoint(lane, along);
    const side = (slot % 2 === 0 ? 1 : -1) * (10 + slot * 4);
    const tx = p.x - Math.sin(p.angle) * side, ty = p.y + Math.cos(p.angle) * side;
    if (f < 0) {
      const k = Math.min(1, run.t / RUN_DELAY), ease = k * k * (3 - 2 * k);
      const sx = run.sx[i] ?? tower.x, sy = run.sy[i] ?? tower.y;
      const nx = sx + (tx - sx) * ease, ny = sy + (ty - sy) * ease;
      if (Math.abs(nx - d.x) + Math.abs(ny - d.y) > 0.01) d.angle = Math.atan2(ny - d.y, nx - d.x);
      d.x = nx; d.y = ny;
    } else {
      d.x = tx; d.y = ty; d.angle = p.angle;
    }
    d.cd = Math.max(d.cd, 0.1);
  }
}

function bayUpdate(sim, tower, atk, dt) {
  const dl = dronesOf(tower);
  if (!dl || !dl.length) return;
  for (let i = 0; i < dl.length; i++) {
    const d = dl[i];
    if (d.kind !== atk.look) { d.kind = atk.look; d.visual = atk.look; }
    if (d.color !== atk.droneColor) d.color = atk.droneColor;
  }
  const run = tower.data._field_run;
  if (run) { runUpdate(sim, tower, dl, run); return; }
  if (atk.tow) towUpdate(sim, tower, atk, dl, dt);
}

const bombingRun = {
  id: 'bombingrun',
  name: '地毯式轰炸',
  icon: 'bombingrun',
  cooldown: 45,
  duration: 2.5,
  desc: '轰炸编队从传送门沿航道一路扫荡至核心，投下 36 枚重磅炸弹，每枚对 72 范围内最多 40 个敌人造成 40 点爆破伤害（对战舰造成 160 点）。',
  activate(sim, tower) {
    const dl = dronesOf(tower) || [];
    tower.data._field_run = { t: 0, t0: sim.state.time, sx: dl.map((d) => d.x), sy: dl.map((d) => d.y) };
    const lanes = sim.paths.length;
    const per = Math.max(12, Math.round(RUN_BLASTS / lanes));
    const src = { tower, attackKey: 'bombingrun', dtype: 'BLAST' };
    for (let lane = 0; lane < lanes; lane++) {
      const L = sim.pathLength(lane);
      for (let k = 0; k < per; k++) {
        const f = k / (per - 1);
        const p = sim.pathPoint(lane, L * (0.03 + 0.94 * f));
        sim.after(RUN_DELAY + RUN_SWEEP * f + 0.05, (s) => {
          if (s.getTower(tower.id) !== tower) return;
          s.explode(p.x, p.y, { radius: 72, damage: 40, pierce: 40, dtype: 'BLAST', shipDamage: 120 }, src);
        });
      }
    }
    sim.emit({ t: 'abilityFx', id: 'bombingrun', x: tower.x, y: tower.y, r: 160 });
  },
};

export default {
  id: 'drone',
  name: '无人机港',
  hotkey: 's',
  cost: 800,
  radius: 24,
  blurb: '派出无人机在广阔巡逻半径内主动猎杀陨石。',
  desc: '部署 2 架搭载动能机炮的无人机，在广阔巡逻半径内主动追击陨石。升级前无法击伤精钢陨石与冰冻目标。',
  art: {
    sprite: 'tower_drone', rotates: false, color: '#5eead4', accent: '#ffd23d', shape: 'square', barrels: 0,
    variant(levels) { return levels[0] >= 3 ? 1 : levels[1] >= 3 ? 2 : levels[2] >= 3 ? 3 : 0; },
  },
  base: {
    range: 240,
    detection: false,
    targetModes: ['first', 'last', 'strong', 'close'],
    attacks: {
      main: {
        kind: 'drone', count: 2, droneSpeed: 280, dtype: 'KINETIC', visual: 'gun', droneKind: 'gun', color: '#9ff3e6',
        weapon: {
          kind: 'projectile', cooldown: 0.5, damage: 1, pierce: 2, speed: 950, range: 120, projRadius: 5,
          visual: 'bolt', color: '#b8fff4',
        },
      },
      bay: { kind: 'custom', needsTarget: false, damage: 0, look: 'gun', droneColor: '#9ff3e6', tow: null, update: bayUpdate },
    },
    aura: null,
    income: null,
    abilities: [],
  },
  paths: [
    {
      name: '蜂群编队',
      upgrades: [
        { name: '第三架无人机', cost: 330, desc: '额外增派 1 架无人机。',
          apply(s) { main(s).count += 1; } },
        { name: '速射机炮', cost: 640, desc: '无人机机炮射速提升 33%，飞行速度提升 15%。',
          apply(s) { gun(s).cooldown *= 0.75; main(s).droneSpeed *= 1.15; } },
        { name: '无人机中队', cost: 2400, desc: '部署 5 架发射双联穿刺针的无人机，每枚穿刺针可穿透 3 个陨石。',
          apply(s) {
            const a = main(s), w = gun(s);
            a.count += 2; w.count = (w.count || 1) + 1; w.spread = 0.14; w.pierce += 1; w.visual = 'needle'; w.color = '#d6fffa';
          } },
        { name: '蜂群协议', cost: 9500, desc: '部署 8 架高速无人机，穿刺针伤害提升至 2 点、射速提升 25%，且可击伤冰冻陨石。',
          apply(s) {
            const a = main(s), w = gun(s);
            a.count += 3; a.droneSpeed += 60; w.damage += 1; w.cooldown *= 0.8;
            w.bypass = [...(w.bypass || []), 'FROZEN'];
          } },
        { name: '蜂巢母舰', cost: 32000, desc: '部署 12 架超高速无人机，射速提升 67%，穿刺针造成 4 点伤害并穿透 5 个陨石，巡逻半径 +60。',
          apply(s) {
            const a = main(s), w = gun(s);
            a.count += 4; a.droneSpeed += 80; w.damage += 2; w.pierce += 2; w.cooldown *= 0.6; w.speed += 250;
            w.color = '#ffffff';
            bay(s).droneColor = '#d9fff9';
            s.range += 60;
          } },
      ],
    },
    {
      name: '战术轰炸',
      upgrades: [
        { name: '穿甲弹头', cost: 350, desc: '无人机弹药对战舰额外造成 2 点伤害。',
          apply(s) { const w = gun(s); w.shipDamage = (w.shipDamage || 0) + 2; } },
        { name: '高爆弹药', cost: 700, desc: '对战舰伤害再 +1，且伤害类型转化为爆破（可击伤精钢与冰冻陨石，但无法击伤熔岩陨石与晶洞陨石）。',
          apply(s) { const w = gun(s); w.shipDamage = (w.shipDamage || 0) + 1; w.dtype = 'BLAST'; w.color = '#ffd08a'; main(s).dtype = 'BLAST'; } },
        { name: '轰炸无人机', cost: 2200, desc: '无人机改装为轰炸机，每秒发射一对追踪爆破导弹，每枚直击 2 伤害并在 55 范围内爆炸造成 3 点伤害（最多命中 12 个陨石）。',
          apply(s) {
            const w = gun(s);
            main(s).dtype = 'BLAST';
            w.dtype = 'BLAST'; w.damage = 2; w.pierce = 1; w.count = 2; w.spread = 0.5; w.speed = 520; w.homing = 8; w.cooldown = 1;
            w.range = 150; w.projRadius = 7; w.lifetime = 0.9; w.splashOnExpire = true;
            w.splash = { radius: 55, damage: 3, pierce: 12, dtype: 'BLAST' };
            w.visual = 'missile'; w.color = '#ffb347';
            const b = bay(s); b.look = 'bomber'; b.droneColor = '#ff9f43';
          } },
        { name: '重型轰炸机', cost: 7500, desc: '额外增派 1 架轰炸机，导弹装填加快 11%，爆炸范围扩大并对最多 24 个陨石造成 8 点伤害（对战舰 20 点）。',
          apply(s) {
            const a = main(s), w = gun(s), sp = w.splash;
            a.count += 1; sp.damage += 5; sp.radius += 15; sp.pierce += 12; sp.shipDamage = (sp.shipDamage || 0) + 12;
            w.cooldown *= 0.9; w.projRadius = 9;
          } },
        { name: '打击联队', cost: 47000, desc: '再增派 1 架轰炸机，飞行更快且射速提升 33%，每次发射 3 枚导弹对最多 40 个陨石造成 17 点伤害（对战舰 85 点）。解锁技能“地毯式轰炸”。',
          apply(s) {
            const a = main(s), w = gun(s), sp = w.splash;
            a.count += 1; a.droneSpeed += 80; w.count = 3; w.spread = 0.7; w.cooldown *= 0.75;
            sp.damage += 9; sp.radius += 20; sp.pierce += 16; sp.shipDamage = (sp.shipDamage || 0) + 56;
            w.color = '#ff7a3d';
            bay(s).droneColor = '#ff7a3d';
            s.abilities.push(bombingRun);
          } },
      ],
    },
    {
      name: '牵引拦截',
      upgrades: [
        { name: '加力燃烧室', cost: 320, desc: '无人机飞行速度提升 35%，巡逻半径 +50，射速提升 15%。',
          apply(s) { main(s).droneSpeed *= 1.35; s.range += 50; gun(s).cooldown *= 0.87; } },
        { name: '侦察无人机', cost: 640, desc: '获得反隐侦测能力，无人机可锁定幽灵隐形陨石，巡逻半径 +30。',
          apply(s) { s.detection = true; s.range += 30; } },
        { name: '牵引无人机', cost: 1700, desc: '牵引光束可将极光陨石及以下目标沿航道向后拖拽最多 160 单位；机炮伤害提升至 3 点、穿透 3 个陨石、射速提升 25%。',
          apply(s) {
            const w = gun(s); w.damage += 2; w.pierce += 1; w.cooldown *= 0.8;
            const b = bay(s);
            b.look = 'tractor'; b.droneColor = '#7dffb0';
            b.tow = { speed: 220, cap: 160, maxMass: 50, ships: false, shipSpeed: 0, shipCap: 0, shipSlow: 1, titanSlow: 1 };
          } },
        { name: '重型牵引机', cost: 9900, desc: '额外增派 2 架无人机，机炮伤害提升至 6 点，牵引光束可将任意陨石向后拖拽 240 单位，并将战舰（风暴泰坦除外）减速至 60% 同时向后拖回 150 单位。',
          apply(s) {
            const a = main(s), w = gun(s), t = bay(s).tow;
            a.count += 2; w.damage += 3;
            t.speed = 280; t.cap = 240; t.maxMass = Infinity; t.ships = true; t.shipSpeed = 45; t.shipCap = 150; t.shipSlow = 0.6; t.titanSlow = 1;
          } },
        { name: '引力拖船', cost: 32000, desc: '机炮伤害提升至 10 点、穿透 5 个陨石且射速翻至 3 倍，可将战舰减速至 40% 并沿航道向后拖回最多 600 单位，同时使风暴泰坦减速 30%。',
          apply(s) {
            const a = main(s), w = gun(s), t = bay(s).tow;
            w.damage += 4; w.pierce += 2; w.cooldown /= 3;
            t.shipSpeed = 120; t.shipCap = 600; t.shipSlow = 0.4; t.titanSlow = 0.7;
            bay(s).droneColor = '#b6ffd0';
          } },
      ],
    },
  ],
};