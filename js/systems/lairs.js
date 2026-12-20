import { chance, clamp, dist, mulberry32, randInt, uid } from '../utils.js';
import { createMonster } from '../data/monsters.js';
import { generateItem, generateUnique } from '../data/items.js';
import { MAP } from '../config.js';
import {
  PROPS, ROADS, PORTALS, INTERACTABLES, isBlocked, nearestFreePoint,
} from '../world/world.js';
import { SCENES, setLairLayout } from '../world/scenes.js';
import { addEgg, addTitle, bumpStat, ensureProgress } from './progress.js';
import { realDayKey } from './daykey.js';

/**
 * Gizli inler (harita sırları).
 *
 * Her vahşi haritada gün içinde rastgele yerlere gizli in ağızları yerleşir.
 * Oyuncu bunları kendisi bulur, tıklar ve küçük bir mağara haritasına girer.
 * İn içindeki bütün yaratıkları temizlerse ödül kazanır ve geldiği noktaya
 * döner. Ertesi gün inler başka yerlerde, başka türlerde ve farklı
 * değiştiricilerle yeniden ortaya çıkar.
 */

const LAIRS = [
  // ---------------- Fısıldayan Orman ----------------
  {
    scene: 'forest', id: 'wolf_den', name: 'Kurt İni', title: 'İn Bekçisi',
    hint: 'Kaya oyuğundan boğuk ulumalar geliyor.',
    color: '#cbd5e1', monsters: ['wolf'], mats: { forge: 1 },
    theme: { floor: '#2c2b22', rock: '#55564a', accent: '#d8c9a3', bones: true },
  },
  {
    scene: 'forest', id: 'goblin_burrow', name: 'Goblin Kovuğu', title: 'Kovuk Yağmacısı',
    hint: 'Çalıların arasında kırık sandık tahtaları var.',
    color: '#fbbf24', monsters: ['goblin', 'wolf'], mats: { forge: 2 },
    theme: { floor: '#2e2a1d', rock: '#5a5342', accent: '#fbbf24', bones: true },
  },
  {
    scene: 'forest', id: 'spore_grotto', name: 'Spor Oyuğu', title: 'Spor Kâşifi',
    hint: 'Nemli topraktan yeşil bir ışık sızıyor.',
    color: '#a3e635', monsters: ['sporeling', 'wisp'], mats: { essence: 1 },
    theme: { floor: '#1f2a20', rock: '#465a44', accent: '#a3e635', bones: false, crystal: true },
  },
  {
    scene: 'forest', id: 'moon_grotto', name: 'Ay Işığı Oyuğu', title: 'Ay İni Yolcusu', rare: true,
    hint: 'Ağaçların arasında gümüş rengi bir parıltı kayboluyor.',
    color: '#bae6fd', monsters: ['wisp', 'sporeling'], mats: { essence: 2, evo: 1 },
    unique: {
      name: 'Ay Dişi', slot: 'weapon', kind: 'dagger', icon: '🌙',
      stats: { attack: 18, crit: 4 }, effects: { lifesteal: 2 },
    },
    theme: { floor: '#1d2430', rock: '#445064', accent: '#bae6fd', bones: false, crystal: true },
  },

  // ---------------- Lanetli Harabeler ----------------
  {
    scene: 'ruins', id: 'barrow', name: 'Mezar Höyüğü', title: 'Höyük Sökücü',
    hint: 'Yıkık duvarın dibinde taze toprak yığılmış.',
    color: '#cbd5e1', monsters: ['skeleton', 'boneArcher'], mats: { forge: 2 },
    theme: { floor: '#262231', rock: '#4c4560', accent: '#c4b5fd', bones: true },
  },
  {
    scene: 'ruins', id: 'bone_well', name: 'Kemik Kuyusu', title: 'Kuyu Fısıltısı',
    hint: 'Kuru bir kuyudan soğuk hava üflüyor.',
    color: '#e2e8f0', monsters: ['wraith', 'skeleton'], mats: { essence: 1 },
    theme: { floor: '#20242a', rock: '#4a5058', accent: '#e2e8f0', bones: true },
  },
  {
    scene: 'ruins', id: 'golem_vault', name: 'Golem Mahzeni', title: 'Mahzen Yıkıcısı',
    hint: 'Yerde ağır adım izleri ve taş tozu var.',
    color: '#fbbf24', monsters: ['golem', 'acolyte'], mats: { forge: 3 },
    theme: { floor: '#2a2520', rock: '#5a5044', accent: '#fbbf24', bones: false, crystal: true },
  },
  {
    scene: 'ruins', id: 'sealed_archive', name: 'Mühürlü Arşiv', title: 'Arşiv Bekçisi', rare: true,
    hint: 'Taşların arasından yırtılmış parşömen uçları sarkıyor.',
    color: '#c084fc', monsters: ['acolyte', 'wraith'], mats: { essence: 3, evo: 1 },
    unique: {
      name: 'Arşiv Feneri', slot: 'amulet', icon: '📜',
      stats: { hp: 120, crit: 3 }, effects: { manaRegen: 1.1, healPower: 8 },
    },
    theme: { floor: '#231f34', rock: '#4c4066', accent: '#c084fc', bones: false, crystal: true },
  },

  // ---------------- Kül Ovaları ----------------
  {
    scene: 'ash', id: 'cinder_burrow', name: 'Kor Kovuğu', title: 'Kor Sığınağı',
    hint: 'Sıcak kül, ayağının altında çıtırdıyor.',
    color: '#fb923c', monsters: ['cinderHound'], mats: { forge: 2 },
    theme: { floor: '#2b211c', rock: '#553a2c', accent: '#fb923c', bones: true },
  },
  {
    scene: 'ash', id: 'magma_pit', name: 'Magma Çukuru', title: 'Çukur Yolcusu',
    hint: 'Kayaların arasından turuncu bir sıcaklık vuruyor.',
    color: '#f97316', monsters: ['magmaCaster', 'ashRevenant'], mats: { essence: 2 },
    theme: { floor: '#2e1d18', rock: '#553227', accent: '#f97316', bones: false, crystal: true },
  },
  {
    scene: 'ash', id: 'revenant_crypt', name: 'Kül Mahzeni', title: 'Kül Bekçisi',
    hint: 'Kömürleşmiş bir kapı, küllerin altında duruyor.',
    color: '#e0cdbd', monsters: ['ashRevenant', 'magmaCaster'], mats: { essence: 2, forge: 1 },
    theme: { floor: '#242020', rock: '#4a423c', accent: '#e0cdbd', bones: true },
  },
  {
    scene: 'ash', id: 'obsidian_nest', name: 'Obsidyen Yuvası', title: 'Obsidyen Kâşifi', rare: true,
    hint: 'Küllerin arasında siyah cam parçaları parlıyor.',
    color: '#a78bfa', monsters: ['cinderHound', 'magmaCaster'], mats: { evo: 1, essence: 2 },
    unique: {
      name: 'Obsidyen Yürek', slot: 'ring', icon: '🖤',
      stats: { attack: 20, crit: 3 }, effects: { thorns: 7 },
    },
    theme: { floor: '#1d1a22', rock: '#3d3846', accent: '#a78bfa', bones: false, crystal: true },
  },

  // ---------------- Donmuş Yarık ----------------
  {
    scene: 'frost', id: 'ice_den', name: 'Buz İni', title: 'Buz İni Avcısı',
    hint: 'Karın üstünde taze pati izleri buz kütlesine giriyor.',
    color: '#bae6fd', monsters: ['frostWolf'], mats: { forge: 2 },
    theme: { floor: '#1d2732', rock: '#4b5d68', accent: '#bae6fd', bones: true },
  },
  {
    scene: 'frost', id: 'ice_hollow', name: 'Buz Oyuğu', title: 'Oyuk Kâşifi',
    hint: 'Rüzgârın getirdiği cam gibi bir çınlama var.',
    color: '#7dd3fc', monsters: ['iceGolem', 'frostWolf'], mats: { essence: 2 },
    theme: { floor: '#1b2530', rock: '#465a66', accent: '#7dd3fc', bones: false, crystal: true },
  },
  {
    scene: 'frost', id: 'witch_cavern', name: 'Cadı Mağarası', title: 'Mağara Sessizliği',
    hint: 'Kar üstünde mor bir büyü halkası eriyor.',
    color: '#f0abfc', monsters: ['frostWitch', 'iceGolem'], mats: { essence: 3 },
    theme: { floor: '#241f2f', rock: '#4c4560', accent: '#f0abfc', bones: false, crystal: true },
  },
  {
    scene: 'frost', id: 'glacier_vault', name: 'Buzul Mahzeni', title: 'Buzul Mührü', rare: true,
    hint: 'Buzulun dibinde mavi bir mühür ışığı titreşiyor.',
    color: '#a5f3fc', monsters: ['frostWitch', 'iceGolem', 'frostWolf'], mats: { evo: 2 },
    unique: {
      name: 'Buzul Mührü', slot: 'belt', icon: '❄',
      stats: { armor: 14, hp: 60 }, effects: { healPower: 10, manaRegen: 0.8 },
    },
    theme: { floor: '#182430', rock: '#3f5563', accent: '#a5f3fc', bones: false, crystal: true },
  },
];

