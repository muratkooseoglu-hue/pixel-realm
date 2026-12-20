/**
 * Kamera sarsıntısı: tek kaynak, ölçek, tavan ve hızlı sönüm.
 *
 * Önce her sistem `game.camShake` alanına doğrudan piksel değeri yazıyordu.
 * Uzun süreli sarsıntılar (dünya bossu 14–17 px) sabit 0,18 sn'lik eğriyle
 * tepe güçte kalıyor, temel vuruşlar da her isabettta yeni sarsıntı kuruyordu.
 * Sonuç: savaşta ekran sürekli titriyordu.
 *
 * Bu modül değerleri tek noktadan geçirir:
 * - `SHAKE_SCALE`: ham değeri okunabilir piksele indirir.
 * - `SHAKE_CAP_PX`: hiçbir sarsıntı bu tepe yer değiştirmeyi aşamaz.
 * - Kare ömrü karesel söner; sarsıntı sonuna doğru yumuşar.
 * - Zayıf sarsıntı, süren güçlü sarsıntının üstüne yazmaz.
 *
 * Ayarlardaki `screenShake` (0–1) ve "Hareketi azalt" davranışı korunur.
 */

export const SHAKE_SCALE = 0.5;
export const SHAKE_CAP_PX = 3;

/** Yeni sarsıntı kurar; daha güçlü bir sarsıntı sürüyorsa onu ezmez. */
export function setShake(game, amount, life = 0.16) {
  const strength = Math.max(0, Number(amount) || 0);
  const seconds = Math.max(0.01, Number(life) || 0.16);
  if (!game || strength <= 0) return null;
  const current = game.camShake;
  if (current && current.life > 0.04 && (Number(current.strength) || 0) > strength) {
    return current;
  }
  game.camShake = { amount: strength, life: seconds, maxLife: seconds, strength };
  return game.camShake;
}

/** Kalan ömre ve ayar yoğunluğuna göre gerçek piksel sarsıntısı. */
export function shakeStrength(shake, intensity = 1) {
  if (!shake || !(Number(shake.life) > 0)) return 0;
  const maxLife = Number(shake.maxLife) > 0 ? Number(shake.maxLife) : Math.max(0.18, Number(shake.life));
  const remaining = Math.max(0, Math.min(1, Number(shake.life) / maxLife));
  const envelope = remaining * remaining;
  const raw = Math.max(0, Number(shake.amount) || 0) * SHAKE_SCALE * envelope;
  const factor = Math.max(0, Math.min(1, Number(intensity)));
  return Math.min(SHAKE_CAP_PX, raw) * factor;
}
