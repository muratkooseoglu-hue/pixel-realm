import { CLASSES, CLASS_LIST, xpNeeded } from '../data/classes.js';
import { generateItem } from '../data/items.js';
import { BOT_CHAT_LINES, randomBotName } from '../data/names.js';
import { MONSTER_TYPES } from '../data/monsters.js';
import { moveWithCollision } from '../world/world.js';
import { chance, clamp, dist, pick, rand, randInt, uid } from '../utils.js';

const BOT_COUNT = 9;

export class BotSystem {
  constructor(game) {
    this.game = game;
    this.bots = [];
    this.chatterTimer = rand(9, 16);
    this.usedNames = new Set();
  }

  spawnAll() {
    this.bots = [];
    const player = this.game.player;
    const saved = player?.progress?.bots && typeof player.progress.bots === 'object'
      ? player.progress.bots
      : {};
    // Kayıtlı adları önce rezerve et: yeni botlar aynı adı almasın.
    for (const state of Object.values(saved)) {
      if (state && typeof state.name === 'string') this.usedNames.add(state.name);
    }
    const classes = ['warrior', 'healer', 'ranger', 'mage', 'warrior', 'ranger', 'healer', 'mage', 'warrior'];
    // Kimlikler sabit (bot_0…bot_8): parti ve bot ilerlemesi yeniden yüklemede eşleşir.
    for (let i = 0; i < BOT_COUNT; i += 1) {
      const id = `bot_${i}`;
      const state = saved[id] || null;
      const fallback = i < 3 ? randInt(1, 3) : i < 6 ? randInt(4, 6) : randInt(7, 10);
      const level = state
        ? clamp(Math.round(Number(state.level) || fallback), 1, 60)
        : fallback;
      this.bots.push(this.createBot(level, classes[i] || pick(CLASS_LIST), id, state));
    }
  }

  /** Bot durumunu kayda yazar: seviye, altın ve takas stoğu oturumlar arasında korunur. */
  serialize() {
    const state = {};
    for (const bot of this.bots) {
      state[bot.id] = {
        name: bot.name,
        level: bot.level,
        xp: Math.max(0, Math.round(bot.xp || 0)),
        gold: Math.max(0, Math.round(bot.gold || 0)),
        tradeStock: Array.isArray(bot.tradeStock)
          ? bot.tradeStock.filter((item) => item && item.id && item.stats)
          : [],
      };
    }
    return state;
  }

  createBot(level, clsId = pick(CLASS_LIST), id = uid('bot'), saved = null) {
    const cls = CLASSES[clsId];
    const townX = 690 + rand(-240, 240);
    const townY = 900 + rand(-160, 160);
    const lvl = clamp(Math.round(Number(level) || 1), 1, 60);
    const bot = {
      id,
      name: typeof saved?.name === 'string' && saved.name
        ? saved.name
        : randomBotName(this.usedNames),
      cls: clsId,
      clsName: cls.name,
      color: cls.color,
      icon: cls.icon,
      level: lvl,
      xp: Number.isFinite(Number(saved?.xp)) ? Math.max(0, Math.round(Number(saved.xp))) : 0,
      gold: Number.isFinite(Number(saved?.gold))
        ? Math.max(0, Math.round(Number(saved.gold)))
        : randInt(180, 420) + lvl * 110,
      x: townX,
      y: townY,
      hp: 100,
      maxHp: 100,
      attack: 10,
      armor: 4,
      speed: rand(84, 108),
      radius: 13,
      target: null,
      attackCd: rand(0, 0.8),
      healCd: rand(1, 4),
      state: 'idle',
      wanderTimer: rand(1, 4),
      wanderX: townX,
      wanderY: townY,
      respawnTimer: 0,
      kills: 0,
      facing: 1,
      bob: rand(0, Math.PI * 2),
      partyId: null,
      sceneId: 'town',
      attackAnim: 0,
      weapon: generateItem({
        level: Math.max(1, lvl - 1),
        cls: clsId,
        slot: 'weapon',
        rarityBias: lvl > 5 ? 1 : 0.2,
      }),
    };
    this.applyStats(bot);
    // Bot doğarken tam canla başlar; eski kod 100 canla bırakıyordu.
    bot.hp = bot.maxHp;
    // Kayıtlı stok boşsa boş kalır: aksi hâlde her yenilemede bedava eşya
    // yeniden üretilirdi. Kayıt yoksa yeni stok üretilir.
    const stock = Array.isArray(saved?.tradeStock)
      ? saved.tradeStock.filter((item) => item && item.id && item.stats)
      : null;
    bot.tradeStock = stock || this.makeTradeStock(lvl, clsId);
    return bot;
  }

