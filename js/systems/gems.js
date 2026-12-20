import { RARITY_ORDER } from '../config.js';
import { chance, pick, round1, weightedPick } from '../utils.js';

/**
 * Taş (gem) sistemi
 * ---------------
 * Her ekipmanın nadirliğine göre 1-3 taş yuvası olur:
 *   sıradan 1 · sıradışı 1 · nadir 2 · destansı 2 · efsanevi 3
 * Taşlar T1-T4 arasında dört kademede düşer; T4 en güçlü ve en zor bulunandır.
 * Aynı taştan 3 adet + Ergitme Özü, bir üst kademeyi verir; böylece T3/T4
 * düşmese bile uzun vadede biriktirilebilir.
 */

export const GEM_TIERS = [
  { tier: 1, label: 'T1', color: '#9aa7b8', name: 'çiğ' },
  { tier: 2, label: 'T2', color: '#4ade80', name: 'işlenmiş' },
  { tier: 3, label: 'T3', color: '#a78bfa', name: 'usta işi' },
  { tier: 4, label: 'T4', color: '#fb923c', name: 'efsanevi' },
];

export const GEM_TYPES = {
  kor: {
    id: 'kor', name: 'Kor Taşı', icon: '🔥', color: '#fb923c',
    stat: 'attack', suffix: '', desc: 'Saldırı gücü',
    values: [3, 7, 13, 22],
  },
  kan: {
    id: 'kan', name: 'Kan Taşı', icon: '🩸', color: '#f87171',
    stat: 'crit', suffix: '%', decimal: true, desc: 'Kritik vuruş şansı',
    values: [1.5, 2.8, 4.5, 7],
  },
  firtina: {
    id: 'firtina', name: 'Fırtına Taşı', icon: '💨', color: '#38bdf8',
    stat: 'speed', suffix: '%', decimal: true, desc: 'Saldırı hızı',
    values: [2, 4, 7, 11],
  },
  yasam: {
    id: 'yasam', name: 'Yaşam Taşı', icon: '💚', color: '#4ade80',
    stat: 'hp', suffix: '', desc: 'Maksimum can',
    values: [20, 45, 90, 160],
  },
  kalkan: {
    id: 'kalkan', name: 'Kalkan Taşı', icon: '🛡', color: '#94a3b8',
    stat: 'armor', suffix: '', desc: 'Zırh',
    values: [3, 6, 11, 18],
  },
  ruh: {
    id: 'ruh', name: 'Ruh Taşı', icon: '🌙', color: '#c084fc',
    stat: 'lifesteal', suffix: '%', decimal: true, effect: true, desc: 'Can emme',
    values: [1, 2, 3.2, 5],
  },
};

export const GEM_ORDER = ['kor', 'kan', 'firtina', 'yasam', 'kalkan', 'ruh'];

const SOCKET_BY_RARITY = { common: 1, uncommon: 1, rare: 2, epic: 2, legendary: 3 };

export function socketCapacity(item) {
  if (!item) return 0;
  const base = SOCKET_BY_RARITY[item.rarity];
  return Math.max(0, Math.min(3, base ?? 1));
}

/** Eski kayıtlardaki eşyalara yuva dizisi ekler; taşları korur. */
export function ensureSockets(item) {
  if (!item) return [];
  const cap = socketCapacity(item);
  if (!Array.isArray(item.sockets)) item.sockets = new Array(cap).fill(null);
  while (item.sockets.length < cap) item.sockets.push(null);
  if (item.sockets.length > cap) item.sockets.length = cap;
  for (let i = 0; i < item.sockets.length; i += 1) {
    const gem = item.sockets[i];
    if (gem && (!GEM_TYPES[gem.type] || !(gem.tier >= 1 && gem.tier <= 4))) item.sockets[i] = null;
  }
  return item.sockets;
}

export function socketedCount(item) {
  return (item?.sockets || []).filter(Boolean).length;
}

export function tierStyle(tier) {
  return GEM_TIERS[Math.max(0, Math.min(3, (tier || 1) - 1))];
}

export function gemLabel(type, tier) {
  const def = GEM_TYPES[type];
  if (!def) return 'Taş';
  return `${def.name} T${tier}`;
}

export function gemStatValue(type, tier) {
  const def = GEM_TYPES[type];
  if (!def) return 0;
  return def.values[Math.max(0, Math.min(3, (tier || 1) - 1))];
}

export function gemStatText(type, tier) {
  const def = GEM_TYPES[type];
  if (!def) return '';
  const value = gemStatValue(type, tier);
  return `+${def.decimal ? round1(value) : value}${def.suffix}`;
}

