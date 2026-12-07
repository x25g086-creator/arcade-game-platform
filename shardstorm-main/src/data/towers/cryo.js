// Cryo Emitter: CRYO pulse that freezes meteors around it. Pure data.

const main = (s) => s.attacks.main;
const ICE = '#bff4ff';

function freezeOf(a) {
  if (!a.onHit) a.onHit = {};
  if (!a.onHit.freeze) a.onHit.freeze = { t: 1.3 };
  return a.onHit.freeze;
}
function setHit(a, patch) { a.onHit = { ...(a.onHit || {}), ...patch }; }

const absoluteZero = {
  id: 'absolutezero',
  name: '绝对零度',
  icon: 'absolutezero',
  cooldown: 60,
  duration: 5,
  desc: '冻结全图所有陨石（冰霜彗星与晶洞陨石除外）5 秒并在解冻后保持 60% 移速 2 秒；使战舰减速至 25% 持续 7 秒（风暴泰坦减速至 50% 持续 5 秒），并使所有急冻发射器攻速提升 50% 持续 5 秒。',
  activate(sim, tower) {
    const src = { tower, attackKey: 'absolutezero', dtype: 'CRYO' };
    const fx = { freeze: { t: 5, shipMult: 0.25 }, slow: { mult: 0.6, shipMult: 0.25, t: 7 } };
    const titanFx = { slow: { shipMult: 0.5, titanMult: 0.5, t: 5 } };
    for (const e of sim.enemiesInRange(0, 0, Infinity)) {
      if (e.def.immune.indexOf('CRYO') >= 0) continue;
      sim.applyEffects(e, e.titan ? titanFx : fx, src);
    }
    for (const t of sim.towersNear(tower.x, tower.y, Infinity, ['cryo'])) sim.addTempBuff(t, { rateMult: 1.5 }, 5);
    sim.emit({ t: 'abilityFx', id: 'absolutezero', x: tower.x, y: tower.y, r: 420 });
    for (let lane = 0; lane < sim.paths.length; lane++) {
      const L = sim.pathLength(lane);
      const n = Math.max(6, Math.round(L / 220));
      for (let k = 0; k < n; k++) {
        const p = sim.pathPoint(lane, (L * (k + 0.5)) / n);
        sim.after(k * 0.035, (s) => { if (s.getTower(tower.id) === tower) s.emit({ t: 'freeze', x: p.x, y: p.y, r: 110 }); });
      }
    }
  },
};