  /** Botun takas çantası: seviyesine yakın 2-4 eşya. Takasla aldıkları burada birikir. */
  makeTradeStock(level, clsId) {
    const count = randInt(2, 4);
    const stock = [];
    for (let i = 0; i < count; i += 1) {
      stock.push(generateItem({
        level: Math.max(1, level + randInt(-1, 2)),
        cls: chance(0.35) ? clsId : null,
        rarityBias: 0.5,
      }));
    }
    return stock;
  }

  applyStats(bot) {
    // Doğrusal büyüme geç oyunda botları tamamen dekor yapıyordu; hafif
    // üstel bileşen Sv60'ta grubu hâlâ anlamlı kılar.
    const growth = 1 + Math.min(0.9, Math.max(0, bot.level - 1) * 0.02);
    bot.maxHp = Math.round((110 + bot.level * 24) * growth);
    bot.hp = Math.min(bot.hp || bot.maxHp, bot.maxHp) || bot.maxHp;
    bot.attack = Math.round((9 + bot.level * 2.6) * growth);
    bot.armor = Math.round((3 + bot.level * 1.1) * growth);
  }

  update(frameDt) {
    this.chatterTimer -= frameDt;
    if (this.chatterTimer <= 0) {
      this.chatterTimer = rand(11, 22);
      const bot = pick(this.bots);
      if (bot) this.game.chat.bot(`${bot.name}: ${pick(BOT_CHAT_LINES)}`);
    }

    // Dünya bossu aktifken sahnedeki herkes (oyuncu başka yerde olsa bile)
    // arena savaşına katılır; hasar tablosu canlı kalır.
    const worldBoss = this.game.worldBoss?.activeMonster();
    const bossArenaUnwatched = !!worldBoss && this.game.sceneId !== worldBoss.sceneId;
    for (let index = 0; index < this.bots.length; index += 1) {
      const bot = this.bots[index];
      // LOD adımı yalnızca bu botu etkiler; döngü değişkenini değiştirmek
      // sonraki (yakın) botların da 0.15 sn'lik adımla simüle edilmesine yol açıyordu.
      let dt = frameDt;
      if (worldBoss && bot.state !== 'dead' && bot.sceneId === worldBoss.sceneId) {
        // Oyuncu arenada değilse (veya bot çok uzaktaysa) savaş 1/7 hızında
        // simüle edilir: hasar tablosu canlı kalır, her kare tam AI maliyeti
        // üretilmez. Daha önce 21 bot her karede tam hızda çalışıyordu.
        const viewer = this.game.player;
        const far = !viewer || dist(bot.x, bot.y, viewer.x, viewer.y) > 900;
        if (bossArenaUnwatched || far) {
          bot.bossLodAcc = (bot.bossLodAcc || 0) + dt;
          if (bot.bossLodAcc < 0.15) continue;
          dt = bot.bossLodAcc;
          bot.bossLodAcc = 0;
        }
        this.fightWorldBoss(bot, worldBoss, dt, index);
        continue;
      }
      // Yalnızca oyuncunun bulunduğu sahnedeki botlar simüle edilir.
      if (bot.sceneId && bot.sceneId !== this.game.sceneId) continue;
      // AI LOD: uzaktaki ve grupta olmayan botlar 1/7 hızında simüle edilir.
      // Görünmeyen kalabalık aynı karede tam AI maliyeti üretmez.
      const lodPlayer = this.game.player;
      if (!bot.partyId && lodPlayer && bot.state !== 'dead'
        && dist(bot.x, bot.y, lodPlayer.x, lodPlayer.y) > 900) {
        bot.lodAcc = (bot.lodAcc || 0) + dt;
        if (bot.lodAcc < 0.15) continue;
        dt = bot.lodAcc;
        bot.lodAcc = 0;
      }
      if (bot.state === 'dead') {
        bot.respawnTimer -= dt;
        if (bot.respawnTimer <= 0) {
          bot.state = 'idle';
          bot.hp = bot.maxHp;
          bot.x = 690 + rand(-120, 120);
          bot.y = 900 + rand(-100, 100);
          bot.sceneId = 'town';
          bot.target = null;
          bot.partyId = null;
          const player = this.game.player;
          if (player?.party) {
            player.party = player.party.filter((id) => id !== bot.id);
          }
        }
        continue;
      }

      bot.bob += dt * 2.2;
      bot.hp = Math.min(bot.maxHp, bot.hp + dt * (bot.maxHp * 0.012));
      bot.attackCd = Math.max(0, bot.attackCd - dt);
      bot.healCd = Math.max(0, bot.healCd - dt);
      bot.attackAnim = Math.max(0, bot.attackAnim - dt);

      const player = this.game.player;
      const inParty = bot.partyId === 'player' && player;
      const distToPlayer = player ? dist(bot.x, bot.y, player.x, player.y) : Infinity;

      // Şifacı botlar grubu iyileştirir
      if (inParty && bot.cls === 'healer' && bot.healCd <= 0) {
        const ally = this.findInjuredAlly(bot);
        if (ally) {
          this.healAlly(bot, ally);
          bot.healCd = 5;
        }
      }

      let target = null;
      if (inParty) {
        const playerTarget = player.target;
        if (playerTarget && !playerTarget.dead && dist(bot.x, bot.y, playerTarget.x, playerTarget.y) < 780) {
          target = playerTarget;
        } else if (distToPlayer < 620) {
          target = this.findTarget(bot, 420, true);
        }
      } else {
        target = this.findTarget(bot);
      }

      bot.target = target;

      if (target) {
        const d = dist(bot.x, bot.y, target.x, target.y);
        const reach = 36 + target.radius;
        if (d > reach) {
          this.moveToward(bot, target.x, target.y, dt);
        } else if (bot.attackCd <= 0) {
          bot.attackCd = rand(1.0, 1.35);
          bot.attackAnim = 0.2;
          bot.facing = target.x >= bot.x ? 1 : -1;
          const crit = chance(12);
          let dmg = bot.attack * rand(0.9, 1.15) * (crit ? 1.8 : 1);
          dmg *= 130 / (130 + target.armor * 2.4);
          this.game.damageMonster(target, Math.max(1, Math.round(dmg)), {
            crit,
            source: 'bot',
            attacker: bot,
          });
          if (target.dead) this.onKill(bot, target);
        }
      } else if (inParty) {
        if (distToPlayer > 78) {
          const index = Math.max(0, player.party.indexOf(bot.id));
          const angle = (index / 3) * Math.PI * 2;
          const tx = player.x + Math.cos(angle) * 68;
          const ty = player.y + Math.sin(angle) * 52;
          this.moveToward(bot, tx, ty, dt, bot.speed * 1.05);
        }
      } else {
        this.wander(bot, dt);
      }
    }
  }