/** Yuvalardaki taşların toplam bonusu (düz değer, kalite çarpanı yok). */
export function gemBonuses(item) {
  const stats = {};
  const effects = {};
  for (const gem of ensureSockets(item)) {
    if (!gem) continue;
    const def = GEM_TYPES[gem.type];
    if (!def) continue;
    const value = gemStatValue(gem.type, gem.tier);
    if (def.effect) effects[def.stat] = round1((effects[def.stat] || 0) + value);
    else stats[def.stat] = (stats[def.stat] || 0) + value;
  }
  return { stats, effects };
}

// ---------- Oyuncu taş kesesi ----------

export function emptyPouch() {
  const pouch = {};
  for (const id of GEM_ORDER) pouch[id] = [0, 0, 0, 0];
  return pouch;
}

export function ensureGems(player) {
  if (!player) return emptyPouch();
  if (!player.gems || typeof player.gems !== 'object') player.gems = emptyPouch();
  for (const id of GEM_ORDER) {
    const row = Array.isArray(player.gems[id]) ? player.gems[id] : [];
    player.gems[id] = [0, 1, 2, 3].map((i) => Math.max(0, Math.floor(Number(row[i]) || 0)));
  }
  return player.gems;
}

export function gemCount(player, type, tier) {
  return Math.max(0, Math.floor(player.gems?.[type]?.[tier - 1] || 0));
}

export function addGem(player, type, tier) {
  ensureGems(player);
  if (!GEM_TYPES[type] || tier < 1 || tier > 4) return 0;
  player.gems[type][tier - 1] += 1;
  return player.gems[type][tier - 1];
}

export function removeGem(player, type, tier, count = 1) {
  if (gemCount(player, type, tier) < count) return false;
  player.gems[type][tier - 1] -= count;
  return true;
}

export function gemStashList(player) {
  ensureGems(player);
  const list = [];
  for (const type of GEM_ORDER) {
    for (let tier = 1; tier <= 4; tier += 1) {
      const count = gemCount(player, type, tier);
      if (!count) continue;
      list.push({ type, tier, count, def: GEM_TYPES[type], style: tierStyle(tier) });
    }
  }
  return list;
}

// ---------- Eylemler (saf veri; UI tazelemesi çağıranda) ----------

/** Eşyayı eritir: seviye/nadirlik/+ basımına göre Ergitme Özü verir. */
export function meltYield(item) {
  if (!item) return 0;
  const rarityIndex = Math.max(0, RARITY_ORDER.indexOf(item.rarity));
  const level = Math.max(1, item.level || 1);
  const raw = 1 + level / 9 + rarityIndex * 0.9 + (item.upgrade || 0) * 0.3 + (item.evolved ? 2 : 0);
  return Math.max(1, Math.round(raw));
}

export function meltItem(player, item) {
  if (!player || !item) return { ok: false, message: 'Önce bir eşya seç.' };
  const invIndex = player.inventory.findIndex((entry) => entry.id === item.id);
  let equipped = false;
  for (const slot of Object.keys(player.equipment || {})) {
    if (player.equipment[slot] && player.equipment[slot].id === item.id) {
      player.equipment[slot] = null;
      equipped = true;
    }
  }
  if (invIndex === -1 && !equipped) return { ok: false, message: 'Eşya bulunamadı.' };
  if (invIndex !== -1) player.inventory.splice(invIndex, 1);

  // Yuvalardaki taşlar kaybolmaz, keseye döner.
  let returned = 0;
  for (const gem of ensureSockets(item)) {
    if (!gem) continue;
    addGem(player, gem.type, gem.tier);
    returned += 1;
  }
  const amount = meltYield(item);
  player.materials.melt = Math.max(0, Math.floor(player.materials.melt || 0)) + amount;

  const parts = [`+${amount} Ergitme Özü`];
  if (returned) parts.push(`${returned} taş geri alındı`);
  return {
    ok: true,
    amount,
    returned,
    message: `${item.name} eritildi: ${parts.join(' · ')}.`,
  };
}

export const FUSE_COST = { count: 3, melt: 2 };

export function fuseGem(player, type, tier) {
  const def = GEM_TYPES[type];
  if (!def) return { ok: false, message: 'Taş bulunamadı.' };
  if (tier >= 4) return { ok: false, message: 'T4 taşlar birleştirilemez; en üst kademe.' };
  const count = gemCount(player, type, tier);
  if (count < FUSE_COST.count) {
    return { ok: false, message: `${def.name} T${tier}'den ${FUSE_COST.count} adet gerekli (elinde ${count}).` };
  }
  const melt = Math.max(0, Math.floor(player.materials.melt || 0));
  if (melt < FUSE_COST.melt) {
    return { ok: false, message: `Yeterli Ergitme Özü yok (${FUSE_COST.melt} gerekli). Demirci'de eşya eriterek kazanılır.` };
  }
  player.gems[type][tier - 1] -= FUSE_COST.count;
  player.materials.melt = melt - FUSE_COST.melt;
  addGem(player, type, tier + 1);
  return {
    ok: true,
    message: `${FUSE_COST.count}× ${def.name} T${tier} birleşti: ${def.name} T${tier + 1}!`,
  };
}