export const LAIR_TYPES = LAIRS;

/**
 * İn ödülü ölçeği.
 *
 * Ölçüm (dev/verify-dungeon-rewards.mjs): eski formül yalnızca paket sayısı,
 * "Define" değiştiricisi ve nadir in için büyüyordu. "Kudurmuş" in daha zor
 * ama aynı ödülü veriyordu — risk ödüllendirilmiyordu. Tehlike çarpanı artık
 * ödüle de yansır (altın %60, XP %40 ağırlıkla); böylece aynı sürede daha
 * zor in, daha çok getirir. Seviye eğrisi kript ile aynı bandı korur.
 */
export const LAIR_REWARD_SCALE = { goldPerLevel: 16, xpPerLevel: 24, dangerGold: 0.6, dangerXp: 0.4 };

export function lairReward(level = 1, packs = 2, modifier = {}, rare = false) {
  const lv = Math.max(1, Math.min(60, Number(level) || 1));
  const packCount = Math.max(1, Number(packs) || 1);
  const danger = Math.max(0, Number(modifier?.danger) || 0);
  const goldMult = (Number(modifier?.gold) || 1) * (rare ? 1.5 : 1) * (1 + danger * LAIR_REWARD_SCALE.dangerGold);
  const xpMult = (rare ? 1.4 : 1) * (1 + danger * LAIR_REWARD_SCALE.dangerXp);
  return {
    gold: Math.round((70 + lv * LAIR_REWARD_SCALE.goldPerLevel) * packCount * goldMult),
    xp: Math.round((120 + lv * LAIR_REWARD_SCALE.xpPerLevel) * packCount * xpMult),
  };
}

