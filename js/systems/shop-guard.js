import { equipLevelCheck } from '../data/classes.js';

/**
 * Dükkândan satın alma engeli.
 *
 * Vitrindeki her kart "Sv 30" yazıyordu ama satın alma bu şartı uygulamıyordu;
 * 1. seviye bir karakter Sv 30 zırhı satın alıp altınını boşa harcayabiliyordu.
 * Engel tek kaynaktan (`equipLevelCheck`) gelir; böylece kuşanma, çanta ve
 * tooltip aynı kuralı paylaşır.
 *
 * Sınıf şartı bilinçli olarak satın almayı engellemez: oyuncu başka sınıfın
 * silahını takas ya da pazar için satın alabilir. Sınıf uygunluğu kartta ve
 * tooltip'te ayrıca gösterilir; kuşanma sırasında `canEquip` uygular.
 *
 * @returns {string|null} Engel varsa Türkçe gerekçe, yoksa null.
 */
export function purchaseBlock(player, item) {
  if (!player || !item) return 'Eşya bulunamadı.';
  const levelCheck = equipLevelCheck(player, item);
  return levelCheck.ok ? null : levelCheck.reason;
}
