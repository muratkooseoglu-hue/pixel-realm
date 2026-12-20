/**
 * Pazar satış istatistiği.
 *
 * `market.saleLog` son 20 satışı tutar (eşya, fiyat, alıcı, vergi, zaman).
 * Buradaki hesap yalnızca geçerli satırları sayar; bozuk kayıt istatistiği
 * kaydırmaz.
 */

function safePrice(entry) {
  const price = Number(entry?.price);
  return Number.isFinite(price) && price > 0 ? Math.round(price) : 0;
}

export function saleStats(log) {
  const rows = (Array.isArray(log) ? log : [])
    .filter((entry) => entry && safePrice(entry) > 0)
    .map((entry) => {
      const price = safePrice(entry);
      const tax = Math.max(0, Math.min(price, Math.round(Number(entry.tax) || 0)));
      return {
        item: entry.item || null,
        name: entry.item?.name || 'Eşya',
        rarity: entry.item?.rarity || 'common',
        price,
        tax,
        net: price - tax,
        buyer: typeof entry.buyer === 'string' ? entry.buyer : 'Alıcı',
        at: Number(entry.at) || 0,
      };
    });

  const prices = rows.map((row) => row.price).sort((a, b) => a - b);
  const total = rows.reduce((sum, row) => sum + row.price, 0);
  const taxTotal = rows.reduce((sum, row) => sum + row.tax, 0);
  const count = rows.length;
  return {
    count,
    total,
    taxTotal,
    net: total - taxTotal,
    avg: count ? Math.round(total / count) : 0,
    median: count ? prices[Math.floor(count / 2)] : 0,
    last: rows.slice().sort((a, b) => b.at - a.at).slice(0, 5),
  };
}
