// Rail Sniper: global-range hitscan, slow heavy KINETIC slugs. Pure data.

const main = (s) => s.attacks.main;
const addBypass = (a, ...types) => {
  const b = a.bypass ? a.bypass.slice() : [];
  for (const t of types) if (b.indexOf(t) < 0) b.push(t);
  a.bypass = b;
};

const SLUG = '#ffd166';

export default {
  id: 'rail',
  name: '磁轨狙击炮',
  hotkey: 'e',
  cost: 350,
  radius: 22,
  blurb: '全图射程的重型电磁炮，精准狙击任意目标。',
  desc: '拥有全图无限射程的长管磁轨炮，发射高威力重型动能弹丸（射速较慢）。升级前无法击伤精钢陨石与冰冻陨石。',
  art: {
    sprite: 'tower_rail', rotates: true, color: '#2c3a66', accent: '#ffcc33', shape: 'square', barrels: 1,
    variant(levels) { return levels[0] >= 3 ? 1 : levels[1] >= 3 ? 2 : levels[2] >= 3 ? 3 : 0; },
  },
  base: {
    range: Infinity,
    detection: false,
    targetModes: ['first', 'last', 'strong', 'close'],
    attacks: {
      main: { kind: 'hitscan', cooldown: 1.6, damage: 5, pierce: 1, dtype: 'KINETIC', visual: 'rail', color: SLUG },
    },
    aura: null,
    income: null,
    abilities: [],
  },
  paths: [
    {
      name: '重甲贯穿',
      upgrades: [
        { name: '重型弹丸', cost: 250, desc: '弹丸伤害 +4。',
          apply(s) { main(s).damage += 4; } },
        { name: '穿甲弹芯', cost: 380, desc: '穿甲弹丸伤害 +6，并可击伤精钢陨石与冰冻目标。',
          apply(s) { const a = main(s); a.damage += 6; addBypass(a, 'iron', 'FROZEN'); } },
        { name: '破舰者', cost: 1800, desc: '弹丸造成 20 点伤害（对战舰 50 点）并直线穿透 3 个陨石（命中战舰时会停止穿透）。',
          apply(s) {
            const a = main(s);
            a.damage += 5; a.shipDamage = (a.shipDamage || 0) + 30;
            a.line = true; a.pierce = Math.max(a.pierce, 3); a.visual = 'railslug';
          } },
        { name: '攻城磁轨炮', cost: 8600, desc: '弹丸造成 36 点伤害（对战舰 150 点）并直线穿透 5 个陨石（命中战舰停止）。',
          apply(s) {
            const a = main(s);
            a.damage += 16; a.shipDamage = (a.shipDamage || 0) + 84; a.pierce = Math.max(a.pierce, 5);
          } },
        { name: '碎星者', cost: 32000, desc: '弹丸造成 150 点伤害（对战舰 1,300 点），直线穿透 10 个陨石，无视一切动能免疫并引发 60 范围冲击波（对最多 30 个敌人造成 12 点伤害、对战舰 72 点）。',
          apply(s) {
            const a = main(s);
            a.damage += 114; a.shipDamage = (a.shipDamage || 0) + 1036; a.pierce = Math.max(a.pierce, 10);
            addBypass(a, 'KINETIC', 'FROZEN');
            a.splash = { radius: 60, damage: 12, pierce: 30, dtype: 'KINETIC', shipDamage: 60, visual: 'cracker', color: '#ffe08a' };
            a.visual = 'railslug'; a.color = '#fff3b0';
          } },
      ],
    },
    {
      name: '火力压制',
      upgrades: [
        { name: '夜视瞄准镜', cost: 200, desc: '获得反隐侦测能力（可锁定幽灵隐形陨石），且弹丸伤害 +3。',
          apply(s) { s.detection = true; main(s).damage += 3; } },
        { name: '破片弹头', cost: 450, desc: '弹丸伤害 +2，命中后向目标后方溅射 5 枚破片，每枚造成 2 点伤害。',
          apply(s) {
            const a = main(s);
            a.damage += 2;
            a.shrapnel = { count: 5, damage: 2, pierce: 1, spread: 0.9, range: 120, speed: 900, projRadius: 5, visual: 'shrapnel', color: SLUG };
          } },
        { name: '震荡弹头', cost: 1100, desc: '射速提升 25%，弹丸伤害 +10 并眩晕陨石 0.7 秒；破片增至 8 枚，每枚 3 点伤害且穿透 2 个目标。',
          apply(s) {
            const a = main(s);
            a.cooldown *= 0.8; a.damage += 10;
            a.onHit = { ...(a.onHit || {}), stun: { t: 0.7, shipT: 0 } };
            a.shrapnel.count = 8; a.shrapnel.damage += 1; a.shrapnel.pierce = 2; a.visual = 'railshock';
          } },
        { name: '碎裂弹头', cost: 3600, desc: '射速提升 35%，弹丸伤害 +8 并眩晕战舰 0.25 秒，破片伤害增至 6 点，所有命中目标陷入脆化 3 秒（受击额外承受 3 点伤害）。',
          apply(s) {
            const a = main(s);
            a.cooldown /= 1.35; a.damage += 8;
            const st = (a.onHit && a.onHit.stun) || { t: 0 };
            a.onHit = { ...(a.onHit || {}), stun: { t: st.t, shipT: 0.25 }, brittle: { add: 3, mult: 1, t: 3 } };
            a.shrapnel.damage += 3;
            a.shrapnel.onHit = { ...(a.shrapnel.onHit || {}), brittle: { add: 3, mult: 1, t: 3 } };
          } },
        { name: '星际典狱官', cost: 16000, desc: '射速加快 60% 且伤害 +20，12 枚破片造成 11 点伤害并穿透 4 个目标，所有攻击均眩晕陨石 1.2 秒、战舰 0.4 秒，脆化目标额外承受 3 点伤害后再提升 50%。',
          apply(s) {
            const a = main(s);
            a.cooldown /= 1.6; a.damage += 20;
            const br = { add: 3, mult: 1.5, t: 3 };
            a.onHit = { ...(a.onHit || {}), stun: { t: 1.2, shipT: 0.4 }, brittle: br };
            const sh = a.shrapnel;
            sh.count = 12; sh.damage += 5; sh.pierce = 4; sh.spread = 1.6; sh.range = 170;
            sh.onHit = { ...(sh.onHit || {}), stun: { t: 1.2, shipT: 0.4 }, brittle: br };
            a.color = '#9ff4ff';
          } },
      ],
    },
    {
      name: '战术支援',
      upgrades: [
        { name: '快速充能循环', cost: 200, desc: '攻击速度提升 10%，弹丸伤害 +2。',
          apply(s) { const a = main(s); a.cooldown /= 1.1; a.damage += 2; } },
        { name: '双联电容器', cost: 380, desc: '攻击速度再提升 10%，弹丸伤害 +3。',
          apply(s) { const a = main(s); a.cooldown /= 1.1; a.damage += 3; } },
        { name: '半自动磁轨', cost: 1800, desc: '半自动连续射击：攻击速度提升至 3 倍，弹丸伤害 +2。',
          apply(s) { const a = main(s); a.cooldown /= 3; a.damage += 2; a.visual = 'railauto'; } },
        { name: '空投补给', cost: 5000, desc: '射速提升 40% 且伤害 +16，每波结束后空投 2 个补给箱，每个价值 100 信用点（第 50 波后收益衰减）。',
          apply(s) {
            const a = main(s);
            a.cooldown /= 1.4; a.damage += 16;
            s.income = { perWave: 0, vault: null, refinery: null, supply: { drops: 2, value: 100 } };
          } },
        { name: '军需官', cost: 18000, desc: '射速翻倍且伤害 +50，每波空投 5 个价值 150 信用点的补给箱，并使 400 范围内的其他磁轨狙击炮攻速提升 15%（不与信标攻速光环叠加，取最高值）。',
          apply(s) {
            const a = main(s);
            a.cooldown *= 0.5; a.damage += 50; a.color = '#ffe08a';
            s.income = { perWave: 0, vault: null, refinery: null, supply: { drops: 5, value: 150 } };
            s.aura = { radius: 400, rateMult: 1.15, types: ['rail'] };
          } },
      ],
    },
  ],
};