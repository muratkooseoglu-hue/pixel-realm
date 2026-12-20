import { EQUIP_SLOTS } from '../config.js';
import { TIER_LEVELS } from '../data/items.js';

/**
 * Kademe rezonansı: kuşanılan parçalar aynı eşya basamağından geldikçe
 * ek stat kazanır. Nadirlik sinerjisinden (mastery.js) bağımsızdır; biri
 * parçaların nadirliğine, diğeri basamağına bakar.
 */

export const RESONANCE_STEPS = [
  { count: 3, id: 'bronze', label: 'Tunç Uyum', attackPct: 3, armorPct: 3, hpPct: 0, moveSpeedPct: 0, damageReduction: 0, color: '#d6a76a' },
  { count: 5, id: 'silver', label: 'Gümüş Uyum', attackPct: 5, armorPct: 3, hpPct: 5, moveSpeedPct: 2, damageReduction: 0, color: '#cbd5e1' },
  { count: 7, id: 'gold', label: 'Altın Uyum', attackPct: 8, armorPct: 8, hpPct: 8, moveSpeedPct: 3, damageReduction: 3, color: '#fbbf24' },
];

function tierOf(item) {
  if (!item) return -1;
  if (Number.isFinite(item.tier)) return item.tier;
  const level = item.level || 1;
  let best = 0;
  for (let i = 0; i < TIER_LEVELS.length; i += 1) {
    if (level >= TIER_LEVELS[i]) best = i;
  }
  return best;
}

export function resonanceInfo(player) {
  const counts = new Map();
  let equipped = 0;
  for (const slot of EQUIP_SLOTS) {
    const item = player?.equipment?.[slot];
    if (!item) continue;
    equipped += 1;
    const tier = tierOf(item);
    if (tier < 0) continue;
    counts.set(tier, (counts.get(tier) || 0) + 1);
  }
  let bestTier = -1;
  let bestCount = 0;
  for (const [tier, count] of counts.entries()) {
    if (count > bestCount || (count === bestCount && tier > bestTier)) {
      bestCount = count;
      bestTier = tier;
    }
  }
  let active = null;
  for (const step of RESONANCE_STEPS) {
    if (bestCount >= step.count) active = step;
  }
  return {
    tier: bestTier,
    count: bestCount,
    equipped,
    active,
    counts,
    bonuses: active
      ? {
        attackPct: active.attackPct,
        armorPct: active.armorPct,
        hpPct: active.hpPct,
        moveSpeedPct: active.moveSpeedPct,
        damageReduction: active.damageReduction,
      }
      : { attackPct: 0, armorPct: 0, hpPct: 0, moveSpeedPct: 0, damageReduction: 0 },
  };
}

export function resonanceLine(info) {
  if (!info?.active) {
    const next = RESONANCE_STEPS.find((step) => info?.count < step.count);
    return next
      ? `Rezonans yok · ${next.count} aynı kademe parça ile ${next.label}`
      : 'Rezonans yok';
  }
  return `${info.active.label} · ${info.count} parça`;
}
