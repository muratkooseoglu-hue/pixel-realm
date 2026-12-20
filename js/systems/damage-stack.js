/**
 * Kümülatif hasar sayıları.
 *
 * Aynı hedefe kısa sürede gelen vuruşlar ayrı ayrı sayı olarak uçarsa kalabalık
 * savaşta okunmaz hale gelir. Bu modül son sayıyı **biriktirir**: pencere
 * içinde gelen ikinci vuruş yeni bir yazı üretmez, var olanı `432 ×7` biçiminde
 * günceller. Yalnızca görseldir; hasar hesabına dokunmaz.
 */
export const DAMAGE_STACK_WINDOW = 0.45;
export const DAMAGE_TEXT_MAX = 40;

/** `432` ya da `432 ×7` — ikinci sayı kaç vuruşun biriktiğidir. */
export function formatStack(total, count) {
  const value = Math.max(0, Math.round(Number(total) || 0));
  const hits = Math.max(1, Math.round(Number(count) || 1));
  return hits > 1 ? `${value} ×${hits}` : `${value}`;
}

/**
 * Sayıyı listeye ekler; aynı `key` için canlı bir yazı varsa ona ekler.
 * Girdi listesi yerinde güncellenir (oyun döngüsü aynı diziyi çiziyor).
 */
export function stackDamage(list, {
  key,
  amount,
  crit = false,
  color = '#f8fafc',
  x = 0,
  y = 0,
  sceneId = null,
  window = DAMAGE_STACK_WINDOW,
  max = DAMAGE_TEXT_MAX,
} = {}) {
  const texts = Array.isArray(list) ? list : [];
  const value = Math.max(0, Math.round(Number(amount) || 0));
  const mergeable = texts.find(
    (entry) => entry.mergeKey === key && entry.sceneId === sceneId && entry.life > window,
  );
  if (mergeable) {
    mergeable.total = (mergeable.total || 0) + value;
    mergeable.count = (mergeable.count || 1) + 1;
    mergeable.text = formatStack(mergeable.total, mergeable.count);
    mergeable.crit = mergeable.crit || crit;
    // Kritik bir vuruş birikmiş sayıyı sarıya çeker; sonraki normal vuruş geri almaz.
    if (mergeable.crit) mergeable.color = '#fde047';
    // Birleşen sayı okunabilsin diye ömrü pencere kadar tazelenir, sonsuz uzamaz.
    mergeable.life = Math.max(mergeable.life, Math.min(mergeable.maxLife || 1, window + 0.3));
    return mergeable;
  }

  const entry = {
    x,
    y,
    text: formatStack(value, 1),
    color,
    crit,
    sceneId,
    life: 1,
    maxLife: 1,
    vy: crit ? -46 : -32,
    mergeKey: key,
    total: value,
    count: 1,
  };
  texts.push(entry);
  while (texts.length > Math.max(1, max)) texts.shift();
  return entry;
}
