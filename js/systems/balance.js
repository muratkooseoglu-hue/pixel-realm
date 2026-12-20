/**
 * Bütün denge formülleri tek yerde. Sayıları buradan ayarlamak
 * savaş, ganimet, bölge baskısı ve yenilenmeyi birlikte etkiler.
 */

export const COMBAT = {
  mitigationBase: 60,
  mitigationLevel: 12,
  minMitigation: 0.18,
  critBase: 1.85,
  critPerLevel: 0.006,
  critCap: 2.2,
  // Beceri ağacı kritik hasarı tavanı en fazla bu kadar yükseltebilir.
  critBonusCap: 0.35,
  comboMax: 5,
  comboDamage: 0.06,
  comboWindow: 5,
  streakMax: 12,
  streakDamage: 0.03,
  streakLoot: 0.04,
  streakWindow: 6,
  eliteScale: { hp: 3.2, damage: 1.35, xp: 3.4, gold: 3 },
  bossScale: { hp: 1, damage: 1.22, xp: 1, gold: 1 },
  potionHeal: 0.38,
  potionMana: 0.28,
  regenBase: 0.016,
  manaRegenBase: 0.025,
  outOfCombat: 5,
};

/**
 * Zırh azaltması saldıranın seviyesine göre ölçeklenir:
 *   azaltma = 1 - zırh / (zırh + 60 + 12*saldıranSeviye)
 * Böylece zırh hiçbir zaman %82'den fazlasını engelleyemez.
 */
export function mitigation(armor, attackerLevel = 1) {
  const value = Math.max(0, armor || 0);
  const reduction = value / (value + COMBAT.mitigationBase + COMBAT.mitigationLevel * Math.max(1, attackerLevel));
  return Math.max(COMBAT.minMitigation, 1 - reduction);
}

export function critMultiplier(level = 1, bonus = 0) {
  // Taban çarpan critCap'i aşamaz; beceri bonusu üstüne en fazla +0.35 ekler.
  // Böylece Sv60'ta taban 2.21 yerine 2.2'de kalır ve belgelenen tavan tutar.
  const base = Math.min(
    COMBAT.critCap,
    COMBAT.critBase + Math.max(0, level) * COMBAT.critPerLevel,
  );
  const extra = Math.min(COMBAT.critBonusCap, Math.max(0, bonus));
  return Math.min(COMBAT.critCap + COMBAT.critBonusCap, base + extra);
}

export function abilityPower(power, level = 1) {
  return power * (1 + Math.min(0.55, Math.max(0, level) * 0.012));
}

export function comboMultiplier(stacks = 0) {
  return 1 + Math.min(COMBAT.comboMax, Math.max(0, stacks)) * COMBAT.comboDamage;
}

export function streakMultiplier(count = 0) {
  return 1 + Math.min(COMBAT.streakMax, Math.max(0, count)) * COMBAT.streakDamage;
}

export function streakLootMultiplier(count = 0) {
  return 1 + Math.min(COMBAT.streakMax * 1.5, Math.max(0, count)) * COMBAT.streakLoot;
}

/** Bölge tehlikesi: canavar canı, hasarı, XP ve altını. */
export function dangerMultipliers(danger = 1) {
  const d = Math.max(1, danger || 1);
  return {
    hp: 1 + (d - 1) * 0.5,
    damage: 1 + (d - 1) * 0.55,
    xp: d,
    gold: d,
  };
}

/** Bölge yenilenmesi: derin bölgelerde can/mana çok yavaş dolar. */
export function regenRates(zone, resting) {
  const regen = zone?.regen ?? 0.6;
  if (resting) return { hp: 0.09, mana: 0.08 };
  return {
    hp: COMBAT.regenBase * regen,
    mana: COMBAT.manaRegenBase * regen,
  };
}

export function monsterXp(monster) {
  return Math.round(monster.xp * (monster.elite ? COMBAT.eliteScale.xp : 1));
}

export function monsterGold(monster) {
  return Math.round(monster.gold * (monster.elite ? COMBAT.eliteScale.gold : 1));
}

/**
 * Erken oyun yumuşatması: ilk seviyelerde gelen hasar azalır, kazanılan XP artar.
 * 8. seviyeden sonra etki tamamen biter; zorluk normal eğrisine döner.
 */
export const EARLY = {
  graceLevels: 8,
  graceIncoming: 0.42,
  newcomerXp: 0.55,
  mercySeconds: 120,
  mercyIncoming: 0.3,
  mercyDamage: 0.1,
};

export function newcomerDamageReduction(level = 1) {
  const lvl = Math.max(1, Math.min(EARLY.graceLevels, level || 1));
  const t = (lvl - 1) / (EARLY.graceLevels - 1);
  return EARLY.graceIncoming * (1 - t);
}

export function newcomerXpBonus(level = 1) {
  const lvl = Math.max(1, Math.min(EARLY.graceLevels, level || 1));
  const t = (lvl - 1) / (EARLY.graceLevels - 1);
  return 1 + EARLY.newcomerXp * (1 - t);
}

/** Yenilgiden sonra kısa süreli toparlanma: daha az hasar alıp biraz daha sert vurursun. */
export function mercyDamageReduction(player, now = 0) {
  if (!player) return 0;
  return (player.mercyUntil || 0) > now ? EARLY.mercyIncoming : 0;
}

export function mercyDamageBonus(player, now = 0) {
  if (!player) return 1;
  return (player.mercyUntil || 0) > now ? 1 + EARLY.mercyDamage : 1;
}
