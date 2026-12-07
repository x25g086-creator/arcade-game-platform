// Mining Rig: income tower, no attack. Pure data.

const inc = (s) => s.income;
const ore = (s, n) => { s.income.perWave += n; };

function setVault(s, rate, cap) {
  s.income.vault = { rate, cap };
}

function setRefinery(s, k, radius) {
  s.income.refinery = { k, radius };
  s.range = radius;
  if (!s.attacks.ops) s.attacks.ops = { ...OPS };
}

export const TRADE_HUB_BOOST = 0.1;

function opsUpdate(sim, t, a, dt) {
  const base = t.baseStats && t.baseStats.income;
  const cur = t.stats.income;
  if (!base || !cur) return;
  const d = t.data;

  if (base.hubBoost > 0) {
    let others = 0;
    const towers = sim.state.towers;
    for (let i = 0; i < towers.length; i++) {
      const o = towers[i];
      if (o === t || o.type !== 'rig' || !o.baseStats || !o.baseStats.income) continue;
      const oi = o.baseStats.income;
      others += oi.ownPerWave !== undefined ? oi.ownPerWave : (oi.perWave || 0);
    }
    const bonus = others * base.hubBoost;
    const pw = base.ownPerWave + bonus;
    base.perWave = pw;
    cur.perWave = pw;
    d.hubBonus = bonus;
  }

  if (!base.refinery) return;
  const st = sim.state;
  let sig = st.activeWaves.length * 1e6;
  for (let i = 0; i < st.activeWaves.length; i++) sig += st.activeWaves[i].wave;
  const v = d.vault || 0;
  if (d._refE === undefined || d._refSig !== sig || d._refV !== v) {
    d._refE = t.cashEarned; d._refSig = sig; d._refV = v;
  } else if (t.cashEarned > d._refE) {
    d._refAcc = (d._refAcc || 0) + (t.cashEarned - d._refE);
    d._refE = t.cashEarned;
  }
  d._refT = (d._refT || 0) + dt;
  if (d._refT >= 1.25) {
    d._refT = 0;
    const whole = Math.floor(d._refAcc || 0);
    if (whole >= 1) {
      d._refAcc -= whole;
      sim.emit({ t: 'cash', amount: whole, x: t.x, y: t.y - 16, reason: 'refinery', tower: t.id });
      if (base.refinery.k >= 0.15) sim.emit({ t: 'pulse', tower: t.id, type: 'rig', x: t.x, y: t.y, r: 46, color: '#ffd76a', visual: 'refinery' });
    }
  }
}

const OPS = { kind: 'custom', needsTarget: false, dtype: 'INCOME', cooldown: 1, update: opsUpdate };

export default {
  id: 'rig',
  name: '采矿钻机',
  hotkey: 'g',
  cost: 1000,
  radius: 24,
  blurb: '每波结束时开采信用点，全场最多建造 10 座。',
  desc: '每波结束时产出 80 信用点。第 50 波后矿石价格下跌，钻机收益随之递减。全场最多同时运行 10 座采矿钻机，且不享受任何折扣。',
  art: {
    sprite: 'tower_rig', rotates: false, color: '#f5b82e', accent: '#4aa8ff', shape: 'oct', barrels: 0,
    variant(levels) { return levels[0] >= 3 ? 1 : levels[1] >= 3 ? 2 : levels[2] >= 3 ? 3 : 0; },
  },
  base: {
    range: null,
    detection: false,
    targetModes: ['first', 'last', 'strong', 'close'],
    attacks: {},
    aura: null,
    income: { perWave: 80, vault: null, refinery: null, supply: null },
    abilities: [],
  },
  paths: [
    {
      name: '深层钻探',
      upgrades: [
        { name: '金刚石钻头', cost: 550, desc: '每波额外开采 45 信用点。',
          apply(s) { ore(s, 45); } },
        { name: '矿石破碎机', cost: 1100, desc: '每波额外开采 95 信用点。',
          apply(s) { ore(s, 95); } },
        { name: '深层矿井', cost: 3000, desc: '向岩层深处开辟第二条矿井：每波额外开采 280 信用点。',
          apply(s) { ore(s, 280); } },
        { name: '岩浆钻井', cost: 11000, desc: '钻探直达地幔岩浆层：每波额外开采 1,100 信用点。',
          apply(s) { ore(s, 1100); } },
        { name: '地核开采器', cost: 58000, desc: '直接抽取月球核心能源：每波额外开采 6,400 信用点。',
          apply(s) { ore(s, 6400); } },
      ],
    },
    {
      name: '星际金库',
      upgrades: [
        { name: '保险箱', cost: 600, desc: '将本钻机收益存入金库，每波产生 4% 复利利息（存款上限 1,500），可随时提取。',
          apply(s) { setVault(s, 0.04, 1500); } },
        { name: '复利账本', cost: 1200, desc: '金库每波利率提升至 6%，存储上限提升至 3,000。',
          apply(s) { setVault(s, 0.06, 3000); } },
        { name: '轨道金库', cost: 3200, desc: '金库每波利率提升至 7%、存储上限达 6,000，且每波额外开采 40 信用点。',
          apply(s) { setVault(s, 0.07, 6000); ore(s, 40); } },
        { name: '储备银行', cost: 12000, desc: '金库每波利率提升至 8%、存储上限达 16,000，且每波额外开采 300 信用点。',
          apply(s) { setVault(s, 0.08, 16000); ore(s, 300); } },
        { name: '星际交易所', cost: 55000, desc: '金库每波利率高达 10%（存储上限 40,000），且每波额外开采 2,400 信用点。',
          apply(s) { setVault(s, 0.1, 40000); ore(s, 2400); } },
      ],
    },
    {
      name: '精炼回收',
      upgrades: [
        { name: '矿渣分选机', cost: 500, desc: '150 范围内每击碎 20 层陨石外壳额外获得 1 信用点，每波基础采矿 +15。',
          apply(s) { setRefinery(s, 0.05, 150); ore(s, 15); } },
        { name: '熔炼炉', cost: 1000, desc: '170 范围内每击碎 10 层陨石外壳额外获得 1 信用点，每波基础采矿 +40。',
          apply(s) { setRefinery(s, 0.1, 170); ore(s, 40); } },
        { name: '晶体精炼厂', cost: 3000, desc: '提纯碎裂晶体：200 范围内每击碎 20 层外壳获得 3 信用点，每波基础采矿 +150。',
          apply(s) { setRefinery(s, 0.15, 200); ore(s, 150); } },
        { name: '矿石交易所', cost: 11000, desc: '230 范围内每击碎 5 层陨石外壳获得 1 信用点，每波基础采矿 +800。',
          apply(s) { setRefinery(s, 0.2, 230); ore(s, 800); } },
        { name: '贸易枢纽', cost: 50000, desc: '260 范围内每击碎 4 层陨石外壳获得 1 信用点，每波基础采矿 +4,000，并额外分红所有其他采矿钻机 10% 的矿石收入。',
          apply(s) {
            setRefinery(s, 0.25, 260);
            ore(s, 4000);
            const i = inc(s);
            i.ownPerWave = i.perWave;
            i.hubBoost = TRADE_HUB_BOOST;
          } },
      ],
    },
  ],
};