  /** Dünya bossu savaşı: botlar çember olur, boss'a vurur ve sıralamaya girer. */
  fightWorldBoss(bot, boss, dt, slotIndex = 0) {
    bot.bob += dt * 2.2;
    bot.hp = Math.min(bot.maxHp, bot.hp + dt * (bot.maxHp * 0.012));
    bot.attackCd = Math.max(0, bot.attackCd - dt);
    bot.attackAnim = Math.max(0, bot.attackAnim - dt);

    // Yuva indeksi döngüden gelir: `indexOf` her bot için O(n) tarama yapıyordu.
    const angle = (Math.max(0, slotIndex) % 16) / 16 * Math.PI * 2;
    const radius = boss.radius + 26;
    const tx = boss.x + Math.cos(angle) * radius;
    const ty = boss.y + Math.sin(angle) * radius;
    const d = dist(bot.x, bot.y, tx, ty);
    if (d > 24) this.moveToward(bot, tx, ty, dt, bot.speed);
    bot.facing = boss.x >= bot.x ? 1 : -1;

    if (d < boss.radius + 90 && bot.attackCd <= 0) {
      bot.attackCd = rand(1.0, 1.35);
      bot.attackAnim = 0.2;
      // Dünya bossu hasarı da botun gerçek saldırısından gelir (seviye
      // formülü kopyalanmıştı ve ekipman/seviye büyümesini yok sayıyordu).
      const dmg = Math.round(bot.attack * 0.8 * rand(0.9, 1.15));
      this.game.damageMonster(boss, dmg, { source: 'bot', attacker: bot, dot: true });
      if (chance(0.18) && this.game.sceneId === boss.sceneId) {
        this.game.addFx({
          type: 'hit',
          x: boss.x + rand(-boss.radius, boss.radius) * 0.55,
          y: boss.y - rand(0, boss.radius * 0.7),
          color: '#fca5a5',
          seed: rand(0, 6),
          life: 0.22,
        });
      }
    }
  }

