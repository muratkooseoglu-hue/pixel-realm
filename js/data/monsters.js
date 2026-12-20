import { rand, randInt, round1, uid } from '../utils.js';
import { dangerMultipliers } from '../systems/balance.js';

/**
 * Yaratık arketipleri:
 *  - stalker : hızlı takip, sürü halinde
 *  - skirmisher: menzilli taş/ok atar
 *  - support : yaralı dostları iyileştirir
 *  - caster  : alan/volley büyüsü
 *  - brute   : yavaş ama ağır slam
 *  - ambusher: görünmez yaklaşır, yakında patlar
 *  - charger : hattan hücum eder, çok hızlı
 *  - boss    : fazlı, enrage + çağırma
 */
export const MONSTER_TYPES = {
  // ---------- Orman (1-7) ----------
  wolf: {
    id: 'wolf', name: 'Orman Kurdu', zone: 'forest', shape: 'wolf', archetype: 'stalker', pattern: 'melee',
    levelRange: [1, 5], hp: 90, attack: 10, armor: 2, speed: 124, range: 34,
    interval: 1.15, xp: 26, gold: [2, 8], radius: 15, tier: 1, aggroRange: 340, leash: 700,
    color: '#7e8b9c', accent: '#cbd5e1',
  },
  goblin: {
    id: 'goblin', name: 'Goblin Akıncısı', zone: 'forest', shape: 'goblin', archetype: 'skirmisher', pattern: 'ranged',
    levelRange: [2, 6], hp: 96, attack: 9, armor: 4, speed: 92, range: 220,
    interval: 2.1, xp: 34, gold: [4, 12], radius: 14, tier: 1, aggroRange: 380, leash: 720,
    projectile: '#d6b48a', color: '#65a30d', accent: '#bef264',
  },
  sporeling: {
    id: 'sporeling', name: 'Spor Anaç', zone: 'forest', shape: 'wisp', archetype: 'support', pattern: 'support',
    levelRange: [3, 6], hp: 130, attack: 6, armor: 3, speed: 72, range: 30,
    interval: 2.2, xp: 42, gold: [5, 11], radius: 13, tier: 1, aggroRange: 300, leash: 620,
    color: '#84cc16', accent: '#ecfccb',
  },
  wisp: {
    id: 'wisp', name: 'Orman Feneri', zone: 'forest', shape: 'wisp', archetype: 'caster', pattern: 'volley',
    levelRange: [4, 7], hp: 104, attack: 13, armor: 2, speed: 88, range: 230,
    interval: 2.5, xp: 50, gold: [6, 14], radius: 12, tier: 1, aggroRange: 400, leash: 760,
    projectile: '#a3e635', color: '#bef264', accent: '#fef9c3',
  },
  treant: {
    id: 'treant', name: 'Koru Lordu Sylvanor', zone: 'forest', shape: 'treant', archetype: 'boss', pattern: 'slam',
    levelRange: [7, 7], hp: 3600, attack: 41, armor: 26, speed: 64, range: 96,
    interval: 2.2, xp: 900, gold: [180, 260], radius: 30, tier: 3, boss: true,
    aggroRange: 520, leash: 1100, windup: 0.9, slamRadius: 130,
    color: '#4d7c0f', accent: '#a3e635',
  },

  // ---------- Harabeler (7-14) ----------
  skeleton: {
    id: 'skeleton', name: 'İskelet Şövalye', zone: 'ruins', shape: 'skeleton', archetype: 'brute', pattern: 'melee',
    levelRange: [7, 12], hp: 230, attack: 20, armor: 11, speed: 94, range: 40,
    interval: 1.35, xp: 78, gold: [10, 22], radius: 17, tier: 2, aggroRange: 360, leash: 780,
    color: '#cbd5e1', accent: '#94a3b8',
  },
  boneArcher: {
    id: 'boneArcher', name: 'Kemik Okçu', zone: 'ruins', shape: 'skeleton', archetype: 'skirmisher', pattern: 'ranged',
    levelRange: [8, 13], hp: 190, attack: 19, armor: 8, speed: 86, range: 260,
    interval: 1.9, xp: 86, gold: [12, 26], radius: 15, tier: 2, aggroRange: 430, leash: 820,
    projectile: '#e2e8f0', color: '#94a3b8', accent: '#e2e8f0',
  },
  wraith: {
    id: 'wraith', name: 'Fısıldayan Hayalet', zone: 'ruins', shape: 'wraith', archetype: 'ambusher', pattern: 'melee',
    levelRange: [9, 14], hp: 210, attack: 27, armor: 6, speed: 142, range: 36,
    interval: 1.2, xp: 96, gold: [14, 30], radius: 16, tier: 2, aggroRange: 520, leash: 900,
    onHit: { status: 'bleed', chance: 0.35, dps: 9, duration: 3 },
    color: '#a5b4fc', accent: '#e0e7ff',
  },
  acolyte: {
    id: 'acolyte', name: 'Kültist Rahip', zone: 'ruins', shape: 'goblin', archetype: 'support', pattern: 'support',
    levelRange: [9, 14], hp: 205, attack: 11, armor: 7, speed: 74, range: 34,
    interval: 2.3, xp: 92, gold: [16, 32], radius: 15, tier: 2, aggroRange: 340, leash: 720,
    color: '#7c3aed', accent: '#c4b5fd',
  },
  golem: {
    id: 'golem', name: 'Taş Golem', zone: 'ruins', shape: 'golem', archetype: 'brute', pattern: 'slam',
    levelRange: [10, 15], hp: 480, attack: 30, armor: 22, speed: 66, range: 52,
    interval: 2.3, xp: 130, gold: [18, 36], radius: 21, tier: 2, aggroRange: 360, leash: 760,
    windup: 0.95, slamRadius: 110,
    color: '#64748b', accent: '#94a3b8',
  },
  guardian: {
    id: 'guardian', name: 'Lanetli Muhafız', zone: 'ruins', shape: 'guardian', archetype: 'boss', pattern: 'slam',
    levelRange: [14, 14], hp: 7800, attack: 61, armor: 38, speed: 82, range: 74,
    interval: 1.9, xp: 2600, gold: [420, 620], radius: 27, tier: 3, boss: true,
    aggroRange: 560, leash: 1200, windup: 0.85, slamRadius: 150,
    color: '#8b5cf6', accent: '#e9d5ff',
  },

  // ---------- Kül Ovaları (14-24) ----------
  cinderHound: {
    id: 'cinderHound', name: 'Kül Tazısı', zone: 'ash', shape: 'hound', archetype: 'charger', pattern: 'charge',
    levelRange: [14, 20], hp: 360, attack: 30, armor: 12, speed: 168, range: 36,
    interval: 1.25, xp: 190, gold: [24, 48], radius: 16, tier: 3, aggroRange: 620, leash: 1200,
    windup: 0.55, chargeSpeed: 520, chargeRange: 340,
    onHit: { status: 'bleed', chance: 0.4, dps: 14, duration: 3 },
    color: '#b45309', accent: '#fdba74',
  },
  ashRevenant: {
    id: 'ashRevenant', name: 'Kül Hayaleti', zone: 'ash', shape: 'revenant', archetype: 'brute', pattern: 'slam',
    levelRange: [16, 23], hp: 620, attack: 38, armor: 20, speed: 78, range: 48,
    interval: 2.15, xp: 240, gold: [28, 56], radius: 20, tier: 3, aggroRange: 480, leash: 1000,
    windup: 0.9, slamRadius: 120, enrage: true,
    onHit: { status: 'bleed', chance: 0.45, dps: 16, duration: 4 },
    color: '#7f1d1d', accent: '#fca5a5',
  },
  magmaCaster: {
    id: 'magmaCaster', name: 'Lav Büyücüsü', zone: 'ash', shape: 'caster', archetype: 'caster', pattern: 'zone',
    levelRange: [17, 24], hp: 430, attack: 34, armor: 10, speed: 84, range: 270,
    interval: 2.6, xp: 260, gold: [30, 60], radius: 16, tier: 3, aggroRange: 520, leash: 1000,
    windup: 1.0, zoneRadius: 95, zoneDuration: 3.2,
    color: '#ea580c', accent: '#fed7aa',
  },
  ashlord: {
    id: 'ashlord', name: 'Kül Lordu Ashkar', zone: 'ash', shape: 'guardian', archetype: 'boss', pattern: 'zone',
    levelRange: [24, 24], hp: 17500, attack: 78, armor: 42, speed: 88, range: 88,
    interval: 2.0, xp: 5200, gold: [900, 1300], radius: 30, tier: 4, boss: true,
    aggroRange: 620, leash: 1300, windup: 1.0, zoneRadius: 160, zoneDuration: 4,
    color: '#dc2626', accent: '#fecaca',
  },

  // ---------- Donmuş Yarık (24-38) ----------
  frostWolf: {
    id: 'frostWolf', name: 'Buz Dişli Kurt', zone: 'frost', shape: 'wolf', archetype: 'charger', pattern: 'charge',
    levelRange: [24, 31], hp: 640, attack: 44, armor: 18, speed: 178, range: 38,
    interval: 1.2, xp: 380, gold: [48, 92], radius: 17, tier: 4, aggroRange: 700, leash: 1400,
    windup: 0.5, chargeSpeed: 560, chargeRange: 360,
    onHit: { status: 'slow', chance: 0.35, amount: 0.35, duration: 2.5 },
    color: '#bfdbfe', accent: '#eff6ff',
  },
  iceGolem: {
    id: 'iceGolem', name: 'Buz Devri Golemi', zone: 'frost', shape: 'golem', archetype: 'brute', pattern: 'slam',
    levelRange: [26, 35], hp: 1250, attack: 56, armor: 40, speed: 64, range: 58,
    interval: 2.5, xp: 520, gold: [70, 130], radius: 24, tier: 4, aggroRange: 470, leash: 1100,
    windup: 1.0, slamRadius: 140, enrage: true,
    onHit: { status: 'stun', chance: 0.22, duration: 1.1 },
    color: '#93c5fd', accent: '#dbeafe',
  },
  frostWitch: {
    id: 'frostWitch', name: 'Kış Cadısı', zone: 'frost', shape: 'caster', archetype: 'caster', pattern: 'volley',
    levelRange: [27, 36], hp: 700, attack: 48, armor: 22, speed: 92, range: 280,
    interval: 2.4, xp: 480, gold: [64, 120], radius: 16, tier: 4, aggroRange: 560, leash: 1200,
    windup: 0.8,
    onHit: { status: 'slow', chance: 0.5, amount: 0.4, duration: 3 },
    color: '#a5f3fc', accent: '#ecfeff',
  },
  frostking: {
    id: 'frostking', name: 'Donmuş Hükümdar Vharn', zone: 'frost', shape: 'dragon', archetype: 'boss', pattern: 'slam',
    levelRange: [38, 38], hp: 38000, attack: 108, armor: 56, speed: 94, range: 110,
    interval: 1.9, xp: 12000, gold: [1800, 2600], radius: 34, tier: 5, boss: true,
    aggroRange: 680, leash: 1500, windup: 0.9, slamRadius: 190, enrage: true,
    color: '#38bdf8', accent: '#e0f2fe',
  },

  // ---------- Kript / Arena ----------
  cryptWarden: {
    id: 'cryptWarden', name: 'Kript Bekçisi', zone: 'krypt', shape: 'guardian', archetype: 'boss', pattern: 'slam',
    levelRange: [1, 60], hp: 2600, attack: 33, armor: 28, speed: 86, range: 76,
    interval: 1.9, xp: 900, gold: [160, 320], radius: 26, tier: 3, boss: true,
    aggroRange: 560, leash: 900, windup: 0.85, slamRadius: 140, enrage: true,
    color: '#818cf8', accent: '#e0e7ff',
  },
  arenaChampion: {
    id: 'arenaChampion', name: 'Arena Şampiyonu', zone: 'sanctum', shape: 'guardian', archetype: 'boss', pattern: 'zone',
    levelRange: [1, 60], hp: 5800, attack: 58, armor: 38, speed: 94, range: 90,
    interval: 1.8, xp: 2200, gold: [600, 1000], radius: 28, tier: 4, boss: true,
    aggroRange: 620, leash: 1000, windup: 0.9, zoneRadius: 150, zoneDuration: 3.5, enrage: true,
    color: '#f59e0b', accent: '#fef3c7',
  },

  // ---------- Kadim Alan (38-60) ----------
  runeGuard: {
    id: 'runeGuard', name: 'Rün Muhafızı', zone: 'sanctum', shape: 'guardian', archetype: 'brute', pattern: 'slam',
    levelRange: [38, 45], hp: 1500, attack: 96, armor: 56, speed: 80, range: 54,
    interval: 2.0, xp: 800, gold: [110, 180], radius: 22, tier: 5, aggroRange: 470, leash: 1050,
    windup: 0.95, slamRadius: 128, enrage: true,
    color: '#a78bfa', accent: '#ede9fe',
  },
  voidRift: {
    id: 'voidRift', name: 'Boşluk Yarığı', zone: 'sanctum', shape: 'wraith', archetype: 'caster', pattern: 'zone',
    levelRange: [44, 51], hp: 1180, attack: 98, armor: 30, speed: 96, range: 260,
    interval: 2.45, xp: 880, gold: [90, 160], radius: 17, tier: 5, aggroRange: 540, leash: 1150,
    windup: 1.0, zoneRadius: 120, zoneDuration: 3.4,
    onHit: { status: 'slow', chance: 0.4, amount: 0.3, duration: 2.5 },
    color: '#7c3aed', accent: '#ddd6fe',
  },
  ancientPriest: {
    id: 'ancientPriest', name: 'Kadim Rahip', zone: 'sanctum', shape: 'caster', archetype: 'support', pattern: 'support',
    levelRange: [53, 56], hp: 1320, attack: 74, armor: 36, speed: 78, range: 36,
    interval: 2.2, xp: 820, gold: [72, 128], radius: 16, tier: 5, aggroRange: 380, leash: 900,
    color: '#fbbf24', accent: '#fef3c7',
  },
  shadowTwin: {
    id: 'shadowTwin', name: 'Gölge İkizi', zone: 'sanctum', shape: 'skeleton', archetype: 'ambusher', pattern: 'melee',
    levelRange: [57, 60], hp: 1420, attack: 110, armor: 46, speed: 148, range: 38,
    interval: 1.15, xp: 910, gold: [78, 138], radius: 17, tier: 5, aggroRange: 600, leash: 1250,
    onHit: { status: 'bleed', chance: 0.4, dps: 26, duration: 3 },
    color: '#4c1d95', accent: '#c4b5fd',
  },
  throneWarden: {
    id: 'throneWarden', name: 'Boş Taht Bekçisi', zone: 'sanctum', shape: 'guardian', archetype: 'boss', pattern: 'zone',
    levelRange: [60, 60], hp: 62000, attack: 224, armor: 92, speed: 90, range: 94,
    interval: 1.75, xp: 21000, gold: [2800, 4000], radius: 34, tier: 6, boss: true,
    aggroRange: 700, leash: 1500, windup: 0.85, zoneRadius: 185, zoneDuration: 4, enrage: true,
    color: '#a855f7', accent: '#f3e8ff',
  },
};

