import { CLASSES } from '../data/classes.js';
import { EQUIP_SLOTS, RARITY_ORDER } from '../config.js';

/**
 * Ekipman sinerjisi ve ustalık ilerlemesi.
 *
 * - Uyumlu ekipman parçaları takım bonusu verir (aynı nadirlik, sınıf uyumu,
 *   yüksek nadirlik yoğunluğu).
 * - Ustalık puanı av ve zindanlardan kazanılır; her seviye küçük ama kalıcı
 *   hasar/can/zırh bonusu verir.
 *
 * Veriler player.progress.mastery altında tutulur (SAVE_VERSION 1 uyumlu).
 */

export const MASTERY_MAX = 40;

export function masteryXpNeeded(level) {
  return Math.round(110 * Math.pow(level, 1.32));
}

export const SET_DEFS = [
  {
    id: 'vanguard',
    name: 'Öncü Takımı',
    desc: '4+ sınıf uyumlu parça: +%4 hasar, +%6 zırh',
    damage: 0.04,
    armor: 0.06,
    hp: 0,
  },
  {
    id: 'harmony',
    name: 'Nadir Uyum',
    desc: 'Aynı nadirlikte 4 parça: +%3 can, +%3 hasar',
    damage: 0.03,
    armor: 0,
    hp: 0.03,
  },
  {
    id: 'ascendant',
    name: 'Yükseliş',
    desc: '2+ efsanevi/destansı parça: +%5 hasar',
    damage: 0.05,
    armor: 0,
    hp: 0,
  },
  {
    id: 'bulwark',
    name: 'Siper',
    desc: '6+ kuşanılmış parça: +%8 zırh, +%2 can',
    damage: 0,
    armor: 0.08,
    hp: 0.02,
  },
];

function classMatches(player, item) {
  if (!item) return false;
  const cls = CLASSES[player.cls];
  if (!cls) return false;
  if (item.slot === 'weapon') return cls.weaponKinds.includes(item.kind);
  if (item.armorType) return item.armorType === cls.armorType;
  return true;
}

/** Kuşanılan ekipmandan takım durumunu hesaplar. */
export function synergyInfo(player) {
  const rarityCounts = {};
  let equipped = 0;
  let classCount = 0;
  let highTier = 0;

  for (const slot of EQUIP_SLOTS) {
    const item = player.equipment?.[slot];
    if (!item) continue;
    equipped += 1;
    rarityCounts[item.rarity] = (rarityCounts[item.rarity] || 0) + 1;
    if (classMatches(player, item)) classCount += 1;
    const tier = RARITY_ORDER.indexOf(item.rarity);
    if (tier >= 3) highTier += 1;
  }

  const bestSameRarity = Object.values(rarityCounts).reduce((max, count) => Math.max(max, count), 0);

  const active = [];
  if (classCount >= 4) active.push({ id: 'vanguard', count: classCount });
  if (bestSameRarity >= 4) active.push({ id: 'harmony', count: bestSameRarity });
  if (highTier >= 2) active.push({ id: 'ascendant', count: highTier });
  if (equipped >= 6) active.push({ id: 'bulwark', count: equipped });

  let damage = 0;
  let armor = 0;
  let hp = 0;
  for (const entry of active) {
    const def = SET_DEFS.find((set) => set.id === entry.id);
    if (!def) continue;
    damage += def.damage;
    armor += def.armor;
    hp += def.hp;
  }

  const mastery = player.progress?.mastery || { level: 1 };
  const levelBonus = Math.min(0.2, Math.max(0, (mastery.level || 1) - 1) * 0.004);
  damage += levelBonus;
  hp += levelBonus * 0.75;
  armor += levelBonus * 0.75;
  // Ustalık kilometre taşları: 10/20/30/40 seviyelerinde kalıcı küçük bonuslar.
  const level = mastery.level || 1;
  if (level >= 10) damage += 0.01;
  if (level >= 20) hp += 0.02;
  if (level >= 30) armor += 0.02;
  if (level >= 40) damage += 0.02;

  return {
    counts: { equipped, classCount, highTier, bestSameRarity },
    active: active.map((entry) => ({ ...SET_DEFS.find((set) => set.id === entry.id), count: entry.count })),
    bonuses: { damage, armor, hp },
    masteryLevel: mastery.level || 1,
  };
}

/** Ustalık ilerlemesini kaydeder; seviye atladıysa haber verir. */
export function addMasteryXp(player, amount) {
  if (!player?.progress) return { leveled: false, level: 1 };
  const mastery = player.progress.mastery || (player.progress.mastery = { level: 1, xp: 0, total: 0, sets: {} });
  mastery.xp = (mastery.xp || 0) + Math.max(0, Math.round(amount));
  mastery.total = (mastery.total || 0) + Math.max(0, Math.round(amount));
  let leveled = false;
  let need = masteryXpNeeded(mastery.level || 1);
  while ((mastery.level || 1) < MASTERY_MAX && mastery.xp >= need) {
    mastery.xp -= need;
    mastery.level = (mastery.level || 1) + 1;
    leveled = true;
    need = masteryXpNeeded(mastery.level);
  }
  if (mastery.level >= MASTERY_MAX) mastery.xp = Math.min(mastery.xp, need);
  return { leveled, level: mastery.level || 1 };
}

/** Takım durumunu ilerlemeye yazar (günlükte gösterilir). */
export function recordSynergy(player) {
  if (!player?.progress) return null;
  const info = synergyInfo(player);
  if (!player.progress.mastery) player.progress.mastery = { level: 1, xp: 0, total: 0, sets: {} };
  player.progress.mastery.sets = Object.fromEntries(info.active.map((set) => [set.id, set.count]));
  return info;
}
