/**
 * Efsun sinerjileri.
 *
 * Efsunlar tek tek küçük ve rastgele olduğu için oyuncu "hangi efsunu
 * biriktireyim" sorusunu sormuyordu: her efsun aynı değerde bir bonustu.
 * Burada aynı efsunun birden çok parçada birikmesi **kademeli uyum** açıyor
 * (3 ve 6 parça). Böylece efsun seçimi bir hedefe dönüşüyor ve ikinci efsun
 * yuvası (R55) anlam kazanıyor.
 *
 * Bonuslar yüzde olarak ve küçük tutuldu: tek bir efsunun değerini bastırmaz,
 * yalnızca biriktirmeyi ödüllendirir.
 */

import { ensureEnchants } from '../data/items.js';

/** Aynı efsundan kaç parça hangi bonusu açar. */
export const ENCHANT_SYNERGIES = {
  attack: { label: 'Keskin Uyum', steps: [3, 6], bonus: { attackPct: 2.5 } },
  hp: { label: 'Sağlam Uyum', steps: [3, 6], bonus: { hpPct: 2.5 } },
  armor: { label: 'Sert Uyum', steps: [3, 6], bonus: { armorPct: 2 } },
  crit: { label: 'Kesin Uyum', steps: [3, 6], bonus: { crit: 1.5 } },
};

export const SYNERGY_STATS = Object.keys(ENCHANT_SYNERGIES);

/** Kuşanılmış parçalardaki efsunları stat bazında sayar. */
export function enchantCounts(player) {
  const counts = {};
  if (!player?.equipment) return counts;
  for (const item of Object.values(player.equipment)) {
    if (!item) continue;
    for (const entry of ensureEnchants(item)) {
      counts[entry.stat] = (counts[entry.stat] || 0) + 1;
    }
  }
  return counts;
}

/**
 * Aktif uyumlar, bir sonraki eşiğe kalan parça ve toplam bonuslar.
 * `counts` yalnızca tanımlı sinerji statlarını taşır.
 */
export function enchantSynergyInfo(player) {
  const all = enchantCounts(player);
  const counts = {};
  const active = [];
  const bonuses = { attackPct: 0, hpPct: 0, armorPct: 0, crit: 0 };

  for (const stat of SYNERGY_STATS) {
    const def = ENCHANT_SYNERGIES[stat];
    const count = all[stat] || 0;
    counts[stat] = count;
    const tiers = def.steps.filter((step) => count >= step).length;
    if (tiers <= 0) continue;
    for (const [key, value] of Object.entries(def.bonus)) {
      bonuses[key] = (bonuses[key] || 0) + value * tiers;
    }
    active.push({ stat, label: def.label, count, tiers, maxTiers: def.steps.length });
  }

  // Bir sonraki eşik: en çok ilerlemiş ama henüz tavanına ulaşmamış uyum.
  let next = null;
  for (const stat of SYNERGY_STATS) {
    const def = ENCHANT_SYNERGIES[stat];
    const count = counts[stat];
    const step = def.steps.find((entry) => count < entry);
    if (step === undefined) continue;
    if (count <= 0) continue;
    const remaining = step - count;
    if (!next || remaining < next.remaining) {
      next = { stat, label: def.label, count, remaining, step };
    }
  }

  for (const [key, value] of Object.entries(bonuses)) {
    bonuses[key] = Math.round(value * 10) / 10;
  }
  return { counts, active, bonuses, next };
}
