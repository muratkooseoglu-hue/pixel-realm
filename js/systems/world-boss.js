import { INVENTORY_SIZE } from '../config.js';
import { createMonster } from '../data/monsters.js';
import { generateItem } from '../data/items.js';
import { addTitle } from './progress.js';
import { rand, randInt } from '../utils.js';
import { claimWorldBossDaily } from './revamp.js';
import { isStunned } from './status.js';
import { openWeakPoint } from './weakpoint.js';
import { setShake } from './shake.js';

/**
 * Dünya bossu.
 *
 * - Kıyamet Arenası ayrı bir haritadır; her saatin :00 ve :30'unda (gerçek
 *   saat) orada doğar ve 15 dakika açık kalır. Doğuşundan 10 dakika önce
 *   büyük duyuru yapılır (5. ve 1. dakikada hatırlatılır); GM panelinden elle
 *   de çağrılabilir.
 * - Boss ağır adımlarla arenada dolaşır: her adımda yer titrer, toz kalkar.
 * - Hasar veren herkes (oyuncu + botlar) canlı hasar tablosuna yazılır.
 * - Boss ölürse ya da süre dolarsa hasar sırasına göre kademeli ödül verilir
 *   (top 1 > 3 > 5 > 10 > 20 > katılım). Eşya ödülleri oyuncunun seviyesine
 *   göre üretilir; dengeyi bozmamak için süre dolduğunda yarıya iner.
 * - Can %25'in altına düşünce çıldırır: %50 daha az hasar alır ve skill
 *   döngüsü iki kat hızlanır.
 * - Arenada ölüm cezası yoktur; oyuncu 5 saniye sonra güneydeki güvenli
 *   kampta doğar. Kamp, boss hasarına kapalıdır.
 */

export const WORLD_BOSS_NAME = 'Kıyamet Bekçisi Karnak';
export const WORLD_BOSS_HP = 600000;
export const WORLD_BOSS_DURATION_MS = 15 * 60 * 1000;
export const WORLD_BOSS_ENRAGE_AT = 0.25;
export const WORLD_BOSS_SCHEDULE_MINUTE = 30;
export const WORLD_BOSS_PRE_ANNOUNCE_MS = 10 * 60 * 1000;
export const WORLD_BOSS_ANNOUNCE_STEPS = [10, 5, 1];
export const WORLD_BOSS_ARENA = { scene: 'bossarena', x: 800, y: 520 };
export const WORLD_BOSS_SAFE = { x: 800, y: 1110, radius: 150 };
// Boss'un dolaşabildiği alan: meydanın ortası. Güvenli kamp bu alanın dışındadır.
export const WORLD_BOSS_ROAM = { x0: 470, y0: 350, x1: 1130, y1: 780 };
export const WORLD_BOSS_MILITIA = 12;
// Arena 15 dakika sürüyor: yardımcılar sınırsız birikirse hem AI hem çizim
// maliyeti doğrusal büyür (15 dakikada 90 yaratık). Sınır + ömür, mekaniği
// korurken kalabalığı sabit tutar.
export const WORLD_BOSS_ADD_CAP = 6;
export const WORLD_BOSS_ADD_LIFE = 45;

/**
 * Sıraya göre ödül. `timedOut` true ise süre dolmuştur: altın ve malzeme
 * yarıya iner, eşya ve unvan verilmez.
 */
export function worldBossRewardFor(rank, timedOut = false) {
  const reward = { gold: 400, forge: 2, essence: 1, evo: 0, itemRarity: null, title: null };
  if (rank <= 20) { reward.gold = 700; reward.essence = 2; }
  if (rank <= 10) { reward.gold = 1000; reward.essence = 3; reward.evo = 1; }
  if (rank <= 5) { reward.gold = 1400; reward.essence = 4; reward.evo = 2; }
  if (rank <= 3) { reward.gold = 2000; reward.essence = 6; reward.evo = 3; reward.itemRarity = 'rare'; }
  if (rank === 1) {
    reward.gold = 3000;
    reward.essence = 8;
    reward.evo = 5;
    reward.itemRarity = 'epic';
    reward.title = 'Kıyamet Kırıcı';
  }
  if (timedOut) {
    reward.gold = Math.round(reward.gold * 0.5);
    reward.essence = Math.max(1, Math.round(reward.essence * 0.5));
    reward.evo = 0;
    reward.itemRarity = null;
    reward.title = null;
  }
  return reward;
}

/**
 * Katkı tablosu satırları: sıra, hasar payı ve sıraya göre ödül.
 * UI yalnızca bu satırları çizer; sıralama `ranked()` çıktısını izler.
 */
export function contributionRows(entries, timedOut = false) {
  const list = Array.isArray(entries) ? entries : [];
  const total = list.reduce((sum, entry) => sum + Math.max(0, Number(entry.damage) || 0), 0);
  return list.map((entry, index) => ({
    ...entry,
    rank: index + 1,
    share: total > 0 ? Math.max(0, Number(entry.damage) || 0) / total : 0,
    reward: worldBossRewardFor(index + 1, timedOut),
    total,
  }));
}

