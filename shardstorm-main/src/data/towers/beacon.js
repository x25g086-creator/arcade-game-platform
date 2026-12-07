// Command Beacon: support aura, no attack of its own. Pure data.

const aura = (s) => s.aura;
const grow = (s, r) => { s.aura.radius += r; };
const atLeast = (s, key, v) => { if (!(s.aura[key] >= v)) s.aura[key] = v; };
function addBypass(s, list) {
  const b = s.aura.bypass || (s.aura.bypass = []);
  for (const x of list) if (b.indexOf(x) < 0) b.push(x);
}

function radarUpdate(sim, t, a) {
  const au = t.stats.aura;
  if (!au) return;
  if ((sim.state.tick + t.id) % 12 !== 0 || !sim.state.enemies.length) return;
  const d = t.data;
  const list = sim.enemiesInRange(t.x, t.y, au.radius);
  let n = 0;
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    if (e.phantom && (a.ships || !e.ship)) { e.phantom = false; n++; }
  }
  if (n > 0 && sim.state.time - (d._radPing ?? -99) >= 1.5) {
    d._radPing = sim.state.time;
    sim.emit({ t: 'pulse', tower: t.id, type: 'beacon', x: t.x, y: t.y, r: au.radius, color: '#7dfcff', visual: 'radar' });
  }
}

function addRadar(s, ships) {
  if (!s.attacks.radar) s.attacks.radar = { kind: 'custom', needsTarget: false, dtype: 'SUPPORT', cooldown: 1, ships: false, update: radarUpdate };
  if (ships) s.attacks.radar.ships = true;
}

const warCouncil = {
  id: 'warcouncil',
  name: '战争议会',
  icon: 'warcouncil',
  cooldown: 60,
  duration: 10,
  desc: '信标光环内的所有防御塔攻击速度翻倍，持续 10 秒。',
  activate(sim, tower) {
    const r = tower.stats.aura ? tower.stats.aura.radius : 225;
    for (const t of sim.towersNear(tower.x, tower.y, r)) {
      if (t === tower || t.type === 'rig' || t.type === 'beacon') continue;
      sim.addTempBuff(t, { rateMult: 2 }, 10);
    }
    sim.emit({ t: 'abilityFx', id: 'warcouncil', x: tower.x, y: tower.y, r });
  },
};