/** Bölge başına yaratık dağılımı. */
/**
 * Dünya bossu: zamanlanmış etkinlik için devasa, yerinden kımıldamayan
 * bir kuşatma hedefi. Ödülleri `systems/world-boss.js` dağıtır; bu yüzden
 * normal XP/altın değerleri semboliktir.
 */
MONSTER_TYPES.worldTitan = {
  id: 'worldTitan', name: 'Kıyamet Bekçisi Karnak', zone: 'town', shape: 'guardian', archetype: 'boss', pattern: 'slam',
  levelRange: [60, 60], hp: 600000, attack: 220, armor: 34, speed: 0, range: 300,
  interval: 2.6, xp: 0, gold: [0, 0], radius: 72, tier: 6, boss: true,
  aggroRange: 900, leash: 1200, windup: 1.3, slamRadius: 235, enrage: false,
  color: '#7f1d1d', accent: '#fbbf24',
};

export const SPAWN_AREAS = [
  // Orman (giriş seviyesi: daha seyrek, daha yumuşak başlangıç)
  { type: 'wolf', count: 8, x: 1120, y: 140, w: 1000, h: 820, respawn: [8, 14] },
  { type: 'goblin', count: 6, x: 1120, y: 140, w: 1000, h: 820, respawn: [9, 15] },
  { type: 'sporeling', count: 3, x: 1120, y: 140, w: 1000, h: 820, respawn: [10, 16] },
  { type: 'wisp', count: 3, x: 1120, y: 140, w: 1000, h: 820, respawn: [10, 17] },
  // Harabeler
  { type: 'skeleton', count: 9, x: 1120, y: 1100, w: 1000, h: 820, respawn: [8, 14] },
  { type: 'boneArcher', count: 6, x: 1120, y: 1100, w: 1000, h: 820, respawn: [9, 15] },
  { type: 'wraith', count: 5, x: 1120, y: 1100, w: 1000, h: 820, respawn: [10, 17] },
  { type: 'acolyte', count: 3, x: 1120, y: 1100, w: 1000, h: 820, respawn: [12, 19] },
  { type: 'golem', count: 6, x: 1120, y: 1100, w: 1000, h: 820, respawn: [11, 18] },
  // Kül Ovaları
  { type: 'cinderHound', count: 8, x: 2260, y: 1100, w: 1060, h: 820, respawn: [9, 15] },
  { type: 'ashRevenant', count: 7, x: 2260, y: 1100, w: 1060, h: 820, respawn: [10, 17] },
  { type: 'magmaCaster', count: 5, x: 2260, y: 1100, w: 1060, h: 820, respawn: [11, 18] },
  // Donmuş Yarık
  { type: 'frostWolf', count: 9, x: 3460, y: 140, w: 980, h: 1780, respawn: [9, 16] },
  { type: 'iceGolem', count: 6, x: 3460, y: 140, w: 980, h: 1780, respawn: [11, 19] },
  { type: 'frostWitch', count: 5, x: 3460, y: 140, w: 980, h: 1780, respawn: [11, 19] },
];

