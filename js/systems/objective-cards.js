/**
 * HUD hedef kartları kuralı.
 *
 * Ana ekranda aynı anda en fazla iki hedef kartı görünür. Aynı hedefi iki
 * kartta göstermek (ör. rehber "3 yaratık öldür" + görev "İlk Kan") kalabalık
 * yaratır; aynı tür ve hedef sayısına sahip ikinci kart düşürülür. Sıra
 * çağıranın verdiği öncelik sırasıdır (rehber → görev → sefer).
 */

export const MAX_OBJECTIVE_CARDS = 2;

function signature(card) {
  return `${card.kind || card.source}:${Math.max(0, Number(card.target) || 0)}`;
}

/**
 * Aday kartları süzer: en fazla `max` kart, yinelenen hedef yok.
 * Her aday en az `source`, `kind`, `target`, `title` taşımalıdır.
 */
export function objectiveCards(candidates, max = MAX_OBJECTIVE_CARDS) {
  const limit = Math.max(0, Math.min(MAX_OBJECTIVE_CARDS, Math.round(Number(max) || 0)));
  const cards = [];
  const seen = new Set();
  for (const card of candidates || []) {
    if (!card || !card.title) continue;
    if (cards.length >= limit) break;
    const key = signature(card);
    if (seen.has(key)) continue;
    seen.add(key);
    cards.push(card);
  }
  return cards;
}
