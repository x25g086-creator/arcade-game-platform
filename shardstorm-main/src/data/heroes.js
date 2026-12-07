// Commander (hero) definitions (docs/DESIGN.md section 6). Pure data plus ability code that only
// talks to the Sim helper API (no DOM, no Math.random, no clocks).

const main = (s) => s.attacks.main;

function num(n) {
  const neg = n < 0;
  let s = String(Math.abs(n));
  const dot = s.indexOf('.');
  let int = dot >= 0 ? s.slice(0, dot) : s;
  const frac = dot >= 0 ? s.slice(dot) : '';
  let out = '';
  while (int.length > 3) { out = ',' + int.slice(-3) + out; int = int.slice(0, -3); }
  s = int + out + frac;
  return neg ? '-' + s : s;
}

// ---------------------------------------------------------------- shared ability helpers

function onScreen(e) {
  return e.x > -e.radius * 0.5 && e.x < 1500 + e.radius * 0.5 && e.y > -e.radius * 0.5 && e.y < 1000 + e.radius * 0.5;
}

function strength(e) {
  return (e.titan !== null ? 1e13 : 0) + (e.ship ? 1e12 : 0) + e.hp + (e.childMass || 0) + (e.titan !== null ? e.titan.shield : 0);
}

function canSee(e, tower) {
  return !e.phantom || e.exposedT > 0 || !!tower.stats.detection;
}

function immuneTo(e, dtype, bypass) {
  const imm = e.def.immune;
  if (!imm.length || imm.indexOf(dtype) < 0) return false;
  return !(bypass && (bypass.indexOf(dtype) >= 0 || bypass.indexOf(e.type) >= 0));
}

function strongest(sim, tower, opts = {}) {
  const list = opts.r ? sim.enemiesInRange(tower.x, tower.y, opts.r) : sim.state.enemies;
  let best = null, bestS = -Infinity;
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    if (e.dead || !onScreen(e) || !canSee(e, tower)) continue;
    if (opts.shipsOnly && !e.ship) continue;
    if (opts.dtype && immuneTo(e, opts.dtype, opts.bypass)) continue;
    const s = strength(e);
    if (s > bestS) { bestS = s; best = e; }
  }
  return best;
}

function strongestN(sim, tower, r, n, dtype, bypass) {
  const out = [];
  for (const e of sim.enemiesInRange(tower.x, tower.y, r)) {
    if (e.dead || !onScreen(e) || !canSee(e, tower)) continue;
    if (dtype && immuneTo(e, dtype, bypass)) continue;
    out.push(e);
  }
  out.sort((a, b) => strength(b) - strength(a) || a.id - b.id);
  if (out.length > n) out.length = n;
  return out;
}

// ---------------------------------------------------------------- Captain Vega

function overchargeAbility(id, name, radius, rate, dur, cooldown) {
  const pct = Math.round((rate - 1) * 100);
  return {
    id, name, icon: '\u00bb', cooldown, duration: dur,
    desc: `维加及周围 ${radius} 范围内的所有防御塔攻速提升 ${pct}%，持续 ${dur} 秒。`,
    activate(sim, tower) {
      for (const t of sim.towersNear(tower.x, tower.y, radius)) sim.addTempBuff(t, { rateMult: rate }, dur);
      sim.emit({ t: 'abilityFx', id, x: tower.x, y: tower.y, r: radius });
      sim.emit({ t: 'pulse', tower: tower.id, type: tower.type, x: tower.x, y: tower.y, r: radius, dtype: 'ENERGY', color: '#7ff5e0' });
    },
  };
}

