/**
 * Zayıf nokta (çekirdek) mekaniği.
 *
 * Boss faz değiştirdiğinde kısa süreliğine sırtındaki çekirdek açılır. Oyuncu
 * doğru konuma geçip oradan vurursa %50 fazla hasar verir. Böylece büyük
 * dövüşlerde "kaç ya da vur" tek karar olmaktan çıkar: konumlanmak gerekir.
 *
 * Kural saf ve test edilebilir tutulur: konum hesabı `weakPointCore`, pencere
 * kontrolü `weakWindowOpen`, isabet kontrolü `isWeakHit`.
 */

/** Faz değişiminde çekirdeğin açık kaldığı süre (saniye). */
export const WEAK_WINDOW = 6;

/** Çekirdekten vurulduğunda uygulanan hasar çarpanı. */
export const WEAK_DAMAGE = 1.5;

/** Çekirdeğe yakınlık yarıçapı (piksel). */
export const WEAK_REACH = 70;

/**
 * Çekirdek konumu: boss'un baktığı yönün tersi (sırtı). Yaratıklar bu oyunda
 * yatay `facing` (±1) kullanır, bu yüzden "arkasına geç" anlaşılır bir hedef.
 */
export function weakPointCore(monster) {
  const radius = monster?.radius || 20;
  const facing = (monster?.facing || 1) >= 0 ? 1 : -1;
  return {
    x: (monster?.x || 0) - facing * radius * 0.85,
    y: (monster?.y || 0) - radius * 0.55,
  };
}

export function weakWindowOpen(monster, now = 0) {
  return (monster?.weakOpenUntil || 0) > now;
}

/** Faz değişiminde çağrılır: çekirdeği açar. */
export function openWeakPoint(game, monster) {
  if (!monster) return false;
  monster.weakOpenUntil = (game?.time || 0) + WEAK_WINDOW;
  return true;
}

/**
 * Oyuncu çekirdeğin menzilinde mi? Sadece mesafeye bakmak yetmez: çekirdek
 * boss'un gövdesine yakın olduğu için ön taraftan vuran da menzile girerdi.
 * Bu yüzden yön şartı da aranır — oyuncu boss'un baktığı yönün tersinde olmalı.
 */
export function isWeakHit(monster, player, now = 0, reach = WEAK_REACH) {
  if (!weakWindowOpen(monster, now) || !player) return false;
  const facing = (monster?.facing || 1) >= 0 ? 1 : -1;
  const behind = ((player.x || 0) - (monster.x || 0)) * facing <= 0;
  if (!behind) return false;
  const core = weakPointCore(monster);
  const dx = (player.x || 0) - core.x;
  const dy = (player.y || 0) - core.y;
  return Math.sqrt(dx * dx + dy * dy) <= reach + (player.radius || 0);
}
