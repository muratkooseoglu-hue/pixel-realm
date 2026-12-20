import { clamp, dist, mulberry32, rand, randInt, uid } from '../utils.js';
import { createMonster } from '../data/monsters.js';
import { bumpStat, ensureProgress, setStatMax } from './progress.js';
import { generateItem } from '../data/items.js';
import { RARITIES } from '../config.js';
import { addMasteryXp } from './mastery.js';
import { realDayKey } from './daykey.js';

/**
 * Aşamalı zindan (Kript, 3 kat) ve günde bir kez açılan Kadim Arena (4 dalga).
 *
 * Kript ve Arena ayrı sahnelerdir: oyuncu zindana girerken harita değişir,
 * yaratıklar runId + sceneId ile işaretlenir ve çıkışta temizlenir.
 *
 * Derinlik riski: her kat/dalga için risk seviyesi (0-2) seçilebilir.
 * Risk arttıkça yaratıklar güçlenir, kat ödülü ve nadir ganimet şansı artar.
 */

const KRYPT_BOUNDS = { x: 70, y: 70, w: 580, h: 1060 };

const KRYPT_FLOORS = [
  {
    name: 'Kript · I. Kat',
    center: { x: 360, y: 300 },
    spawns: [
      { type: 'skeleton', count: 4, radius: 200 },
      { type: 'boneArcher', count: 2, radius: 230 },
    ],
    reward: { xp: 260, gold: 120 },
  },
  {
    name: 'Kript · II. Kat',
    center: { x: 360, y: 620 },
    spawns: [
      { type: 'wraith', count: 3, radius: 200 },
      { type: 'skeleton', count: 3, radius: 220 },
      { type: 'acolyte', count: 1, radius: 250 },
    ],
    reward: { xp: 460, gold: 220 },
  },
  {
    name: 'Kript · III. Kat',
    center: { x: 360, y: 920 },
    spawns: [
      { type: 'skeleton', count: 3, radius: 190 },
      { type: 'golem', count: 2, radius: 220 },
    ],
    boss: 'cryptWarden',
    reward: { xp: 900, gold: 480 },
  },
];

const ARENA_WAVES = [
  { name: 'Dalga 1 · İskeletler', spawns: [{ type: 'skeleton', count: 3 }, { type: 'boneArcher', count: 1 }] },
  { name: 'Dalga 2 · Hayaletler', spawns: [{ type: 'wraith', count: 2 }, { type: 'golem', count: 1 }] },
  { name: 'Dalga 3 · Kül Hayaletleri', spawns: [{ type: 'ashRevenant', count: 2 }, { type: 'magmaCaster', count: 1 }] },
  { name: 'Dalga 4 · Şampiyon', spawns: [{ type: 'arenaChampion', count: 1 }], boss: true },
];

/**
 * Kat kompozisyonu her koşuda tohumla yeniden kurulur: aynı kat, farklı
 * yaratık bileşimi ve sayısı. Sabit üç kat ezberlenmek yerine her inişte
 * küçük bir hazırlık gerektirir.
 */
const FLOOR_NAMES = ['Kript · I. Kat', 'Kript · II. Kat', 'Kript · III. Kat'];
const FLOOR_CENTERS = [
  { x: 360, y: 300 },
  { x: 360, y: 620 },
  { x: 360, y: 920 },
];
const FLOOR_POOLS = [
  ['skeleton', 'boneArcher', 'wolf', 'sporeling'],
  ['wraith', 'skeleton', 'acolyte', 'golem', 'iceGolem', 'cinderHound'],
  ['skeleton', 'golem', 'wraith', 'magmaCaster', 'frostWolf'],
];