function orbitalAbility(id, name, strikes, dmg, shipDmg, radius, cooldown) {
  const BLAST_PIERCE = 30;
  return {
    id, name, icon: '\u2726', cooldown, duration: 0.3 + strikes * 0.12,
    desc: `召唤 ${strikes} 道虚空轨道打击轰击场上最强战舰（无战舰时打击最强陨石），每次打击对 ${radius} 范围内最多 ${BLAST_PIERCE} 个敌人造成 ${num(dmg)} 点伤害（对战舰造成 ${num(shipDmg)} 点）。`,
    activate(sim, tower) {
      const src = { tower, attackKey: id, dtype: 'VOID' };
      const blast = { radius, damage: dmg, shipDamage: shipDmg - dmg, pierce: BLAST_PIERCE, dtype: 'VOID', visual: 'orbital' };
      for (let k = 0; k < strikes; k++) {
        sim.after(0.3 + k * 0.12, (s) => {
          if (s.getTower(tower.id) !== tower) return;
          const e = strongest(s, tower);
          if (!e) return;
          const x = e.x, y = e.y;
          s.emit({ t: 'shot', tower: tower.id, type: tower.type, x: x + 70, y: -40, x2: x, y2: y, angle: Math.atan2(y + 40, -70), visual: 'rail', dtype: 'VOID', attack: id });
          s.explode(x, y, blast, src);
        });
      }
      sim.emit({ t: 'abilityFx', id, x: tower.x, y: tower.y, r: 120 });
    },
  };
}

const OVERCHARGE = overchargeAbility('overcharge', '武器超载', 220, 1.5, 8, 45);
const OVERCHARGE_2 = overchargeAbility('overcharge2', '武器超载 II', 260, 1.75, 10, 40);
const ORBITAL = orbitalAbility('orbital', '轨道齐射', 8, 8, 100, 60, 50);
const ORBITAL_2 = orbitalAbility('orbital2', '轨道齐射 II', 12, 20, 320, 80, 45);

// ---------------------------------------------------------------- Nova

function empAbility(id, name, radius, stunT, shipStun, shipSlow, slowT, cooldown) {
  const slowPct = Math.round((1 - shipSlow) * 100);
  return {
    id, name, icon: '\u25ce', cooldown, duration: stunT,
    desc: shipStun > 0
      ? `眩晕 ${radius} 范围内的陨石 ${stunT} 秒，眩晕战舰 ${shipStun} 秒并使其减速 ${slowPct}%，持续 ${slowT} 秒（风暴泰坦效果减半）。`
      : `眩晕 ${radius} 范围内的陨石 ${stunT} 秒，并使战舰减速 ${slowPct}%，持续 ${slowT} 秒（风暴泰坦效果减半）。`,
    activate(sim, tower) {
      const fx = { stun: { t: stunT, shipT: shipStun }, slow: { mult: 1, shipMult: shipSlow, t: slowT } };
      const src = { tower, attackKey: id, dtype: 'ENERGY' };
      const hit = sim.enemiesInRange(tower.x, tower.y, radius);
      for (const e of hit) sim.applyEffects(e, fx, src);
      const step = Math.max(1, Math.floor(hit.length / 6));
      for (let i = 0, n = 0; i < hit.length && n < 6; i += step, n++) {
        sim.emit({ t: 'zap', points: [[tower.x, tower.y], [hit[i].x, hit[i].y]], tower: tower.id, type: tower.type, dtype: 'ENERGY', color: '#8ff0ff', visual: 'arc' });
      }
      sim.emit({ t: 'pulse', tower: tower.id, type: tower.type, x: tower.x, y: tower.y, r: radius, dtype: 'ENERGY', color: '#8ff0ff' });
      sim.emit({ t: 'abilityFx', id, x: tower.x, y: tower.y, r: radius });
    },
  };
}

function supernovaAbility(id, name, radius, dmg, shipDmg, pierce, cooldown, prism) {
  return {
    id, name, icon: '\u2739', cooldown, duration: 0.5,
    desc: prism
      ? `释放 ${radius} 范围的能量超新星爆发，对最多 ${pierce} 个目标（含棱镜陨石）造成 ${dmg} 点伤害（对战舰造成 ${shipDmg} 点）。`
      : `释放 ${radius} 范围的能量超新星爆发，对最多 ${pierce} 个目标造成 ${dmg} 点伤害（对战舰造成 ${shipDmg} 点）。`,
    activate(sim, tower) {
      const src = { tower, attackKey: id, dtype: 'ENERGY', bypass: prism ? ['prism'] : null };
      sim.explode(tower.x, tower.y, { radius, damage: dmg, shipDamage: shipDmg - dmg, pierce, dtype: 'ENERGY', visual: 'supernova' }, src);
      sim.emit({ t: 'abilityFx', id, x: tower.x, y: tower.y, r: radius });
      sim.emit({ t: 'pulse', tower: tower.id, type: tower.type, x: tower.x, y: tower.y, r: radius * 0.6, dtype: 'ENERGY', color: '#ffffff' });
    },
  };
}

