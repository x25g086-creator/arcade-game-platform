// Missile Pod: BLAST splash. Pure data.

const main = (s) => s.attacks.main;

const carpetBarrage = {
  id: 'carpet',
  name: '地毯式轰炸',
  icon: 'carpet',
  cooldown: 55,
  duration: 2,
  desc: '40 次重型爆破从核心沿航道向外横扫，每次对 75 范围内最多 40 个敌人造成 20 点爆破伤害（对战舰造成 80 点）。',
  activate(sim, tower) {
    const lanes = sim.paths.length;
    const per = Math.max(8, Math.round(40 / lanes));
    const src = { tower, attackKey: 'carpet', dtype: 'BLAST' };
    for (let lane = 0; lane < lanes; lane++) {
      const L = sim.pathLength(lane);
      for (let k = 0; k < per; k++) {
        const d = L * (0.97 - (0.85 * k) / (per - 1));
        const p = sim.pathPoint(lane, d);
        sim.after(k * 0.045, (s) => {
          if (s.getTower(tower.id) !== tower) return;
          s.explode(p.x, p.y, { radius: 75, damage: 20, pierce: 40, dtype: 'BLAST', shipDamage: 60, visual: 'carpet' }, src);
        });
      }
    }
  },
};

export default {
  id: 'missile',
  name: '导弹发射井',
  hotkey: 'r',
  cost: 460,
  radius: 24,
  blurb: '发射命中后产生范围爆炸的爆破导弹。',
  desc: '发射爆破导弹炸碎成群陨石。无法伤害熔岩陨石与晶洞陨石。',
  art: {
    sprite: 'tower_missile', rotates: true, color: '#ff9f43', accent: '#e8f6ff', shape: 'square', barrels: 2,
    variant(levels) { return levels[0] >= 3 ? 1 : levels[1] >= 3 ? 2 : levels[2] >= 3 ? 3 : 0; },
  },
  base: {
    range: 170,
    detection: false,
    targetModes: ['first', 'last', 'strong', 'close'],
    attacks: {
      main: {
        kind: 'projectile', cooldown: 1.25, damage: 0, pierce: 1, dtype: 'BLAST',
        speed: 620, projRadius: 8, lifetime: 0.55, splashOnExpire: true,
        splash: { radius: 42, damage: 1, pierce: 14 },
        visual: 'missile', color: '#ff9f43',
      },
    },
    aura: null,
    income: null,
    abilities: [],
  },
  paths: [
    {
      name: '重型弹头',
      upgrades: [
        { name: '广域爆破', cost: 220, desc: '爆炸溅射范围扩大 33%。',
          apply(s) { main(s).splash.radius += 14; } },
        { name: '高密度装药', cost: 480, desc: '爆炸伤害提升至 2 点，最多可命中 22 个陨石。',
          apply(s) { const sp = main(s).splash; sp.damage += 1; sp.pierce += 8; } },
        { name: '攻城弹头', cost: 1300, desc: '射程 +20，射速提升 25%，在更大范围内造成 4 点伤害并眩晕陨石 0.35 秒。',
          apply(s) {
            const a = main(s), sp = a.splash;
            a.cooldown *= 0.8; sp.damage += 2; sp.radius += 20; sp.onHit = { ...(sp.onHit || {}), stun: { t: 0.35, shipT: 0 } };
            s.range += 20; a.visual = 'warhead';
          } },
        { name: '温压弹头', cost: 4500, desc: '射速提升 50%，超大爆炸半径内对最多 42 个陨石造成 10 点伤害（对战舰造成 20 点）。',
          apply(s) {
            const a = main(s), sp = a.splash;
            a.cooldown /= 1.5; sp.damage += 6; sp.radius += 24; sp.pierce += 20; sp.shipDamage = (sp.shipDamage || 0) + 10;
            sp.visual = 'thermobaric'; a.color = '#ff6b3d';
          } },
        { name: '新星核弹头', cost: 18500, desc: '射速再提升 25%，巨型爆破对最多 102 个目标造成 40 点伤害（对战舰 90 点），并眩晕陨石 1 秒、战舰 0.4 秒。',
          apply(s) {
            const a = main(s), sp = a.splash;
            sp.damage += 30; sp.radius += 60; sp.pierce += 60; sp.shipDamage = (sp.shipDamage || 0) + 40;
            sp.onHit = { ...(sp.onHit || {}), stun: { t: 1, shipT: 0.4 } };
            sp.visual = 'nova'; a.cooldown *= 0.8; a.visual = 'nova'; a.color = '#fff3b0'; a.projRadius = 11;
          } },
      ],
    },
    {
      name: '集束分裂',
      upgrades: [
        { name: '快速装填', cost: 200, desc: '装填速度提升 30%。',
          apply(s) { main(s).cooldown /= 1.3; } },
        { name: '子母炸弹', cost: 600, desc: '每枚导弹引爆时会散射 3 枚独立爆炸的小型子炸弹。',
          apply(s) {
            const a = main(s);
            a.split = {
              count: 3,
              attack: {
                kind: 'projectile', damage: 0, pierce: 1, speed: 260, lifetime: 0.28, projRadius: 6,
                splash: { radius: 26, damage: 1, pierce: 6 }, splashOnExpire: true, visual: 'bomblet', color: '#ffd23d',
              },
            };
            a.splitOn = 'both';
          } },
        { name: '集束蜂群', cost: 1800, desc: '散射的子炸弹增至 8 枚，且每枚伤害提升至 2 点。',
          apply(s) { const sp = main(s).split; sp.count = 8; sp.attack.splash.damage += 1; } },
        { name: '饱和发射巢', cost: 4200, desc: '每次齐射发射 3 枚制导集束导弹，且射速提升 40%。',
          apply(s) { const a = main(s); a.count = 3; a.spread = 0.45; a.cooldown /= 1.4; a.homing = Math.max(a.homing || 0, 4); a.lifetime *= 1.4; a.visual = 'cluster'; } },
        { name: '地毯式弹幕', cost: 24000, desc: '每次齐射 5 枚导弹且射速再快 40%，每枚含 12 颗子炸弹，所有爆炸伤害 +2。解锁技能“地毯式轰炸”。',
          apply(s) {
            const a = main(s);
            a.cooldown /= 1.4; a.count = 5; a.spread = 0.8; a.split.count = 12; a.split.attack.splash.damage += 2; a.splash.damage += 2;
            a.color = '#ffd23d';
            s.abilities.push(carpetBarrage);
          } },
      ],
    },
    {
      name: '猎杀追踪',
      upgrades: [
        { name: '追踪导引头', cost: 220, desc: '射程 +15，导弹获得自动追踪目标的能力。',
          apply(s) { const a = main(s); a.homing = 5; a.lifetime *= 1.6; s.range += 15; } },
        { name: '目标指示器', cost: 400, desc: '获得反隐侦测能力（可锁定幽灵隐形陨石），爆炸伤害 +1。',
          apply(s) { s.detection = true; main(s).splash.damage += 1; } },
        { name: '破舰导弹', cost: 1500, desc: '导弹直接命中目标造成 2 点伤害，对战舰额外造成 30 点伤害。',
          apply(s) { const a = main(s); a.damage += 2; a.shipDamage = (a.shipDamage || 0) + 30; a.speed += 150; a.visual = 'seeker'; } },
        { name: '舰体撕裂者', cost: 7000, desc: '导弹对战舰额外造成 100 点伤害、眩晕战舰 0.4 秒，且装填速度提升 33%。',
          apply(s) {
            const a = main(s);
            a.shipDamage = (a.shipDamage || 0) + 70; a.onHit = { ...(a.onHit || {}), stun: { t: 0, shipT: 0.4 } };
            a.cooldown *= 0.75; a.speed += 250; a.color = '#ff5d73';
          } },
        { name: '泰坦毁灭者', cost: 40000, desc: '双联重型追踪导弹每发直击造成 20 点伤害（对战舰 500 点，对风暴泰坦 1,000 点），并眩晕战舰 1 秒。',
          apply(s) {
            const a = main(s);
            a.count = Math.max(2, a.count || 1); a.spread = Math.max(a.spread || 0, 0.3);
            a.damage += 18; a.shipDamage = (a.shipDamage || 0) + 380;
            a.bonus = { ...(a.bonus || {}), titan: 500 };
            a.onHit = { ...(a.onHit || {}), stun: { t: 0, shipT: 1 } };
            a.homing = 9; a.visual = 'titanbreaker'; a.color = '#ff2e63'; a.projRadius = 11;
          } },
      ],
    },
  ],
};