  findTarget(bot, maxDist = 950, ignoreZone = false) {
    const wantedZone = bot.level <= 5 ? 'forest' : 'ruins';
    let best = null;
    let bestDist = maxDist;
    for (const monster of this.game.monsters) {
      if (monster.dead) continue;
      if (monster.sceneId && bot.sceneId && monster.sceneId !== bot.sceneId) continue;
      const type = MONSTER_TYPES[monster.typeId];
      if (!type) continue;
      if (monster.boss && bot.level < 8) continue;
      if (!ignoreZone && type.zone !== wantedZone) continue;
      if (!ignoreZone && monster.level > bot.level + 3) continue;
      const d = dist(bot.x, bot.y, monster.x, monster.y);
      if (d < bestDist) {
        bestDist = d;
        best = monster;
      }
    }
    return best;
  }

  findInjuredAlly(bot) {
    const player = this.game.player;
    if (!player) return null;
    const candidates = [];
    if (dist(bot.x, bot.y, player.x, player.y) < 420) {
      candidates.push({ kind: 'player', ref: player, ratio: player.hp / player.stats.maxHp });
    }
    for (const other of this.bots) {
      if (other === bot || other.state === 'dead' || other.partyId !== bot.partyId) continue;
      if (dist(bot.x, bot.y, other.x, other.y) > 420) continue;
      candidates.push({ kind: 'bot', ref: other, ratio: other.hp / other.maxHp });
    }
    candidates.push({ kind: 'bot', ref: bot, ratio: bot.hp / bot.maxHp });
    candidates.sort((a, b) => a.ratio - b.ratio);
    const weakest = candidates[0];
    if (!weakest || weakest.ratio > 0.82) return null;
    return weakest;
  }

  healAlly(bot, ally) {
    const maxHp = ally.kind === 'player' ? this.game.player.stats.maxHp : ally.ref.maxHp;
    const amount = Math.round(maxHp * 0.2 + bot.level * 4);
    if (ally.kind === 'player') {
      const player = ally.ref;
      const before = player.hp;
      player.hp = Math.min(player.stats.maxHp, player.hp + amount);
      const healed = Math.round(player.hp - before);
      if (healed > 0) {
        this.game.addFloatingText(player.x, player.y - 46, `+${healed}`, '#5eead4', false);
        this.game.addFx({ type: 'heal', x: player.x, y: player.y - 30, color: '#5eead4', life: 0.5 });
        this.game.hud.refresh();
      }
    } else {
      const other = ally.ref;
      const before = other.hp;
      other.hp = Math.min(other.maxHp, other.hp + amount);
      const healed = Math.round(other.hp - before);
      if (healed > 0) {
        this.game.addFloatingText(other.x, other.y - 40, `+${healed}`, '#5eead4', false);
        this.game.addFx({ type: 'heal', x: other.x, y: other.y - 24, color: '#5eead4', life: 0.5 });
      }
    }
  }