const EMP = empAbility('emp', '电磁脉冲', 240, 2, 0, 0.5, 4, 35);
const EMP_2 = empAbility('emp2', '电磁脉冲 II', 300, 3, 1, 0.4, 5, 30);
const SUPERNOVA = supernovaAbility('supernova', '超新星爆发', 320, 6, 150, 250, 60, false);
const SUPERNOVA_2 = supernovaAbility('supernova2', '超新星爆发 II', 420, 20, 600, 400, 55, true);

// ---------------------------------------------------------------- Brick

function barrageAbility(id, name, rockets, dmg, shipDmg, radius, cooldown) {
  const R = 340, TARGETS = 5;
  return {
    id, name, icon: '\u2042', cooldown, duration: rockets * 0.06,
    desc: `向 ${R} 范围内最强的 ${TARGETS} 个敌人发射 ${rockets} 枚追踪火箭弹，每枚爆炸造成 ${num(dmg)} 点伤害（对战舰造成 ${num(shipDmg)} 点）。`,
    activate(sim, tower) {
      const shot = {
        speed: 520, homing: 7, damage: 0, pierce: 1, dtype: 'BLAST', lifetime: 1.3, projRadius: 7,
        splashOnExpire: true, splash: { radius, damage: dmg, shipDamage: shipDmg - dmg, pierce: 14 },
        visual: 'rocket', color: '#ffb347', attackKey: id, key: id,
      };
      for (let k = 0; k < rockets; k++) {
        sim.after(k * 0.06, (s) => {
          if (s.getTower(tower.id) !== tower) return;
          const targets = strongestN(s, tower, R, TARGETS, 'BLAST', null);
          const tg = targets.length ? targets[k % targets.length] : null;
          const base = tg ? Math.atan2(tg.y - tower.y, tg.x - tower.x) : tower.angle;
          const ang = base + (s.rng() - 0.5) * 1.6;
          const x = tower.x + Math.cos(ang) * tower.radius * 0.6, y = tower.y + Math.sin(ang) * tower.radius * 0.6;
          s.spawnProjectile({ ...shot, x, y, angle: ang, tower, targetId: tg ? tg.id : -1, detection: !!tower.stats.detection });
          if (k % 3 === 0) s.emit({ t: 'shot', tower: tower.id, type: tower.type, x, y, angle: ang, visual: 'missile', dtype: 'BLAST', attack: id });
        });
      }
    },
  };
}

function punchAbility(id, name, dmg, stunT, wave, cooldown) {
  const SPEED = 1300;
  const WAVE_PIERCE = 30;
  return {
    id, name, icon: '\u27a4', cooldown, duration: 1,
    desc: `向场上最强战舰（无战舰时攻击最强陨石）发射火箭重拳，造成 ${num(dmg)} 点伤害并眩晕 ${stunT} 秒（风暴泰坦时间减半）；冲击波对 ${wave.radius} 范围内最多 ${WAVE_PIERCE} 个敌人造成 ${num(wave.damage)} 点伤害（对战舰 ${num(wave.ship)} 点）。`,
    activate(sim, tower) {
      const pick = (s) => strongest(s, tower, { shipsOnly: true }) || strongest(s, tower);
      const tg = pick(sim);
      if (!tg) return;
      const dist = Math.hypot(tg.x - tower.x, tg.y - tower.y);
      const flight = Math.min(1.1, Math.max(0.25, dist / SPEED));
      const ang = Math.atan2(tg.y - tower.y, tg.x - tower.x);
      const fist = sim.spawnProjectile({
        x: tower.x, y: tower.y, angle: ang, tower, speed: Math.max(SPEED, dist / flight), homing: 30,
        damage: 0, pierce: 1e6, dtype: 'BLAST', lifetime: flight + 0.4, projRadius: 4,
        visual: 'rocketfist', color: '#ff8c2a', scale: 2.4, targetId: tg.id, attackKey: id, key: id,
      });
      const fistId = fist ? fist.id : -1;
      sim.emit({ t: 'shot', tower: tower.id, type: tower.type, x: tower.x, y: tower.y, angle: ang, visual: 'missile', dtype: 'BLAST', attack: id });
      const bypass = ['BLAST'];
      sim.after(flight, (s) => {
        if (fist && fist.id === fistId && !fist.dead) fist.dead = true;
        if (s.getTower(tower.id) !== tower) return;
        let e = s.getEnemy(tg.id);
        if (!e || e.dead) e = pick(s);
        if (!e) return;
        const x = e.x, y = e.y;
        const src = { tower, attackKey: id, dtype: 'BLAST', bypass };
        s.damage(e, dmg, 'BLAST', src);
        if (!e.dead) s.applyEffects(e, { stun: { t: stunT, shipT: stunT } }, src);
        s.explode(x, y, { radius: wave.radius, damage: wave.damage, shipDamage: wave.ship - wave.damage, pierce: WAVE_PIERCE, dtype: 'BLAST', visual: 'punch' }, src);
        s.emit({ t: 'abilityFx', id, x, y, r: wave.radius + 40 });
      });
    },
  };
}