export default {
  id: 'cryo',
  name: '急冻发射器',
  hotkey: 't',
  cost: 450,
  radius: 22,
  blurb: '释放寒霜脉冲，将周围陨石原地冻结。',
  desc: '释放寒霜脉冲，对周围最多 20 个陨石造成伤害并将其冻结。冰冻陨石免疫动能攻击；冰霜彗星与晶洞陨石无视低温；战舰仅会被减速（风暴泰坦效果减半）。',
  art: {
    sprite: 'tower_cryo', rotates: false, color: '#5fc8ff', accent: '#e8fbff', shape: 'circle', barrels: 6,
    variant(levels) { return levels[0] >= 3 ? 1 : levels[1] >= 3 ? 2 : levels[2] >= 3 ? 3 : 0; },
  },
  base: {
    range: 100,
    detection: false,
    targetModes: ['first', 'last', 'strong', 'close'],
    attacks: {
      main: {
        kind: 'pulse', cooldown: 2.4, damage: 1, pierce: 20, dtype: 'CRYO',
        onHit: { freeze: { t: 1.3 } }, visual: 'frost', color: ICE,
      },
    },
    aura: null,
    income: null,
    abilities: [],
  },
  paths: [
    {
      name: '深度冻结',
      upgrades: [
        { name: '深层寒流', cost: 200, desc: '冰冻持续时间延长 0.6 秒。',
          apply(s) { const a = main(s); setHit(a, { freeze: { ...freezeOf(a), t: freezeOf(a).t + 0.6 } }); } },
        { name: '广域发射器', cost: 420, desc: '脉冲半径 +25，每次脉冲可额外冻结 15 个陨石。',
          apply(s) { s.range += 25; const a = main(s); if (a.kind === 'pulse') a.pierce += 15; } },
        { name: '永冻寒霜', cost: 1300, desc: '脉冲频率加快 15%，陨石解冻后仍保持 50% 移速 2.5 秒（战舰同样减速至 50%）。',
          apply(s) {
            const a = main(s);
            a.cooldown *= 0.87; a.color = '#9fe3ff';
            const fr = freezeOf(a);
            setHit(a, { freeze: { ...fr, shipMult: 0.5 }, slow: { mult: 0.5, shipMult: 0.5, t: fr.t + 2.5 } });
          } },
        { name: '冰川核心', cost: 4500, desc: '脉冲半径 +30，冰冻延长 0.8 秒，每次可额外冻结 20 个陨石，并将战舰减速至 40%。',
          apply(s) {
            const a = main(s);
            s.range += 30; a.pierce += 20;
            const fr = freezeOf(a);
            const t = fr.t + 0.8;
            setHit(a, { freeze: { ...fr, t, shipMult: 0.4 }, slow: { mult: 0.5, shipMult: 0.4, t: t + 2.5 } });
            a.color = '#86d8ff';
          } },
        { name: '绝对零度', cost: 24000, desc: '射程 +45、攻速 +25%，每次冻结最多 100 个陨石且时间延长 1 秒，解冻后减速至 45% 持续 3 秒，战舰减速至 30%。解锁技能“绝对零度”。',
          apply(s) {
            const a = main(s);
            s.range += 45; a.pierce = Math.max(a.pierce + 35, 100); a.cooldown *= 0.8;
            const fr = freezeOf(a);
            const t = fr.t + 1;
            setHit(a, { freeze: { ...fr, t, shipMult: 0.3 }, slow: { mult: 0.45, shipMult: 0.3, t: t + 3 } });
            a.color = '#e8fbff';
            s.abilities.push(absoluteZero);
          } },
      ],
    },
    {
      name: '脆化碎裂',
      upgrades: [
        { name: '脆化寒霜', cost: 260, desc: '被脉冲命中的目标陷入脆化状态 1.5 秒，每次受击额外承受 1 点伤害。',
          apply(s) { const a = main(s); setHit(a, { brittle: { add: 1, mult: 1, t: 1.5 } }); } },
        { name: '深层裂纹', cost: 500, desc: '脉冲伤害 +1，脆化状态持续时间延长至 3 秒。',
          apply(s) { const a = main(s); a.damage += 1; setHit(a, { brittle: { ...a.onHit.brittle, t: 3 } }); } },
        { name: '碎冰力场', cost: 1400, desc: '160 范围内的防御塔可用动能武器击伤冰冻陨石，且脆化目标每次受击额外承受 2 点伤害。',
          apply(s) {
            const a = main(s);
            setHit(a, { brittle: { ...a.onHit.brittle, add: 2 } });
            s.aura = { radius: 160, bypass: ['FROZEN'], excludeTypes: ['rig', 'beacon'] };
            a.color = '#c9f3ff';
          } },
        { name: '寒冰断裂', cost: 4500, desc: '脉冲伤害 +1，脆化目标每次受击额外承受 2 点伤害后再提升 50%，碎冰力场扩大至 190 单位。',
          apply(s) {
            const a = main(s);
            a.damage += 1;
            setHit(a, { brittle: { ...a.onHit.brittle, add: 2, mult: 1.5 } });
            s.aura.radius = 190;
          } },
        { name: '玻璃风暴', cost: 26000, desc: '脉冲攻速提升 60% 并对最多 100 个陨石额外造成 3 点伤害，每次脉冲爆射 20 枚可切割冰冻目标的动能冰晶（3 伤害、5 穿透），脆化目标额外承受 3 点伤害后翻倍，力场达 230 单位。',
          apply(s) {
            const a = main(s);
            a.cooldown /= 1.6; a.damage += 3; a.pierce = Math.max(a.pierce, 100); a.color = '#f2fdff';
            const br = { ...a.onHit.brittle, add: 3, mult: 2 };
            setHit(a, { brittle: br });
            s.aura.radius = 230;
            s.attacks.glass = {
              kind: 'projectile', radial: true, count: 20, cooldown: a.cooldown, damage: 3, pierce: 5, dtype: 'KINETIC', bypass: ['FROZEN'],
              speed: 560, projRadius: 6, scale: 1.2, lifetime: (s.range + 10) / 560,
              onHit: { brittle: br }, visual: 'shard', color: '#e8fbff',
            };
          } },
      ],
    },
    {
      name: '极寒冰枪',
      upgrades: [
        { name: '寒能聚焦', cost: 230, desc: '脉冲半径 +20，冰冻持续时间延长 0.3 秒。',
          apply(s) { s.range += 20; const a = main(s); setHit(a, { freeze: { ...freezeOf(a), t: freezeOf(a).t + 0.3 } }); } },
        { name: '坚硬严霜', cost: 450, desc: '脉冲伤害 +1，并使战舰减速至 50%。',
          apply(s) { const a = main(s); a.damage += 1; setHit(a, { freeze: { ...freezeOf(a), shipMult: 0.5 } }); } },
        { name: '极寒冰枪', cost: 1400, desc: '射程 +60，改为发射极寒冰枪（攻速提升 3.5 倍）：每发伤害 +2、穿透 6 个陨石、冻结陨石并使战舰减速至 50% 持续 2 秒。',
          apply(s) {
            const a = main(s);
            const fr = freezeOf(a);
            s.range += 60;
            a.kind = 'projectile'; a.cooldown /= 3.5; a.damage += 2; a.pierce = 6;
            a.speed = 820; a.projRadius = 7; a.scale = 1.3; a.visual = 'cryo'; a.color = '#9be7ff';
            setHit(a, { freeze: { t: Math.max(0.8, fr.t - 0.2), shipMult: 0.5 }, slow: { shipMult: 0.5, t: 2 } });
            delete a.radius; delete a.lifetime;
          } },
        { name: '冰川长矛', cost: 6000, desc: '冰枪攻速提升 20%，伤害 +6（对战舰额外 +41），穿透 8 个目标并使战舰减速至 35% 持续 3 秒，同时获得反隐侦测。',
          apply(s) {
            const a = main(s);
            s.detection = true;
            a.cooldown /= 1.2; a.damage += 6; a.pierce = 8; a.shipDamage = (a.shipDamage || 0) + 35; a.speed = 950; a.scale = 1.5;
            setHit(a, { freeze: { ...a.onHit.freeze, shipMult: 0.35 }, slow: { shipMult: 0.35, t: 3 } });
          } },
        { name: '霜冻泰坦', cost: 34000, desc: '重型寒霜矢对最多 4 个目标额外造成 20 点伤害（对战舰 +220），命中后在 70 范围内引发冰爆（对 25 个敌人造成 4 点伤害并冻结 1.5 秒），使战舰减速至 25% 持续 3 秒，且可击伤冰霜彗星与晶洞陨石。',
          apply(s) {
            const a = main(s);
            a.damage += 20; a.shipDamage = (a.shipDamage || 0) + 200; a.pierce = 4; a.projRadius = 10; a.scale = 1.6; a.color = '#dff8ff';
            a.bypass = [...(a.bypass || []), 'CRYO'];
            setHit(a, { freeze: { ...a.onHit.freeze, shipMult: 0.25 }, slow: { shipMult: 0.25, t: 3 } });
            a.splash = { radius: 70, damage: 4, pierce: 25, dtype: 'CRYO', onHit: { freeze: { t: 1.5, shipMult: 0.5 } }, visual: 'frostburst', color: '#dff8ff' };
          } },
      ],
    },
  ],
};