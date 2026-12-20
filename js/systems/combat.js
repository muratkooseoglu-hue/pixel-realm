import { rand, round1 } from '../utils.js';
import { mitigation as mitigationFormula, critMultiplier } from './balance.js';

export function mitigation(armor, attackerLevel = 1) {
  return mitigationFormula(armor, attackerLevel);
}

export function rollDamage(attack, critChance, targetArmor, options = {}) {
  const crit = Math.random() * 100 < critChance;
  // Dar varyans: hasar tahmini okunabilir kalır, denge ayarı gürültüye boğulmaz.
  let damage = attack * rand(0.94, 1.06) * mitigation(targetArmor, options.attackerLevel || 1);
  if (crit) damage *= options.critMult ?? critMultiplier(options.attackerLevel || 1);
  return { damage: Math.max(1, Math.round(damage)), crit };
}

export function rollMonsterDamage(attack, targetArmor, attackerLevel = 1) {
  const damage = attack * rand(0.88, 1.12) * mitigation(targetArmor, attackerLevel);
  return Math.max(1, Math.round(damage));
}

export function critMultiplierFor(level) {
  return critMultiplier(level);
}

export function heal(amount) {
  return Math.max(0, Math.round(amount));
}

export function abilityDamage(baseAttack, power) {
  return round1(baseAttack * power);
}

export function cooldownRemaining(player, index) {
  return Math.max(0, player.cooldowns[index] || 0);
}
