/**
 * Sohbet/savaş günlüğü süzgeci.
 *
 * Mesajlar `type` alanıyla gelir (system/market/loot/level/player/bot); sistem
 * mesajlarının çoğu ayrıca köşeli bir etiket taşır (`[Av]`, `[Zindan]`,
 * `[Unvan]`…). Kanal, tür + etiketten **saf** olarak türetilir; böylece
 * yayıncıların hiçbirini değiştirmek gerekmez ve süzgeç kayıtlı geçmişe de
 * uygulanabilir.
 */
export const LOG_FILTERS = [
  { id: 'all', label: 'Tümü' },
  { id: 'combat', label: 'Savaş' },
  { id: 'loot', label: 'Ganimet' },
  { id: 'level', label: 'Seviye' },
  { id: 'social', label: 'Sohbet' },
  { id: 'market', label: 'Pazar' },
  { id: 'system', label: 'Sistem' },
];

const COMBAT_TAGS = new Set([
  'av', 'nadir av', 'zindan', 'arena', 'dünya bossu', 'gizli in', 'boss', 'savaş', 'seri',
]);
const LOOT_TAGS = new Set(['ganimet', 'miras']);
const LEVEL_TAGS = new Set(['unvan', 'kilometre taşı', 'ustalık', 'günlük', 'sözleşme']);

/** Mesajın kanalı: combat | loot | level | social | market | system. */
export function messageChannel(message) {
  const type = message?.type || 'system';
  if (type === 'player' || type === 'bot') return 'social';
  if (type === 'market') return 'market';
  if (type === 'loot') return 'loot';
  if (type === 'level') return 'level';
  // `İ`.toLowerCase() birleşik nokta üretir ("gi̇zli̇"); Türkçe küçük harfe
  // çevirince etiketler sabit listeyle eşleşir.
  const tag = /^\s*\[([^\]]+)\]/.exec(String(message?.text || ''))?.[1]
    ?.trim().toLocaleLowerCase('tr-TR').normalize('NFC') || '';
  if (COMBAT_TAGS.has(tag)) return 'combat';
  if (LOOT_TAGS.has(tag)) return 'loot';
  if (LEVEL_TAGS.has(tag)) return 'level';
  return 'system';
}

/** Kanal, seçili süzgece uyuyor mu? `all` her zaman geçer. */
export function channelMatches(channel, filter = 'all') {
  if (!filter || filter === 'all') return true;
  return channel === filter;
}

export function matchesFilter(message, filter = 'all') {
  return channelMatches(messageChannel(message), filter);
}

/** Süzgece uyan mesajların kopyası (geçmiş DOM'u bozulmadan süzülür). */
export function filterMessages(messages, filter = 'all') {
  return (Array.isArray(messages) ? messages : []).filter((message) => matchesFilter(message, filter));
}
