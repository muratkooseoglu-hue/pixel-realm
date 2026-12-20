import { activeRank, activeSkillForSlot, skillBonuses } from './skills.js';
import { activeName, activeValues, rankPower } from '../data/actives.js';
import { moveWithCollision } from '../world/world.js';
import { MAP } from '../config.js';
import { clamp, dist, rand } from '../utils.js';
import { setShake } from './shake.js';

/**
 * Aktif yetenek yürütücüsü.
 *
 * Hasar çarpanı yeteneğin kendi derece tablosundan gelir (data/actives.js);
 * 5. derecede `ctx.final` açılır ve yetenek yeni adının mekaniğini kazanır.
 * Arayüzdeki açıklama aynı tablodan üretildiği için yazı ile hasar tutarlıdır.
 */

function aimAngle(player) {
  return Number.isFinite(player.aimAngle) ? player.aimAngle : (player.facing >= 0 ? 0 : Math.PI);
}

function requireTarget(game, maxRange = 520) {
  const player = game.player;
  const reachFor = (monster) => player.stats.range + 80 + (monster?.radius || 0);
  const searchRange = Math.max(maxRange, player.stats.range + 80);
  let target = player.target && !player.target.dead ? player.target : null;
  // Seçili hedef menzil dışındaysa yetenek boşa gitmez: menzildeki en yakın
  // hedefe geçilir (eskiden "Hedef menzil dışında" deyip cooldown yakmıyordu
  // ama oyuncuya hiçbir şey de yapmıyordu).
  if (!target || dist(player.x, player.y, target.x, target.y) > reachFor(target)) {
    target = game.nearestMonster(searchRange) || null;
  }
  if (!target) {
    game.ui.toast('Menzilde hedef yok.', 'warn');
    return null;
  }
  if (dist(player.x, player.y, target.x, target.y) > reachFor(target) + 40) {
    game.ui.toast('Hedef menzil dışında.', 'warn');
    return null;
  }
  return target;
}

function areaDamage(game, x, y, radius, power) {
  const hits = game.monstersInRadius(x, y, radius);
  for (const monster of hits) game.hitMonster(monster, power, { noFx: true });
  return hits.length;
}

function applyDot(game, monster, dps, duration, color) {
  if (!monster || monster.dead) return;
  monster.dots = monster.dots || [];
  monster.dots.push({ dps, until: game.time + duration, acc: 0, color });
}

function healSelf(game, ratio) {
  return game.healPlayer(game.player.stats.maxHp * ratio);
}

function buffArmor(game, seconds, amount) {
  const player = game.player;
  player.buffs.armorUntil = game.time + seconds;
  player.buffs.armorAmount = amount;
}

function buffAttack(game, seconds, amount) {
  const player = game.player;
  player.buffs.atkUntil = game.time + seconds;
  player.buffs.atkAmount = amount;
}

function buffFocus(game, seconds, amount) {
  const player = game.player;
  player.buffs.focusUntil = game.time + seconds;
  player.buffs.focusBonus = amount;
}

function buffLeech(game, seconds, amount) {
  const player = game.player;
  player.buffs.leechUntil = game.time + seconds;
  player.buffs.leechAmount = amount;
}

function allyList(game, radius = 520) {
  const player = game.player;
  const allies = [{ kind: 'player', ref: player }];
  for (const bot of game.party.members()) {
    if (dist(player.x, player.y, bot.x, bot.y) <= radius) allies.push({ kind: 'bot', ref: bot });
  }
  return allies;
}

function chainPoints(list) {
  return list.map((entry) => ({ x: entry.x, y: entry.y }));
}

function stunMonster(game, monster, seconds) {
  if (!monster || monster.dead) return;
  // Derece tablosunda süre yoksa NaN yazıp sersemletmeyi sessizce iptal
  // etmek yerine makul bir varsayılan kullan.
  const duration = Number.isFinite(seconds) && seconds > 0 ? seconds : 0.8;
  monster.status = monster.status || {};
  monster.status.stun = { until: game.time + (monster.boss ? duration * 0.4 : duration) };
}