const BARRAGE = barrageAbility('rocketbarrage', '火箭弹幕', 16, 2, 12, 45, 40);
const BARRAGE_2 = barrageAbility('rocketbarrage2', '火箭弹幕 II', 28, 5, 40, 55, 35);
const PUNCH = punchAbility('punch', '泰坦重拳', 800, 1, { radius: 90, damage: 4, ship: 40 }, 50);
const PUNCH_2 = punchAbility('punch2', '泰坦重拳 II', 4000, 2, { radius: 130, damage: 10, ship: 100 }, 45);

// ---------------------------------------------------------------- level helpers

function replaceAbility(s, oldId, ab) {
  const i = s.abilities.findIndex((a) => a.id === oldId);
  if (i >= 0) s.abilities[i] = ab; else s.abilities.push(ab);
}
const faster = (a, f) => { a.cooldown *= f; };
const addBypass = (a, ...xs) => { const b = a.bypass ? a.bypass.slice() : []; for (const x of xs) if (b.indexOf(x) < 0) b.push(x); a.bypass = b; };

const upgradeNote = (ab, extra) => `${ab.name}：${ab.desc}` + (extra ? ' ' + extra : '');

function track(rows) {
  if (rows.length !== 19) throw new Error('hero track needs 19 levels, got ' + rows.length);
  return { maxLevel: 20, levels: rows.map((r) => r[1]), levelNotes: rows.map((r) => r[0]) };
}

// ---------------------------------------------------------------- definitions

