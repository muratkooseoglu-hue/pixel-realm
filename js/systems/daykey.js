/**
 * Tutundurma sayaçları için gerçek takvim günü.
 *
 * Oyun günü (DAY_LENGTH = 20 dk) yalnızca ışık, gece eliti ve hava gibi
 * atmosfer sistemlerini besler. Günlük görev, sözleşme, arena ve gizli inler
 * ise oyuncunun gerçek gününe bağlıdır; böylece "günlük" içerik 20 dakikada
 * bir yenilenmez.
 */

/** Yerel saatle YYYY-MM-DD anahtarı. */
export function realDayKey(now = Date.now()) {
  const date = new Date(now);
  if (Number.isNaN(date.getTime())) return '1970-01-01';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Gün anahtarından deterministik, sayısal tohum (görev/sözleşme seçimi). */
export function daySeed(key) {
  const text = String(key);
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
