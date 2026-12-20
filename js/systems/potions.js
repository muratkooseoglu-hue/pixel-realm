/**
 * İksir yardımcıları.
 *
 * Toplu alım kararı ve otomatik iksir eşiği saf fonksiyonlardır: hem oyun
 * kodu hem doğrulama kapısı aynı hesabı kullanır. Fiyat/economi kuralı
 * burada değişmez; yalnızca "kaç tane alınabilir" ve "eşik altında mıyız"
 * soruları yanıtlanır.
 */

export const POTION_LOW_WARN_SECONDS = 12;

/**
 * Toplu alım planı. İstenen sayı; çanta boşluğu, kese ve tavanla sınırlanır.
 * `reason` kısmi alımın nedenini söyler (arayüz uyarısı için).
 */
export function planPotionPurchase(player, unitPrice, count = 1, max = 30) {
  const cost = Math.max(1, Math.round(Number(unitPrice) || 1));
  const wanted = Math.max(1, Math.round(Number(count) || 1));
  const potions = Math.max(0, Math.floor(Number(player?.potions) || 0));
  const gold = Math.max(0, Math.floor(Number(player?.gold) || 0));
  const cap = Math.max(1, Math.round(Number(max) || 1));
  const space = Math.max(0, cap - potions);
  const affordable = Math.floor(gold / cost);
  const bought = Math.min(wanted, space, affordable);
  let reason = null;
  if (space <= 0) reason = 'full';
  else if (bought <= 0) reason = 'poor';
  else if (bought < wanted) reason = space < wanted ? 'space' : 'gold';
  return {
    bought,
    wanted,
    cost,
    total: bought * cost,
    space,
    affordable,
    reason,
  };
}

/** Otomatik iksir eşiği: can yüzdesi eşiğin altında mı? */
export function autoPotionState(hp, maxHp, threshold = 0) {
  const limit = Math.max(0, Number(threshold) || 0);
  const ratio = maxHp > 0 ? Math.max(0, Math.min(1, Number(hp) / Number(maxHp))) : 0;
  return {
    active: limit > 0,
    threshold: limit,
    percent: ratio * 100,
    low: limit > 0 && ratio * 100 <= limit,
  };
}
