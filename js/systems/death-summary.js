/**
 * Ölüm özeti: son üç vuruş ve kaynağı.
 *
 * `recentDamage` hasarı kaynağa göre biriktiriyordu (pay yüzdesi için iyi),
 * ama "beni ne öldürdü" sorusunun cevabı sıralı vuruşlardır. Burada vuruşlar
 * küçük bir halka tamponda tutulur: en yeni vuruş en üstte gösterilir.
 */

export const DEATH_HIT_LIMIT = 3;

/** Vuruşu listeye ekler; en fazla `limit` kayıt tutar ve yeni dizi döndürür. */
export function pushDeathHit(hits, hit, limit = DEATH_HIT_LIMIT) {
  const list = Array.isArray(hits) ? [...hits] : [];
  const amount = Number(hit?.amount);
  if (!Number.isFinite(amount) || amount <= 0) return list;
  list.push({
    name: String(hit?.name || 'Çevresel etki'),
    amount: Math.round(amount),
    at: Number(hit?.at) || 0,
  });
  return list.slice(-Math.max(1, Math.round(limit)));
}

/**
 * Ölüm ekranı satırları. En yeni vuruş önce yazılır; süre oyuncu diline
 * uygun (virgüllü) biçimde verilir.
 */
export function deathHitLines(hits, now = 0, limit = DEATH_HIT_LIMIT) {
  const list = Array.isArray(hits)
    ? hits.filter((hit) => hit && Number(hit.amount) > 0).slice(-Math.max(1, Math.round(limit)))
    : [];
  return list.reverse().map((hit) => {
    const seconds = Math.max(0, Math.round(((Number(now) || 0) - (Number(hit.at) || 0)) * 10) / 10);
    return `Son vuruş: ${hit.name} — ${Math.round(hit.amount)} hasar (${seconds.toFixed(1).replace('.', ',')} sn önce)`;
  });
}
