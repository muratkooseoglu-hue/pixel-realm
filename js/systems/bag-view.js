/**
 * Çanta görünümü: filtre ve sıralama yardımcıları.
 *
 * Saf fonksiyonlar: DOM'a dokunmaz, oyuncu verisini değiştirmez
 * (`sortBag` kopya döner). Böylece panel her açılışta aynı çantayı gösterir ve
 * sıralama kayda yazılmadan yalnızca görünümü değiştirir.
 */

/** Çanta filtreleri: tür grupları. `all` hepsini geçirir. */
export const BAG_FILTERS = [
  { id: 'all', label: 'Tümü' },
  { id: 'weapon', label: 'Silah' },
  { id: 'armor', label: 'Zırh' },
  { id: 'jewelry', label: 'Takı' },
  { id: 'other', label: 'Diğer' },
];

/** Sıralama kipleri; panelde tek düğme sırayla döner. */
export const BAG_SORTS = [
  { id: 'power', label: 'Güç' },
  { id: 'value', label: 'Değer' },
  { id: 'rarity', label: 'Nadirlik' },
];

export const RARITY_RANK = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 };

// Zırh yuvaları: gövde, baş, el, ayak, bel.
const ARMOR_SLOTS = new Set(['armor', 'helm', 'gloves', 'boots', 'belt']);

/** Eşyanın filtre grubu: weapon | armor | jewelry | other. */
export function itemCategory(item) {
  if (!item || !item.slot) return 'other';
  if (item.slot === 'weapon') return 'weapon';
  if (item.slot === 'ring' || item.slot === 'amulet') return 'jewelry';
  if (ARMOR_SLOTS.has(item.slot)) return 'armor';
  return 'other';
}

export function filterBag(items, filter = 'all') {
  const list = Array.isArray(items) ? items : [];
  if (filter === 'all' || !filter) return list.slice();
  return list.filter((item) => itemCategory(item) === filter);
}

function rarityOf(item) {
  return RARITY_RANK[item?.rarity] ?? 0;
}

/**
 * Sıralama karşılaştırıcısı. Her kip nadirlikten bağımsız bir anahtar kullanır;
 * eşitlikte isim ve kimlik devreye girer, böylece sıra kararlı kalır.
 */
export function bagComparator(mode = 'power') {
  if (mode === 'value') {
    return (a, b) => (b?.value || 0) - (a?.value || 0)
      || rarityOf(b) - rarityOf(a)
      || String(a?.name || '').localeCompare(String(b?.name || ''), 'tr');
  }
  if (mode === 'rarity') {
    return (a, b) => rarityOf(b) - rarityOf(a)
      || (b?.value || 0) - (a?.value || 0)
      || String(a?.name || '').localeCompare(String(b?.name || ''), 'tr');
  }
  // Güç: nadirlik → + basım → seviye → değer.
  return (a, b) => rarityOf(b) - rarityOf(a)
    || (b?.upgrade || 0) - (a?.upgrade || 0)
    || (b?.level || 1) - (a?.level || 1)
    || (b?.value || 0) - (a?.value || 0)
    || String(a?.name || '').localeCompare(String(b?.name || ''), 'tr');
}

/** Sıralanmış kopya; girdi dizisi değişmez. */
export function sortBag(items, mode = 'power') {
  return (Array.isArray(items) ? items : []).slice().sort(bagComparator(mode));
}

/** Başlıkta gösterilecek "görünen / toplam" bilgisi. */
export function bagViewCount(items, filter = 'all') {
  const total = Array.isArray(items) ? items.length : 0;
  const shown = filterBag(items, filter).length;
  return { shown, total, filtered: shown !== total };
}
