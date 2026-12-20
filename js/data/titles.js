/**
 * Unvanlar ve zorluk katmanları.
 *
 * Unvanlar keşif, sırlar ve kilometre taşlarından kazanılır. Her unvan,
 * kazanılması ne kadar zorsa o kadar gösterişli görünen bir katmana sahiptir:
 * 1 Yolcu (sade elmas) → 4 Kadim (parlayan taç). Katman hem karakterin
 * üzerindeki amblemde hem de günlükteki unvan kartında kullanılır.
 */

export const TITLE_TIERS = {
  1: {
    id: 1, label: 'Yolcu', rank: 'Kolay',
    color: '#93c5fd', soft: 'rgba(147, 197, 253, 0.14)', glow: 'rgba(147, 197, 253, 0.45)',
    glyph: '◆', motif: 'chip',
  },
  2: {
    id: 2, label: 'Usta', rank: 'Orta',
    color: '#5eead4', soft: 'rgba(94, 234, 212, 0.14)', glow: 'rgba(94, 234, 212, 0.5)',
    glyph: '❖', motif: 'laurel',
  },
  3: {
    id: 3, label: 'Efsane', rank: 'Zor',
    color: '#c084fc', soft: 'rgba(192, 132, 252, 0.16)', glow: 'rgba(192, 132, 252, 0.55)',
    glyph: '✦', motif: 'wings',
  },
  4: {
    id: 4, label: 'Kadim', rank: 'Çok zor',
    color: '#fbbf24', soft: 'rgba(251, 191, 36, 0.18)', glow: 'rgba(251, 191, 36, 0.6)',
    glyph: '♛', motif: 'crown',
  },
};

/** Unvan adı → katman ve nasıl kazanıldığı. */
const CATALOG = {
  // --- Yolcu (kolay) ---
  'Yol Bulucu': { tier: 1, source: 'Keşiflerin %25’ini tamamla' },
  'Mağara Kaşifi': { tier: 1, source: 'Orman’daki Kök Mağarası’nı bul' },
  'Gece Çırağı': { tier: 1, source: 'Gece yarısı demirci ocağını aç' },

  // --- Usta (orta) ---
  'Kâşif': { tier: 2, source: 'Keşiflerin %50’sini tamamla' },
  'Mezar Fısıltısı': { tier: 2, source: 'Harabeler’deki mezar odasını bul' },
  'Kül Ustası': { tier: 2, source: 'Kül Ovaları’ndaki köz ocağını bul' },
  'Kript Fısıltısı': { tier: 2, source: 'Kript lahdini bul, zindanı tamamla' },
  'Ay Yolcusu': { tier: 2, source: 'Kan Sunağı’na gece yarısı dokun' },
  'Hafıza Bekçisi': { tier: 2, source: 'Üç avcı günlüğünü de bul' },
  'Gece Gezgini': { tier: 2, source: 'Gece üç ayrı bölgeyi gez' },
  'Kervan İzcisi': { tier: 2, source: 'Orman seferini tamamla' },
  'Kül Yolcusu': { tier: 2, source: 'Kül Ovaları seferini tamamla' },

  // --- Efsane (zor) ---
  'Haritacı': { tier: 3, source: 'Keşiflerin %75’ini tamamla' },
  'Sessizlik': { tier: 3, source: 'Donmuş Yarık’taki sessiz noktayı bul' },
  'Sessizlik Yolcusu': { tier: 3, source: 'Sessiz noktada kıpırdamadan bekle' },
  'Avcıların Avcısı': { tier: 3, source: 'Beş nadir avı devir' },
  'Son Nefes': { tier: 3, source: 'Canın %8’in altındayken düşman öldür' },
  'Mühür Kırıcı': { tier: 3, source: 'Harabeler seferini tamamla' },
  'Kışın Sesi': { tier: 3, source: 'Donmuş Yarık seferini tamamla' },

  // --- Kadim (çok zor) ---
  'Dünya Gezgini': { tier: 4, source: 'Tüm keşif noktalarını bul' },
  'Tahtsız': { tier: 4, source: 'Kadim Alan’daki boş tahtı bul' },
  'Diyar Fatihi': { tier: 4, source: 'Dört bölge bossunu da devir' },
  'Arena Efsanesi': { tier: 4, source: 'Kadim Arena’yı 90 saniyede bitir' },
  'Mirasçı': { tier: 4, source: 'Kadim Alan seferini tamamla' },
};

const FALLBACK = { tier: 1, source: 'Gizli başarı' };

/** Bir unvan adının katman bilgisi. Bilinmeyen unvanlar 1. katmana düşer. */
export function titleInfo(name) {
  if (!name || typeof name !== 'string') return null;
  const entry = CATALOG[name] || FALLBACK;
  const tier = TITLE_TIERS[entry.tier] || TITLE_TIERS[1];
  return { name, ...tier, tier: tier.id, source: entry.source };
}

/** Oyuncunun seçili unvanı (yoksa null). */
export function playerTitle(player) {
  return titleInfo(player?.progress?.activeTitle);
}

/** Unvanları en gösterişliden en sadeye sıralar. */
export function sortTitles(names) {
  const list = Array.isArray(names) ? names : [];
  return list
    .map((name) => titleInfo(name))
    .filter(Boolean)
    .sort((a, b) => (b.tier - a.tier) || a.name.localeCompare(b.name, 'tr'));
}

/** Kazanılabilecek tüm unvanlar (günlükte "henüz kazanılmadı" kartları için). */
export function allTitles() {
  return sortTitles(Object.keys(CATALOG));
}
