/**
 * Koleksiyon / Kodeks.
 *
 * Oyuncunun gördüğü her yaratık türü ve eline geçen her eşya tabanı kalıcı
 * olarak kaydedilir. Eşikler geçildikçe altın ve unvan verilir; böylece
 * "hepsini görme" hedefi 37 av alanı ve 300+ eşya tabanına anlam katar.
 *
 * `player.progress.codex` altında tutulur; eski kayıtlarda alan yoksa boş
 * koleksiyonla tamamlanır (SAVE_VERSION değişmez).
 */

import { addTitle } from './progress.js';

export const MONSTER_MILESTONES = [
  { need: 5, gold: 300, text: '5 tür keşfedildi' },
  { need: 10, gold: 900, title: 'Koleksiyoncu', text: '10 tür — “Koleksiyoncu” unvanı' },
  { need: 18, gold: 2400, text: '18 tür keşfedildi' },
  { need: 26, gold: 5000, title: 'Av Ustası', text: '26 tür — “Av Ustası” unvanı' },
  { need: 34, gold: 9000, text: '34 tür keşfedildi' },
];

export const ITEM_MILESTONES = [
  { need: 15, gold: 400, text: '15 eşya tabanı' },
  { need: 40, gold: 1200, text: '40 eşya tabanı' },
  { need: 80, gold: 3000, title: 'Kadim Koleksiyoner', text: '80 eşya — “Kadim Koleksiyoner” unvanı' },
  { need: 140, gold: 7000, text: '140 eşya tabanı' },
  { need: 220, gold: 14000, text: '220 eşya tabanı' },
];

export function ensureCodex(player) {
  const progress = player.progress || (player.progress = {});
  const codex = progress.codex && typeof progress.codex === 'object' ? progress.codex : {};
  codex.monsters = codex.monsters && typeof codex.monsters === 'object' ? codex.monsters : {};
  codex.items = codex.items && typeof codex.items === 'object' ? codex.items : {};
  codex.claimed = Array.isArray(codex.claimed) ? codex.claimed : [];
  progress.codex = codex;
  return codex;
}

/** Yeni bir yaratık türü görüldüğünde çağrılır. */
export function markMonster(player, monster) {
  if (!player || !monster?.typeId) return { isNew: false, rewards: [] };
  const codex = ensureCodex(player);
  const existing = codex.monsters[monster.typeId];
  if (existing) {
    existing.count = (existing.count || 0) + 1;
    return { isNew: false, rewards: [] };
  }
  codex.monsters[monster.typeId] = {
    name: monster.baseName || monster.name || monster.typeId,
    boss: !!monster.boss,
    count: 1,
    level: monster.level || 1,
  };
  const total = Object.keys(codex.monsters).length;
  const rewards = [];
  for (const milestone of MONSTER_MILESTONES) {
    const key = `monster:${milestone.need}`;
    if (total < milestone.need || codex.claimed.includes(key)) continue;
    codex.claimed.push(key);
    player.gold += milestone.gold;
    if (milestone.title) addTitle(player, milestone.title);
    rewards.push({ gold: milestone.gold, title: milestone.title || null, text: milestone.text });
  }
  return { isNew: true, rewards, total };
}

/** Eline yeni bir eşya tabanı geçtiğinde çağrılır. */
export function markItem(player, item) {
  if (!player || !item?.baseId) return { isNew: false, rewards: [] };
  const codex = ensureCodex(player);
  const existing = codex.items[item.baseId];
  if (existing) {
    existing.count = (existing.count || 0) + 1;
    return { isNew: false, rewards: [] };
  }
  codex.items[item.baseId] = {
    name: item.baseName || item.name || item.baseId,
    rarity: item.rarity || 'common',
    level: item.level || 1,
    count: 1,
  };
  const total = Object.keys(codex.items).length;
  const rewards = [];
  for (const milestone of ITEM_MILESTONES) {
    const key = `item:${milestone.need}`;
    if (total < milestone.need || codex.claimed.includes(key)) continue;
    codex.claimed.push(key);
    player.gold += milestone.gold;
    if (milestone.title) addTitle(player, milestone.title);
    rewards.push({ gold: milestone.gold, title: milestone.title || null, text: milestone.text });
  }
  return { isNew: true, rewards, total };
}

export function codexSummary(player) {
  const codex = ensureCodex(player);
  const monsters = Object.values(codex.monsters);
  const items = Object.values(codex.items);
  return {
    monsters: monsters.length,
    bosses: monsters.filter((entry) => entry.boss).length,
    items: items.length,
    monsterGoal: MONSTER_MILESTONES[MONSTER_MILESTONES.length - 1].need,
    itemGoal: ITEM_MILESTONES[ITEM_MILESTONES.length - 1].need,
    entries: {
      monsters: codex.monsters,
      items: codex.items,
    },
  };
}

export function nextMilestone(list, total) {
  return list.find((entry) => total < entry.need) || null;
}
