import { equipLevelCheck } from '../data/classes.js';

/**
 * Pazar "yalnızca kuşanılabilir" filtresi.
 *
 * R75/R77 seviye şartını pazar ilanında ve çantada uyarı olarak gösteriyor;
 * ama 60 ilanın 40'ı oyuncunun seviyesinin üstündeyse liste kullanılamaz
 * ilanlarla doluyordu. Bu yardımcı ilanları ikiye böler: oyuncunun kuşanabildiği
 * ilanlar görünür, geri kalanı sayılır (gizlenir). Kural yine tek kaynak
 * (`equipLevelCheck`); burada yeni bir seviye mantığı yok.
 */
export function splitByEquip(player, listings, onlyEquip = false) {
  const list = Array.isArray(listings) ? listings : [];
  if (!onlyEquip || !player) return { visible: list.slice(), hidden: [] };
  const visible = [];
  const hidden = [];
  for (const listing of list) {
    if (equipLevelCheck(player, listing?.item).ok) visible.push(listing);
    else hidden.push(listing);
  }
  return { visible, hidden };
}

/** Gizlenen ilanlar için tek satırlık açıklama; gizlenen yoksa null. */
export function equipFilterNote(hidden) {
  const count = Array.isArray(hidden) ? hidden.length : Number(hidden) || 0;
  if (count < 1) return null;
  return `Bu filtre ${count} ilanı seviyenin altında olduğu için gizledi. Kuşanabildiklerin listelendi.`;
}