const HANDLERS = {
  // ---------------- Savaşçı ----------------
  heavy_strike(game, ctx) {
    const target = requireTarget(game);
    if (!target) return false;
    game.hitMonster(target, 2.4, { fx: 'slash', color: '#fdba74', weight: 1.5, spread: 1.0 });
    if (!target.dead) {
      stunMonster(game, target, ctx.final ? 1.2 : ctx.vals.stun);
      game.addFloatingText(target.x, target.y - target.radius * 2.6, 'SERSEM', '#fde047', false);
    }
    if (ctx.final) {
      const nearby = game.monstersInRadius(target.x, target.y, 120);
      for (const monster of nearby) {
        if (monster === target) continue;
        game.hitMonster(monster, 1.2, { noFx: true });
      }
      game.addFx({ type: 'shock', x: target.x, y: target.y, radius: 120, color: '#fdba74', life: 0.4 });
    }
    return true;
  },

  whirlwind(game, ctx) {
    const player = game.player;
    const radius = ctx.final ? 210 : (ctx.vals.radius || 155);
    const monsters = game.monstersInRadius(player.x, player.y, radius);
    if (!monsters.length) {
      game.ui.toast('Yakınında yaratık yok.', 'warn');
      return false;
    }
    for (const monster of monsters) game.hitMonster(monster, 1.35, { fx: 'slash', weight: 0.9 });
    if (ctx.final) {
      game.afterDelay(0.28, () => {
        for (const monster of game.monstersInRadius(player.x, player.y, radius)) {
          game.hitMonster(monster, 0.95, { noFx: true });
        }
        game.addFx({ type: 'nova', x: player.x, y: player.y - 10, radius, life: 0.3, color: '#fca5a5' });
      });
    }
    game.addFx({ type: 'nova', x: player.x, y: player.y - 10, radius, life: 0.35, color: '#fdba74' });
    game.addFx({ type: 'shock', x: player.x, y: player.y, radius: Math.round(radius * 0.75), color: '#fca5a5', life: 0.4 });
    return true;
  },

  warcry(game, ctx) {
    const player = game.player;
    const heal = ctx.final ? 35 : ctx.vals.heal;
    const atk = ctx.final ? 50 : ctx.vals.atk;
    const armor = ctx.final ? 35 : ctx.vals.armor;
    healSelf(game, heal / 100);
    buffAttack(game, 8, atk / 100);
    buffArmor(game, 8, armor);
    if (ctx.final) player.status = {};
    game.addFx({ type: 'nova', x: player.x, y: player.y - 10, radius: 90, life: 0.45, color: '#fb923c' });
    game.addFx({ type: 'sparks', x: player.x, y: player.y - 20, color: '#fdba74', seed: 1.2, life: 0.5 });
    game.ui.toast(`Savaş narası: saldırı +%${atk}, zırh +${armor} (8 sn).`, 'good');
    return true;
  },

  ground_slam(game, ctx) {
    const player = game.player;
    const angle = aimAngle(player);
    const stun = ctx.vals.stun ?? 1;
    const angles = ctx.final ? [angle - 0.5, angle, angle + 0.5] : [angle];
    let total = 0;
    for (const ray of angles) {
      const cx = player.x + Math.cos(ray) * 150;
      const cy = player.y + Math.sin(ray) * 140;
      for (const monster of game.monstersInRadius(cx, cy, 160)) {
        game.hitMonster(monster, 1.7, { noFx: true });
        stunMonster(game, monster, stun);
        total += 1;
      }
      game.addFx({ type: 'shock', x: cx, y: cy, radius: 160, color: '#f97316', life: 0.55 });
      for (let i = 0; i < 6; i += 1) {
        game.addFx({
          type: 'dust',
          x: player.x + Math.cos(ray) * (30 + i * 48),
          y: player.y + Math.sin(ray) * (30 + i * 45),
          color: '#fdba74',
          seed: i * 1.3 + ray,
          life: 0.5,
        });
      }
    }
    setShake(game, 2.4, 0.16);
    game.ui.toast(ctx.final ? 'Yerküre yarıldı, üç yarık açıldı!' : `${total} düşman yarığa düştü!`, total ? 'good' : 'warn');
    return true;
  },

  iron_will(game, ctx) {
    const player = game.player;
    const shield = ctx.final ? 45 : ctx.vals.shield;
    const armor = ctx.final ? 45 : ctx.vals.armor;
    player.shield = { amount: Math.round(player.stats.maxHp * (shield / 100)), until: game.time + 10 };
    buffArmor(game, 10, armor);
    player.status = {};
    if (ctx.final) {
      player.buffs.thornsUntil = game.time + 10;
      player.buffs.thornsAmount = 10;
    }
    game.addFx({ type: 'nova', x: player.x, y: player.y - 12, radius: 80, life: 0.6, color: '#93c5fd' });
    game.addFx({ type: 'ring', x: player.x, y: player.y, radius: 64, color: '#bfdbfe', life: 0.6 });
    game.ui.toast(`Kırılmaz İrade: kalkan +${armor} zırh, arındırma (10 sn).`, 'good');
    return true;
  },

  blood_frenzy(game, ctx) {
    const player = game.player;
    const atk = ctx.final ? 60 : ctx.vals.atk;
    const leech = ctx.final ? 12 : ctx.vals.leech;
    buffAttack(game, 12, atk / 100);
    buffLeech(game, 12, leech);
    healSelf(game, 0.1);
    if (ctx.final) {
      for (const monster of game.monstersInRadius(player.x, player.y, 190)) {
        game.hitMonster(monster, 1.5, { noFx: true });
      }
      game.addFx({ type: 'shock', x: player.x, y: player.y, radius: 190, color: '#dc2626', life: 0.55 });
    }
    game.addFx({ type: 'nova', x: player.x, y: player.y - 10, radius: 70, life: 0.5, color: '#dc2626' });
    game.addFx({ type: 'sparks', x: player.x, y: player.y - 24, color: '#f87171', seed: 2.4, life: 0.6 });
    game.addFx({ type: 'hit', x: player.x, y: player.y - 34, color: '#ef4444', seed: 2, life: 0.4 });
    game.ui.toast(`Kan Çılgınlığı: saldırı +%${atk}, can emme +%${leech} (12 sn).`, 'bad');
    return true;
  },

  titan_leap(game, ctx) {
    const player = game.player;
    const target = requireTarget(game, 620);
    if (!target) return false;
    const dx = target.x - player.x;
    const dy = target.y - player.y;
    const d = Math.hypot(dx, dy) || 1;
    const travel = Math.max(0, Math.min(330, d - 46));
    const moved = moveWithCollision(player.x, player.y, (dx / d) * travel, (dy / d) * travel, 12);
    game.addFx({ type: 'dust', x: player.x, y: player.y, color: '#fdba74', seed: 1.7, life: 0.5 });
    player.x = clamp(moved.x, 24, MAP.w - 24);
    player.y = clamp(moved.y, 24, MAP.h - 24);
    game.updateCamera();
    setShake(game, 2.8, 0.18);
    const radius = ctx.final ? 210 : 135;
    game.addFx({ type: 'shock', x: player.x, y: player.y, radius, color: '#fbbf24', life: 0.55 });
    for (const monster of game.monstersInRadius(player.x, player.y, radius)) {
      game.hitMonster(monster, 2, { noFx: true });
      stunMonster(game, monster, ctx.vals.stun ?? 0.8);
    }
    if (ctx.final) {
      game.afterDelay(0.4, () => {
        if (!game.player || game.player.dead) return;
        game.addFx({ type: 'shock', x: player.x, y: player.y, radius: 220, color: '#fde68a', life: 0.5 });
        for (const monster of game.monstersInRadius(player.x, player.y, 220)) {
          game.hitMonster(monster, 0.9, { noFx: true });
        }
        setShake(game, 3.2, 0.2);
      });
    }
    return true;
  },

  // ---------------- Okçu ----------------
  poison_arrow(game, ctx) {
    const player = game.player;
    const target = requireTarget(game);
    if (!target) return false;
    game.hitMonster(target, 1.5, { fx: 'poison', color: '#a3e635', weight: 1.1 });
    applyDot(game, target, player.stats.attack * (ctx.vals.dot / 100) * ctx.power, 5, '#a3e635');
    if (ctx.final) {
      for (const monster of game.monstersInRadius(target.x, target.y, 150)) {
        if (monster === target) continue;
        game.hitMonster(monster, 0.75, { noFx: true });
        applyDot(game, monster, player.stats.attack * 0.2 * ctx.power, 4, '#a3e635');
      }
      game.addFx({ type: 'nova', x: target.x, y: target.y, radius: 150, color: '#a3e635', life: 0.45 });
    }
    return true;
  },

  volley(game, ctx) {
    const target = requireTarget(game);
    if (!target) return false;
    const fire = () => {
      if (!game.player || game.player.dead || target.dead) return;
      game.hitMonster(target, 1.6, { fx: 'arrow', color: '#bbf7d0' });
      for (const monster of game.monstersInRadius(target.x, target.y, 115)) {
        if (monster === target) continue;
        game.hitMonster(monster, ctx.vals.splash / 100, { fx: 'arrow', color: '#bbf7d0' });
      }
      game.addFx({ type: 'nova', x: target.x, y: target.y - 10, radius: 110, life: 0.35, color: '#bbf7d0' });
    };
    fire();
    if (ctx.final) game.afterDelay(0.32, fire);
    return true;
  },

  windstep(game, ctx) {
    const player = game.player;
    const speed = ctx.vals.speed;
    const crit = ctx.vals.crit;
    player.buffs.windUntil = game.time + (ctx.vals.duration || 6);
    player.buffs.windSpeed = speed;
    player.buffs.critBonus = crit;
    player.buffs.evadeUntil = game.time + (ctx.vals.evade || 3);
    player.buffs.evadeAmount = (ctx.vals.evadePct || 25) / 100;
    game.addFx({ type: 'nova', x: player.x, y: player.y - 10, radius: 95, life: 0.4, color: '#86efac' });
    game.addFx({ type: 'dust', x: player.x, y: player.y, color: '#bbf7d0', seed: 2, life: 0.5 });
    game.ui.toast(`Rüzgar adımı: hız +%${speed}, kritik +${crit}.`, 'good');
    return true;
  },

  arrow_rain(game, ctx) {
    const player = game.player;
    const target = requireTarget(game, 560);
    if (!target) return false;
    const cx = target.x;
    const cy = target.y;
    const count = ctx.vals.count;
    const radius = ctx.final ? 145 : 115;
    game.addFx({ type: 'rain', x: cx, y: cy, radius, color: '#bef264', life: 1.4, maxLife: 1.4 });
    for (let i = 0; i < count; i += 1) {
      game.afterDelay(i * 0.11, () => {
        const ox = rand(-radius * 0.82, radius * 0.82);
        const oy = rand(-radius * 0.7, radius * 0.7);
        game.addFx({ type: 'hit', x: cx + ox, y: cy + oy, color: '#d9f99d', seed: i, life: 0.3 });
        for (const monster of game.monstersInRadius(cx + ox, cy + oy, 70)) {
          game.hitMonster(monster, 0.45, { noFx: true });
        }
      });
    }
    game.addProjectile(player.x, player.y - 26, cx, cy, 'arrow', '#bef264');
    return true;
  },

  snare_trap(game, ctx) {
    const player = game.player;
    const radius = ctx.final ? 130 : 95;
    game.hazards.push({
      owner: 'player', x: player.x, y: player.y, radius,
      dps: player.stats.attack * (ctx.vals.dps / 100) * ctx.power, until: game.time + ctx.vals.slow, acc: 0,
      slow: true, color: '#84cc16', sceneId: game.sceneId,
    });
    game.addFx({ type: 'ring', x: player.x, y: player.y, radius, color: '#84cc16', life: 0.7 });
    game.addFx({ type: 'sparks', x: player.x, y: player.y - 6, color: '#a3e635', seed: 3.1, life: 0.4 });
    if (ctx.final) {
      for (const monster of game.monstersInRadius(player.x, player.y, radius)) stunMonster(game, monster, 1);
    }
    game.ui.toast('Kapan kuruldu: yavaşlatır ve kanatır.', 'good');
    return true;
  },

  eagle_eye(game, ctx) {
    const player = game.player;
    const crit = ctx.vals.crit;
    const dmg = ctx.vals.dmg;
    buffFocus(game, ctx.vals.duration || 10, crit);
    buffAttack(game, ctx.vals.duration || 10, dmg / 100);
    game.addFx({ type: 'ring', x: player.x, y: player.y, radius: 46, color: '#facc15', life: 0.5 });
    game.addFx({ type: 'sparks', x: player.x, y: player.y - 30, color: '#fde047', seed: 0.7, life: 0.5 });
    game.ui.toast(`Kartal Gözü: kritik +%${crit}, hasar +%${dmg}.`, 'good');
    return true;
  },

  shadow_volley(game, ctx) {
    const player = game.player;
    const count = ctx.vals.count;
    const mana = ctx.vals.mana;
    const targets = game.monsters
      .filter((monster) => !monster.dead && (!monster.sceneId || monster.sceneId === game.sceneId))
      .filter((monster) => dist(player.x, player.y, monster.x, monster.y) <= 420)
      .sort((a, b) => dist(player.x, player.y, a.x, a.y) - dist(player.x, player.y, b.x, b.y))
      .slice(0, count);
    if (!targets.length) {
      game.ui.toast('Menzilde düşman yok.', 'warn');
      return false;
    }
    for (const monster of targets) {
      game.addProjectile(player.x, player.y - 26, monster.x, monster.y - monster.radius, 'arrow', '#818cf8');
      game.hitMonster(monster, 1.4, { noFx: true });
      player.mana = Math.min(player.stats.maxMana, player.mana + mana);
    }
    game.addFx({ type: 'chain', points: chainPoints([{ x: player.x, y: player.y - 26 }, ...targets]), color: '#818cf8', life: 0.3, maxLife: 0.3 });
    return true;
  },

  // ---------------- Büyücü ----------------
  fireball(game, ctx) {
    const player = game.player;
    const target = requireTarget(game);
    if (!target) return false;
    game.hitMonster(target, 2.3, { fx: 'fire', color: '#fb923c', weight: 1.25 });
    applyDot(game, target, player.stats.attack * (ctx.vals.dot / 100) * ctx.power, 4, '#fb923c');
    game.addFx({ type: 'nova', x: target.x, y: target.y - 8, radius: 60, color: '#fdba74', life: 0.35 });
    if (ctx.final) {
      for (const monster of game.monstersInRadius(target.x, target.y, 120)) {
        if (monster === target) continue;
        game.hitMonster(monster, 1.38, { noFx: true });
      }
      game.addFx({ type: 'shock', x: target.x, y: target.y, radius: 120, color: '#fb923c', life: 0.45 });
    }
    return true;
  },

  frost_nova(game, ctx) {
    const player = game.player;
    const radius = ctx.final ? 220 : (ctx.vals.radius || 180);
    const monsters = game.monstersInRadius(player.x, player.y, radius);
    if (!monsters.length) {
      game.ui.toast('Yakınında yaratık yok.', 'warn');
      return false;
    }
    for (const monster of monsters) {
      game.hitMonster(monster, 1.2, { noFx: true });
      monster.slowUntil = game.time + ctx.vals.slow;
      if (ctx.final) stunMonster(game, monster, 1.2);
    }
    game.addFx({ type: 'nova', x: player.x, y: player.y - 10, radius, life: 0.5, color: '#7dd3fc' });
    game.addFx({ type: 'ring', x: player.x, y: player.y, radius: Math.round(radius * 0.85), color: '#bae6fd', life: 0.6 });
    game.ui.toast(ctx.final ? `${monsters.length} yaratık dondu.` : `${monsters.length} yaratık yavaşlatıldı.`, 'good');
    return true;
  },

  arcane_lance(game, ctx) {
    const player = game.player;
    const target = requireTarget(game, 560);
    if (!target) return false;
    game.hitMonster(target, 3, { fx: 'orb', color: '#c084fc', weight: 1.3 });
    game.addFx({ type: 'beam', x: target.x, y: target.y, radius: 60, color: '#c084fc', life: 0.4, maxLife: 0.4 });
    const angle = Math.atan2(target.y - player.y, target.x - player.x);
    const behindX = target.x + Math.cos(angle) * 90;
    const behindY = target.y + Math.sin(angle) * 90;
    let extra = 0;
    for (const monster of game.monstersInRadius(behindX, behindY, 95)) {
      if (monster === target) continue;
      game.hitMonster(monster, 1.2, { noFx: true });
      extra += 1;
    }
    if (ctx.final) {
      // Yıldız Mızrağı: ışın hattındaki bütün düşmanları deler.
      for (const monster of game.monsters) {
        if (monster === target || monster.dead) continue;
        if (monster.sceneId && monster.sceneId !== game.sceneId) continue;
        const dx = monster.x - player.x;
        const dy = monster.y - player.y;
        const along = dx * Math.cos(angle) + dy * Math.sin(angle);
        const side = Math.abs(-dx * Math.sin(angle) + dy * Math.cos(angle));
        if (along > 0 && along < 720 && side < 70) {
          game.hitMonster(monster, 1.2, { noFx: true });
          extra += 1;
        }
      }
      game.addFx({ type: 'chain', points: [{ x: player.x, y: player.y - 24 }, { x: player.x + Math.cos(angle) * 720, y: player.y + Math.sin(angle) * 720 }], color: '#e9d5ff', life: 0.35, maxLife: 0.35 });
    }
    if (extra) game.addFloatingText(behindX, behindY - 30, 'DELDİ', '#e9d5ff', true);
    return true;
  },

  meteor(game, ctx) {
    const player = game.player;
    const target = requireTarget(game, 620);
    if (!target) return false;
    const cx = target.x;
    const cy = target.y;
    game.addFx({ type: 'ring', x: cx, y: cy, radius: 150, color: '#fb923c', life: 1.5 });
    const count = ctx.final ? 9 : ctx.vals.count;
    const spread = ctx.final ? 140 : 110;
    for (let i = 0; i < count; i += 1) {
      game.afterDelay(0.25 + i * (ctx.final ? 0.14 : 0.18), () => {
        const ox = rand(-spread, spread);
        const oy = rand(-spread * 0.78, spread * 0.78);
        game.addFx({ type: 'meteor', x: cx + ox, y: cy + oy, color: '#fb923c', life: 0.5, maxLife: 0.5 });
        game.addFx({ type: 'shock', x: cx + ox, y: cy + oy, radius: 85, color: '#f97316', life: 0.45 });
        for (const monster of game.monstersInRadius(cx + ox, cy + oy, 85)) {
          game.hitMonster(monster, 1.2, { noFx: true });
          applyDot(game, monster, player.stats.attack * 0.5 * ctx.power, 3, '#f97316');
        }
        setShake(game, 2.2, 0.12);
      });
    }
    game.ui.toast(ctx.final ? 'Göktaşı çağı başladı!' : 'Meteor yağmuru çağrıldı!', 'legendary');
    return true;
  },

  chain_lightning(game, ctx) {
    const player = game.player;
    const first = requireTarget(game, 620);
    if (!first) return false;
    const hitIds = new Set([first.id]);
    const chain = [first];
    let current = first;
    const jumps = ctx.final ? 6 : ctx.vals.jumps;
    for (let i = 0; i < jumps; i += 1) {
      let next = null;
      let best = 240;
      for (const monster of game.monsters) {
        if (monster.dead || hitIds.has(monster.id)) continue;
        if (monster.sceneId && monster.sceneId !== game.sceneId) continue;
        const d = dist(current.x, current.y, monster.x, monster.y);
        if (d < best) { best = d; next = monster; }
      }
      if (!next) break;
      hitIds.add(next.id);
      chain.push(next);
      current = next;
    }
    const points = [{ x: player.x, y: player.y - 26 }, ...chain.map((m) => ({ x: m.x, y: m.y - m.radius }))];
    game.addFx({ type: 'chain', points, color: '#60a5fa', life: 0.4, maxLife: 0.4 });
    chain.forEach((monster, index) => {
      const falloff = ctx.final ? 0.95 : Math.max(0.62, 0.95 - index * 0.1);
      game.hitMonster(monster, falloff, { noFx: true });
    });
    game.ui.toast(`${chain.length} düşmana şimşek sıçradı!`, 'good');
    return true;
  },

  flame_wall(game, ctx) {
    const player = game.player;
    const target = requireTarget(game, 620);
    if (!target) return false;
    const cx = target.x;
    const cy = target.y;
    const radius = ctx.final ? 150 : 115;
    const duration = ctx.vals.duration;
    game.hazards.push({
      owner: 'player', x: cx, y: cy, radius,
      dps: player.stats.attack * (ctx.vals.dps / 100) * ctx.power, until: game.time + duration, acc: 0,
      slow: ctx.final, color: '#ef4444', sceneId: game.sceneId,
    });
    game.addFx({ type: 'ring', x: cx, y: cy, radius, color: '#ef4444', life: 1.2 });
    game.addFx({ type: 'rain', x: cx, y: cy, radius, color: '#f97316', life: 1.1, maxLife: 1.1 });
    game.ui.toast(`Alev duvarı ${duration} sn boyunca yanıyor.`, 'good');
    return true;
  },

  arcane_singularity(game, ctx) {
    const target = requireTarget(game, 620);
    if (!target) return false;
    const cx = target.x;
    const cy = target.y;
    const pullRadius = ctx.final ? 260 : ctx.vals.pull;
    game.addFx({ type: 'vortex', x: cx, y: cy, radius: pullRadius, color: '#c084fc', life: 1.4, maxLife: 1.4 });
    for (let step = 0; step < 5; step += 1) {
      game.afterDelay(0.12 + step * 0.2, () => {
        for (const monster of game.monstersInRadius(cx, cy, pullRadius + 75)) {
          const dx = cx - monster.x;
          const dy = cy - monster.y;
          const d = Math.hypot(dx, dy) || 1;
          if (d < 40) continue;
          monster.x += (dx / d) * Math.min(26, d * 0.4);
          monster.y += (dy / d) * Math.min(26, d * 0.4);
        }
      });
    }
    game.afterDelay(1.32, () => {
      game.addFx({ type: 'shock', x: cx, y: cy, radius: pullRadius, color: '#e9d5ff', life: 0.5 });
      for (const monster of game.monstersInRadius(cx, cy, pullRadius)) {
        game.hitMonster(monster, 1.8, { noFx: true });
        stunMonster(game, monster, ctx.final ? 2 : 0.7);
      }
      setShake(game, 2.8, 0.18);
    });
    game.ui.toast(ctx.final ? 'Kara Delik açıldı!' : 'Arkana Tekilliği düşmanları içine çekiyor!', 'legendary');
    return true;
  },

  // ---------------- Şifacı ----------------
  holy_bolt(game, ctx) {
    const player = game.player;
    const target = requireTarget(game);
    if (!target) return false;
    game.hitMonster(target, 2, { fx: 'orb', color: '#5eead4' });
    healSelf(game, ctx.final ? 0.08 : ctx.vals.heal / 100);
    game.addFx({ type: 'sparks', x: target.x, y: target.y - 16, color: '#99f6e4', seed: 0.4, life: 0.35 });
    if (ctx.final) {
      const angle = Math.atan2(target.y - player.y, target.x - player.x);
      const behindX = target.x + Math.cos(angle) * 80;
      const behindY = target.y + Math.sin(angle) * 80;
      for (const monster of game.monstersInRadius(behindX, behindY, 90)) {
        if (monster === target) continue;
        game.hitMonster(monster, 1, { noFx: true });
        game.addFx({ type: 'beam', x: monster.x, y: monster.y, radius: 40, color: '#99f6e4', life: 0.3, maxLife: 0.3 });
      }
    }
    return true;
  },

  heal_touch(game, ctx) {
    const player = game.player;
    const ally = game.party.mostInjured(440);
    if ((!ally || ally.ratio > 0.98) && !ctx.final) {
      game.ui.toast('Yaralı grup üyesi yok.', 'warn');
      return false;
    }
    if (ctx.final) {
      let total = ally ? game.healAlly(ally, ally.ref.maxHp * 0.3 + player.stats.attack * 0.65, true) : 0;
      for (const entry of allyList(game, 520)) {
        const maxHp = entry.kind === 'player' ? player.stats.maxHp : entry.ref.maxHp;
        total += game.healAlly(entry, maxHp * 0.18, true);
        for (let tick = 1; tick <= 3; tick += 1) {
          game.afterDelay(tick * 2, () => {
            if (!game.player || game.player.dead) return;
            game.healAlly(entry, maxHp * 0.03, true);
          });
        }
      }
      game.addFx({ type: 'heal', x: player.x, y: player.y - 30, color: '#86efac', life: 0.7 });
      game.ui.toast(`Yaşam Bağı: grup +${total} can, 6 sn yenilenme.`, 'good');
      return true;
    }
    const amount = ally.ref.maxHp ? ally.ref.maxHp * (ctx.vals.heal / 100) : ally.ref.stats.maxHp * (ctx.vals.heal / 100);
    const healed = game.healAlly(ally, amount + player.stats.attack * (ctx.vals.power / 100), true);
    game.addFx({ type: 'heal', x: ally.ref.x, y: ally.ref.y - 34, color: '#86efac', life: 0.6 });
    game.ui.toast(`Şifa Dokunuşu: +${healed} can.`, 'good');
    return true;
  },

  sanctuary(game, ctx) {
    const player = game.player;
    const heal = ctx.final ? 22 : ctx.vals.heal;
    const armor = ctx.final ? 40 : ctx.vals.armor;
    const duration = ctx.vals.duration || 8;
    const radius = ctx.vals.radius || 210;
    let total = 0;
    for (const ally of allyList(game, radius)) {
      const maxHp = ally.kind === 'player' ? player.stats.maxHp : ally.ref.maxHp;
      total += game.healAlly(ally, maxHp * (heal / 100), true);
      if (ally.kind === 'bot') {
        ally.ref.armorBuffUntil = game.time + duration;
        ally.ref.armorBuffAmount = armor;
      }
    }
    buffArmor(game, duration, armor);
    player.status = {};
    game.addFx({ type: 'nova', x: player.x, y: player.y - 10, radius, life: 0.8, color: '#5eead4' });
    game.addFx({ type: 'ring', x: player.x, y: player.y, radius: Math.round(radius * 0.8), color: '#99f6e4', life: 0.8 });
    game.ui.toast(`Kutsal Alan: grup +${total} can, +${armor} zırh, arındırma.`, 'good');
    return true;
  },

  holy_nova(game, ctx) {
    const player = game.player;
    const radius = ctx.final ? 220 : 170;
    const hits = areaDamage(game, player.x, player.y, radius, 1.1);
    if (!hits) {
      game.ui.toast('Yakınında yaratık yok.', 'warn');
      return false;
    }
    healSelf(game, ctx.final ? 0.18 : ctx.vals.heal / 100);
    game.addFx({ type: 'nova', x: player.x, y: player.y - 10, radius, life: 0.55, color: '#fef08a' });
    game.addFx({ type: 'sparks', x: player.x, y: player.y - 24, color: '#fde68a', seed: 2.2, life: 0.5 });
    game.ui.toast(`Kutsal Patlama: ${hits} düşman, can yenilendi.`, 'good');
    return true;
  },

  guardian_light(game, ctx) {
    const player = game.player;
    const shield = ctx.final ? 50 : ctx.vals.shield;
    const regen = ctx.vals.regen;
    const duration = ctx.vals.duration || 8;
    player.shield = { amount: Math.round(player.stats.maxHp * (shield / 100)), until: game.time + duration };
    game.addFx({ type: 'ring', x: player.x, y: player.y - 6, radius: 52, color: '#fde68a', life: 0.7 });
    if (ctx.final) {
      for (const monster of game.monstersInRadius(player.x, player.y, 130)) {
        stunMonster(game, monster, 1);
      }
      game.addFx({ type: 'shock', x: player.x, y: player.y, radius: 130, color: '#fde68a', life: 0.45 });
    }
    for (let i = 1; i <= duration; i += 1) {
      game.afterDelay(i, () => {
        if (!game.player || game.player.dead) return;
        healSelf(game, regen / 100);
        game.addFx({ type: 'heal', x: game.player.x, y: game.player.y - 34, color: '#fde68a', life: 0.45 });
      });
    }
    game.ui.toast(`Koruyucu Işık: kalkan ve ${duration} sn can yenilenmesi.`, 'good');
    return true;
  },

  divine_chain(game, ctx) {
    const player = game.player;
    const heal = ctx.final ? 35 : ctx.vals.heal;
    const armor = ctx.final ? 30 : ctx.vals.armor;
    const allies = allyList(game, ctx.final ? 760 : 560);
    let total = 0;
    for (const ally of allies) {
      const maxHp = ally.kind === 'player' ? player.stats.maxHp : ally.ref.maxHp;
      total += game.healAlly(ally, maxHp * (heal / 100), true);
      if (ally.kind === 'bot') {
        ally.ref.armorBuffUntil = game.time + 6;
        ally.ref.armorBuffAmount = armor;
      }
    }
    buffArmor(game, 6, armor);
    player.status = {};
    const points = chainPoints([{ x: player.x, y: player.y - 24 }, ...allies.filter((a) => a.kind === 'bot').map((a) => ({ x: a.ref.x, y: a.ref.y - 24 }))]);
    if (points.length > 1) game.addFx({ type: 'chain', points, color: '#5eead4', life: 0.55, maxLife: 0.55 });
    game.addFx({ type: 'ring', x: player.x, y: player.y, radius: 90, color: '#99f6e4', life: 0.6 });
    game.ui.toast(`İlahi Zincir: grup +${total} can, arındırma.`, 'good');
    return true;
  },

  judgment(game, ctx) {
    const target = requireTarget(game, 620);
    if (!target) return false;
    const cx = target.x;
    const cy = target.y;
    const radius = ctx.final ? 200 : 150;
    game.addFx({ type: 'beam', x: cx, y: cy, radius, color: '#fef3c7', life: 0.9, maxLife: 0.9 });
    game.addFx({ type: 'shock', x: cx, y: cy, radius: radius + 10, color: '#fde68a', life: 0.6 });
    for (const monster of game.monstersInRadius(cx, cy, radius)) {
      game.hitMonster(monster, 2.6, { noFx: true });
      if (ctx.final) stunMonster(game, monster, 0.8);
    }
    for (const ally of allyList(game, 260)) {
      const maxHp = ally.kind === 'player' ? game.player.stats.maxHp : ally.ref.maxHp;
      game.healAlly(ally, maxHp * ((ctx.final ? 25 : ctx.vals.heal) / 100), true);
    }
    setShake(game, 3.2, 0.2);
    game.ui.toast(ctx.final ? 'Son Hüküm indi!' : 'Kıyamet Işığı indi!', 'legendary');
    return true;
  },
};