const MODIFIERS = [
  { id: 'pack', name: 'Kalabalık', text: 'Daha kalabalık in', extra: 1 },
  { id: 'frenzy', name: 'Kudurmuş', text: 'Yaratıklar daha vahşi', danger: 0.25 },
  { id: 'greed', name: 'Define', text: 'Daha çok altın', gold: 1.7 },
  { id: 'relic', name: 'Kalıntı', text: 'Daha iyi ganimet', loot: 1.4 },
];

/** Aynı sahne/gün için her zaman aynı inleri üretmek üzere sabit karma. */
function hashString(text) {
  let value = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    value ^= text.charCodeAt(i);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

function lairFor(typeId) {
  return LAIRS.find((type) => type.id === typeId) || null;
}

export class Lairs {
  constructor(game) {
    this.game = game;
    this.run = null;
  }

  /** Oyuncunun kalıcı in sayaçları. */
  progress() {
    const player = this.game.player;
    if (!player) return null;
    const progress = ensureProgress(player);
    if (!progress.lairs || typeof progress.lairs !== 'object') {
      progress.lairs = { clears: 0, types: [], day: null, cleared: [] };
    }
    const lairs = progress.lairs;
    if (!Array.isArray(lairs.types)) lairs.types = [];
    if (!Array.isArray(lairs.cleared)) lairs.cleared = [];
    lairs.clears = Math.max(0, Number(lairs.clears) || 0);
    return lairs;
  }

  /** Sahneye girişte gizli in ağızlarını yerleştirir. */
  ensureEntrances(sceneId = this.game.sceneId) {
    const game = this.game;
    const player = game.player;
    if (!player) return;
    const scene = SCENES[sceneId];
    if (!scene || scene.safe || scene.dungeon) return;
    if (!LAIRS.some((type) => type.scene === sceneId)) return;

    const lairs = this.progress();
    if (!lairs) return;
    // Sahne kurulumu önbellekten aynı dizi refelerini döndürdüğü için
    // önceki ziyaretten kalan in ağızlarını her girişte temizle.
    removeLairMarkers();
    const day = realDayKey();
    if (lairs.day !== day) {
      lairs.day = day;
      lairs.cleared = [];
    }

    const pool = LAIRS.filter((type) => type.scene === sceneId);
    const common = pool.filter((type) => !type.rare);
    const rare = pool.filter((type) => type.rare);
    const rng = mulberry32(hashString(`${player.name}|${sceneId}|${day}`));
    const picks = [];
    const count = 3;
    const remaining = [...common];
    for (let i = 0; i < count; i += 1) {
      const useRare = rare.length > 0 && i === count - 1 && rng() < 0.2;
      const source = useRare ? rare : remaining;
      if (!source.length) break;
      const index = Math.floor(rng() * source.length);
      const type = source.splice(index, 1)[0];
      picks.push({ type, id: `lair_${sceneId}_${day}_${i}` });
    }

    for (const pick of picks) {
      if (lairs.cleared.includes(pick.id)) continue;
      const spot = this.findSpot(scene, rng, picks);
      if (!spot) continue;
      PROPS.push({
        type: 'lairMouth',
        x: spot.x, y: spot.y, sortY: spot.y,
        theme: pick.type.theme, rare: !!pick.type.rare,
        color: pick.type.color, name: pick.type.name,
      });
      const portal = {
        id: pick.id,
        kind: 'lair',
        typeId: pick.type.id,
        name: pick.type.name,
        icon: '',
        color: pick.type.color,
        x: spot.x, y: spot.y, radius: 42,
        hidden: true,
      };
      PORTALS.push(portal);
      INTERACTABLES.push(portal);
    }
  }

  /** Gizli in için yol, portal ve meydandan uzak, boş bir kaya oyuğu arar. */
  findSpot(scene, rng, picks) {
    const margin = 160;
    const maxW = Math.max(margin + 1, MAP.w - margin);
    const maxH = Math.max(margin + 1, MAP.h - margin);
    const entry = scene.entry || { x: MAP.w / 2, y: MAP.h / 2 };
    for (let attempt = 0; attempt < 320; attempt += 1) {
      const x = margin + rng() * (maxW - margin);
      const y = margin + rng() * (maxH - margin);
      if (dist(x, y, entry.x, entry.y) < 520) continue;
      if (PORTALS.some((portal) => portal.kind !== 'lair' && dist(x, y, portal.x, portal.y) < 300)) continue;
      if (PROPS.some((prop) => prop.type === 'lairMouth' && dist(x, y, prop.x, prop.y) < 460)) continue;
      if (picks.some((pick) => pick.spot && dist(x, y, pick.spot.x, pick.spot.y) < 560)) continue;
      if (ROADS.some((road) => x > road.x - 80 && x < road.x + road.w + 80
        && y > road.y - 80 && y < road.y + road.h + 80)) continue;
      if (isBlocked(x, y, 34)) continue;
      return { x, y };
    }
    return null;
  }

  /** İne gir: küçük harita kurulur, yaratıklar paketler hâlinde doğar. */
  enter(entry) {
    const game = this.game;
    const player = game.player;
    if (!player || player.dead || this.run) return false;
    const type = lairFor(entry.typeId) || LAIRS.find((item) => item.scene === game.sceneId);
    if (!type) return false;

    const seed = hashString(`${entry.id}|${realDayKey()}|${player.name}`);
    const rng = mulberry32(seed);
    const modifier = MODIFIERS[Math.floor(rng() * MODIFIERS.length)];
    const rare = !!type.rare || rng() < 0.08;
    const packCount = 2 + Math.floor(rng() * 2);
    const packs = [];
    const spots = [
      { x: 340, y: 320 }, { x: 860, y: 320 }, { x: 600, y: 500 }, { x: 340, y: 620 }, { x: 860, y: 620 },
    ];
    for (let i = 0; i < packCount; i += 1) {
      const slot = spots.splice(Math.floor(rng() * spots.length), 1)[0];
      packs.push({ x: slot.x + (rng() - 0.5) * 90, y: slot.y + (rng() - 0.5) * 70 });
    }

    const name = `${modifier.name} ${type.name}`;
    const returnPoint = { scene: game.sceneId, x: player.x, y: player.y };
    this.run = {
      id: uid('lair'),
      typeId: type.id,
      name,
      rare,
      modifier,
      seed,
      packs,
      returnPoint,
      entranceId: entry.id,
      startedAt: game.time,
      pending: 0,
    };

    setLairLayout({ seed, packs, theme: type.theme, name });
    SCENES.lair.name = name;
    SCENES.lair.label = name.toUpperCase();
    SCENES.lair.sub = type.hint;
    SCENES.lair.ground = '#191d18';
    SCENES.lair.detail = '#222821';

    game.goToScene('lair', { x: 600, y: 790 });
    if (game.sceneId !== 'lair') {
      this.run = null;
      return false;
    }
    PORTALS.push({
      id: 'lair_exit', kind: 'lairExit', name: 'İn Ağzı', icon: '↩', color: '#cbd5e1',
      x: 600, y: 824, radius: 38,
    });

    this.spawn(type, rng);
    game.chat.system(`[Gizli İn] ${name} bulundu. ${type.hint}`);
    game.chat.system(`[Gizli İn] İçeride ${packs.length} yuva var — hepsini temizle, ödülü al.`);
    game.ui.toast(`Gizli in: ${name}`, 'legendary');
    game.ui.showZone(name);
    return true;
  }

  spawn(type, rng) {
    const game = this.game;
    const player = game.player;
    const run = this.run;
    if (!player || !run) return;
    const extra = run.modifier.extra || 0;
    for (const pack of run.packs) {
      const count = 2 + Math.floor(rng() * 2) + extra;
      for (let i = 0; i < count; i += 1) {
        const monsterType = type.monsters[Math.floor(rng() * type.monsters.length)];
        const level = clamp(player.level + randInt(-1, 1), 1, 60);
        const angle = rng() * Math.PI * 2;
        const radius = 40 + rng() * 95;
        const px = clamp(pack.x + Math.cos(angle) * radius, 140, MAP.w - 140);
        const py = clamp(pack.y + Math.sin(angle) * radius, 130, MAP.h - 230);
        const point = nearestFreePoint(px, py, 16, 140) || { x: px, y: py };
        const monster = createMonster(monsterType, level, point.x, point.y, {
          danger: 1.05 + (run.modifier.danger || 0) + (run.rare ? 0.15 : 0),
          area: { x: pack.x - 200, y: pack.y - 170, w: 400, h: 340 },
          elite: chance(0.18),
        });
        if (!monster) continue;
        monster.sceneId = 'lair';
        monster.runId = run.id;
        monster.lairRunId = run.id;
        monster.aggroUntil = game.time + 600;
        monster.aggroRange = 760;
        monster.revealed = true;
        game.monsters.push(monster);
      }
    }
  }

  aliveCount() {
    if (!this.run) return 0;
    return this.game.monsters.filter((monster) => !monster.dead && monster.lairRunId === this.run.id).length;
  }

  update(dt) {
    const run = this.run;
    if (!run) return;
    const game = this.game;
    if (game.sceneId !== 'lair') {
      this.abandon();
      return;
    }
    if (game.player?.dead) {
      this.cleanup();
      this.run = null;
      return;
    }
    if (this.aliveCount() > 0) {
      run.pending = 0;
      return;
    }
    run.pending = (run.pending || 0) + dt;
    if (run.pending < 1.4) return;
    this.complete();
  }

  complete() {
    const game = this.game;
    const run = this.run;
    const player = game.player;
    const type = lairFor(run?.typeId);
    if (!run || !player || !type) return;

    const lairs = this.progress();
    const firstType = !lairs.types.includes(type.id);
    if (firstType) lairs.types.push(type.id);
    if (!lairs.cleared.includes(run.entranceId)) lairs.cleared.push(run.entranceId);
    lairs.clears += 1;
    bumpStat(player, 'lairs', 1);
    if (firstType) {
      addEgg(player, `lair_${type.id}`);
      addTitle(player, type.title);
    }

    const packs = run.packs.length;
    const reward = lairReward(player.level, packs, run.modifier, run.rare);
    const gold = reward.gold;
    const xp = reward.xp;
    player.gold += gold;
    game.gainXp(xp);
    for (const [key, value] of Object.entries(type.mats || {})) {
      player.materials[key] = (player.materials[key] || 0) + value;
    }
    const loot = generateItem({
      level: Math.max(1, player.level),
      rarityBias: 2.2 + (run.rare ? 1.6 : 0) + (run.modifier.loot || 0),
      rarity: run.rare ? 'epic' : undefined,
    });
    if (loot) game.receiveItem(loot);
    if (run.rare && type.unique) {
      game.receiveItem(generateUnique({
        ...type.unique,
        rarity: 'legendary',
        level: Math.max(1, player.level),
      }));
    }

    game.addFx({ type: 'nova', x: player.x, y: player.y, radius: 190, color: type.color, life: 1.2 });
    game.addFloatingText(player.x, player.y - 70, 'İN TEMİZLENDİ!', type.color, true);
    game.chat.system(`[Gizli İn] ${run.name} temizlendi! +${gold} altın, +${xp} XP${run.rare ? ' ve kalıntı ganimeti' : ''}.`);
    if (firstType) {
      game.chat.system(`[Gizli İn] "${type.title}" unvanı kazanıldı.`);
      game.ui.toast(`Gizli in temizlendi: ${run.name} — ${type.title}`, 'legendary');
    } else {
      game.ui.toast(`Gizli in temizlendi: ${run.name}`, 'legendary');
    }
    game.dailies?.bump?.('event', 1);
    game.dailies?.checkMilestones?.();
    game.journalUI?.refresh();

    const returnPoint = run.returnPoint;
    this.cleanup();
    this.run = null;
    game.goToScene(returnPoint.scene, { x: returnPoint.x, y: returnPoint.y });
    game.save();
  }

  /** İn ağzından elle çıkış: ödül verilmez, yaratıklar temizlenir. */
  exit() {
    const game = this.game;
    const run = this.run;
    if (!run) return;
    const returnPoint = run.returnPoint;
    this.cleanup();
    this.run = null;
    game.goToScene(returnPoint.scene, { x: returnPoint.x, y: returnPoint.y });
    game.ui.toast('İnden çıktın — derinlik temizlenmedi.', 'warn');
    game.chat.system('[Gizli İn] İn ağzından çıktın. Yuvalar yerinde duruyor.');
  }

  abandon() {
    if (!this.run) return;
    this.cleanup();
    this.run = null;
  }

  cleanup() {
    const run = this.run;
    const game = this.game;
    if (!run) return;
    game.monsters = game.monsters.filter((monster) => monster.lairRunId !== run.id);
    if (game.hazards) game.hazards = game.hazards.filter((hazard) => hazard.lairRunId !== run.id);
    game.sceneSpawned?.delete('lair');
  }
}

/** Sahnedeki bütün in ağızlarını kaldırır (portal, dekor ve etkileşim). */
function removeLairMarkers() {
  for (let i = PORTALS.length - 1; i >= 0; i -= 1) {
    if (PORTALS[i].kind === 'lair') PORTALS.splice(i, 1);
  }
  for (let i = PROPS.length - 1; i >= 0; i -= 1) {
    if (PROPS[i].type === 'lairMouth') PROPS.splice(i, 1);
  }
  for (let i = INTERACTABLES.length - 1; i >= 0; i -= 1) {
    if (INTERACTABLES[i].kind === 'lair') INTERACTABLES.splice(i, 1);
  }
}

export function lairType(id) {
  return lairFor(id);
}