  wander(bot, dt) {
    bot.wanderTimer -= dt;
    if (bot.wanderTimer <= 0) {
      bot.wanderTimer = rand(2, 5);
      const bounds = this.game.world.bounds;
      const zone = { x: 80, y: 80, w: bounds.w - 160, h: bounds.h - 160 };
      bot.wanderX = clamp(zone.x + Math.random() * zone.w, zone.x, zone.x + zone.w);
      bot.wanderY = clamp(zone.y + Math.random() * zone.h, zone.y, zone.y + zone.h);
    }
    const d = dist(bot.x, bot.y, bot.wanderX, bot.wanderY);
    if (d > 20) this.moveToward(bot, bot.wanderX, bot.wanderY, dt, bot.speed * 0.6);
  }

  moveToward(bot, tx, ty, dt, speed = bot.speed) {
    const dx = tx - bot.x;
    const dy = ty - bot.y;
    const d = Math.hypot(dx, dy) || 1;
    const step = speed * dt;
    const moved = moveWithCollision(bot.x, bot.y, (dx / d) * step, (dy / d) * step, bot.radius);
    bot.x = moved.x;
    bot.y = moved.y;
    if (Math.abs(dx) > 2) bot.facing = dx >= 0 ? 1 : -1;
    bot.x = clamp(bot.x, 40, this.game.world.bounds.w - 40);
    bot.y = clamp(bot.y, 40, this.game.world.bounds.h - 40);
  }

  onKill(bot, monster) {
    bot.kills += 1;
    bot.xp += monster.xp;
    const need = xpNeeded(bot.level);
    if (bot.xp >= need && bot.level < 60) {
      bot.xp -= need;
      bot.level += 1;
      this.applyStats(bot);
      bot.hp = bot.maxHp;
      this.game.chat.level(`${bot.name} ${bot.level}. seviyeye ulaştı!`);
    }

    if (bot.partyId) {
      if (monster.boss) this.game.chat.system(`Grubunuz Lanetli Muhafız'ı devirdi!`);
      return;
    }

    if (monster.boss) {
      this.game.chat.loot(`${bot.name}, Lanetli Muhafız'ı devirdi!`);
      this.game.ui.toast(`${bot.name} mini-boss'u devirdi.`, 'warn');
    }

    if (chance(monster.boss ? 0.75 : 0.03)) {
      const { randomRareReward } = this.game.lootApi;
      const reward = randomRareReward(Math.max(3, monster.level));
      this.game.chat.loot(`${bot.name} adlı oyuncu ${reward.name} düşürdü!`);
      if (chance(0.55)) this.game.market.addBotListing(true);
    }
  }

  grantPartyXp(monster) {
    const player = this.game.player;
    if (!player || !player.party?.length) return;
    for (const bot of this.bots) {
      if (bot.partyId !== 'player' || bot.state === 'dead') continue;
      if (bot.level >= 60) continue;
      if (dist(bot.x, bot.y, monster.x, monster.y) > 700) continue;
      bot.xp += Math.round(monster.xp * 0.5);
      const need = xpNeeded(bot.level);
      if (bot.xp >= need) {
        bot.xp -= need;
        bot.level += 1;
        this.applyStats(bot);
        bot.hp = bot.maxHp;
        this.game.chat.level(`${bot.name} ${bot.level}. seviyeye ulaştı!`);
      }
    }
  }

  damageBot(bot, amount) {
    if (bot.state === 'dead') return;
    bot.hp -= amount;
    this.game.addFloatingText(bot.x, bot.y - 20, `${Math.round(amount)}`, '#fca5a5', false);
    if (bot.hp <= 0) {
      bot.hp = 0;
      bot.state = 'dead';
      bot.respawnTimer = 6;
      bot.target = null;
      this.game.chat.system(`${bot.name} yenildi ve kasabaya döndü.`);
      if (bot.partyId) {
        const player = this.game.player;
        if (player) player.party = player.party.filter((id) => id !== bot.id);
        this.game.partyUI.refresh();
      }
    }
  }
}