function hashString(text) {
  let value = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    value ^= text.charCodeAt(i);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

export function buildRunFloors(runId) {
  const rng = mulberry32(hashString(String(runId)));
  return FLOOR_NAMES.map((name, index) => {
    const pool = FLOOR_POOLS[index];
    const picks = [];
    const wanted = index === 2 ? 2 : 3;
    let guard = 0;
    while (picks.length < wanted && guard < 40) {
      guard += 1;
      const type = pool[Math.floor(rng() * pool.length)];
      if (!picks.includes(type)) picks.push(type);
    }
    const spawns = picks.map((type, i) => ({
      type,
      count: index === 2 ? (i === 0 ? 3 : 2) : 2 + (i % 2),
      radius: 170 + i * 40,
    }));
    return {
      name,
      center: FLOOR_CENTERS[index],
      spawns,
      boss: index === 2 ? 'cryptWarden' : null,
      reward: { xp: 260 + index * 320, gold: 120 + index * 180 },
    };
  });
}

/** Koşuya eklenen isteğe bağlı zorluk kuralları (ödülü de büyütür). */
export const DUNGEON_MODIFIERS = [
  { id: 'dark', name: 'Karanlık', text: 'Yaratıklar daha hızlı ve güçlü', danger: 1.15, reward: 1.2, loot: 1.1 },
  { id: 'plague', name: 'Veba', text: 'Zemin zehirli, ödül yüksek', danger: 1.25, reward: 1.3, loot: 1.15 },
  { id: 'horde', name: 'Sürü', text: 'Her katta iki ek yaratık', danger: 0.9, reward: 1.25, extra: 2 },
  { id: 'greed', name: 'Açgözlülük', text: 'Altın iki kat, baskı yüksek', danger: 1.1, reward: 1.7, loot: 1.2 },
  { id: 'brittle', name: 'Kırılgan Taş', text: 'Yaratıklar hızlı ama kırılgan', danger: 0.85, reward: 1.15, loot: 1.3 },
];

function pickModifier(runId) {
  const rng = mulberry32(hashString(`${runId}-mod`));
  return DUNGEON_MODIFIERS[Math.floor(rng() * DUNGEON_MODIFIERS.length)];
}

const ARENA_CENTER = { x: 700, y: 560 };
const ARENA_BOUNDS = { x: 150, y: 120, w: 1100, h: 880 };

export const RISK_LEVELS = [
  { level: 0, label: 'Normal', danger: 0, reward: 1, loot: 1, hint: 'Standart zorluk ve ödül.' },
  { level: 1, label: 'Derinlik', danger: 0.35, reward: 1.45, loot: 1.4, hint: 'Daha güçlü yaratıklar, %45 fazla ödül.' },
  { level: 2, label: 'Uçurum', danger: 0.8, reward: 2.1, loot: 2, hint: 'Ölümcül baskı, iki kat ödül ve nadir ganimet.' },
];

function rewardMultiplier(risk) {
  return RISK_LEVELS[clamp(risk, 0, 2)].reward;
}

/**
 * Risk seçiminde gösterilen ödül önizlemesi. Değerler tam temizlik
 * formülünün aynısından gelir (uydurma sayı yok): kat ödülleri + derinlik
 * ödülü, seviye ölçeği ve risk çarpanıyla.
 */
export function riskPreview(level = 1, risk = 0) {
  const lv = clamp(Number(level) || 1, 1, 60);
  const riskLevel = clamp(Math.round(Number(risk) || 0), 0, 2);
  const mult = rewardMultiplier(riskLevel);
  const scale = kryptScale(lv);
  return {
    level: riskLevel,
    label: RISK_LEVELS[riskLevel].label,
    reward: mult,
    gold: Math.round((600 + lv * 40) * mult * scale.gold),
    xp: Math.round((900 + lv * 60) * mult * scale.xp),
    rarity: riskLevel >= 2 ? 'efsanevi' : 'destansı',
    note: 'Günün ilk temizliğinde bir eşya ve evrim kristali de verilir.',
  };
}

/**
 * Kript ödülleri seviyeyle ölçeklenir. Ölçüm (dev/sim.mjs): sabit ödüllerle
 * Sv60 bir tam temizlik ~5.500 XP veriyordu; açık dünya aynı sürede ~130.000
 * XP kazandırıyordu — zindan ceza gibiydi. XP ölçeği Sv60'ta ×25, altın
 * ölçeği ×4: koşu başına ~134.000 XP ve ~15.600 altın, yani açık dünyayla
 * aynı bant. Altın daha az büyür çünkü altın zaten doğru aralıkta (×25 altını
 * saatte 900.000'e çıkarıyordu).
 */
export function kryptScale(level = 1) {
  const lv = clamp(Number(level) || 1, 1, 60);
  return { xp: 1 + lv * 0.4, gold: 1 + lv * 0.05 };
}

/**
 * Ortalama tek kat ödülü — ölçüm için. Üç katın taban ödüllerinin ortalaması
 * (kat ödülü koda 0,5 katsayısıyla yazılır). İn ödülü bu bantla kıyaslanır:
 * bir in, bir kript katı uzunluğundadır.
 */
export function kryptFloorReward(level = 1, risk = 0, modifier = 1) {
  const lv = clamp(Number(level) || 1, 1, 60);
  const scale = kryptScale(lv);
  const mult = rewardMultiplier(risk) * (Number(modifier) || 1);
  return {
    xp: Math.round(290 * scale.xp * mult),
    gold: Math.round(150 * scale.gold * mult),
  };
}

/** Bir tam Kript temizliğinin (3 kat) ölçekli toplam ödülü — sim/doğrulama için. */
export function kryptRunReward(level = 1, risk = 0, modifier = 1) {
  const lv = clamp(Number(level) || 1, 1, 60);
  const scale = kryptScale(lv);
  const mult = rewardMultiplier(risk) * (Number(modifier) || 1);
  const floorXp = (260 + 580 + 900) * 0.5;
  const floorGold = (120 + 300 + 480) * 0.5;
  return {
    xp: Math.round((floorXp * scale.xp + (900 + lv * 60) * scale.xp) * mult),
    gold: Math.round((floorGold * scale.gold + (600 + lv * 40) * scale.gold) * mult),
  };
}

export class Dungeon {
  constructor(game) {
    this.game = game;
    this.run = null;
    this.pendingTimer = 0;
    this.todayKey = null;
    this.risk = 0;
    this.floors = null;
    this.modifier = null;
  }

  get active() {
    return !!this.run;
  }

  riskInfo() {
    return RISK_LEVELS[clamp(this.risk, 0, 2)];
  }

  /** Zindana girmeden önce risk seçimi (0-2). */
  setRisk(level) {
    if (this.run) return this.risk;
    this.risk = clamp(Math.round(Number(level) || 0), 0, 2);
    this.game.ui?.toast(`Zindan riski: ${this.riskInfo().label}`, this.risk > 0 ? 'warn' : 'good');
    this.game.dungeonUI?.refresh();
    return this.risk;
  }

  reset() {
    this.run = null;
    this.pendingTimer = 0;
  }

  /** Kadim Arena günde bir kez. */
  arenaUsedToday() {
    const game = this.game;
    const player = game.player;
    if (!player) return false;
    const progress = ensureProgress(player);
    const day = realDayKey();
    return progress.dailyEvent.day === day && progress.dailyEvent.used;
  }

  canEnter(kind, options = {}) {
    const game = this.game;
    const player = game.player;
    if (!player || player.dead) return { ok: false, reason: 'Şu anda giremezsin.' };
    if (this.active) return { ok: false, reason: 'Zaten bir zindandasın.' };
    const mode = options.mode === 'group' ? 'group' : 'solo';
    if (mode === 'group' && !(game.party?.members?.().length > 0)) {
      return { ok: false, reason: 'Grup modu için önce bir grup kur (G).' };
    }
    if (kind === 'krypt') {
      const floor = clamp(Math.round(Number(options.floor) || 0), 0, 2);
      const maxFloor = player.progress?.dungeon?.maxFloor || 1;
      if (floor + 1 > maxFloor) {
        return { ok: false, reason: `${floor + 1}. kat kilitli. Önce ${maxFloor}. kata kadar in.` };
      }
    }
    if (kind === 'arena') {
      if (player.level < 10) return { ok: false, reason: 'Arena için en az 10. seviye gerekli.' };
      if (this.arenaUsedToday()) return { ok: false, reason: 'Kadim Arena bugün için kapandı. Yarın tekrar gel.' };
      const bosses = player.progress.bosses || {};
      const seals = ['treant', 'guardian', 'ashlord', 'frostking'].filter((id) => bosses[id]).length;
      if (seals < 4) {
        return { ok: false, reason: `Arena mührü için dört bölge bossu gerekli (${seals}/4).` };
      }
    }
    return { ok: true };
  }

  enter(kind, options = {}) {
    const game = this.game;
    const player = game.player;
    const check = this.canEnter(kind, options);
    if (!check.ok) {
      game.ui.toast(check.reason, 'warn');
      return false;
    }
    const runId = uid('run');
    if (options.risk !== undefined) this.risk = clamp(Math.round(Number(options.risk) || 0), 0, 2);
    const risk = clamp(this.risk, 0, 2);
    const mode = options.mode === 'group' ? 'group' : 'solo';

    if (kind === 'krypt') {
      const floor = clamp(Math.round(Number(options.floor) || 0), 0, 2);
      this.floors = buildRunFloors(runId);
      this.modifier = pickModifier(runId);
      game.goToScene('krypt', { x: this.floors[floor].center.x, y: this.floors[floor].center.y - 40 });
      this.run = {
        kind: 'krypt', runId, floor, wave: 0, startedAt: game.time, mode,
        clears: 0, name: this.floors[floor].name, risk, depthGold: 0, depthXp: 0,
        modifier: this.modifier?.id || null,
      };
      const progress = ensureProgress(player);
      progress.dungeon.maxFloor = Math.max(progress.dungeon.maxFloor || 1, floor + 1);
      this.spawnKryptFloor(floor);
      game.chat.system(`[Zindan] Kript'e girdin (${floor + 1}. kat)${mode === 'group' ? ' — grupla' : ' — solo'}. Kat bekçisini devir.`);
      if (risk > 0) game.chat.system(`[Zindan] Risk: ${RISK_LEVELS[risk].label} — ödül ×${RISK_LEVELS[risk].reward}.`);
      if (this.modifier) {
        game.chat.system(`[Zindan] Değişiklik: ${this.modifier.name} — ${this.modifier.text} (ödül ×${this.modifier.reward}).`);
        game.ui.toast(`Zindan değişikliği: ${this.modifier.name}`, 'warn');
      }
      game.noteEvent?.('dungeon');
      game.save?.();
    } else {
      game.goToScene('sanctum', { x: ARENA_CENTER.x, y: ARENA_CENTER.y + 190 });
      this.run = {
        kind: 'arena', runId, wave: 0, startedAt: game.time, name: ARENA_WAVES[0].name,
        risk, mode, depthGold: 0, depthXp: 0,
      };
      this.spawnArenaWave(0);
      game.chat.system('[Arena] Kadim Arena açıldı. Dört dalgayı savuştur.');
    }
    player.target = null;
    player.moveTarget = null;
    game.updateCamera();
    game.ui.toast(kind === 'krypt' ? 'Kript\'e girdin (3 kat).' : 'Kadim Arena başladı (4 dalga).', 'legendary');
    game.dungeonUI?.refresh();
    return true;
  }

  monsterOptions(area) {
    const modDanger = this.run.kind === 'krypt' ? (this.modifier?.danger || 1) : 1;
    return {
      area,
      runId: this.run.runId,
      danger: (1 + RISK_LEVELS[this.run.risk || 0].danger) * modDanger,
    };
  }

  rewardModifier() {
    const base = rewardMultiplier(this.run?.risk || 0);
    if (this.run?.kind !== 'krypt' || !this.modifier) return base;
    return base * this.modifier.reward;
  }

  spawnKryptFloor(index) {
    const game = this.game;
    const floor = (this.floors || KRYPT_FLOORS)[index];
    if (!floor) return;
    const extra = this.modifier?.extra || 0;
    const area = { ...KRYPT_BOUNDS };
    for (const entry of floor.spawns) {
      for (let i = 0; i < entry.count + extra; i += 1) {
        const angle = rand(0, Math.PI * 2);
        const r = rand(90, entry.radius);
        const x = clamp(floor.center.x + Math.cos(angle) * r, 100, 620);
        const y = clamp(floor.center.y + Math.sin(angle) * r, 100, 1100);
        const level = clamp(game.player.level + randInt(-1, 2), 1, 60);
        const monster = createMonster(entry.type, level, x, y, this.monsterOptions(area));
        if (!monster) continue;
        monster.sceneId = 'krypt';
        monster.aggroUntil = game.time + 600;
        monster.aggroRange = 900;
        game.monsters.push(monster);
      }
    }
    if (floor.boss) {
      const boss = createMonster(floor.boss, clamp(game.player.level + 2, 5, 60), floor.center.x, floor.center.y - 40, this.monsterOptions(area));
      if (boss) {
        boss.sceneId = 'krypt';
        boss.aggroUntil = game.time + 600;
        boss.aggroRange = 900;
        game.monsters.push(boss);
      }
    }
  }

  spawnArenaWave(index) {
    const game = this.game;
    const wave = ARENA_WAVES[index];
    if (!wave) return;
    const area = { ...ARENA_BOUNDS };
    for (const entry of wave.spawns) {
      for (let i = 0; i < entry.count; i += 1) {
        const angle = rand(0, Math.PI * 2);
        const r = rand(80, 180);
        const x = clamp(ARENA_CENTER.x + Math.cos(angle) * r, 170, 1230);
        const y = clamp(ARENA_CENTER.y + Math.sin(angle) * r, 140, 980);
        // Risk seviyesi arena dalgalarını da zorlaştırır: ödül çarpanı
        // yalnızca kâğıt üstünde kalmaz.
        const level = clamp(game.player.level + randInt(1, 3) + (this.run.risk || 0), 1, 60);
        const monster = createMonster(entry.type, level, x, y, this.monsterOptions(area));
        if (!monster) continue;
        monster.sceneId = 'sanctum';
        monster.aggroUntil = game.time + 600;
        monster.aggroRange = 900;
        game.monsters.push(monster);
      }
    }
  }

  aliveCount() {
    if (!this.run) return 0;
    return this.game.monsters.filter((monster) => !monster.dead && monster.runId === this.run.runId).length;
  }

  update(dt) {
    const game = this.game;
    if (!this.run) return;
    const player = game.player;
    if (!player) return;

    if (player.dead) {
      this.fail('Yenildin. Zindan kapanıyor.');
      return;
    }

    const alive = this.aliveCount();
    if (alive > 0) {
      this.pendingTimer = 0;
      return;
    }

    this.pendingTimer += dt;
    if (this.pendingTimer < 1.8) return;
    this.pendingTimer = 0;

    if (this.run.kind === 'krypt') {
      const floor = (this.floors || KRYPT_FLOORS)[this.run.floor];
      if (floor) {
        const mult = this.rewardModifier();
        const scale = kryptScale(player.level);
        const gold = Math.round(floor.reward.gold * 0.5 * mult * scale.gold);
        const xp = Math.round(floor.reward.xp * 0.5 * mult * scale.xp);
        game.addGold?.(gold);
        game.gainXp(xp);
        this.run.depthGold += gold;
        this.run.depthXp += xp;
        bumpStat(player, 'dungeons', 1);
        game.dailies?.bump('dungeon', 1);
        game.contracts?.onDungeonFloor();
        const mastery = addMasteryXp(player, 18 + this.run.floor * 8);
        if (mastery.leveled) game.ui.toast(`Ustalık seviyesi ${mastery.level}!`, 'good');
        game.ui.toast(`Kat ödülü: +${gold} altın, +${xp} XP (derinlik ${this.run.floor + 1})`, 'good');
      }
      if (this.run.floor >= (this.floors || KRYPT_FLOORS).length - 1) {
        this.completeKrypt();
        return;
      }
      this.run.floor += 1;
      this.run.name = (this.floors || KRYPT_FLOORS)[this.run.floor].name;
      game.noteEvent?.('dungeon');
      const progressRef = ensureProgress(player);
      progressRef.dungeon.maxFloor = Math.max(progressRef.dungeon.maxFloor || 1, this.run.floor + 1);
      game.save?.();
      const floorDef = (this.floors || KRYPT_FLOORS)[this.run.floor];
      player.x = floorDef.center.x;
      player.y = floorDef.center.y - 40;
      game.updateCamera();
      this.spawnKryptFloor(this.run.floor);
      game.chat.system(`[Zindan] ${floorDef.name} açıldı.`);
      game.ui.toast(floorDef.name, 'warn');
      game.dungeonUI?.refresh();
      return;
    }

    // arena
    if (this.run.wave >= ARENA_WAVES.length - 1) {
      this.completeArena();
      return;
    }
    this.run.wave += 1;
    this.run.name = ARENA_WAVES[this.run.wave].name;
    this.spawnArenaWave(this.run.wave);
    game.chat.system(`[Arena] ${this.run.name} geliyor!`);
    game.ui.toast(this.run.name, 'warn');
    game.dungeonUI?.refresh();
  }

  completeKrypt() {
    const game = this.game;
    const player = game.player;
    const progress = ensureProgress(player);
    const risk = this.run.risk || 0;
    const mult = this.rewardModifier();
    progress.dungeon.clears = (progress.dungeon.clears || 0) + 1;
    progress.stats.dungeonClears = progress.dungeon.clears;
    // En iyi süre risk bazında saklanır: "Derinlik" ve "Uçurum" koşuları
    // normal koşuyla kıyaslanmaz, kendi rekorunu tutar.
    const duration = Math.max(1, Math.round(game.time - this.run.startedAt));
    progress.dungeon.bestByRisk = progress.dungeon.bestByRisk || {};
    const previousBest = progress.dungeon.bestByRisk[risk];
    if (!previousBest || duration < previousBest) progress.dungeon.bestByRisk[risk] = duration;
    if (!progress.dungeon.bestTime || duration < progress.dungeon.bestTime) progress.dungeon.bestTime = duration;
    const scale = kryptScale(player.level);
    const gold = Math.round((600 + player.level * 40) * mult * scale.gold);
      game.addGold?.(gold);
    game.gainXp(Math.round((900 + player.level * 60) * mult * scale.xp));
    // Evrim kristali ve kaliteli eşya günde ilk temizlikle sınırlı: Kript
    // sınırsız tekrar edilebildiği için her koşuda bunları vermek ekonomiyi
    // birkaç saatte doyuruyordu. Sonraki temizlikler yalnızca altın/XP verir.
    const day = realDayKey();
    const firstToday = progress.dungeon.rewardDay !== day;
    if (firstToday) progress.dungeon.rewardDay = day;
    const rarity = risk >= 2 ? 'legendary' : 'epic';
    if (firstToday) {
      const loot = generateItem({
        level: Math.max(8, player.level),
        rarityBias: 3 + risk,
        rarity: RARITIES[rarity] ? rarity : 'epic',
      });
      if (loot) game.receiveItem(loot);
      if (player.materials) player.materials.evo = (player.materials.evo || 0) + 1 + risk;
    }
    const bonusText = firstToday
      ? `evrim kristali ve ${rarity === 'legendary' ? 'efsanevi' : 'destansı'} eşya`
      : 'günün ilk temizliği olmadığı için ek evrim/eşya yok';
    game.chat.system(`[Zindan] Kript temizlendi! +${gold} altın, ${bonusText}.`);
    game.ui.toast(
      firstToday ? 'Kript tamamlandı! Evrim Kristali kazandın.' : 'Kript tamamlandı — günün ilk temizliği değil.',
      firstToday ? 'legendary' : 'good',
    );
    game.addFx({ type: 'nova', x: player.x, y: player.y, radius: 160, color: '#a78bfa', life: 1.2 });
    bumpStat(player, 'fullClears', 1);
    game.contracts?.onDungeonFloor();
    this.cleanupRun();
    this.run = null;
    game.goToScene('town', { x: 700, y: 1160 });
    game.dailies?.checkMilestones();
    game.dungeonUI?.refresh();
    game.save();
  }

  completeArena() {
    const game = this.game;
    const player = game.player;
    const duration = Math.max(1, Math.round(game.time - this.run.startedAt));
    const risk = this.run.risk || 0;
    const mult = rewardMultiplier(risk);
    const progress = ensureProgress(player);
    progress.dailyEvent.day = realDayKey();
    progress.dailyEvent.used = true;
    setStatMax(player, 'arenaBest', duration);
    // Risk bazlı en iyi süre: liderlik tablosu kendi riskinde kıyaslanır.
    progress.arena = progress.arena || { bestByRisk: {} };
    progress.arena.bestByRisk = progress.arena.bestByRisk || {};
    const previous = Number(progress.arena.bestByRisk[risk]);
    if (!previous || duration < previous) progress.arena.bestByRisk[risk] = duration;
    game.dailies?.bump?.('arena', 1);
    game.addGold?.(Math.round((900 + player.level * 30) * mult));
    game.gainXp(Math.round((2200 + player.level * 80) * mult));
    const loot = generateItem({
      level: Math.max(12, player.level),
      rarityBias: 3.4 + (this.run.risk || 0),
      rarity: 'legendary',
    });
    if (loot) game.receiveItem(loot);
    player.materials.evo = (player.materials.evo || 0) + 1;
    player.materials.essence = (player.materials.essence || 0) + 3;
    game.chat.system(`[Arena] Kadim Arena tamamlandı (${duration} sn). Günlük etkinlik kullanıldı.`);
    game.ui.toast(`Arena zaferi! Süre: ${duration} sn`, 'legendary');
    game.addFx({ type: 'nova', x: player.x, y: player.y, radius: 200, color: '#fbbf24', life: 1.4 });
    this.cleanupRun();
    this.run = null;
    game.goToScene('sanctum', { x: ARENA_CENTER.x, y: ARENA_CENTER.y + 190 });
    game.dailies?.checkMilestones();
    game.dungeonUI?.refresh();
    game.save();
  }

  fail(reason) {
    const game = this.game;
    const kind = this.run?.kind;
    this.cleanupRun();
    this.run = null;
    game.chat.system(`[Zindan] ${reason}`);
    game.dungeonUI?.refresh();
    if (kind && !game.player?.dead) {
      game.goToScene(kind === 'krypt' ? 'town' : 'sanctum');
    }
  }

  /** Zindanı sessizce kapatır (sahne değişimi sırasında). */
  abandon() {
    this.cleanupRun();
    this.run = null;
    this.pendingTimer = 0;
  }

  exit(manual = true) {
    const game = this.game;
    if (!this.run) return;
    const kind = this.run.kind;
    this.cleanupRun();
    this.run = null;
    const player = game.player;
    player.target = null;
    player.moveTarget = null;
    if (kind === 'krypt') game.goToScene('town', { x: 700, y: 1160 });
    else game.goToScene('sanctum', { x: ARENA_CENTER.x, y: ARENA_CENTER.y + 190 });
    game.updateCamera();
    if (manual) game.ui.toast('Zindandan çıktın.', 'warn');
    game.dungeonUI?.refresh();
  }

  cleanupRun() {
    const game = this.game;
    if (!this.run) return;
    const runId = this.run.runId;
    game.monsters = game.monsters.filter((monster) => monster.runId !== runId);
    if (game.hazards) game.hazards = game.hazards.filter((hazard) => hazard.runId !== runId);
  }

  info() {
    if (!this.run) return null;
    const index = this.run.kind === 'krypt' ? this.run.floor : this.run.wave;
    const total = this.run.kind === 'krypt' ? (this.floors || KRYPT_FLOORS).length : ARENA_WAVES.length;
    const modifier = this.run.kind === 'krypt' ? this.modifier : null;
    return {
      kind: this.run.kind,
      name: this.run.name,
      floor: index + 1,
      total,
      alive: this.aliveCount(),
      elapsed: Math.round(this.game.time - this.run.startedAt),
      risk: this.run.risk || 0,
      mode: this.run.mode || 'solo',
      riskLabel: RISK_LEVELS[this.run.risk || 0].label,
      depthGold: this.run.depthGold || 0,
      depthXp: this.run.depthXp || 0,
      modifier: modifier ? { name: modifier.name, text: modifier.text } : null,
    };
  }
}
