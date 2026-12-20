/**
 * Kuşanılan eşyayla karşılaştırma yardımcıları.
 *
 * Tooltip bugüne kadar yalnızca **yeni eşyanın** stat satırlarına fark yazıyordu;
 * eski eşyada olup yenide olmayan bir stat (ör. yeni yüzükte can yokken eskisinde
 * +40 can) tamamen görünmez oluyordu. Bu modül kayıp satırları ve özet sayacı
 * üretir. Saf fonksiyonlardır; DOM'a ve oyuncu verisine dokunmazlar.
 */
import { itemStatsList } from '../data/items.js';

/** Yeni eşyada bulunmayan, kuşanılanda olan statlar (`current` = eski değer). */
export function lostStatRows(nextItem, currentItem) {
  if (!nextItem || !currentItem) return [];
  const nextStats = new Set(itemStatsList(nextItem).map((entry) => entry.stat));
  return itemStatsList(currentItem)
    .filter((entry) => !nextStats.has(entry.stat))
    .map((entry) => ({ ...entry, current: entry.value, value: 0 }));
}

/** Kısa özet: kaç stat iyileşiyor, kaçı kötüleşiyor (kayıplar dahil). */
export function compareSummary(nextItem, currentItem) {
  if (!nextItem || !currentItem) return { up: 0, down: 0, same: 0 };
  const current = new Map(itemStatsList(currentItem).map((entry) => [entry.stat, entry.value]));
  let up = 0;
  let down = 0;
  let same = 0;
  for (const row of itemStatsList(nextItem)) {
    const delta = row.value - (current.get(row.stat) || 0);
    if (delta > 0) up += 1;
    else if (delta < 0) down += 1;
    else same += 1;
  }
  down += lostStatRows(nextItem, currentItem).length;
  return { up, down, same };
}