export default {
  id: 'beacon',
  name: '指挥信标',
  hotkey: 'h',
  cost: 900,
  radius: 22,
  blurb: '光环范围内的防御塔射程更远、攻速更快。',
  desc: '中心位于 165 单位光环内的防御塔获得 10% 射程与 20% 攻击速度加成。多个信标的同类增益不叠加，每座塔仅取最高值。',
  art: {
    sprite: 'tower_beacon', rotates: false, color: '#3b82f6', accent: '#7dd3fc', shape: 'circle', barrels: 0,
    variant(levels) { return levels[0] >= 3 ? 1 : levels[1] >= 3 ? 2 : levels[2] >= 3 ? 3 : 0; },
  },
  base: {
    range: null,
    detection: false,
    targetModes: ['first', 'last', 'strong', 'close'],
    attacks: {},
    aura: {
      radius: 165, rangeMult: 1.1, rateMult: 1.2, pierceAdd: 0, damageAdd: 0, shipDamageAdd: 0,
      detection: false, bypass: [], discount: 0, excludeTypes: ['rig', 'beacon'],
    },
    income: null,
    abilities: [],
  },
  paths: [
    {
      name: '雷达侦测',
      upgrades: [
        { name: '远程扫描', cost: 360, desc: '光环内的防御塔获得 20% 射程加成。',
          apply(s) { atLeast(s, 'rangeMult', 1.2); } },
        { name: '传感网络', cost: 720, desc: '光环内的防御塔获得反隐侦测能力，可以锁定幽灵隐形陨石。',
          apply(s) { aura(s).detection = true; } },
        { name: '相位雷达', cost: 1800, desc: '雷达脉冲永久剥离 230 范围内陨石的隐形状态（让全图防御塔都能攻击），且光环内防御塔射程提升 25%。',
          apply(s) { grow(s, 65); atLeast(s, 'rangeMult', 1.25); addRadar(s, false); } },
        { name: '目标指示器', cost: 10000, desc: '光环扩大至 260 单位，范围内防御塔获得 25% 射程加成，且每次命中对战舰额外造成 1 点伤害。',
          apply(s) { grow(s, 30); atLeast(s, 'rangeMult', 1.25); atLeast(s, 'shipDamageAdd', 1); } },
        { name: '全知阵列', cost: 44000, desc: '380 单位超大光环为范围内防御塔提供 40% 射程与 +5 对战舰伤害，并永久剥离一切目标（含幽灵隐形舰）的隐形。',
          apply(s) { grow(s, 120); atLeast(s, 'rangeMult', 1.4); atLeast(s, 'shipDamageAdd', 5); aura(s).detection = true; addRadar(s, true); } },
      ],
    },
    {
      name: '超频增幅',
      upgrades: [
        { name: '武器超频', cost: 400, desc: '光环内的防御塔攻击速度提升 30%。',
          apply(s) { atLeast(s, 'rateMult', 1.3); } },
        { name: '冷却循环', cost: 900, desc: '光环内的防御塔攻击速度提升 40%。',
          apply(s) { atLeast(s, 'rateMult', 1.4); } },
        { name: '谐波驱动', cost: 2800, desc: '光环扩大至 180 单位，范围内防御塔攻速提升 45%，且弹药穿透上限 +1（激光束、闪电链与未升至破舰者的磁轨炮除外）。',
          apply(s) { grow(s, 15); atLeast(s, 'rateMult', 1.45); atLeast(s, 'pierceAdd', 1); } },
        { name: '战斗协议', cost: 16500, desc: '光环内防御塔攻速提升 50%，穿透上限 +2，且每次命中伤害 +1（持续类伤害提升 20%）。',
          apply(s) { atLeast(s, 'rateMult', 1.5); atLeast(s, 'pierceAdd', 2); atLeast(s, 'damageAdd', 1); } },
        { name: '战争议会', cost: 50000, desc: '200 单位光环内防御塔攻速提升 65%、穿透 +3、伤害 +2（持续伤害 +40%）；解锁技能“战争议会”，使范围内防御塔攻速翻倍 10 秒。',
          apply(s) {
            grow(s, 20); atLeast(s, 'rateMult', 1.65); atLeast(s, 'pierceAdd', 3); atLeast(s, 'damageAdd', 2);
            s.abilities.push(warCouncil);
          } },
      ],
    },
    {
      name: '后勤补给',
      upgrades: [
        { name: '补给站', cost: 360, desc: '光环内建造或升级防御塔费用降低 5%（采矿钻机、信标与指挥官除外）。',
          apply(s) { atLeast(s, 'discount', 0.05); } },
        { name: '批量采购', cost: 720, desc: '光环内建造或升级防御塔费用降低 10%。',
          apply(s) { atLeast(s, 'discount', 0.1); } },
        { name: '物流枢纽', cost: 2400, desc: '光环扩大至 185 单位，范围内建造或升级防御塔费用降低 15%。',
          apply(s) { grow(s, 20); atLeast(s, 'discount', 0.15); } },
        { name: '特种军火库', cost: 8000, desc: '特殊配发弹药使 200 单位光环内的所有防御塔都能击伤精钢陨石与熔岩陨石。',
          apply(s) { grow(s, 15); addBypass(s, ['iron', 'magma']); } },
        { name: '指挥中枢', cost: 45000, desc: '260 单位光环内防御塔无视一切陨石免疫属性并可击伤冰冻目标，额外获得 10% 射程、20% 攻速、+1 穿透与 +1 伤害（持续伤害 +20%）。',
          apply(s) {
            grow(s, 60);
            addBypass(s, ['iron', 'magma', 'comet', 'prism', 'geode', 'FROZEN']);
            const a = aura(s);
            a.rangeMult += 0.1; a.rateMult += 0.2; a.pierceAdd += 1; a.damageAdd += 1;
            atLeast(s, 'discount', 0.15);
          } },
      ],
    },
  ],
};