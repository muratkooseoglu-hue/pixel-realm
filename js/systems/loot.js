import { generateItem } from '../data/items.js';
import { HUNT_SPOT_BY_ID, makeSpotItem } from '../data/hunt-spots.js';
import { clamp, randInt, chance, rand } from '../utils.js';

// Ekipman düşme şansı düşürüldü: sıradan yaratıklar nadiren, elitler ara sıra,
// bosslar çoğunlukla eşya bırakır. Oyuncuya her şey ilk avda verilmez.
export const EQUIP_DROP_CHANCE = { normal: 0.08, elite: 0.24, boss: 0.9 };

/** Normal yaratıktan iksir düşme şansı (boss'ta her zaman). */
export const POTION_DROP_CHANCE = 0.14;

export function generateLoot(monster) {
  const goldBase = randInt(monster.gold[0], monster.gold[1]);
  const gold = Math.max(1, Math.round(goldBase * (1 + monster.level * 0.06)));
  const items = [];
  const spot = monster.spotId ? HUNT_SPOT_BY_ID[monster.spotId] : null;

  // Av alanı karakteri: bazı alanlar çöp eşya yağdırır, bazıları yalnızca
  // kendine özel eşyayı bırakır. Altın çarpanı canavar üretilirken uygulanır.
  if (spot && !monster.boss) {
    if (chance((spot.junkChance || 0) * 0.62)) {
      const count = randInt(spot.junkCount?.[0] || 1, spot.junkCount?.[1] || 1);
      for (let i = 0; i < count; i += 1) {
        items.push(generateItem({
          level: clamp(monster.level - 1, 1, 60),
          rarity: 'common',
          rarityBias: -3,
        }));
      }
    }
    if (spot.unique && chance((spot.uniqueChance || 0) * 0.72)) {
      const unique = makeSpotItem(spot, monster.level);
      if (unique) items.push(unique);
    }
  }

  if (monster.boss) {
    items.push(generateItem({ level: Math.max(6, monster.level), rarityBias: 3.4 }));
    if (chance(0.5)) {
      items.push(generateItem({ level: Math.max(6, monster.level - 1), rarityBias: 2.2 }));
    }
  } else if (monster.elite) {
    if (chance(EQUIP_DROP_CHANCE.elite)) {
      items.push(generateItem({ level: monster.level, rarityBias: monster.tier + 1.2 }));
    }
  } else if (monster.event) {
    if (chance(0.3)) {
      items.push(generateItem({ level: monster.level, rarityBias: monster.tier + 1 }));
    }
  } else if (!spot || spot.theme !== 'relic') {
    // Kutsal/alana özel bölgelerde sıradan ekipman düşmez; yalnızca alanın
    // kendi ödülü ve çöp eşya çıkar.
    if (chance(EQUIP_DROP_CHANCE.normal)) {
      items.push(generateItem({ level: monster.level, rarityBias: monster.tier + 0.3 }));
    }
  }

  // İksir damlası %10 → %14: sim ölçümü Sv30-60 arasında av başına 0,9-2,3
  // iksir gerektiğini gösteriyor. Damla birincil kaynak değil (iksirci var),
  // ama tamamen kuruyan bir stok da savaş akışını kesiyordu.
  const potion = chance(monster.boss ? 1 : POTION_DROP_CHANCE);

  return { gold, items, potion };
}

export function randomMarketItem(level) {
  return generateItem({
    level,
    rarityBias: rand(0.1, 0.9),
  });
}

export function randomRareReward(level) {
  return generateItem({
    level,
    rarityBias: rand(1.5, 3),
    rarity: chance(0.65) ? 'legendary' : 'epic',
  });
}
