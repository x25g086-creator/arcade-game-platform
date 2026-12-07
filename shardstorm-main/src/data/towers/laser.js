// Laser Array: continuous THERMAL beam that ramps up the longer it holds one target.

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

const RAINBOW = ['#ff4f5e', '#ffa23d', '#ffe14d', '#5dff8a', '#4cc9f0', '#6b8cff', '#c77dff', '#ff6ec7'];
function tintUpdate(sim, tower) {
  const beams = tower.data.beams;
  if (!beams) return;
  for (let i = 0; i < beams.length; i++) beams[i].color = RAINBOW[i % RAINBOW.length];
}

const hitBuf = [];
function lanceUpdate(sim, tower, atk, dt) {
  const beam = tower.stats.attacks.main;
  const beams = tower.data.beams;
  let st = tower.data._beam_lance;
  if (!beams || !beams.length) { if (st) st.acc = 0; return; }
  if (!st) st = tower.data._beam_lance = { acc: 0 };
  st.acc += dt;
  let doTick = false;
  if (st.acc >= beam.tickRate) { st.acc -= beam.tickRate; if (st.acc > beam.tickRate) st.acc = beam.tickRate; doTick = true; }
  const len = atk.lineLength;
  const half = atk.hitWidth;
  const src = srcOf(beam);
  const onHit = beam.onHit ? { onHit: beam.onHit } : undefined;
  const nl = Math.min(beams.length, atk.lines || 1);
  for (let k = 0; k < nl; k++) {
    const b = beams[k];
    const ang = Math.atan2(b.y2 - tower.y, b.x2 - tower.x);
    const ux = Math.cos(ang), uy = Math.sin(ang);
    const x0 = tower.x + ux * tower.radius, y0 = tower.y + uy * tower.radius;
    const x1 = tower.x + ux * len, y1 = tower.y + uy * len;
    if (doTick) {
      const segLen = len - tower.radius;
      const q = sim.enemiesInRange((x0 + x1) / 2, (y0 + y1) / 2, segLen / 2 + half + 24);
      hitBuf.length = 0;
      for (let i = 0; i < q.length; i++) {
        const e = q[i];
        if (e.dead || !hurts(e, beam.dtype, beam.bypass)) continue;
        let held = false;
        for (let j = 0; j < beams.length; j++) if (beams[j].targetId === e.id) { held = true; break; }
        if (held) continue;
        const rx = e.x - x0, ry = e.y - y0;
        const along = rx * ux + ry * uy;
        if (along < -e.radius || along > segLen + e.radius) continue;
        const perp = rx * uy - ry * ux;
        const lim = half + e.radius;
        if (perp > lim || perp < -lim) continue;
        e._la = along;
        hitBuf.push(e);
      }
      if (hitBuf.length > atk.pierce) hitBuf.sort((p1, p2) => p1._la - p2._la);
      const n = Math.min(hitBuf.length, atk.pierce);
      const amount = beam.dps * beam.tickRate * (b.ramp || 1);
      for (let i = 0; i < n; i++) if (!hitBuf[i].dead) sim.damage(hitBuf[i], amount, beam.dtype, src, onHit);
    }
    b.x2 = x1; b.y2 = y1;
  }
}