export const BOSS_RESPAWN = [420, 620];

export function createMonster(typeId, level, x, y, options = {}) {
  const type = MONSTER_TYPES[typeId];
  if (!type) return null;
  const lvl = level || randInt(type.levelRange[0], type.levelRange[1]);
  const step = Math.max(0, lvl - type.levelRange[0]);
  const danger = options.danger ?? (type.zone ? undefined : 1);
  const dm = danger ? dangerMultipliers(danger) : { hp: 1, damage: 1, xp: 1, gold: 1 };
  const elite = !!options.elite;
  const eliteScale = { hp: 3.2, damage: 1.35, xp: 3.4, gold: 3 };
  const hp = Math.round(type.hp * (1 + 0.155 * step) * dm.hp * (type.boss ? 1 : elite ? eliteScale.hp : 1));
  const attack = Math.round(type.attack * (1 + 0.095 * step) * dm.damage * (elite ? eliteScale.damage : 1) * (type.boss ? 1.15 : 1));
  const armor = Math.round(type.armor * (1 + 0.07 * step));
  const monster = {
    id: uid('mob'),
    typeId,
    name: elite ? `Nadir Av: ${type.name}` : type.name,
    baseName: type.name,
    level: lvl,
    x,
    y,
    homeX: x,
    homeY: y,
    hp,
    maxHp: hp,
    attack,
    armor,
    speed: type.speed,
    range: type.range,
    interval: type.interval,
    xp: Math.round(type.xp * (1 + 0.08 * step) * dm.xp * (elite ? eliteScale.xp : 1)),
    gold: type.gold,
    goldMult: dm.gold * (elite ? eliteScale.gold : 1),
    radius: type.radius,
    tier: type.tier,
    boss: !!type.boss,
    elite,
    archetype: type.archetype || 'stalker',
    pattern: type.pattern || 'melee',
    aggroRange: type.aggroRange || 320,
    leash: type.leash || 700,
    windupTime: type.windup || 0.75,
    slamRadius: type.slamRadius || 110,
    chargeSpeed: type.chargeSpeed || 480,
    chargeRange: type.chargeRange || 320,
    zoneRadius: type.zoneRadius || 95,
    zoneDuration: type.zoneDuration || 3,
    projectile: type.projectile || null,
    onHit: type.onHit || null,
    enrage: !!type.enrage,
    color: type.color,
    accent: type.accent,
    shape: type.shape,
    dead: false,
    respawnTimer: 0,
    attackCd: rand(0.3, 0.9),
    windup: null,
    windupCd: rand(1.2, 3),
    // Menzil kaçkınlığına cevap: hiddet sıçrayışı sayacı.
    kiteTimer: 0,
    leapCd: rand(2, 5),
    summonedBy: null,
    stealth: type.archetype === 'ambusher',
    revealed: type.archetype !== 'ambusher',
    supportCd: rand(2, 5),
    summonCd: rand(8, 14),
    aggroUntil: 0,
    wanderTimer: rand(1, 4),
    wanderX: x,
    wanderY: y,
    dots: [],
    slowUntil: 0,
    stunUntil: 0,
    hitFlash: 0,
    facing: 1,
    enraged: false,
    area: options.area || null,
    event: !!options.event,
    despawnAt: options.despawnAt || 0,
    runId: options.runId || null,
  };
  return monster;
}

/**
 * Kasabadan uzaklaştıkça yaratık seviyesi yükselir. Böylece oyuncu
 * kendi seviyesine yakın canavarlarla karşılaşır, zorluk kademeli artar.
 */
export function spawnLevelFor(typeId, x, y) {
  const type = MONSTER_TYPES[typeId];
  if (!type) return 1;
  const [min, max] = type.levelRange;
  if (type.boss || max <= min) return min;
  const distance = Math.hypot(x - 700, y - 970);
  const t = Math.max(0, Math.min(1, (distance - 320) / 2500));
  return Math.round(min + (max - min) * t);
}

export function monsterPointValue(monster) {
  return Math.max(1, Math.round(monster.xp * 0.4 + monster.level * 6));
}

export function scaleMonsterLevelFor(typeId, distance) {
  const type = MONSTER_TYPES[typeId];
  const [min, max] = type.levelRange;
  return Math.round(round1(min + (max - min) * Math.min(1, distance)));
}