export function socketGem(player, item, type, tier) {
  if (!item) return { ok: false, message: 'Önce bir eşya seç.' };
  const def = GEM_TYPES[type];
  if (!def) return { ok: false, message: 'Taş bulunamadı.' };
  if (gemCount(player, type, tier) <= 0) return { ok: false, message: 'Bu taştan elinde yok.' };
  const sockets = ensureSockets(item);
  const index = sockets.findIndex((gem) => !gem);
  if (index === -1) {
    return { ok: false, message: `${item.name} için yuva dolu (${sockets.length}/${sockets.length}). Önce bir taşı sök.` };
  }
  removeGem(player, type, tier, 1);
  sockets[index] = { type, tier };
  return {
    ok: true,
    message: `${gemLabel(type, tier)} ${item.name} eşyasına takıldı (${gemStatText(type, tier)} ${def.desc}).`,
  };
}

/**
 * Taş sökme bedeli: taş yuvaya girmekle eşyaya bağlanır. Sökmek için eşya
 * seviyesi, + basımı ve taş kademesiyle büyüyen ağır bir altın bedeli ödenir.
 */
export function unsocketCost(player, item, gem) {
  const level = Math.max(1, Number(item?.level) || Number(player?.level) || 1);
  const tier = Math.max(1, Math.min(4, Number(gem?.tier) || 1));
  const upgrade = Math.max(0, Number(item?.upgrade) || 0);
  return Math.round((600 + tier * tier * 450 + upgrade * 180) * (1 + level * 0.1));
}

/**
 * Taşı söker: bedel altınla ödenir ve taş parçalanır, keseye dönmez.
 * Böylece yuva seçimi kalıcı bir karar olur; yanlış taş ucuz değildir.
 */
export function unsocketGem(player, item, index) {
  if (!item) return { ok: false, message: 'Önce bir eşya seç.' };
  const sockets = ensureSockets(item);
  const gem = sockets[index];
  if (!gem) return { ok: false, message: 'Bu yuva zaten boş.' };
  const cost = unsocketCost(player, item, gem);
  if (Math.max(0, Number(player.gold) || 0) < cost) {
    return { ok: false, message: `Taşı sökmek ${cost} altın tutuyor (elinde ${Math.floor(player.gold || 0)}).` };
  }
  player.gold -= cost;
  sockets[index] = null;
  return {
    ok: true,
    gold: cost,
    message: `${gemLabel(gem.type, gem.tier)} söküldü ve toz oldu (−${cost} altın). Taş keseye dönmez.`,
  };
}

// ---------- Düşüş ----------

// Ağırlık T1'e göre; indeks = kademe-1. T3/T4 bilinçli olarak çok düşük.
const TIER_WEIGHTS = {
  normal: [1, 0.032, 0.0028, 0.0002],
  elite: [1, 0.23, 0.045, 0.005],
  boss: [1, 0.6, 0.18, 0.035],
};
const DROP_CHANCE = { normal: 0.032, elite: 0.24, boss: 1 };

/**
 * Harita/yaratık seviyesine göre taş kademesi üst sınırı.
 * İlk haritada T4 düşmez; yüksek kademeler ancak ileride açılır.
 */
export function maxGemTierForLevel(level = 1) {
  const lv = Math.max(1, Number(level) || 1);
  if (lv >= 35) return 4;
  if (lv >= 20) return 3;
  if (lv >= 10) return 2;
  return 1;
}

export function rollGemDrop(monster) {
  if (!monster) return [];
  const kind = monster.boss ? 'boss' : monster.elite ? 'elite' : 'normal';
  let count = 0;
  if (kind === 'boss') count = chance(0.55) ? 2 : 1;
  else if (chance(DROP_CHANCE[kind])) count = 1;
  if (!count) return [];

  const bias = 1 + 0.12 * (monster.tier || 1);
  const cap = maxGemTierForLevel(monster.level);
  const weights = TIER_WEIGHTS[kind]
    .slice(0, cap)
    .map((w, i) => (i === 0 ? w : w * bias * (i + 1) * 0.45));
  const entries = weights.map((weight, i) => ({ value: i + 1, weight }));
  const types = Object.keys(GEM_TYPES);
  const drops = [];
  for (let i = 0; i < count; i += 1) {
    drops.push({ type: pick(types), tier: weightedPick(entries) });
  }
  return drops;
}