export default {
  id: 'laser',
  name: '激光阵列',
  hotkey: 'a',
  cost: 1100,
  radius: 22,
  blurb: '持续锁定同一目标时伤害不断攀升的高温光束。',
  desc: '发射持续高温热能光束，锁定同一目标的时间越长伤害越高（最高提升至 2.5 倍）。棱镜陨石免疫热能伤害。',
  art: {
    sprite: 'tower_laser', rotates: true, color: '#ff5a4d', accent: '#e8eef7', shape: 'oct', barrels: 1,
    variant(levels) { return levels[0] >= 3 ? 1 : levels[1] >= 3 ? 2 : levels[2] >= 3 ? 3 : 0; },
  },
  base: {
    range: 165,
    detection: false,
    targetModes: ['first', 'last', 'strong', 'close'],
    attacks: {
      main: {
        kind: 'beam', beams: 1, dps: 5, tickRate: 0.1, ramp: 0.8, rampMax: 2.5, width: 5, dtype: 'THERMAL',
        color: '#ff4f5e', visual: 'laser',
      },
    },
    aura: null,
    income: null,
    abilities: [],
  },
  paths: [
    {
      name: '棱镜分光',
      upgrades: [
        { name: '光束分光器', cost: 480, desc: '分裂为 2 道激光束，可同时锁定不同目标。',
          apply(s) { main(s).beams += 1; } },
        { name: '三联激光', cost: 900, desc: '同时发射 3 道激光束，射程 +15。',
          apply(s) { main(s).beams += 1; s.range += 15; } },
        { name: '棱镜分叉', cost: 3600, desc: '发射 5 道七彩激光束，基础伤害提升至 2.5 倍且每秒伤害频率翻倍。',
          apply(s) {
            const a = main(s);
            a.beams += 2; a.dps *= 2.5; a.width = 5; a.tickRate = 0.05;
            s.attacks.tint = { kind: 'custom', dtype: 'THERMAL', needsTarget: false, damage: 0, update: tintUpdate };
          } },
        { name: '光谱阵列', cost: 9500, desc: '同时发射 6 道激光束，伤害提升至 3.5 倍且蓄能升温速度加快 50%。',
          apply(s) { const a = main(s); a.beams += 1; a.dps *= 3.5; a.ramp *= 1.5; } },
        { name: '彩虹晶格', cost: 48000, desc: '发射 8 道激光束，伤害提升至 7 倍、伤害频率再提升 50%、最高蓄能倍率达 4 倍，射程 +45。',
          apply(s) { const a = main(s); a.beams += 2; a.dps *= 7; a.rampMax += 1.5; a.width = 4; a.tickRate = 1 / 30; s.range += 45; } },
      ],
    },
    {
      name: '聚能灼烧',
      upgrades: [
        { name: '聚焦透镜', cost: 450, desc: '蓄能升温速度加快 60%，最高伤害倍率提升至 3 倍。',
          apply(s) { const a = main(s); a.ramp *= 1.6; a.rampMax += 0.5; } },
        { name: '瞄准光学镜', cost: 880, desc: '获得反隐侦测能力（可锁定幽灵隐形陨石），射程 +25，最高蓄能倍率提升至 4 倍。',
          apply(s) { s.detection = true; s.range += 25; main(s).rampMax += 1; } },
        { name: '灼热聚焦', cost: 5000, desc: '高能聚焦光束基础伤害提升至 2.2 倍，最高蓄能倍率达 5 倍，且对战舰每秒额外造成 30 点伤害。',
          apply(s) {
            const a = main(s);
            a.dps *= 2.2; a.rampMax += 1; a.shipDamage = (a.shipDamage || 0) + 3;
            a.width = 8; a.rampWidth = true; a.color = '#ffc94d'; a.visual = 'focus';
          } },
        { name: '烈阳长矛', cost: 16000, desc: '光束基础伤害翻倍，蓄能速度加快 50%（最高达 8 倍），对战舰每秒额外造成 180 点伤害。',
          apply(s) {
            const a = main(s);
            a.dps *= 2; a.ramp *= 1.5; a.rampMax += 3; a.shipDamage = (a.shipDamage || 0) + 15;
            a.width = 11; a.color = '#ffd76a';
          } },
        { name: '恒星之枪', cost: 75000, desc: '光束基础伤害增至 3 倍，蓄能速度翻倍（最高达 14 倍），对战舰每秒额外造成 1,500 点毁灭性伤害。',
          apply(s) {
            const a = main(s);
            a.dps *= 3; a.ramp *= 2; a.rampMax += 6; a.shipDamage = (a.shipDamage || 0) + 132;
            a.width = 16; a.color = '#fff1b8'; a.visual = 'sunspear';
          } },
      ],
    },
    {
      name: '虚空等离子',
      upgrades: [
        { name: '高温等离子', cost: 480, desc: '激光束伤害提升 35%。',
          apply(s) { main(s).dps *= 1.35; } },
        { name: '等离子灼伤', cost: 1100, desc: '光束移开后，目标仍会持续燃烧 2 秒，每秒受到 8 点热能伤害。',
          apply(s) { const a = main(s); a.onHit = { ...(a.onHit || {}), burn: { dps: 8, t: 2 } }; } },
        { name: '虚空等离子', cost: 2800, desc: '光束转化为虚空伤害（可击伤包括棱镜陨石在内的所有陨石），且基础伤害提升至 4 倍。',
          apply(s) {
            const a = main(s);
            a.dtype = 'VOID'; a.dps *= 4; a.width = 7; a.color = '#b56bff'; a.visual = 'void';
          } },
        { name: '等离子光矛', cost: 8800, desc: '主光束延长为穿透光矛，伤害提升至 2.8 倍并同时灼烧沿途最多 15 个敌人（含幽灵隐形目标）。',
          apply(s) {
            const a = main(s);
            a.dps *= 2.8; a.width = 9; a.rampWidth = true; a.color = '#c77dff'; a.visual = 'lance';
            s.attacks.lance = { kind: 'custom', dtype: 'VOID', needsTarget: false, damage: 0, pierce: 15, lineLength: s.range + 50, hitWidth: 10, update: lanceUpdate };
          } },
        { name: '奇点光矛', cost: 48000, desc: '射出长达 1,100 单位的奇点光矛，伤害提升至 4 倍、蓄能速度翻倍（最高 5 倍），同时灼烧沿途最多 50 个敌人。',
          apply(s) {
            const a = main(s), l = s.attacks.lance;
            a.dps *= 4; a.rampMax = Math.max(5, a.rampMax + 1.5); a.ramp *= 2; a.width = 16;
            a.color = '#d6a6ff'; a.visual = 'singularity';
            l.pierce = 50; l.lineLength = 1100; l.hitWidth = 16;
          } },
      ],
    },
  ],
};