const vega = {
  id: 'vega',
  name: '维加队长',
  cost: 550,
  radius: 20,
  blurb: '配备反隐侦测的高速脉冲步枪，可超载强化周围防御塔。',
  desc: '配备动能脉冲步枪与内置反隐侦测的战地指挥官，泛用性极强。在 7 级前无法击穿精钢陨石与冰冻目标。',
  art: { sprite: 'hero_vega', rotates: false, color: '#2ec4b6', accent: '#ff8a3d', shape: 'hex', hero: true },
  base: {
    range: 170,
    detection: true,
    targetModes: ['first', 'last', 'strong', 'close'],
    attacks: {
      main: {
        kind: 'projectile', cooldown: 0.42, damage: 1, pierce: 2, dtype: 'KINETIC',
        speed: 1250, projRadius: 6, visual: 'bolt', color: '#7ff5e0',
      },
    },
    aura: null,
    income: null,
    abilities: [],
  },
  paths: [],
  abilities: [
    { level: 3, name: OVERCHARGE.name, desc: OVERCHARGE.desc },
    { level: 10, name: ORBITAL.name, desc: ORBITAL.desc },
    { level: 16, name: OVERCHARGE_2.name, desc: OVERCHARGE_2.desc },
    { level: 20, name: ORBITAL_2.name, desc: ORBITAL_2.desc },
  ],
  hero: track([
    /* 2 */ ['射程 +10。', (s) => { s.range += 10; }],
    /* 3 */ ['解锁技能“武器超载”。子弹穿透上限 +1。', (s) => { main(s).pierce += 1; s.abilities.push(OVERCHARGE); }],
    /* 4 */ ['射击速度提升 15%。', (s) => { faster(main(s), 0.87); }],
    /* 5 */ ['双联步枪：每次射击发射 2 发脉冲弹。', (s) => { const a = main(s); a.count = 2; a.spread = 0.12; }],
    /* 6 */ ['子弹穿透上限 +1，射程 +10。', (s) => { main(s).pierce += 1; s.range += 10; }],
    /* 7 */ ['钨芯穿甲弹：可击穿精钢陨石与冰冻目标。', (s) => { addBypass(main(s), 'iron', 'FROZEN'); }],
    /* 8 */ ['脉冲弹基础伤害 +1。', (s) => { main(s).damage += 1; }],
    /* 9 */ ['射击速度提升 15%。', (s) => { faster(main(s), 0.87); }],
    /* 10 */ ['解锁技能“轨道齐射”。每次射击发射 3 发脉冲弹。', (s) => { const a = main(s); a.count = 3; a.spread = 0.2; s.abilities.push(ORBITAL); }],
    /* 11 */ ['子弹穿透上限 +1，对战舰伤害 +1。', (s) => { const a = main(s); a.pierce += 1; a.shipDamage = (a.shipDamage || 0) + 1; }],
    /* 12 */ ['射程 +15，弹道飞行速度提升。', (s) => { s.range += 15; main(s).speed += 300; }],
    /* 13 */ ['射击速度提升 12%。', (s) => { faster(main(s), 0.89); }],
    /* 14 */ ['子弹穿透上限 +1。', (s) => { main(s).pierce += 1; }],
    /* 15 */ ['统帅步枪：15% 概率暴击造成双倍伤害，射程 +10。', (s) => { const a = main(s); a.crit = { chance: 0.15, mult: 2 }; s.range += 10; a.visual = 'lance'; a.projRadius = 8; }],
    /* 16 */ [upgradeNote(OVERCHARGE_2), (s) => { replaceAbility(s, 'overcharge', OVERCHARGE_2); }],
    /* 17 */ ['子弹穿透上限 +1，对战舰伤害 +1。', (s) => { const a = main(s); a.pierce += 1; a.shipDamage = (a.shipDamage || 0) + 1; }],
    /* 18 */ ['对战舰伤害 +2，弹道飞行速度进一步提升。', (s) => { const a = main(s); a.shipDamage = (a.shipDamage || 0) + 2; a.speed += 300; }],
    /* 19 */ ['射程 +15，暴击率提升至 20%。', (s) => { s.range += 15; main(s).crit = { chance: 0.2, mult: 2 }; }],
    /* 20 */ [upgradeNote(ORBITAL_2, '星火脉冲弹转化为虚空伤害，可击穿所有类型陨石，穿透上限 +1。'), (s) => {
      const a = main(s); a.pierce += 1; a.dtype = 'VOID'; a.visual = 'starlance'; a.color = '#fff3b0'; a.projRadius = 9;
      replaceAbility(s, 'orbital', ORBITAL_2);
    }],
  ]),
};