export function castAbility(game, index) {
  const owner = game.player;
  if (!owner || owner.dead) return;
  const ability = activeSkillForSlot(owner, index);
  if (!ability) {
    game.ui.toast('Bu yuva boş. K ile yetenek aç ve kuşan.', 'warn');
    return;
  }
  if ((owner.cooldowns[index] || 0) > 0) {
    game.ui.toast(`${activeName(ability, activeRank(owner, ability.id))} hazır değil (${Math.ceil(owner.cooldowns[index])} sn).`, 'warn');
    return;
  }
  if (owner.mana < ability.mana) {
    game.ui.toast('Yeterli mana yok.', 'bad');
    return;
  }
  const handler = HANDLERS[ability.id];
  if (!handler) return;
  const rank = activeRank(owner, ability.id);
  const bonuses = skillBonuses(owner);
  const abilityMult = 1 + (bonuses.abilityPower || 0) / 100;
  const ctx = {
    rank,
    final: rank >= 5,
    vals: activeValues(ability, rank),
    power: rankPower(ability, rank) * abilityMult,
  };
  const previousPower = owner.skillPower;
  owner.skillPower = ctx.power;
  let performed = false;
  try {
    performed = handler(game, ctx);
  } finally {
    owner.skillPower = previousPower || 1;
  }
  if (!performed) return;
  const cdr = Math.min(35, Math.max(0, bonuses.cooldownReduction || 0));
  owner.cooldowns[index] = ability.cd * (1 - cdr / 100);
  owner.mana -= ability.mana;
  if (ctx.final) {
    game.addFx({ type: 'ring', x: owner.x, y: owner.y - 8, radius: 46, color: ability.color, life: 0.45 });
  }
  game.hud.refresh();
}
