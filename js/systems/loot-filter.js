/**
 * Ganimet filtresi ve otomatik çöp satışı.
 *
 * Av alanlarının çoğu bilinçli olarak değersiz eşya düşürür; 30 slotluk çantayla
 * bu, oyunun en sık tekrar eden sürtünmesi. Filtre açıkken eşik altındaki
 * eşyalar doğrudan altına çevrilir (eskici fiyatının bir kısmı), böylece oyuncu
 * kasabaya dönmeden avına devam eder.
 */

import { computeItemValue } from '../data/items.js';
import { RARITY_ORDER } from '../config.js';
import { socketedCount } from './gems.js';

export const DEFAULT_LOOT = {
  autoSell: false,
  minRarity: 'common',
  minLevel: 0,
  keepSets: false,
  keepUpgrades: true,
};

function ensureSettings(player) {
  const progress = player.progress || (player.progress = {});
  const settings = progress.settings && typeof progress.settings === 'object' ? progress.settings : {};
  settings.loot = { ...DEFAULT_LOOT, ...(settings.loot || {}) };
  progress.settings = settings;
  return settings.loot;
}

export function lootSettings(player) {
  return ensureSettings(player);
}

export function setLootSetting(player, key, value) {
  const settings = ensureSettings(player);
  settings[key] = value;
  return settings;
}

const RARITY_RANK = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 };
for (const [index, rarity] of (Array.isArray(RARITY_ORDER) ? RARITY_ORDER : []).entries()) {
  RARITY_RANK[rarity] = index;
}

export function junkGold(item) {
  const value = computeItemValue(item);
  return Math.max(1, Math.round(value * 0.35));
}

/**
 * Eşyayı çöp satışından koruyan neden; çöp ise null.
 *
 * Taşlı eşya taşlarıyla birlikte satılmıyordu: sökülen taş geri gelmediği
 * için (R56) çöp filtresi taşları da yok ediyordu. Artık taş yuvası dolu eşya
 * korunur; kural tek yerde (`junkProtection`), çöp satışı da otomatik satış da
 * bunu okur.
 */
export function junkProtection(item, options = {}) {
  if (!item) return 'empty';
  if (socketedCount(item) > 0) return 'gem';
  if (options.keepUpgrades !== false) {
    if (item.upgrade > 0) return 'upgrade';
    if (item.enchantCount > 0) return 'enchant';
    if (item.evolved) return 'evolved';
  }
  if (options.keepSets && item.armorType) return 'set';
  if (options.onlyJunk !== false && options.keepRare !== false) {
    if ((RARITY_RANK[item.rarity] ?? 0) > 1) return 'rare';
  }
  return null;
}

/** Eşya doğrudan altına çevrilmeli mi? */
export function shouldAutoSell(player, item) {
  const settings = lootSettings(player);
  if (!settings.autoSell || !item) return false;
  if (junkProtection(item, {
    keepRare: false,
    keepUpgrades: settings.keepUpgrades,
    keepSets: settings.keepSets,
  })) return false;
  const rank = RARITY_RANK[item.rarity] ?? 0;
  const minRank = RARITY_RANK[settings.minRarity] ?? 0;
  if (rank > minRank) return false;
  if (item.level < (Number(settings.minLevel) || 0)) return false;
  return true;
}

/** Çantadaki tüm değersizleri satar; kazanç, adet ve korunan döner. */
export function sellJunk(player, options = {}) {
  const keepRare = options.keepRare !== false;
  let gold = 0;
  let sold = 0;
  let kept = 0;
  player.inventory = player.inventory.filter((item) => {
    if (!item) return false;
    if (junkProtection(item, {
      keepRare,
      keepUpgrades: keepRare,
      onlyJunk: options.onlyJunk,
    })) {
      kept += 1;
      return true;
    }
    gold += junkGold(item);
    sold += 1;
    return false;
  });
  if (options.game) options.game.addGold?.(gold);
  else player.gold += gold;
  return { gold, sold, kept };
}