function slotStart(now) {
  const date = new Date(now);
  const minute = date.getMinutes() < WORLD_BOSS_SCHEDULE_MINUTE ? 0 : WORLD_BOSS_SCHEDULE_MINUTE;
  date.setMinutes(minute, 0, 0);
  return date.getTime();
}

function clockLabel(timestamp) {
  const date = new Date(timestamp);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function mmss(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

export class WorldBossSystem {
  constructor(game) {
    this.game = game;
    this.active = false;
    this.monster = null;
    this.participants = new Map();
    this.startedAt = 0;
    this.endsAt = 0;
    this.skillTimer = 0;
    this.cycleIndex = 0;
    this.queue = [];
    this.enraged = false;
    this.lastSlot = null;
    this.announcedSlot = null;
    this.uiTick = 0;
    this.result = null;
    this.resultUntil = 0;
    this.summonedBots = [];
    this.stepTimer = 0;
    this.windowKey = null;
    this.announced = new Set();
    this.alert = null;
  }

  activeMonster() {
    return this.active && this.monster && !this.monster.dead ? this.monster : null;
  }

  nextSpawnInfo(now = Date.now()) {
    const start = slotStart(now);
    const next = start > now ? start : start + WORLD_BOSS_SCHEDULE_MINUTE * 60 * 1000;
    return { at: next, ms: next - now, label: clockLabel(next) };
  }

  /** Zamanlanmış boss penceresini denetler; paneli de burada günceller. */
  update(dt) {
    const now = Date.now();
    if (!this.active) {
      this.checkSchedule(now);
      if (this.result && now < this.resultUntil) {
        this.uiTick -= dt;
        if (this.uiTick <= 0) {
          this.uiTick = 0.25;
          this.game.worldBossUI?.refresh();
        }
      } else if (this.result) {
        this.result = null;
        this.game.worldBossUI?.refresh();
      } else if (this.nextSpawnInfo(now).ms <= WORLD_BOSS_PRE_ANNOUNCE_MS) {
        // Duyuru bandı ve panel geri sayımı 10 dakika boyunca canlı kalır.
        this.uiTick -= dt;
        if (this.uiTick <= 0) {
          this.uiTick = 0.4;
          this.game.worldBossUI?.refresh();
        }
      }
      return;
    }

    const boss = this.monster;
    if (!boss || boss.dead) return;

    if (now >= this.endsAt) {
      this.finish('timeout');
      return;
    }

    // Kesilebilir skill sersemletmeyle bozulur; süresi biten cast temizlenir.
    if (boss.cast) {
      if (boss.cast.interruptible && isStunned(boss, this.game.time)) {
        this.interrupt(boss);
      } else if (this.game.time >= boss.cast.until) {
        this.clearCast(boss);
      }
    }

    // Ağır ama durdurulamaz: hedefe doğru yavaşça yürür, her adımda yer titrer.
    this.moveBoss(boss, dt);

    if (!this.enraged && boss.hp / boss.maxHp <= WORLD_BOSS_ENRAGE_AT) this.enrage(boss);

    this.processQueue();

    // Ölü/süresi dolmuş yardımcıları düzenli temizle (her karede tarama yok).
    this.addsTick = (this.addsTick || 0) - dt;
    if (this.addsTick <= 0) {
      this.addsTick = 0.5;
      this.pruneAdds(boss);
    }

    this.skillTimer -= dt;
    if (this.skillTimer <= 0) {
      this.skillTimer = this.enraged ? 4.2 : 7.6;
      this.castNextSkill();
    }

    this.uiTick -= dt;
    if (this.uiTick <= 0) {
      this.uiTick = 0.3;
      this.game.worldBossUI?.refresh();
    }
  }

  checkSchedule(now = Date.now()) {
    const start = slotStart(now);
    const next = start > now ? start : start + WORLD_BOSS_SCHEDULE_MINUTE * 60 * 1000;
    const remaining = next - now;

    if (this.windowKey !== next) {
      this.windowKey = next;
      this.announced.clear();
    }

    // 10 dakikalık büyük duyuru ve 5./1. dakika hatırlatmaları. Oyuncu
    // pencereye geç girdiyse yalnızca en yakın eşik duyurulur (üst üste binmez).
    const due = WORLD_BOSS_ANNOUNCE_STEPS
      .filter((minutes) => remaining <= minutes * 60 * 1000 && !this.announced.has(minutes))
      .sort((a, b) => a - b);
    if (due.length) {
      for (const minutes of due) this.announced.add(minutes);
      this.announce(due[0], next, Math.max(1, Math.ceil(remaining / 60000)));
    }

    if (now - start < 30000 && this.lastSlot !== start) {
      this.lastSlot = start;
      this.summon({ scheduled: true });
    }
  }

  /** Büyük duyuru: sohbet, toast ve üstteki kırmızı uyarı bandı. */
  announce(minutes, next, leftMinutes = null) {
    const label = clockLabel(next);
    const left = leftMinutes ?? Math.max(1, Math.ceil((next - Date.now()) / 60000));
    const big = minutes >= 10;
    this.alert = { minutes: left, at: next, label, until: Date.now() + (big ? 30000 : 15000) };
    const head = big ? 'DÜNYA BOSSU UYANIYOR' : 'DÜNYA BOSSU YAKLAŞIYOR';
    this.game.chat?.system(`[Dünya Bossu] ${head}: ${WORLD_BOSS_NAME}, ${left} dakika sonra Kıyamet Arenası'nda (${label}) doğacak.`);
    this.game.chat?.system(`[Dünya Bossu] Hazırlan: kasaba güneydoğusundaki Kıyamet Kapısı'ndan arenaya geç. Ölüm cezasız, ödüller hasar sırasına göre.`);
    this.game.ui?.toast(`Dünya bossu ${left} dk sonra Kıyamet Arenası'nda!`, big ? 'legendary' : 'warn');
    this.game.worldBossUI?.refresh(true);
  }

  /** Dünya bossu için ayrı haritaya giriş noktası. */
  get sceneId() {
    return WORLD_BOSS_ARENA.scene;
  }

  isSafeCamp(x, y) {
    return Math.hypot(x - WORLD_BOSS_SAFE.x, y - WORLD_BOSS_SAFE.y) <= WORLD_BOSS_SAFE.radius;
  }

  /** Kamera sarsıntısı yalnızca arenadayken hissedilir. */
  shake(amount, life) {
    if (this.game.sceneId !== WORLD_BOSS_ARENA.scene) return;
    setShake(this.game, amount, life);
  }

  pickBossTarget(boss) {
    const player = this.game.player;
    if (player && !player.dead && this.game.sceneId === WORLD_BOSS_ARENA.scene) {
      if (!this.isSafeCamp(player.x, player.y)) return { x: player.x, y: player.y, player: true };
    }
    let best = null;
    let bestDist = Infinity;
    for (const bot of this.game.bots?.bots || []) {
      if (bot.state === 'dead' || bot.sceneId !== WORLD_BOSS_ARENA.scene) continue;
      const d = Math.hypot(bot.x - boss.x, bot.y - boss.y);
      if (d < bestDist) { bestDist = d; best = bot; }
    }
    return best ? { x: best.x, y: best.y, player: false } : null;
  }

  /** Yavaş takip, adım sarsıntısı ve zemin tozu. */
  moveBoss(boss, dt) {
    const target = this.pickBossTarget(boss);
    boss.walking = false;
    if (!target) { this.stepTimer = Math.max(0, this.stepTimer - dt); return; }

    const dx = target.x - boss.x;
    const dy = target.y - boss.y;
    const distance = Math.hypot(dx, dy) || 1;
    const stop = boss.radius + 74;
    if (distance > stop) {
      const speed = this.enraged ? 38 : 24;
      boss.x += (dx / distance) * speed * dt;
      boss.y += (dy / distance) * speed * dt;
      boss.walking = true;
      boss.facing = dx >= 0 ? 1 : -1;
      // Sürekli titreme kaldırıldı: yürüyen boss'un ağırlığı zaten adım
      // anlarındaki sarsıntı ve toz efektleriyle hissediliyor. Her karede
      // yeni sarsıntı kurmak ekranı savaş boyunca titretiyordu.
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = this.enraged ? 0.58 : 0.92;
        this.footstep(boss);
      }
    } else {
      this.stepTimer = 0.24;
    }

    boss.x = Math.max(WORLD_BOSS_ROAM.x0, Math.min(WORLD_BOSS_ROAM.x1, boss.x));
    boss.y = Math.max(WORLD_BOSS_ROAM.y0, Math.min(WORLD_BOSS_ROAM.y1, boss.y));
  }

  footstep(boss) {
    const game = this.game;
    this.shake(this.enraged ? 9 : 6, 0.26);
    this.fx({ type: 'shock', x: boss.x, y: boss.y + 4, radius: 120, color: '#f59e0b', life: 0.7, maxLife: 0.7 });
    this.fx({ type: 'dust', x: boss.x + rand(-24, 24), y: boss.y + 2, color: '#a8a29e', life: 0.7, seed: rand(0, 6) });
    this.fx({ type: 'quake', x: boss.x, y: boss.y + 6, radius: 95, color: '#fbbf24', life: 0.9, maxLife: 0.9 });
  }

  /** Boss'u çağırır. `manual` GM panelinden gelir. */
  summon({ manual = false } = {}) {
    const game = this.game;
    if (this.active) {
      if (manual) game.ui?.toast('Dünya bossu zaten aktif.', 'warn');
      return false;
    }
    const player = game.player;
    if (!player) return false;

    const boss = createMonster('worldTitan', 60, WORLD_BOSS_ARENA.x, WORLD_BOSS_ARENA.y, { danger: 1 });
    if (!boss) return false;
    boss.name = WORLD_BOSS_NAME;
    boss.baseName = WORLD_BOSS_NAME;
    boss.maxHp = WORLD_BOSS_HP;
    boss.hp = WORLD_BOSS_HP;
    boss.sceneId = WORLD_BOSS_ARENA.scene;
    boss.worldBoss = true;
    // Ağır gövde kendi sistemimizle yürür; AI'nın hızı sıfır kalır.
    boss.rooted = true;
    boss.speed = 0;
    boss.boss = true;
    boss.level = 60;
    boss.aggroUntil = 0;
    boss.damageTakenMult = 1;
    boss.respawnTimer = Infinity;
    boss.walking = false;
    boss.homeX = WORLD_BOSS_ARENA.x;
    boss.homeY = WORLD_BOSS_ARENA.y;
    game.monsters.push(boss);

    this.monster = boss;
    this.active = true;
    this.lastHitId = null;
    this.lastHitAt = 0;
    this.participants = new Map();
    this.startedAt = Date.now();
    this.endsAt = this.startedAt + WORLD_BOSS_DURATION_MS;
    this.skillTimer = 4.5;
    this.cycleIndex = 0;
    this.queue = [];
    this.enraged = false;
    this.result = null;
    this.resultUntil = 0;
    this.uiTick = 0;
    this.stepTimer = 0.6;
    this.addsTick = 0;
    this.alert = null;
    boss.cast = null;
    this.exposedUntil = 0;

    this.gatherBots();

    game.chat?.system(`[Dünya Bossu] ${WORLD_BOSS_NAME} Kıyamet Arenası'nda belirdi! 15 dakika boyunca savaş açık.`);
    game.chat?.system('[Dünya Bossu] Verilen hasar sol panelde canlı işlenir; ödüller hasar sırasına göre dağıtılır.');
    game.ui?.toast(`Dünya Bossu: ${WORLD_BOSS_NAME}! (15 dakika)`, 'legendary');
    this.fx({ type: 'quake', x: boss.x, y: boss.y, radius: 380, color: '#fbbf24', life: 1.6, maxLife: 1.6 });
    this.fx({ type: 'shock', x: boss.x, y: boss.y + 6, radius: 340, color: '#f97316', life: 1.4, maxLife: 1.4 });
    this.fx({ type: 'vortex', x: boss.x, y: boss.y, radius: 300, color: '#fbbf24', life: 1.8, maxLife: 1.8 });
    this.shake(14, 0.9);
    this.game.worldBossUI?.refresh(true);
    return true;
  }

  /** Botları arenaya toplar; kalabalık dünya bossu için milis ekler. */
  gatherBots() {
    const game = this.game;
    const bots = game.bots?.bots || [];
    this.summonedBots = [];

    for (const bot of bots) {
      if (bot.state === 'dead') {
        bot.state = 'idle';
        bot.hp = bot.maxHp;
        bot.respawnTimer = 0;
      }
      bot.sceneId = WORLD_BOSS_ARENA.scene;
      bot.target = null;
      const angle = rand(0, Math.PI * 2);
      const radius = rand(210, 330);
      bot.x = WORLD_BOSS_ARENA.x + Math.cos(angle) * radius;
      bot.y = WORLD_BOSS_ARENA.y + Math.sin(angle) * radius;
    }

    for (let i = 0; i < WORLD_BOSS_MILITIA; i += 1) {
      const level = randInt(18, 38);
      const bot = game.bots?.createBot(level);
      if (!bot) continue;
      bot.militia = true;
      bot.sceneId = WORLD_BOSS_ARENA.scene;
      const angle = (i / WORLD_BOSS_MILITIA) * Math.PI * 2;
      const radius = rand(160, 300);
      bot.x = WORLD_BOSS_ARENA.x + Math.cos(angle) * radius;
      bot.y = WORLD_BOSS_ARENA.y + Math.sin(angle) * radius;
      bot.wanderX = bot.x;
      bot.wanderY = bot.y;
      bots.push(bot);
      this.summonedBots.push(bot);
    }
  }

  releaseBots() {
    const game = this.game;
    for (const bot of this.summonedBots) {
      bot.militia = false;
    }
    // Etkinlik bitince normal botlar kasabaya döner; arenada mahsur kalmaz.
    for (const bot of game.bots?.bots || []) {
      if (bot.sceneId !== WORLD_BOSS_ARENA.scene) continue;
      bot.sceneId = 'town';
      bot.state = 'idle';
      bot.hp = bot.maxHp;
      bot.target = null;
      bot.x = 690 + rand(-220, 220);
      bot.y = 900 + rand(-150, 150);
    }
    if (game.bots?.bots) {
      const ids = new Set(this.summonedBots.map((bot) => bot.id));
      game.bots.bots = game.bots.bots.filter((bot) => !ids.has(bot.id));
      if (game.player?.party) game.player.party = game.player.party.filter((id) => !ids.has(id));
    }
    this.summonedBots = [];
  }

  /** Kıyamet Kapısı yalnızca etkinlik penceresinde açıktır. */
  isEventWindow(now = Date.now()) {
    if (this.active) return true;
    return this.nextSpawnInfo(now).ms <= WORLD_BOSS_PRE_ANNOUNCE_MS;
  }

  entryFor(options) {
    const player = this.game.player;
    const isPlayer = options.source === 'player';
    const bot = options.attacker;
    const id = isPlayer ? 'player' : bot?.id;
    if (!id) return null;
    let entry = this.participants.get(id);
    if (!entry) {
      entry = {
        id,
        name: isPlayer ? player.name : (bot.name || 'Milis'),
        cls: isPlayer ? player.cls : bot.cls,
        level: isPlayer ? player.level : (bot.level || 1),
        damage: 0,
        isPlayer,
      };
      this.participants.set(id, entry);
    }
    return entry;
  }

  /** Game.damageMonster'dan çağrılır; yalnızca bu boss'a gelen hasarı işler. */
  recordDamage(monster, damage, options = {}) {
    if (!this.active || monster !== this.monster) return;
    if (!(damage > 0)) return;
    const entry = this.entryFor(options);
    if (!entry) return;
    entry.damage += damage;
    this.lastHitId = entry.id;
    this.lastHitAt = Date.now();
  }

  enrage(boss) {
    this.enraged = true;
    boss.enraged = true;
    boss.damageTakenMult = 0.5;
    this.skillTimer = 1.2;
    this.game.chat?.system(`[Dünya Bossu] ${WORLD_BOSS_NAME} ÇILDIRDI! Gelen hasar yarıya indi, skill döngüsü hızlandı.`);
    this.text(boss.x, boss.y - boss.radius * 3.1, 'KIYAMET ÖFKESİ', '#ef4444', true);
    this.fx({ type: 'quake', x: boss.x, y: boss.y, radius: 430, color: '#ef4444', life: 1.5, maxLife: 1.5 });
    this.fx({ type: 'shock', x: boss.x, y: boss.y, radius: 380, color: '#f97316', life: 1.3, maxLife: 1.3 });
    this.fx({ type: 'vortex', x: boss.x, y: boss.y, radius: 300, color: '#ef4444', life: 1.6, maxLife: 1.6 });
    this.shake(16, 1.1);
    for (const bot of this.game.bots?.bots || []) {
      if (bot.state === 'dead' || bot.sceneId !== WORLD_BOSS_ARENA.scene) continue;
      this.game.bots.damageBot(bot, Math.round(boss.attack * 0.8));
    }
    // Öfke anında sırt çekirdeği açılır: "%50 az hasar"ın panzehiri konumlanmak.
    openWeakPoint(this.game, boss);
    this.game.ui?.toast('Dünya bossu çıldırdı: %50 daha az hasar alıyor — zayıf noktayı vur!', 'bad');
  }

  say(text) {
    const boss = this.monster;
    this.game.chat?.system(`[Dünya Bossu] ${boss?.name || WORLD_BOSS_NAME}: ${text}!`);
    if (boss) {
      this.text(boss.x, boss.y - boss.radius * 2.7, text, '#fbbf24', true);
    }
  }

  queueAt(delay, fn) {
    this.queue.push({ at: this.game.time + delay, fn });
  }

  processQueue() {
    if (!this.queue.length) return;
    const due = this.queue.filter((entry) => entry.at <= this.game.time);
    this.queue = this.queue.filter((entry) => entry.at > this.game.time);
    for (const entry of due) {
      try {
        entry.fn();
      } catch {
        // Etkinlik akışı bir skill hatasında durmasın.
      }
    }
  }

  inArena() {
    return this.game.sceneId === WORLD_BOSS_ARENA.scene;
  }

  /**
   * Büyük skill'in okunabilir cast penceresini başlatır. `interruptible`
   * false ise bar kırmızıdır ve sersemletmeyle kesilemez.
   */
  beginCast(boss, kind, label, duration, interruptible = true) {
    const now = this.game.time;
    boss.castUntil = now + duration;
    boss.cast = {
      kind,
      label,
      start: now,
      until: now + duration,
      duration,
      interruptible,
    };
    return boss.cast;
  }

  clearCast(boss) {
    if (!boss) return;
    boss.cast = null;
    boss.castUntil = 0;
  }

  /** Sersemletme cast'ı keser; 4 saniyelik açık pencere açar. */
  interrupt(boss) {
    const cast = boss?.cast;
    if (!cast || !cast.interruptible) return false;
    this.clearCast(boss);
    this.queue = [];
    this.skillTimer = 4.2;
    this.exposedUntil = this.game.time + 4;
    this.game.chat?.system(`[Dünya Bossu] ${cast.label} kesildi! 4 saniye açık verdin.`);
    this.game.ui?.toast('Boss kesildi — 4 saniye %50 fazla hasar!', 'good');
    this.fx({ type: 'shock', x: boss.x, y: boss.y, radius: 190, color: '#7dd3fc', life: 0.6, maxLife: 0.6 });
    this.text(boss.x, boss.y - boss.radius * 2.7, 'KESİLDİ', '#7dd3fc', true);
    return true;
  }

  isExposed(now = this.game.time) {
    return this.exposedUntil > now;
  }

  /** Boss efektleri her zaman arenaya etiketlenir; kasabada çizilmez. */
  fx(effect) {
    this.game.addFx?.({ ...effect, sceneId: WORLD_BOSS_ARENA.scene });
  }

  /** Boss'un uçan yazıları da arenaya bağlıdır. */
  text(x, y, label, color, crit = false) {
    this.game.addFloatingText?.(x, y, label, color, crit, WORLD_BOSS_ARENA.scene);
  }

  hitPlayer(x, y, radius, damage) {
    if (!this.inArena()) return;
    const player = this.game.player;
    if (!player || player.dead) return;
    // Güvenli kamp kutsal alandır: boss hasarı buraya işlemez.
    if (this.isSafeCamp(player.x, player.y)) return;
    if (Math.hypot(player.x - x, player.y - y) > radius) return;
    this.game.damagePlayer(damage, this.monster);
    this.fx({ type: 'impact', x: player.x, y: player.y - 20, radius: 22, color: '#ef4444', life: 0.3 });
  }

  hitBots(x, y, radius, damage) {
    if (!this.inArena()) return;
    for (const bot of this.game.bots?.bots || []) {
      if (bot.state === 'dead' || bot.sceneId !== WORLD_BOSS_ARENA.scene) continue;
      if (Math.hypot(bot.x - x, bot.y - y) > radius) continue;
      this.game.bots.damageBot(bot, Math.round(damage * 0.45));
    }
  }

  castNextSkill() {
    const boss = this.monster;
    if (!boss || boss.dead) return;
    const cycle = ['quake', 'meteors', 'beam', 'adds'];
    const kind = cycle[this.cycleIndex % cycle.length];
    this.cycleIndex += 1;
    if (kind === 'quake') this.castQuake(boss);
    else if (kind === 'meteors') this.castMeteors(boss);
    else if (kind === 'beam') this.castBeam(boss);
    else this.castAdds(boss);
  }

  castQuake(boss) {
    this.say('Yer Sarsıntısı');
    this.beginCast(boss, 'quake', 'Yer Sarsıntısı', 1.45, true);
    const radius = 340;
    this.fx({ type: 'quake', x: boss.x, y: boss.y, radius, color: '#fbbf24', life: 1.45, maxLife: 1.45 });
    this.fx({ type: 'ring', x: boss.x, y: boss.y, radius, color: '#f59e0b', life: 1.4, maxLife: 1.4 });
    for (let i = 0; i < 3; i += 1) {
      this.queueAt(0.35 + i * 0.3, () => {
        if (this.monster !== boss) return;
        this.fx({ type: 'shock', x: boss.x, y: boss.y + 4, radius: 190 + i * 80, color: '#fbbf24', life: 0.62, maxLife: 0.62 });
        this.shake(7 + i * 2, 0.22);
      });
    }
    this.queueAt(1.4, () => {
      if (this.monster !== boss) return;
      this.fx({ type: 'quake', x: boss.x, y: boss.y, radius: radius + 40, color: '#f97316', life: 0.9, maxLife: 0.9 });
      this.fx({ type: 'shock', x: boss.x, y: boss.y, radius, color: '#fde68a', life: 0.7, maxLife: 0.7 });
      this.shake(17, 0.45);
      this.hitPlayer(boss.x, boss.y, radius + 20, boss.attack * 2.2);
      this.hitBots(boss.x, boss.y, radius, boss.attack * 1.5);
      if (!this.game.hazards) this.game.hazards = [];
      this.game.hazards.push({
        x: boss.x, y: boss.y, radius: radius * 0.7, dps: 26,
        until: this.game.time + 3, color: '#f59e0b', owner: 'monster',
        sceneId: WORLD_BOSS_ARENA.scene,
      });
    });
  }

  castMeteors(boss) {
    this.say('Göktaşı Yağmuru');
    this.beginCast(boss, 'meteors', 'Göktaşı Yağmuru', 1.5, true);
    // Kasabadaki oyuncu koordinatı hedef alınmaz; boss yalnızca arenadaki
    // oyuncuya (güvenli kampta değilse) nişan alır.
    const player = this.inArena() ? this.game.player : null;
    const base = player && !this.isSafeCamp(player.x, player.y)
      ? { x: player.x, y: player.y }
      : { x: boss.x, y: boss.y + 220 };
    const points = [{ x: base.x, y: base.y, radius: 120 }];
    for (let i = 0; i < 4; i += 1) {
      const angle = rand(0, Math.PI * 2);
      const distance = rand(150, 360);
      points.push({
        x: base.x + Math.cos(angle) * distance,
        y: base.y + Math.sin(angle) * distance,
        radius: 105,
      });
    }
    points.forEach((point, index) => {
      this.fx({ type: 'ring', x: point.x, y: point.y, radius: point.radius, color: '#fb923c', life: 1.6, maxLife: 1.6 });
      this.queueAt(0.5 + index * 0.16, () => {
        if (this.monster !== boss) return;
        this.fx({ type: 'meteor', x: point.x, y: point.y, color: '#fb923c', life: 0.55, maxLife: 0.55 });
      });
      this.queueAt(1.15 + index * 0.16, () => {
        if (this.monster !== boss) return;
        this.fx({ type: 'impact', x: point.x, y: point.y, radius: point.radius * 0.7, color: '#fb923c', life: 0.5, seed: rand(0, 6) });
        this.fx({ type: 'shock', x: point.x, y: point.y, radius: point.radius, color: '#f97316', life: 0.6, maxLife: 0.6 });
        this.shake(8, 0.22);
        this.hitPlayer(point.x, point.y, point.radius, boss.attack * 1.5);
        this.hitBots(point.x, point.y, point.radius, boss.attack * 1.2);
        if (!this.game.hazards) this.game.hazards = [];
        this.game.hazards.push({
          x: point.x, y: point.y, radius: point.radius * 0.8, dps: 30,
          until: this.game.time + 3.2, color: '#fb923c', owner: 'monster',
          sceneId: WORLD_BOSS_ARENA.scene,
        });
      });
    });
  }

  castBeam(boss) {
    this.say('Yıkım Işını');
    this.beginCast(boss, 'beam', 'Yıkım Işını', 1.2, true);
    const player = this.inArena() ? this.game.player : null;
    const target = player && !this.isSafeCamp(player.x, player.y)
      ? { x: player.x, y: player.y }
      : { x: boss.x, y: boss.y + 180 };
    const radius = 165;
    this.fx({ type: 'vortex', x: boss.x, y: boss.y - boss.radius, radius: 150, color: '#ef4444', life: 1.1, maxLife: 1.1 });
    this.fx({ type: 'ring', x: target.x, y: target.y, radius, color: '#ef4444', life: 1.2, maxLife: 1.2 });
    this.queueAt(1.05, () => {
      if (this.monster !== boss) return;
      this.fx({ type: 'lance', fromX: boss.x, fromY: boss.y - boss.radius * 1.4, toX: target.x, toY: target.y, width: 34, color: '#f87171', life: 0.5, maxLife: 0.5 });
      this.fx({ type: 'shock', x: target.x, y: target.y, radius, color: '#ef4444', life: 0.7, maxLife: 0.7 });
      this.shake(13, 0.35);
      this.hitPlayer(target.x, target.y, radius, boss.attack * 2.6);
      this.hitBots(target.x, target.y, radius, boss.attack * 1.6);
    });
  }

  /**
   * Kara milisler: canlı yardımcı sayısı `WORLD_BOSS_ADD_CAP`i aşmaz.
   * Her yardımcı `WORLD_BOSS_ADD_LIFE` saniye sonra dağılır ve ölü yardımcı
   * yeniden doğmaz; aksi hâlde arena 15 dakikada 90+ yaratığa şişiyordu.
   */
  castAdds(boss) {
    this.say('Kara Milisler');
    this.beginCast(boss, 'adds', 'Kara Milisler', 1.1, false);
    const player = this.game.player;
    const level = Math.max(10, Math.min(58, (player?.level || 30) + 4));
    const alive = this.game.monsters.filter((monster) => monster.summonedBy === boss.id && !monster.dead).length;
    const slots = Math.max(0, Math.min(3, WORLD_BOSS_ADD_CAP - alive));
    if (!slots) {
      this.text(boss.x, boss.y - boss.radius * 2.7, 'MİLİS SINIRI', '#a855f7', false);
      return;
    }
    for (let i = 0; i < slots; i += 1) {
      const angle = rand(0, Math.PI * 2);
      const x = boss.x + Math.cos(angle) * 230;
      const y = boss.y + Math.sin(angle) * 230;
      this.fx({ type: 'vortex', x, y, radius: 90, color: '#a855f7', life: 1.0, maxLife: 1.0 });
      this.queueAt(0.45, () => {
        if (this.monster !== boss) return;
        const add = createMonster(i % 2 === 0 ? 'skeleton' : 'wraith', level, x, y, { danger: 1 });
        if (!add) return;
        add.sceneId = WORLD_BOSS_ARENA.scene;
        add.aggroUntil = this.game.time + 60;
        add.summonedBy = boss.id;
        // Ömür ve yeniden doğmama: arena nüfusu sabit kalır.
        add.despawnAt = this.game.time + WORLD_BOSS_ADD_LIFE;
        add.respawnTimer = Infinity;
        this.game.monsters.push(add);
        this.fx({ type: 'beam', x, y, radius: 70, color: '#a855f7', life: 0.65, maxLife: 0.65 });
        this.fx({ type: 'nova', x, y, radius: 50, color: '#a855f7', life: 0.6 });
      });
    }
  }

  /** Ölü yardımcıları ve süresi dolanları diziden çıkarır. */
  pruneAdds(boss) {
    if (!boss) return 0;
    const before = this.game.monsters.length;
    this.game.monsters = this.game.monsters.filter((monster) => {
      if (monster === boss || monster.summonedBy !== boss.id) return true;
      if (monster.dead) return false;
      if (monster.despawnAt && this.game.time > monster.despawnAt) return false;
      return true;
    });
    return before - this.game.monsters.length;
  }

  ranked() {
    return [...this.participants.values()]
      .filter((entry) => entry.damage > 0)
      .sort((a, b) => b.damage - a.damage);
  }

  /** Boss öldüğünde ya da süre dolduğunda ödülleri dağıtır. */
  finish(reason = 'timeout') {
    if (!this.active) return;
    const game = this.game;
    const boss = this.monster;
    const ranked = this.ranked();
    const total = ranked.reduce((sum, entry) => sum + entry.damage, 0) || 1;
    const timedOut = reason !== 'killed';
    const player = game.player;
    const playerIndex = ranked.findIndex((entry) => entry.isPlayer);
    const playerRank = playerIndex >= 0 ? playerIndex + 1 : null;
    let reward = null;

    this.active = false;
    this.queue = [];

    let bossId = null;
    if (boss) {
      bossId = boss.id;
      boss.dead = true;
      boss.hp = 0;
      boss.respawnTimer = Infinity;
      if (boss.worldBoss) {
        this.fx({ type: 'nova', x: boss.x, y: boss.y, radius: 360, color: timedOut ? '#94a3b8' : '#fbbf24', life: 1.4 });
      }
      if (game.player?.target === boss) game.player.target = null;
      // Ceset ve boss'un çağırdığı milisler kasabada kalmaz.
      game.monsters = game.monsters.filter((monster) => monster !== boss && monster.summonedBy !== bossId);
    }

    if (timedOut) {
      game.chat?.system(`[Dünya Bossu] ${WORLD_BOSS_NAME} süre dolduğu için arenadan geri çekildi. Hasar sıralamasına göre kısmi ödül verildi.`);
      game.ui?.toast('Dünya bossu geri çekildi — kısmi ödüller dağıtıldı.', 'warn');
    } else {
      game.chat?.system(`[Dünya Bossu] ${WORLD_BOSS_NAME} Kıyamet Arenası'nda devrildi! ${ranked.length} savaşçı hasar verdi.`);
      game.ui?.toast('Dünya bossu devrildi! Ödüller dağıtıldı.', 'legendary');
    }

    // Botlar: altın ödülü kasalarına yazılır (envanter taşımazlar).
    ranked.forEach((entry, index) => {
      if (entry.isPlayer) return;
      const bot = game.bots?.bots?.find((candidate) => candidate.id === entry.id);
      if (!bot) return;
      const tier = worldBossRewardFor(index + 1, timedOut);
      bot.gold = Math.max(0, Math.round(Number(bot.gold) || 0) + Math.round(tier.gold * 0.6));
    });
    this.releaseBots();

    if (player && playerRank) {
      reward = worldBossRewardFor(playerRank, timedOut);
      // Altın ödülü seviyeye göre ölçeklenir: düşük seviyede tek vuruşluk
      // servet oluşmaz, 60. seviyede taban ödül korunur.
      const goldFactor = 0.6 + Math.min(60, Math.max(1, player.level || 1)) / 60 * 0.4;
      const goldGain = Math.round(reward.gold * goldFactor);
      reward.gold = goldGain;
      if (game.addGold) game.addGold(goldGain);
      else player.gold = Math.max(0, Math.round(Number(player.gold) || 0) + goldGain);
      player.materials = player.materials || {};
      player.materials.forge = (player.materials.forge || 0) + reward.forge;
      player.materials.essence = (player.materials.essence || 0) + reward.essence;
      if (reward.evo) player.materials.evo = (player.materials.evo || 0) + reward.evo;
      if (reward.potions) player.potions += reward.potions;

      let itemName = null;
      if (reward.itemRarity) {
        const item = generateItem({
          level: Math.max(1, Math.min(60, player.level || 1)),
          cls: player.cls,
          rarity: reward.itemRarity,
        });
        if (item) {
          if (player.inventory.length < INVENTORY_SIZE) {
            player.inventory.push(item);
            itemName = item.name;
          } else {
            const fallbackGold = Math.round((item.value || 500) * 0.6);
            if (game.addGold) game.addGold(fallbackGold);
            else player.gold += fallbackGold;
            itemName = `${item.name} (çanta doluydu, altına çevrildi)`;
          }
        }
      }
      if (reward.title) addTitle(player, reward.title);

      // Günün ilk dünya bossu avı ek altın getirir (günlük teşvik).
      if (!timedOut) {
        const daily = claimWorldBossDaily(player);
        if (daily) {
          game.trackGold?.(daily.gold);
          game.chat?.system(`[Dünya Bossu] Günün ilk avı bonusu: +${daily.gold} altın.`);
          game.ui?.toast(`Günün ilk dünya bossu: +${daily.gold} altın`, 'good');
        }
      }

      const bits = [`${reward.gold} altın`, `${reward.essence} öz`, `${reward.forge} cevher`];
      if (reward.evo) bits.push(`${reward.evo} evrim taşı`);
      if (itemName) bits.push(itemName);
      if (reward.title) bits.push(`"${reward.title}" unvanı`);
      game.chat?.system(`[Dünya Bossu] ${player.name} ${playerRank}. sırada — ${bits.join(', ')}.`);
      game.ui?.toast(`Dünya bossu: ${playerRank}. sıra — ${bits.join(' · ')}`, playerRank <= 3 ? 'legendary' : 'good');
      game.inventoryUI?.render();
      game.hud?.refresh();
      game.statsUI?.refresh?.();
      game.journalUI?.refresh?.();
      game.save?.();
    } else if (player) {
      game.ui?.toast('Dünya bossuna hasar veremedin; ödül yok. Bir dahaki sefere!', 'warn');
    }

    this.result = {
      reason,
      timedOut,
      rows: ranked,
      total,
      playerRank,
      reward,
      at: Date.now(),
    };
    this.resultUntil = Date.now() + 15000;
    this.monster = null;
    this.participants = new Map();
    this.alert = null;
    game.worldBossUI?.refresh(true);
  }

  /** Panelde gösterilecek sıradaki boss bilgisi. */
  countdown() {
    if (this.active) return null;
    const info = this.nextSpawnInfo();
    return info.ms <= WORLD_BOSS_PRE_ANNOUNCE_MS ? info : null;
  }

  timeLeft() {
    return this.active ? mmss(this.endsAt - Date.now()) : '';
  }
}
