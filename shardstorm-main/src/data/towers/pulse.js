// Pulse Turret: cheap, fast single-target KINETIC bolts. Pure data.

const main = (s) => s.attacks.main;

const hurricane = {
  id: 'hurricane',
  name: '飓风过载',
  icon: 'hurricane',
  cooldown: 50,
  duration: 8,
  desc: '本炮台以及 320 范围内的所有脉冲炮台攻速提升至 3 倍，持续 8 秒。',
  activate(sim, tower) {
    for (const t of sim.towersNear(tower.x, tower.y, 320, ['pulse'])) sim.addTempBuff(t, { rateMult: 3 }, 8);
    sim.emit({ t: 'abilityFx', id: 'hurricane', x: tower.x, y: tower.y, r: 320 });
  },
};

export default {
  id: 'pulse',
  name: '脉冲炮台',
  hotkey: 'q',
  cost: 200,
  radius: 20,
  blurb: '造价低廉、射速迅捷的单体脉冲炮台。',
  desc: '可靠的基础防御炮台，发射可穿透的动能弹矢。升级前无法击伤精钢陨石与冰冻陨石。',
  art: {
    sprite: 'tower_pulse', rotates: true, color: '#4cc9f0', accent: '#f9c74f', shape: 'hex', barrels: 1,
    variant(levels) { return levels[0] >= 3 ? 1 : levels[1] >= 3 ? 2 : levels[2] >= 3 ? 3 : 0; },
  },
  base: {
    range: 150,
    detection: false,
    targetModes: ['first', 'last', 'strong', 'close'],
    attacks: {
      main: {
        kind: 'projectile', cooldown: 0.95, damage: 1, pierce: 2, dtype: 'KINETIC',
        speed: 1100, projRadius: 6, lifetime: 0.3, visual: 'bolt', color: '#8ee6ff',
      },
    },
    aura: null,
    income: null,
    abilities: [],
  },
  paths: [
    {
      name: '穿甲贯通',
      upgrades: [
        { name: '锐利弹矢', cost: 120, desc: '弹矢可额外穿透 1 个陨石。',
          apply(s) { main(s).pierce += 1; } },
        { name: '钨芯弹头', cost: 220, desc: '弹矢额外穿透 2 个陨石，并可击碎冰冻目标。',
          apply(s) { const a = main(s); a.pierce += 2; a.bypass = [...(a.bypass || []), 'FROZEN']; } },
        { name: '长矛弹药', cost: 1100, desc: '射速提升 20%，发射重型长矛弹，造成 2 点伤害并额外穿透 4 个陨石。',
          apply(s) { const a = main(s); a.damage += 1; a.pierce += 4; a.cooldown /= 1.2; a.projRadius = 9; a.speed += 300; a.visual = 'lance'; } },
        { name: '相位驱动器', cost: 2600, desc: '每次齐射 2 发相位光矛且射速加快 25%，每发造成 4 点伤害（对战舰 7 点）并额外穿透 8 个陨石。',
          apply(s) { const a = main(s); a.damage += 2; a.pierce += 8; a.cooldown *= 0.8; a.count = (a.count || 1) + 1; a.spread = Math.max(a.spread || 0, 0.2); a.lifetime *= 1.5; a.shipDamage = (a.shipDamage || 0) + 3; a.visual = 'phase'; a.color = '#b18cff'; } },
        { name: '星辰之矛', cost: 16000, desc: '射程 +60，每次齐射 4 发虚空星矛且射速快 40%，可击伤一切陨石类型，造成 12 点伤害（对战舰 35 点）并额外穿透 30 个目标。',
          apply(s) {
            const a = main(s);
            a.dtype = 'VOID'; a.damage += 8; a.pierce += 30; a.speed = 2400; a.lifetime = 0.6; a.projRadius = 14;
            a.cooldown /= 1.4; a.count = (a.count || 1) + 2; a.spread = Math.max(a.spread || 0, 0.3);
            a.shipDamage = (a.shipDamage || 0) + 20; a.visual = 'starlance'; a.color = '#fff3b0';
            s.range += 60;
          } },
      ],
    },
    {
      name: '狂风骤雨',
      upgrades: [
        { name: '快速循环', cost: 100, desc: '攻击速度提升 20%。',
          apply(s) { main(s).cooldown /= 1.2; } },
        { name: '双路供弹', cost: 230, desc: '第二条供弹槽使射速提升 25%，且弹矢额外穿透 1 个陨石。',
          apply(s) { const a = main(s); a.cooldown /= 1.25; a.pierce += 1; } },
        { name: '旋转枪管', cost: 700, desc: '旋转多管使射速提升至 2.2 倍，且弹矢额外穿透 1 个陨石。',
          apply(s) { const a = main(s); a.cooldown *= 0.45; a.pierce += 1; } },
        { name: '风暴加特林', cost: 3800, desc: '每次齐射 3 发弹矢且射速加快 67%，每发伤害 +1 并额外穿透 1 个陨石。',
          apply(s) { const a = main(s); a.cooldown *= 0.6; a.damage += 1; a.count = (a.count || 1) + 2; a.pierce += 1; a.spread = 0.26; a.visual = 'gatling'; } },
        { name: '飓风阵列', cost: 17500, desc: '每次齐射 5 发弹矢且射速翻倍，每发伤害 +1 并额外穿透 2 个陨石。解锁技能“飓风过载”：周围脉冲炮台攻速增至 3 倍持续 8 秒。',
          apply(s) {
            const a = main(s);
            a.cooldown *= 0.5; a.damage += 1; a.count = (a.count || 1) + 2; a.pierce += 2; a.spread = 0.5;
            a.visual = 'hurricane'; a.color = '#7df9ff';
            s.abilities.push(hurricane);
          } },
      ],
    },
    {
      name: '神射手',
      upgrades: [
        { name: '加长枪管', cost: 100, desc: '射程 +40，弹道速度加快，且攻击速度提升 10%。',
          apply(s) { const a = main(s); s.range += 40; a.speed += 300; a.cooldown /= 1.1; } },
        { name: '目标扫描仪', cost: 260, desc: '获得反隐侦测能力（可锁定幽灵隐形陨石），射程 +20，弹矢额外穿透 2 个陨石。',
          apply(s) { s.detection = true; s.range += 20; main(s).pierce += 2; } },
        { name: '暴击光学镜', cost: 1150, desc: '射程 +30，弹矢伤害提升至 4 点且射速加快 25%，有 15% 几率打出 4 倍暴击。',
          apply(s) { const a = main(s); a.damage += 3; a.cooldown *= 0.8; a.crit = { chance: 0.15, mult: 4 }; s.range += 30; a.visual = 'sniper'; } },
        { name: '猎舰者', cost: 5600, desc: '追踪弹矢射速提升 33%，造成 7 点伤害（对战舰 21 点），暴击率提升至 25% 且暴击倍率为 5 倍。',
          apply(s) { const a = main(s); a.damage += 3; a.shipDamage = (a.shipDamage || 0) + 14; a.crit = { chance: 0.25, mult: 5 }; a.cooldown *= 0.75; a.homing = 9; } },
        { name: '至高神眼', cost: 26000, desc: '射程 +80 且射速翻倍：造成 20 点伤害（对战舰 60 点），额外穿透 2 个陨石，30% 几率打出 6 倍暴击，并永久剥离命中目标的幽灵隐形状态。',
          apply(s) {
            const a = main(s);
            a.damage += 13; a.shipDamage = (a.shipDamage || 0) + 26; a.crit = { chance: 0.3, mult: 6 };
            a.cooldown *= 0.5; a.pierce += 2; a.onHit = { ...(a.onHit || {}), strip: true };
            a.speed = 2200; a.homing = 14; a.visual = 'deadeye'; a.color = '#ff5d73';
            s.range += 80;
          } },
      ],
    },
  ],
};