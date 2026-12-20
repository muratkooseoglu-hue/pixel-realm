import { dist, clamp, chance, pick } from '../utils.js';
import { isTownPoint, isBlocked } from '../world/world.js';
import { MAP } from '../config.js';
import { ZONES, regionAt } from '../data/regions.js';
import { addStatus } from './status.js';
import { rollMonsterDamage } from './combat.js';
import { mitigation } from './combat.js';
import { createMonster } from '../data/monsters.js';
import { updateBossPhases } from './boss-phases.js';
import { PATTERN_META, choosePattern, makeWindup, recoveryOf } from './patterns.js';
import { setShake } from './shake.js';

/** Büyük saldırıların arayüzdeki adı: bölge boss'ları da cast bar gösterir. */
const CAST_LABELS = {
  slam: 'Yer Sarsıntısı',
  charge: 'Hücum',
  zone: 'Alan Patlaması',
  volley: 'Yaylı Salvo',
  leap: 'Hiddet Sıçrayışı',
};

function beginBossCast(game, monster, kind, total) {
  if (!monster.boss) return;
  monster.castUntil = game.time + total;
  monster.cast = {
    kind,
    label: CAST_LABELS[kind] || 'Büyük Saldırı',
    start: game.time,
    until: game.time + total,
    duration: total,
    // Bölge boss'larında sersemletme telegraph'ı iptal eder: kesilebilir.
    interruptible: true,
  };
}

function clearBossCast(monster) {
  monster.cast = null;
  monster.castUntil = 0;
}

/**
 * Yaylı saldırının konisi: telegraph ile gerçek isabet alanı aynı olsun diye
 * hasar kontrolü ve çizim aynı sabiti kullanır. Yarı açı (radyan).
 */
export const VOLLEY_SPREAD = 0.42;

/**
 * Yaylı büyü isabeti: hedef hem menzilde hem de atış konisinin içinde olmalı.
 * Eskiden yalnızca menzile bakılıyordu; boss'un arkasına geçmek işe yaramıyordu.
 */
