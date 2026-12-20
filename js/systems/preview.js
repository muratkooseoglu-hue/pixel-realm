/**
 * Eşya değişim önizlemesi.
 *
 * Bir eşyayı kuşandığında statların ne olacağını gerçek `recalcStats` ile
 * hesaplar (kopya oyuncu üzerinde), böylece tooltip'teki sayılar oyunun
 * kendi formülüyle birebir aynı olur. DPS ve etkin can (EHP) türetilir.
 */

import { recalcStats } from '../core/player.js';

function dpsOf(stats) {
  const crit = Math.min(95, stats.crit || 0);
  const critDamage = 50 + (stats.critDamage || 0);
  const multiplier = 1 + (crit / 100) * (critDamage / 100);
  return (stats.attack * multiplier) / Math.max(0.2, stats.attackInterval || 1);
}

function ehpOf(stats) {
  return (stats.maxHp || 1) * (1 + (stats.armor || 0) / 100);
}

function snapshot(stats, effects) {
  return {
    maxHp: stats.maxHp,
    attack: stats.attack,
    armor: stats.armor,
    crit: stats.crit,
    speed: stats.speed,
    attackInterval: stats.attackInterval,
    moveSpeed: stats.moveSpeed,
    dps: dpsOf(stats),
    ehp: ehpOf(stats),
    lifesteal: effects?.lifesteal || 0,
    thorns: effects?.thorns || 0,
    healPower: effects?.healPower || 0,
  };
}

/**
 * `item` kuşanıldığında oluşacak fark. Aynı eşya zaten kuşanılıyorsa null.
 * Dönüş: { before, after, deltas, pct }
 */
export function previewSwap(player, item, slotOverride = null) {
  if (!player?.stats || !item) return null;
  const slot = slotOverride || item.slot;
  if (!slot) return null;
  if (player.equipment?.[slot]?.id === item.id) return null;
  const before = snapshot(player.stats, player.effects);
  const clone = {
    ...player,
    equipment: { ...player.equipment, [slot]: item },
  };
  recalcStats(clone);
  const after = snapshot(clone.stats, clone.effects);
  const deltas = {};
  const pct = {};
  for (const key of Object.keys(after)) {
    deltas[key] = Math.round((after[key] - before[key]) * 10) / 10;
    pct[key] = before[key] ? Math.round((deltas[key] / before[key]) * 1000) / 10 : 0;
  }
  return { before, after, deltas, pct, slot };
}