const nova = {
  id: 'nova',
  name: '诺瓦',
  cost: 700,
  radius: 20,
  blurb: '释放连锁闪电，光环可扩大周围防御塔的射程。',
  desc: '能量掌控者，释放能量电弧在陨石群间跳跃，同时光环能扩大周围防御塔的射程。20 级前电弧无法伤害棱镜陨石。',
  art: { sprite: 'hero_nova', rotates: false, color: '#5ad8ff', accent: '#e8f6ff', shape: 'circle', hero: true },
  base: {
    range: 160,
    detection: false,
    targetModes: ['first', 'last', 'strong', 'close'],
    attacks: {
      main: {
        kind: 'chain', cooldown: 0.75, damage: 1, jumps: 3, jumpRange: 95, falloff: 1, dtype: 'ENERGY',
        visual: 'arc', color: '#8ff0ff',
      },
    },
    aura: { radius: 170, rangeMult: 1.06, excludeTypes: ['rig', 'beacon'] },
    income: null,
    abilities: [],
  },
  paths: [],
  abilities: [
    { level: 3, name: EMP.name, desc: EMP.desc },
    { level: 10, name: SUPERNOVA.name, desc: SUPERNOVA.desc },
    { level: 16, name: EMP_2.name, desc: EMP_2.desc },
    { level: 20, name: SUPERNOVA_2.name, desc: SUPERNOVA_2.desc },
  ],
  hero: track([
    /* 2 */ ['电弧可额外跳跃 1 个目标。', (s) => { main(s).jumps += 1; }],
    /* 3 */ ['解锁技能“电磁脉冲”。光环射程加成提升至 8%。', (s) => { s.aura.rangeMult = 1.08; s.abilities.push(EMP); }],
    /* 4 */ ['电弧释放速度提升 15%。', (s) => { faster(main(s), 0.87); }],
    /* 5 */ ['双生电弧：每次攻击同时释放 2 道电弧。', (s) => { main(s).count = 2; }],
    /* 6 */ ['自身射程 +15，光环半径 +20。', (s) => { s.range += 15; s.aura.radius += 20; }],
    /* 7 */ ['电弧基础伤害 +1。', (s) => { main(s).damage += 1; }],
    /* 8 */ ['电弧额外跳跃 1 个目标，跳跃距离 +15。', (s) => { const a = main(s); a.jumps += 1; a.jumpRange += 15; }],
    /* 9 */ ['电弧攻速提升 15%，光环射程加成提升至 10%。', (s) => { faster(main(s), 0.87); s.aura.rangeMult = 1.1; }],
    /* 10 */ ['解锁技能“超新星爆发”。电弧额外跳跃 1 个目标。', (s) => { main(s).jumps += 1; s.abilities.push(SUPERNOVA); }],
    /* 11 */ ['电弧对战舰伤害 +3。', (s) => { const a = main(s); a.shipDamage = (a.shipDamage || 0) + 3; }],
    /* 12 */ ['自身射程 +15，光环半径 +20。', (s) => { s.range += 15; s.aura.radius += 20; }],
    /* 13 */ ['电弧释放速度提升 15%。', (s) => { faster(main(s), 0.87); }],
    /* 14 */ ['电弧可额外跳跃 1 个目标。', (s) => { main(s).jumps += 1; }],
    /* 15 */ ['离子风暴：每次攻击释放 3 道电弧并使陨石减速 25% 持续 1 秒；光环射程加成提升至 13%。', (s) => {
      const a = main(s); a.count = 3; a.onHit = { ...(a.onHit || {}), slow: { mult: 0.75, t: 1 } }; a.color = '#c9f7ff'; s.aura.rangeMult = 1.13;
    }],
    /* 16 */ [upgradeNote(EMP_2), (s) => { replaceAbility(s, 'emp', EMP_2); }],
    /* 17 */ ['电弧对战舰伤害 +4。', (s) => { const a = main(s); a.shipDamage = (a.shipDamage || 0) + 4; }],
    /* 18 */ ['电弧攻速提升 12%，光环半径扩大 20。', (s) => { faster(main(s), 0.89); s.aura.radius += 20; }],
    /* 19 */ ['电弧跳跃距离 +15，光环射程加成提升至 15%。', (s) => { main(s).jumpRange += 15; s.aura.rangeMult = 1.15; }],
    /* 20 */ [upgradeNote(SUPERNOVA_2, '电弧可击穿棱镜陨石，光环射程加成提升至 18%。'), (s) => {
      const a = main(s); addBypass(a, 'prism'); s.aura.rangeMult = 1.18; a.color = '#ffffff';
      replaceAbility(s, 'supernova', SUPERNOVA_2);
    }],
  ]),
};