export function volleyHits(caster, baseAngle, target) {
  if (!caster || !target) return false;
  const reach = (caster.range || 260) + 40;
  if (dist(caster.x, caster.y, target.x, target.y) > reach) return false;
  const angle = Math.atan2(target.y - caster.y, target.x - caster.x);
  const delta = Math.abs(((angle - baseAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  return delta <= VOLLEY_SPREAD;
}

export const ADD_TYPES = {
  cryptWarden: ['skeleton', 'wraith'],
  ashlord: ['cinderHound', 'magmaCaster'],
  frostking: ['frostWolf', 'iceGolem'],
  guardian: ['skeleton', 'boneArcher'],
  treant: ['wolf', 'sporeling'],
  arenaChampion: ['skeleton', 'boneArcher', 'golem'],
};

export function updateHazards(game, dt) {
  if (!game.hazards) game.hazards = [];
  const now = game.time;
  // tick damage
  for (const h of game.hazards) {
    // Zemin etkileri sahneye bağlıdır: başka haritanın koordinatları burada
    // hasar veremez (dünya bossu kasabaya skill taşıyamaz).
    if (h.sceneId && h.sceneId !== game.sceneId) continue;
    if (h.delay && h.delay > 0) {
      h.delay -= dt;
      if (h.delay > 0) continue;
    }
    if (h.until <= now) continue;
    // damage player if inside
    const player = game.player;
    if (player && !player.dead) {
      const d = dist(player.x, player.y, h.x, h.y);
      if (d <= (h.radius || 60)) {
        // Boss "yavaşlatan" alanları gerçekten yavaşlatır; eskiden yalnızca
        // sembolik hasar veriyordu ve fazın adı yalan söylüyordu.
        if (h.slowPlayer) {
          addStatus(player, 'slow', { time: now, amount: h.slowPlayer, duration: 0.8 });
        }
        h.acc = (h.acc || 0) + (h.dps || 4) * dt;
        if (h.acc >= 6) {
          const tick = Math.floor(h.acc);
          h.acc -= tick;
          game.damagePlayer(tick, null, { silent: true, noCombat: true });
          game.addFloatingText(player.x, player.y - 46, `${tick}`, h.color || '#fb923c', false);
        }
      }
    }
    // Oyuncunun bıraktığı zemin etkileri (alev duvarı, kapan) canavarları da yakar.
    if (h.owner === 'player') {
      h.mAcc = (h.mAcc || 0) + (h.dps || 4) * dt;
      if (h.mAcc >= 1) {
        const tick = h.mAcc;
        h.mAcc = 0;
        for (const monster of game.monsters) {
          if (monster.dead) continue;
          if (monster.sceneId && monster.sceneId !== game.sceneId) continue;
          if (dist(monster.x, monster.y, h.x, h.y) > (h.radius || 60) + (monster.radius || 0)) continue;
          game.damageMonster(monster, tick, { source: 'player', dot: true });
          if (h.slow) {
            monster.status = monster.status || {};
            monster.status.slow = { until: game.time + 1.6, amount: 0.45 };
          }
        }
      }
    }
  }
  game.hazards = game.hazards.filter((h) => h.until > now);
}

function applyOnHit(game, monster, targetIsPlayer, targetBot = null) {
  const onHit = monster.onHit;
  if (!onHit || !chance(onHit.chance || 0.3)) return;
  // Grup botları da aynı kanama/zehir etkilerine maruz kalır.
  const target = targetIsPlayer ? game.player : targetBot;
  if (!target) return;
  addStatus(target, onHit.status, {
    time: game.time,
    dps: onHit.dps,
    duration: onHit.duration,
    amount: onHit.amount,
    color: onHit.color,
  });
}

/** Öfkeli yaratık yalnızca hızlanmaz; vuruşu da sertleşir. */
function effectiveAttack(monster) {
  return monster.enraged ? monster.attack * 1.12 : monster.attack;
}

/** Hedefin gerçek zırhı: botlar da oyuncuyla aynı azaltma formülünü kullanır. */
function targetArmor(game, targetKind, targetBot) {
  if (targetKind === 'player') return game.playerArmor();
  return Math.max(0, targetBot?.armor || 0);
}

function speedOf(monster, game) {
  let s = monster.speed;
  if (monster.enraged) s *= 1.35;
  // slow status on monster? monsters can be slowed too if they have status
  const slow = monster.status?.slow;
  if (slow && slow.until > game.time) s *= (1 - slow.amount);
  if (monster.slowUntil > game.time) s *= 0.65;
  const stun = monster.status?.stun;
  if (stun && stun.until > game.time) s = 0;
  return s;
}

export function updateMonster(game, monster, dt) {
  const player = game.player;
  const playerAlive = player && !player.dead;
  monster.hitFlash = Math.max(0, monster.hitFlash - dt);

  // status tick on monster (bleed/poison)
  if (monster.status) {
    for (const kind of ['bleed', 'poison']) {
      const e = monster.status[kind];
      if (!e) continue;
      if (e.until <= game.time) { delete monster.status[kind]; continue; }
      e.acc = (e.acc || 0) + e.dps * dt;
      if (e.acc >= 6) {
        const tick = Math.floor(e.acc);
        e.acc -= tick;
        game.damageMonster(monster, tick, { source: 'player', dot: true });
        if (monster.dead) return;
      }
    }
  }

  if (monster.dead) {
    // Çağırılan yardımcılar yeniden doğmaz: ölü beden arena/alan nüfusunu
    // sonsuza kadar büyütüyordu (dünya bossunda 15 dakikada 90+ kayıt).
    if (monster.summonedBy) {
      monster.respawnTimer = Infinity;
      return;
    }
    monster.respawnTimer -= dt;
    if (monster.respawnTimer <= 0) game.respawnMonster(monster);
    return;
  }

  // Boss fazları: %66 ve %33'te bir kez tetiklenen imza hareketi.
  if (monster.boss) updateBossPhases(game, monster);

  // despawn (event monsters)
  if (monster.despawnAt && game.time > monster.despawnAt) {
    monster.dead = true;
    monster.hp = 0;
    return;
  }

  // enrage check — bosslar yarı canda öfkelenir, normal yaratıklar %35'te
  const enrageAt = monster.boss ? 0.5 : 0.35;
  if (monster.enrage && !monster.enraged && monster.hp / monster.maxHp < enrageAt) {
    monster.enraged = true;
    game.addFloatingText(monster.x, monster.y - monster.radius * 2, 'ÖFKELİ!', '#f87171', true);
    game.addFx({ type: 'nova', x: monster.x, y: monster.y, radius: 60, color: '#f87171', life: 0.4 });
  }

  // dots on monster
  if (monster.dots && monster.dots.length) {
    for (const dot of monster.dots) {
      dot.acc = (dot.acc || 0) + dot.dps * dt;
      if (dot.acc >= 8) {
        const tick = Math.floor(dot.acc);
        dot.acc -= tick;
        game.damageMonster(monster, tick, { source: 'player', dot: true });
        if (monster.dead) return;
      }
    }
    monster.dots = monster.dots.filter((dot) => dot.until > game.time);
    if (monster.dead) return;
  }

  // Toparlanma penceresi her karede azalır: süre boyunca yeni desen yok.
  if (monster.recover > 0) monster.recover = Math.max(0, monster.recover - dt);

  // stun check
  const stunned = monster.status?.stun?.until > game.time;
  if (stunned) {
    // Telegraf sersemletmeyle kesilirse yaratık cezalandırılır: aynı hamleyi
    // hemen tekrarlayamaz, oyuncunun kesme kararı ödüllendirilir.
    if (monster.windup) {
      monster.windupCd = Math.max(monster.windupCd || 0, (monster.interval || 2) * 1.15);
      // Büyük saldırı kesildi: oyuncuya geri bildirim ver, cast bar'ı kapat.
      if (monster.boss) {
        game.addFloatingText(monster.x, monster.y - monster.radius * 2.4, 'KESİLDİ', '#7dd3fc', true);
        game.addFx({ type: 'shock', x: monster.x, y: monster.y, radius: 90, color: '#7dd3fc', life: 0.35 });
        clearBossCast(monster);
      }
    }
    monster.windup = null;
    return;
  }

  // target selection
  let targetKind = null;
  let targetBot = null;
  let targetX = 0, targetY = 0;
  const playerSafe = !playerAlive || isTownPoint(player.x, player.y);
  if (playerAlive && !playerSafe) {
    const pd = dist(monster.x, monster.y, player.x, player.y);
    const aggroed = monster.aggroUntil > game.time;
    // Erken seviyelerde canavarlar daha geç fark eder; toparlanma süresinde daha da yavaş.
    const newcomer = Math.max(0, 1 - (player.level - 1) / 10);
    const mercyFactor = player.mercyUntil > game.time ? 0.62 : 1;
    const aggroRange = (monster.aggroRange || 320) * (1 - 0.32 * newcomer) * mercyFactor;
    const inAggro = pd < aggroRange || (aggroed && pd < 900);
    if (inAggro) {
      targetKind = 'player';
      targetX = player.x; targetY = player.y;
    }
  }
  if (!targetKind) {
    let bestBot = null, bestDist = 360;
    for (const bot of game.bots.bots) {
      if (bot.state === 'dead') continue;
      // Bot başka haritadaysa bu yaratık onu göremez; tüm haritalar aynı
      // koordinat uzayını paylaştığı için eskiden uzaktan vurulabiliyordu.
      if (bot.sceneId && bot.sceneId !== game.sceneId) continue;
      const d = dist(monster.x, monster.y, bot.x, bot.y);
      if (d < bestDist) { bestDist = d; bestBot = bot; }
    }
    if (bestBot) { targetKind = 'bot'; targetBot = bestBot; targetX = bestBot.x; targetY = bestBot.y; }
  }
  const targetIsPlayer = targetKind === 'player';

  const homeDist = dist(monster.x, monster.y, monster.homeX, monster.homeY);
  if (!targetKind && homeDist > 620) monster.aggroUntil = 0;

  // ambush stealth
  if (monster.archetype === 'ambusher') {
    if (!targetKind) monster.stealth = true;
    else {
      const d = dist(monster.x, monster.y, targetX, targetY);
      if (d < 180) monster.revealed = true;
      if (d > 400) { monster.revealed = false; monster.stealth = true; }
    }
  }

  if (!targetKind) {
    // wander home
    if (homeDist > 30) {
      const s = speedOf(monster, game) * 0.55 * dt;
      const nx = monster.x + ((monster.homeX - monster.x) / homeDist) * s;
      const ny = monster.y + ((monster.homeY - monster.y) / homeDist) * s;
      if (!isTownPoint(nx, ny) && !isBlocked(nx, ny, monster.radius)) { monster.x = nx; monster.y = ny; }
    }
    // regen
    monster.hp = Math.min(monster.maxHp, monster.hp + monster.maxHp * 0.02 * dt);
    monster.windup = null;
    return;
  }

  const d = dist(monster.x, monster.y, targetX, targetY) || 1;
  const reach = monster.range + 14;

  // support: heal nearby wounded allies
  if (monster.pattern === 'support') {
    monster.supportCd = Math.max(0, monster.supportCd - dt);
    // find wounded ally
    let ally = null;
    for (const m of game.monsters) {
      if (m === monster || m.dead || m.runId !== monster.runId && monster.runId) continue;
      if (m.typeId !== monster.typeId && m.archetype !== monster.archetype) continue;
      if (dist(m.x, m.y, monster.x, monster.y) > 180) continue;
      if (m.hp / m.maxHp < 0.6) { ally = m; break; }
    }
    if (ally && monster.supportCd <= 0) {
      monster.supportCd = 3.5;
      const healAmt = ally.maxHp * 0.18;
      ally.hp = Math.min(ally.maxHp, ally.hp + healAmt);
      game.addFx({ type: 'heal', x: ally.x, y: ally.y - 16, color: '#86efac', life: 0.6 });
      game.addFloatingText(ally.x, ally.y - 30, `+${Math.round(healAmt)}`, '#86efac', false);
    }
  }

  // windup telegraph handling
  if (monster.windup) {
    const w = monster.windup;
    w.t += dt;
    if (w.t >= w.total) {
      // execute
      executeWindup(game, monster, w, targetKind, targetX, targetY, targetBot);
      monster.windup = null;
      clearBossCast(monster);
      // Toparlanma penceresi: ağır desenden sonra yaratık kısa süre yeni
      // saldırı açamaz. Render bunu yay olarak gösterir.
      const recovery = recoveryOf(w.kind);
      if (recovery > 0) {
        monster.recover = recovery;
        monster.recoverTotal = recovery;
      }
      monster.windupCd = monster.interval + (Math.random() * 0.6);
    }
    return;
  }

  monster.windupCd = Math.max(0, (monster.windupCd || 0) - dt);
  monster.leapCd = Math.max(0, (monster.leapCd || 0) - dt);

  // Menzil cezası: uzaktan vuran oyuncu güvende kalmamalı. Boss ve nadir av,
  // hedef ısrarla menzil dışında durursa hiddetle üstüne sıçrar (telegraflı).
  // Köklenmiş dünya bossu yerinden sıçramaz; mesafeyi skill döngüsüyle kapatır.
  const antiKite = (monster.boss || monster.elite) && !monster.rooted;
  if (antiKite && targetKind === 'player' && d > monster.range * 2.1) {
    monster.kiteTimer = (monster.kiteTimer || 0) + dt;
    const kiteLimit = monster.boss ? 1.8 : 3.4;
    if (monster.kiteTimer >= kiteLimit && monster.leapCd <= 0) {
      monster.kiteTimer = 0;
      monster.leapCd = monster.boss ? 7 : 10;
      const radius = Math.max(78, (monster.slamRadius || 110) * 1.05);
      monster.windup = { kind: 'leap', t: 0, total: 0.9, x: targetX, y: targetY, radius };
      beginBossCast(game, monster, 'leap', 0.9);
      game.addFx({ type: 'nova', x: targetX, y: targetY, radius, color: 'rgba(248,113,113,0.35)', life: 0.9 });
      game.addFloatingText(monster.x, monster.y - monster.radius * 2.6, 'HİDDET!', '#f87171', true);
      return;
    }
  } else if (!monster.windup) {
    monster.kiteTimer = Math.max(0, (monster.kiteTimer || 0) - dt * 0.5);
  }

  // Büyük saldırı: desen her seferinde aynı değil (`patterns.js`). Toparlanma
  // penceresi açıkken yeni desen başlamaz.
  const canWindup = monster.windupCd <= 0
    && !(monster.recover > 0)
    && d <= (monster.chargeRange || monster.slamRadius * 3 || 300);
  if (canWindup && PATTERN_META[monster.pattern]) {
    const kind = choosePattern(monster);
    monster.windup = makeWindup(monster, kind, targetX, targetY);
    beginBossCast(game, monster, kind, monster.windup.total);
    game.addFx({ type: 'nova', x: monster.windup.x, y: monster.windup.y, radius: (monster.windup.radius || 40) * 0.6, color: 'rgba(248,113,113,0.4)', life: monster.windup.total });
    return;
  }

  // movement toward target
  if (d > reach) {
    const s = speedOf(monster, game) * dt;
    // Kovalarken boss/nadir av hızlanır: kaçmak tek başına çözüm olmamalı.
    // (Yavaşlatma zaten speedOf içinde uygulanır; burada ikinci kez çarpılmaz.)
    const chase = antiKite && d > reach * 2 ? 1.5 : 1;
    const step = s * chase;
    const nx = monster.x + ((targetX - monster.x) / d) * step;
    const ny = monster.y + ((targetY - monster.y) / d) * step;
    if (!isTownPoint(nx, ny) && !isBlocked(nx, ny, monster.radius)) {
      monster.x = nx; monster.y = ny;
    }
    monster.facing = targetX >= monster.x ? 1 : -1;
  } else {
    // melee/ranged attack
    monster.attackCd -= dt;
    if (monster.attackCd <= 0) {
      monster.attackCd = monster.interval * (monster.enraged ? 0.75 : 1);
      const isRanged = monster.pattern === 'ranged';
      if (isRanged) {
        // projectile
        game.addProjectile(monster.x, monster.y - monster.radius, targetX, targetY - 12, 'arrow', monster.projectile || '#e2e8f0');
        // delayed hit
        const dmg = rollMonsterDamage(effectiveAttack(monster), targetArmor(game, targetKind, targetBot), monster.level);
        const aimX = targetX;
        const aimY = targetY;
        // Gecikmeli isabet oyun zamanına bağlı: sahne değişse veya yaratık
        // ölse bile 220 ms sonra hayalet hasar inmez. Hedef yerinden oynadıysa
        // ok yanından geçer: hareket ederek sıyrılmak mümkün.
        game.afterDelay(0.22, () => {
          if (monster.dead) return;
          if (monster.sceneId && monster.sceneId !== game.sceneId) return;
          if (targetKind === 'player' && game.player && !game.player.dead) {
            if (dist(game.player.x, game.player.y, aimX, aimY) > 70) return;
            game.damagePlayer(dmg, monster);
            applyOnHit(game, monster, true);
          } else if (targetBot && !targetBot.dead) {
            if (dist(targetBot.x, targetBot.y, aimX, aimY) > 70) return;
            game.bots.damageBot(targetBot, dmg);
            applyOnHit(game, monster, false, targetBot);
          }
        });
      } else {
        const dmg = rollMonsterDamage(effectiveAttack(monster), targetArmor(game, targetKind, targetBot), monster.level);
        if (targetKind === 'player') {
          game.damagePlayer(dmg, monster);
          applyOnHit(game, monster, true);
          game.addFx({ type: 'hit', x: player.x, y: player.y - 24, color: '#f87171', seed: Math.random() * 6, life: 0.25 });
        } else if (targetBot) {
          game.bots.damageBot(targetBot, dmg);
          applyOnHit(game, monster, false, targetBot);
        }
      }
    }
  }

  // boss summon: ikinci fazda daha sık ve ikişer çağırır (en fazla 8 yardımcı)
  if (monster.boss) {
    monster.summonCd = Math.max(0, monster.summonCd - dt);
    if (monster.summonCd <= 0 && monster.hp / monster.maxHp < 0.55 && (monster.addsSpawned || 0) < 8) {
      monster.summonCd = monster.enraged ? 9 : 14;
      const adds = ADD_TYPES[monster.typeId] || [];
      const count = monster.enraged ? 2 : 1;
      for (let i = 0; i < count && adds.length; i += 1) {
        const t = adds[Math.floor(Math.random() * adds.length)];
        const angle = Math.random() * Math.PI * 2;
        const sx = monster.x + Math.cos(angle) * 120;
        const sy = monster.y + Math.sin(angle) * 120;
        const add = createMonster(t, monster.level, sx, sy, { area: monster.area, runId: monster.runId });
        if (!add) continue;
        add.summonedBy = monster.id;
        add.sceneId = monster.sceneId;
        add.aggroUntil = game.time + 10;
        monster.addsSpawned = (monster.addsSpawned || 0) + 1;
        game.monsters.push(add);
        game.addFx({ type: 'nova', x: sx, y: sy, radius: 40, color: '#c084fc', life: 0.5 });
      }
    }
  }

  monster.x = clamp(monster.x, 26, MAP.w - 26);
  monster.y = clamp(monster.y, 26, MAP.h - 26);
}

function executeWindup(game, monster, w, targetKind, targetX, targetY, targetBot) {
  if (w.kind === 'slam') {
    game.addFx({ type: 'nova', x: w.x, y: w.y, radius: w.radius, color: '#f87171', life: 0.5 });
    // damage player if in radius
    const player = game.player;
    if (player && !player.dead) {
      const d = dist(player.x, player.y, w.x, w.y);
      if (d <= w.radius) {
        const dmg = rollMonsterDamage(effectiveAttack(monster) * 1.6, game.playerArmor(), monster.level);
        game.damagePlayer(dmg, monster);
        applyOnHit(game, monster, true);
        // stun on big slam
        if (monster.typeId === 'iceGolem' || monster.typeId === 'golem') {
          addStatus(player, 'stun', { time: game.time, duration: 0.9 });
        }
      }
    }
    if (targetBot) {
      const d = dist(targetBot.x, targetBot.y, w.x, w.y);
      if (d <= w.radius) {
        game.bots.damageBot(targetBot, rollMonsterDamage(effectiveAttack(monster) * 1.6, targetBot.armor || 0, monster.level));
        applyOnHit(game, monster, false, targetBot);
      }
    }
  } else if (w.kind === 'leap') {
    // Hiddet sıçrayışı: hedefin üstüne atlar ve indiği yerde alan hasarı verir.
    const dx = w.x - monster.x;
    const dy = w.y - monster.y;
    const dd = Math.hypot(dx, dy) || 1;
    const land = Math.min(dd, monster.chargeRange || 420);
    for (let i = 0; i < 5; i += 1) {
      game.addFx({
        type: 'dust',
        x: monster.x + (dx / dd) * (land * (i / 5)),
        y: monster.y + (dy / dd) * (land * (i / 5)),
        color: '#fca5a5',
        seed: i * 1.7,
        life: 0.45,
      });
    }
    const landX = clamp(monster.x + (dx / dd) * land, 26, MAP.w - 26);
    const landY = clamp(monster.y + (dy / dd) * land, 26, MAP.h - 26);
    // Duvara/kasabaya sıçramaz; engelli hedefte olduğu yere iner.
    if (!isBlocked(landX, landY, monster.radius) && !isTownPoint(landX, landY)) {
      monster.x = landX;
      monster.y = landY;
    }
    monster.attackCd = Math.min(monster.attackCd, 0.35);
    game.addFx({ type: 'nova', x: monster.x, y: monster.y, radius: w.radius, color: '#fca5a5', life: 0.55 });
    setShake(game, 2.6, 0.18);
    game.addFloatingText(monster.x, monster.y - monster.radius * 2.4, 'SIÇRAYIŞ', '#fca5a5', true);
    const player = game.player;
    if (player && !player.dead && dist(player.x, player.y, monster.x, monster.y) <= w.radius) {
      const dmg = rollMonsterDamage(effectiveAttack(monster) * 1.3, game.playerArmor(), monster.level);
      game.damagePlayer(dmg, monster);
      applyOnHit(game, monster, true);
      addStatus(player, 'stun', { time: game.time, duration: 0.55 });
    }
    if (targetBot && dist(targetBot.x, targetBot.y, monster.x, monster.y) <= w.radius) {
      game.bots.damageBot(targetBot, rollMonsterDamage(effectiveAttack(monster) * 1.2, targetBot.armor || 0, monster.level));
    }
  } else if (w.kind === 'charge') {
    // lunge toward aim
    const dx = w.aimX - monster.x;
    const dy = w.aimY - monster.y;
    const dd = Math.hypot(dx, dy) || 1;
    const distCharge = Math.min(monster.chargeRange || 340, dd);
    const steps = 8;
    const stepLen = distCharge / steps;
    for (let i = 0; i < steps; i += 1) {
      const nx = monster.x + (dx / dd) * stepLen;
      const ny = monster.y + (dy / dd) * stepLen;
      // Hücum duvardan/kasabadan geçemez: engelde durur, hasar menzili de
      // gerçek konuma göre hesaplanır.
      if (isBlocked(nx, ny, monster.radius) || isTownPoint(nx, ny)) break;
      monster.x = nx;
      monster.y = ny;
    }
    monster.x = clamp(monster.x, 26, MAP.w - 26);
    monster.y = clamp(monster.y, 26, MAP.h - 26);
    game.addFx({ type: 'slash', x: monster.x, y: monster.y, angle: Math.atan2(dy, dx), color: '#fca5a5', life: 0.25 });
    // hit if player in path
    const player = game.player;
    if (player && !player.dead) {
      // check proximity to end
      if (dist(player.x, player.y, monster.x, monster.y) <= monster.radius + 24) {
        const dmg = rollMonsterDamage(effectiveAttack(monster) * 1.4, game.playerArmor(), monster.level);
        game.damagePlayer(dmg, monster);
        applyOnHit(game, monster, true);
      }
    }
  } else if (w.kind === 'zone') {
    game.hazards.push({ x: w.x, y: w.y, radius: w.radius, dps: effectiveAttack(monster) * 0.25, until: game.time + (monster.zoneDuration || 3), delay: 0.4, acc: 0, color: '#fb923c', sceneId: game.sceneId });
    game.addFx({ type: 'nova', x: w.x, y: w.y, radius: w.radius, color: 'rgba(251,146,60,0.5)', life: 0.6 });
  } else if (w.kind === 'volley') {
    // 3 projectiles spread
    const baseAngle = Math.atan2(w.aimY - monster.y, w.aimX - monster.x);
    for (let i = -1; i <= 1; i += 1) {
      const a = baseAngle + i * 0.22;
      const tx = monster.x + Math.cos(a) * 260;
      const ty = monster.y + Math.sin(a) * 260;
      game.addProjectile(monster.x, monster.y - monster.radius, tx, ty, 'orb', monster.projectile || '#a3e635');
    }
    // Konik isabet: telegraph ile aynı alan. Arkasına geçen oyuncu sıyrılır.
    const player = game.player;
    if (player && !player.dead && volleyHits(monster, baseAngle, player)) {
      const dmg = rollMonsterDamage(effectiveAttack(monster) * 0.85, game.playerArmor(), monster.level);
      game.damagePlayer(dmg, monster);
      applyOnHit(game, monster, true);
    }
  }
}