const brick = {
  id: 'brick',
  name: '布里克',
  cost: 800,
  radius: 24,
  blurb: '重型机甲，配备重炮可轰碎敌方装甲战舰。',
  desc: '重装攻城机甲，爆破炮弹可重创战舰并溅射周围陨石。无法伤害熔岩陨石与晶洞陨石，默认优先锁定最强敌人。',
  art: { sprite: 'hero_brick', rotates: false, color: '#ff8c2a', accent: '#3a3f4b', shape: 'oct', hero: true },
  base: {
    range: 165,
    detection: false,
    targetModes: ['strong', 'first', 'last', 'close'],
    attacks: {
      main: {
        kind: 'projectile', cooldown: 1.1, damage: 1, pierce: 1, shipDamage: 3, dtype: 'BLAST',
        speed: 720, projRadius: 9, splashOnExpire: true,
        splash: { radius: 42, damage: 1, pierce: 12 },
        visual: 'shell', color: '#ffa94d',
      },
    },
    aura: null,
    income: null,
    abilities: [],
  },
  paths: [],
  abilities: [
    { level: 3, name: BARRAGE.name, desc: BARRAGE.desc },
    { level: 10, name: PUNCH.name, desc: PUNCH.desc },
    { level: 16, name: BARRAGE_2.name, desc: BARRAGE_2.desc },
    { level: 20, name: PUNCH_2.name, desc: PUNCH_2.desc },
  ],
  hero: track([
    /* 2 */ ['爆炸溅射半径 +8。', (s) => { main(s).splash.radius += 8; }],
    /* 3 */ ['解锁技能“火箭弹幕”。炮弹对战舰伤害 +3。', (s) => { main(s).shipDamage += 3; s.abilities.push(BARRAGE); }],
    /* 4 */ ['装填速度提升 15%。', (s) => { faster(main(s), 0.87); }],
    /* 5 */ ['重型炮弹：溅射伤害提升至 2 点且最多命中 14 个陨石，对战舰伤害 +4。', (s) => {
      const a = main(s); a.splash.damage += 1; a.splash.pierce += 2; a.shipDamage += 4; a.projRadius = 10;
    }],
    /* 6 */ ['射程 +15。', (s) => { s.range += 15; }],
    /* 7 */ ['装填速度提升 15%，爆炸溅射半径 +6。', (s) => { const a = main(s); faster(a, 0.87); a.splash.radius += 6; }],
    /* 8 */ ['炮弹对战舰伤害 +6。', (s) => { main(s).shipDamage += 6; }],
    /* 9 */ ['爆炸溅射伤害 +1。', (s) => { main(s).splash.damage += 1; }],
    /* 10 */ ['解锁技能“泰坦重拳”。双管重炮：每次射击发射 2 发炮弹。', (s) => { const a = main(s); a.count = 2; a.spread = 0.16; s.abilities.push(PUNCH); }],
    /* 11 */ ['炮弹对战舰伤害 +6。', (s) => { main(s).shipDamage += 6; }],
    /* 12 */ ['爆炸溅射半径 +8，最多命中 16 个陨石。', (s) => { const sp = main(s).splash; sp.radius += 8; sp.pierce += 2; }],
    /* 13 */ ['装填速度提升 15%。', (s) => { faster(main(s), 0.87); }],
    /* 14 */ ['爆炸溅射伤害 +1，直接命中伤害 +2。', (s) => { const a = main(s); a.splash.damage += 1; a.damage += 2; }],
    /* 15 */ ['攻城光学镜：获得反隐侦测，炮弹可眩晕陨石 0.3 秒、击中幽灵隐形舰，且对战舰伤害 +8。', (s) => {
      const a = main(s); s.detection = true; a.shipDamage += 8; addBypass(a, 'specter');
      a.splash.onHit = { ...(a.splash.onHit || {}), stun: { t: 0.3, shipT: 0 } }; a.visual = 'siegeshell'; a.color = '#ff7a2a';
    }],
    /* 16 */ [upgradeNote(BARRAGE_2), (s) => { replaceAbility(s, 'rocketbarrage', BARRAGE_2); }],
    /* 17 */ ['射程 +15，炮弹飞行速度提升。', (s) => { s.range += 15; main(s).speed += 200; }],
    /* 18 */ ['炮弹对战舰伤害 +7。', (s) => { main(s).shipDamage += 7; }],
    /* 19 */ ['爆炸溅射伤害 +1，溅射半径 +8。', (s) => { const sp = main(s).splash; sp.damage += 1; sp.radius += 8; }],
    /* 20 */ [upgradeNote(PUNCH_2, '炮弹对战舰伤害 +7，并可眩晕战舰 0.2 秒。'), (s) => {
      const a = main(s); a.shipDamage += 7; a.onHit = { ...(a.onHit || {}), stun: { t: 0, shipT: 0.2 } };
      replaceAbility(s, 'punch', PUNCH_2);
    }],
  ]),
};

export const HEROES = { vega, nova, brick };
export const HERO_ORDER = ['vega', 'nova', 'brick'];